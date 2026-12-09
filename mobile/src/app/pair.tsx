/** Ghép đôi bằng mã 6 ký tự (bước 1.4), theo artboard "Ghép đôi" */
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Body, Button, Card, ErrorText, Header, Screen, Title } from '@/components/ui';
import { Bong, May } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage } from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Mode = 'create' | 'enter';

function timeLeft(expiresAt: string) {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return 'Mã đã hết hạn';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `Hết hạn sau ${h} giờ ${m} phút`;
}

export default function Pair() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { refresh, signOut } = useSession();
  const [mode, setMode] = useState<Mode>('create');
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createCode = useCallback(() => {
    setError(null);
    api<{ code: string; expiresAt: string }>('/pair/code', { method: 'POST' })
      .then(setCode)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  // Vào tab "Tạo mã" lần đầu thì tạo mã ngay
  useEffect(() => {
    if (mode !== 'create' || code) return;
    api<{ code: string; expiresAt: string }>('/pair/code', { method: 'POST' })
      .then(setCode)
      .catch((e) => setError(errorMessage(e)));
  }, [mode, code]);

  // Đang chờ người ấy nhập mã: 3 giây hỏi máy chủ một lần.
  // Khi đã ghép đôi, app tự chuyển vào trang chủ.
  useEffect(() => {
    if (mode !== 'create' || !code) return;
    const timer = setInterval(() => { void refresh(); }, 3000);
    return () => clearInterval(timer);
  }, [mode, code, refresh]);

  const join = async () => {
    setError(null);
    setLoading(true);
    try {
      await api('/pair/join', { body: { code: input } });
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const share = () => {
    if (!code) return;
    void Share.share({ message: `Mã ghép đôi của mình trên app LaViLove nè: ${code.code} 💕` });
  };

  const tab = (m: Mode, label: string) => (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: mode === m }}
      onPress={() => { setMode(m); setError(null); }}
      style={[s.tab, mode === m && s.tabActive]}
    >
      <Text style={[s.tabText, mode === m && s.tabTextActive]}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen>
      <Header onBack={signOut} right={<Text style={s.step}>Bước 2 / 2</Text>} />
      <Title>Kết nối với người ấy</Title>
      <Body muted>Một người tạo mã, người kia nhập mã. Vậy là hai bạn có chung một góc nhỏ.</Body>

      <View style={s.tabs} accessibilityRole="tablist">
        {tab('create', 'Tạo mã')}
        {tab('enter', 'Nhập mã')}
      </View>

      {mode === 'create' ? (
        <>
          <Card style={{ alignItems: 'center', gap: 16, paddingVertical: 24 }}>
            <Bong size={96} mood="wow" />
            <Text style={s.caption}>Mã của bạn</Text>
            <View style={s.codeRow} accessibilityLabel={code ? `Mã: ${code.code.split('').join(' ')}` : 'Đang tạo mã'}>
              {(code?.code ?? '······').split('').map((ch, i) => (
                <View key={i} style={[s.codeBox, i >= 3 && s.codeBoxAlt]}>
                  <Text style={[s.codeChar, i >= 3 && { color: colors.lavender }]}>{ch}</Text>
                </View>
              ))}
            </View>
            {code ? (
              <View style={s.row}>
                <Icon name="clock" size={16} color={colors.textMuted} />
                <Text style={s.caption}>{timeLeft(code.expiresAt)}</Text>
              </View>
            ) : null}
          </Card>
          {code ? (
            <View style={[s.row, { justifyContent: 'center' }]}>
              <View style={s.dot} />
              <Text style={s.caption}>Đang chờ người ấy nhập mã…</Text>
            </View>
          ) : null}
          <ErrorText>{error}</ErrorText>
          <Button
            title="Gửi mã cho người ấy"
            icon={<Icon name="share" size={20} color={colors.onPrimary} />}
            onPress={share}
            disabled={!code}
            style={{ marginTop: 'auto' }}
          />
          <Button title="Tạo mã mới" variant="ghost" onPress={createCode} />
        </>
      ) : (
        <>
          <Card style={{ gap: 14, paddingVertical: 22 }}>
            <View style={{ alignSelf: 'center' }}><May size={88} /></View>
            <Text style={s.label}>Mã 6 ký tự của người ấy</Text>
            <TextInput
              value={input}
              onChangeText={(t) => setInput(t.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="VD: 8K2P7Q"
              placeholderTextColor={colors.placeholder}
              maxLength={6}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel="Mã 6 ký tự của người ấy"
              style={s.codeInput}
              onSubmitEditing={join}
            />
            <Text style={s.caption}>Mã nằm trong app của người ấy, ở mục &quot;Tạo mã&quot;.</Text>
          </Card>
          <ErrorText>{error}</ErrorText>
          <Button
            title="Ghép đôi"
            variant="lavender"
            icon={<Icon name="heart" size={20} color={colors.onPrimary} />}
            onPress={join}
            loading={loading}
            disabled={input.length !== 6}
            style={{ marginTop: 'auto' }}
          />
        </>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    step: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.textMuted },
    tabs: { flexDirection: 'row', gap: 6, padding: 6, backgroundColor: c.blushSoft, borderRadius: 18 },
    tab: { flex: 1, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    tabActive: { backgroundColor: c.surface },
    tabText: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.textMuted },
    tabTextActive: { fontFamily: fonts.bodyBlack, color: c.primary },
    caption: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.textMuted },
    label: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.text },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    codeRow: { flexDirection: 'row', gap: 6, alignSelf: 'stretch' },
    codeBox: {
      flex: 1, height: 54, borderRadius: radius.sm, backgroundColor: c.surfaceSoft, borderWidth: 2, borderColor: c.blush,
      alignItems: 'center', justifyContent: 'center',
    },
    codeBoxAlt: { backgroundColor: c.backgroundAlt, borderColor: c.lilac },
    codeChar: { fontFamily: fonts.display, fontSize: 26, color: c.primary },
    codeInput: {
      height: 60, borderRadius: 16, borderWidth: 2, borderColor: c.lilac, backgroundColor: c.backgroundAlt,
      textAlign: 'center', fontFamily: fonts.display, fontSize: 28, letterSpacing: 8, color: c.text,
    },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF8FB1' },
  });
