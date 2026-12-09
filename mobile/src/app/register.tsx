/** Đăng ký (bước 1.2) */
import { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, ErrorText, Header, Screen, TextField, Title } from '@/components/ui';
import { useSession } from '@/lib/session';
import { errorMessage } from '@/lib/api';

export default function Register() {
  const { signUp } = useSession();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!displayName.trim()) return setError('Hãy nhập tên hiển thị');
    if (password.length < 8) return setError('Mật khẩu cần ít nhất 8 ký tự');
    setLoading(true);
    try {
      await signUp(email.trim(), password, displayName.trim());
      // Đăng ký xong, app tự chuyển sang màn Tạo hồ sơ
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Header />
      <Title>Tạo tài khoản</Title>
      <Body muted>Chỉ mất một phút thôi. Sau đó mình sẽ ghép đôi với người ấy.</Body>

      <TextField label="Tên hiển thị" value={displayName} onChangeText={setDisplayName} placeholder="VD: Cún" maxLength={40} autoComplete="name" />
      <TextField label="Email" value={email} onChangeText={setEmail} placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <TextField
        label="Mật khẩu"
        value={password}
        onChangeText={setPassword}
        placeholder="Ít nhất 8 ký tự"
        secureTextEntry
        autoComplete="new-password"
        hint="Đừng dùng lại mật khẩu của tài khoản khác nhé"
        onSubmitEditing={submit}
      />

      <ErrorText>{error}</ErrorText>
      <Button title="Tạo tài khoản" onPress={submit} loading={loading} style={{ marginTop: 'auto' }} />
      <Button title="Mình đã có tài khoản" variant="ghost" onPress={() => router.replace('/login')} />
    </Screen>
  );
}
