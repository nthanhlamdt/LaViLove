/** Đăng nhập (bước 1.2) */
import { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, ErrorText, Header, Screen, TextField, Title } from '@/components/ui';
import { useSession } from '@/lib/session';
import { errorMessage } from '@/lib/api';

export default function Login() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Header />
      <Title>Chào mừng quay lại</Title>
      <Body muted>Đăng nhập để vào góc nhỏ của hai bạn.</Body>

      <TextField label="Email" value={email} onChangeText={setEmail} placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <TextField label="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />

      <ErrorText>{error}</ErrorText>
      <Button title="Đăng nhập" onPress={submit} loading={loading} style={{ marginTop: 'auto' }} />
      <Button title="Quên mật khẩu?" variant="ghost" onPress={() => router.push('/forgot')} />
      <Button title="Chưa có tài khoản? Đăng ký" variant="ghost" onPress={() => router.replace('/register')} />
    </Screen>
  );
}
