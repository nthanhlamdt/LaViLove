/** Kiểu dùng chung cho bản điện thoại và bản web của bản đồ */
export type LatLng = { lat: number; lng: number };
export type MapPin = LatLng & { id: string; title: string; subtitle?: string };

/** Trung tâm Việt Nam, dùng khi chưa có ghim nào */
export const VIETNAM_CENTER: LatLng = { lat: 16.0, lng: 106.0 };
