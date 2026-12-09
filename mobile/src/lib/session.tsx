/**
 * Trạng thái đăng nhập của cả app: ai đang đăng nhập, đã ghép đôi chưa.
 * Màn hình nào cần thì gọi useSession().
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setAuthToken, setUnauthorizedHandler, type Me, type User } from './api';
import { loadToken, saveToken } from './storage';
import { unregisterPush } from './push';

type Session = {
  ready: boolean; // đã đọc xong token đã lưu chưa
  token: string | null;
  me: Me | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Đăng nhập bằng token có sẵn (ví dụ sau khi đặt lại mật khẩu) */
  signInWithToken: (token: string) => Promise<void>;
  refresh: () => Promise<Me | null>;
  setUser: (user: User) => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);

  const applyToken = useCallback(async (t: string | null) => {
    setAuthToken(t);
    setToken(t);
    await saveToken(t);
  }, []);

  const signOut = useCallback(async () => {
    await unregisterPush(); // điện thoại này thôi nhận thông báo (cần làm trước khi bỏ token)
    await applyToken(null);
    setMe(null);
  }, [applyToken]);

  const refresh = useCallback(async () => {
    try {
      const data = await api<Me>('/me');
      setMe(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  // Mở app: đọc token đã lưu và tải thông tin
  useEffect(() => {
    setUnauthorizedHandler(() => { void signOut(); });
    (async () => {
      const saved = await loadToken();
      if (saved) {
        setAuthToken(saved);
        setToken(saved);
        try {
          setMe(await api<Me>('/me'));
        } catch {
          // Mất mạng thì vẫn giữ token, lần sau thử lại
        }
      }
      setReady(true);
    })();
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api<{ token: string }>('/auth/login', { body: { email, password } });
    await applyToken(res.token);
    await refresh();
  }, [applyToken, refresh]);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    const res = await api<{ token: string }>('/auth/register', { body: { email, password, displayName } });
    await applyToken(res.token);
    await refresh();
  }, [applyToken, refresh]);

  const signInWithToken = useCallback(async (t: string) => {
    await applyToken(t);
    await refresh();
  }, [applyToken, refresh]);

  const setUser = useCallback((user: User) => setMe((m) => (m ? { ...m, user } : m)), []);

  const value = useMemo(
    () => ({ ready, token, me, signIn, signUp, signOut, signInWithToken, refresh, setUser }),
    [ready, token, me, signIn, signUp, signOut, signInWithToken, refresh, setUser],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession phải nằm trong SessionProvider');
  return ctx;
}
