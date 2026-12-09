/** Hộp thoại xác nhận trước khi xoá (chạy được cả trên điện thoại và web) */
import { Alert, Platform } from 'react-native';

export function confirmDelete(message: string, action = 'Xoá') {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(message) ?? true);
  return new Promise<boolean>((resolve) =>
    Alert.alert('Xác nhận', message, [
      { text: 'Huỷ', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}
