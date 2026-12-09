/** Quên mật khẩu (bước 9.2): nhận mã 6 số qua email, nhập mã + mật khẩu mới là vào app luôn */
import { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, ErrorText, Header, Screen, TextField, Title } from '@/components/ui';
import { useSession } from '@/lib/session';
import { api, errorMessage } from '@/lib/api';

export default function Forgot() {
  const { signInWithToken } = useSession();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setError(null);
    setLoading(true);
    try {
      const r = await api<{ message: string }>('/auth/forgot', { body: { email: email.trim() } });
      setSent(r.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    setError(null);
    setLoading(true);
    try {
      const r = await api<{ token: string }>('/auth/reset', { body: { email: email.trim(), code: code.trim(), password } });
      await signInWithToken(r.token);
    } catch (e) {
      setError(errorMessage(e));
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Header onBack={() => router.back()} />
      <Title>Quên mật khẩu</Title>
      {!sent ? (
        <>
          <Body muted>Nhập email đã đăng ký, app sẽ gửi mã 6 số để đặt lại mật khẩu.</Body>
          <TextField label="Email" value={email} onChangeText={setEmail} placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" onSubmitEditing={send} />
          <ErrorText>{error}</ErrorText>
          <Button title="Gửi mã" onPress={send} loading={loading} disabled={!email.trim()} style={{ marginTop: 'auto' }} />
        </>
      ) : (
        <>
          <Body muted>{sent}</Body>
          <TextField label="Mã 6 số" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
          <TextField label="Mật khẩu mới" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint="Ít nhất 8 ký tự" onSubmitEditing={reset} />
          <ErrorText>{error}</ErrorText>
          <Button title="Đặt lại mật khẩu" onPress={reset} loading={loading} disabled={code.length !== 6 || !password} style={{ marginTop: 'auto' }} />
          <Button title="Gửi lại mã" variant="ghost" onPress={send} disabled={loading} />
        </>
      )}
    </Screen>
  );
}
