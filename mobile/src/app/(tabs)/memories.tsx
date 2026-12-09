/** Tab tạm: sẽ làm ở giai đoạn sau của plan.md */
import { router } from 'expo-router';
import { Bong } from '@/components/Mascots';
import { Button, EmptyState, Screen } from '@/components/ui';

export default function Placeholder() {
  return (
    <Screen edges={['top']}>
      <EmptyState
        art={<Bong size={140} mood="sleepy" />}
        title="Album chung đang được xây"
        description="Nơi cất ảnh, khoảnh khắc và nhật ký của hai bạn. Phần này sẽ có ở giai đoạn 4."
        action={<Button title="Về trang chủ" variant="secondary" onPress={() => router.navigate('/(tabs)/index')} />}
      />
    </Screen>
  );
}
