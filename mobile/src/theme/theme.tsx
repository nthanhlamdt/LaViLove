import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { darkColors, lightColors, type Palette } from './colors';

export type ThemePreference = 'light' | 'dark' | 'system';

type Theme = { colors: Palette; dark: boolean };

const ThemeContext = createContext<Theme>({ colors: lightColors, dark: false });

/** Chọn bảng màu theo cài đặt của người dùng (sáng / tối / theo máy) */
export function ThemeProvider({ preference = 'system', children }: { preference?: ThemePreference; children: ReactNode }) {
  const system = useColorScheme();
  const dark = preference === 'dark' || (preference === 'system' && system === 'dark');
  const value = useMemo(() => ({ colors: dark ? darkColors : lightColors, dark }), [dark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/** Tạo StyleSheet theo màu hiện tại: const styles = useStyles(makeStyles) */
export function useStyles<T>(factory: (c: Palette) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
