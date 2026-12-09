import { router } from 'expo-router';

/** Quay lại màn trước; nếu mở thẳng bằng đường link (không có màn trước) thì về trang chủ */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
