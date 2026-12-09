/** Bản đồ nơi đã đi (bước 4.5), bản điện thoại: Apple Maps trên iPhone, Google Maps trên Android */
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { radius } from '@/theme/colors';
import { hasNativeMaps } from './hasMaps';
import { PlacesMap as Fallback } from './PlacesMapList';
import { VIETNAM_CENTER, type MapPin } from './types';

export function PlacesMap(props: Parameters<typeof Fallback>[0]) {
  return hasNativeMaps ? <NativeMap {...props} /> : <Fallback {...props} />;
}

function NativeMap({ pins, onPressPin, height = 420 }: { pins: MapPin[]; onPressPin?: (id: string) => void; height?: number }) {
  const ref = useRef<MapView>(null);

  // Thu phóng để thấy hết các ghim
  useEffect(() => {
    if (pins.length === 0) return;
    const t = setTimeout(() => {
      ref.current?.fitToCoordinates(pins.map((p) => ({ latitude: p.lat, longitude: p.lng })), {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      });
    }, 300);
    return () => clearTimeout(t);
  }, [pins]);

  return (
    <MapView
      ref={ref}
      style={[styles.map, { height }]}
      initialRegion={{ latitude: VIETNAM_CENTER.lat, longitude: VIETNAM_CENTER.lng, latitudeDelta: 12, longitudeDelta: 12 }}
    >
      {pins.map((p) => (
        <Marker
          key={p.id}
          coordinate={{ latitude: p.lat, longitude: p.lng }}
          title={p.title}
          description={p.subtitle}
          pinColor="#FF6F9C"
          onCalloutPress={() => onPressPin?.(p.id)}
        />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({ map: { width: '100%', borderRadius: radius.lg, overflow: 'hidden' } });
