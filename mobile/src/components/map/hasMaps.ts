/** Android cần khoá Google Maps trong app.json, thiếu khoá thì mở bản đồ sẽ làm app tắt đột ngột */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const hasNativeMaps =
  Platform.OS !== 'android' || Boolean(Constants.expoConfig?.android?.config?.googleMaps?.apiKey);
