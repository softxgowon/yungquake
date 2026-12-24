import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { View } from '../geo/geo';

export interface Place { name: string; lat: number; lng: number; bbox: View; area: boolean }

interface NominatimItem { display_name: string; lat: string; lon: string; boundingbox: string[] }

const toPlace = (i: NominatimItem): Place => {
  const [south, north, west, east] = i.boundingbox.map(Number);
  return {
    name: i.display_name,
    lat: Number(i.lat),
    lng: Number(i.lon),
    bbox: { minLat: south, maxLat: north, minLng: west, maxLng: east },
    area: north - south >= 1 || east - west >= 1,
  };
};

@Injectable({ providedIn: 'root' })
export class GeocodeService {
  private readonly http = inject(HttpClient);

  find(query: string): Observable<Place[]> {
    return this.http
      .get<NominatimItem[]>('https://nominatim.openstreetmap.org/search', { params: { q: query, format: 'jsonv2', limit: 6, 'accept-language': 'ru' } })
      .pipe(map((items) => items.map(toPlace)));
  }
}
