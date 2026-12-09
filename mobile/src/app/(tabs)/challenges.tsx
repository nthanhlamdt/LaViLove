/** Tab tạm: sẽ làm ở giai đoạn sau của plan.md */
import { router } from 'expo-router';
import { May } from '@/components/Mascots';
import { Button, EmptyState, Screen } from '@/components/ui';

export default function Placeholder() {
  return (
    <Screen edges={['top']}>
      <EmptyState
        art={<May size={140} mood="sleepy" />}
        title="Thử thách đang được chuẩn bị"
        description="Thử thách nhỏ mỗi ngày, nộp ảnh để người ấy duyệt. Phần này sẽ có ở giai đoạn 3."
        action={<Button title="Về trang chủ" variant="secondary" onPress={() => router.navigate('/(tabs)/index')} />}
      />
    </Screen>
  );
}
