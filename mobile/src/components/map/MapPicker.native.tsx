/** Chọn địa điểm cho khoảnh khắc: chạm lên bản đồ để cắm ghim, hoặc dùng vị trí hiện tại */
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { radius } from '@/theme/colors';
import { hasNativeMaps } from './hasMaps';
import { MapPicker as Fallback } from './MapPickerSimple';
import { VIETNAM_CENTER, type LatLng } from './types';

export function MapPicker(props: Parameters<typeof Fallback>[0]) {
  return hasNativeMaps ? <NativeMap {...props} /> : <Fallback {...props} />;
}

function NativeMap({ value, onChange }: { value: LatLng | null; onChange: (v: LatLng) => void }) {
  const ref = useRef<MapView>(null);

  useEffect(() => {
    if (value) ref.current?.animateToRegion({ latitude: value.lat, longitude: value.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 400);
  }, [value]);

  const start = value ?? VIETNAM_CENTER;
  return (
    <MapView
      ref={ref}
      style={styles.map}
      initialRegion={{ latitude: start.lat, longitude: start.lng, latitudeDelta: value ? 0.02 : 12, longitudeDelta: value ? 0.02 : 12 }}
      onPress={(e) => onChange({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude })}
    >
      {value ? <Marker coordinate={{ latitude: value.lat, longitude: value.lng }} pinColor="#FF6F9C" /> : null}
    </MapView>
  );
}

const styles = StyleSheet.create({ map: { width: '100%', height: 220, borderRadius: radius.md, overflow: 'hidden' } });
