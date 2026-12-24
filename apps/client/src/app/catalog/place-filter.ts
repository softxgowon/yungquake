import { View } from '../geo/geo';
import { Place } from './geocode.service';
import { Center } from './usgs.service';

export const placeFilter = (p: Place): { view: View | null; center: Center | null; minMag: number } => {
  if (!p.area) return { view: null, center: { lat: p.lat, lng: p.lng, radiusKm: 300 }, minMag: 4 };
  const span = Math.max(p.bbox.maxLat - p.bbox.minLat, p.bbox.maxLng - p.bbox.minLng);
  const padLat = (p.bbox.maxLat - p.bbox.minLat) * 0.08;
  const padLng = (p.bbox.maxLng - p.bbox.minLng) * 0.08;
  return {
    view: { minLat: p.bbox.minLat - padLat, maxLat: p.bbox.maxLat + padLat, minLng: p.bbox.minLng - padLng, maxLng: p.bbox.maxLng + padLng },
    center: null,
    minMag: span > 20 ? 5.5 : 4.5,
  };
};
