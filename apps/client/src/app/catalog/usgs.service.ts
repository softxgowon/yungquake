import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { View } from '../geo/geo';

export interface UsgsQuake {
  id: string;
  mag: number;
  place: string;
  lat: number;
  lng: number;
  depth: number;
  at: number;
  tsunami: boolean;
  felt: number | null;
  alert: string | null;
  mmi: number | null;
  url: string;
}

export interface Center { lat: number; lng: number; radiusKm: number }
export interface SearchFilter { region: string; view: View | null; center: Center | null; fromYear: number; toYear: number; minMag: number }
export interface SearchResult { items: UsgsQuake[]; total: number }

interface Feature {
  id: string;
  properties: { mag: number | null; place: string | null; time: number; tsunami: number; felt: number | null; alert: string | null; mmi: number | null; url: string };
  geometry: { coordinates: number[] };
}

const BASE = 'https://earthquake.usgs.gov';

const toQuake = (f: Feature): UsgsQuake => ({
  id: f.id,
  mag: f.properties.mag ?? 0,
  place: f.properties.place ?? 'Неизвестный район',
  lat: f.geometry.coordinates[1],
  lng: f.geometry.coordinates[0],
  depth: f.geometry.coordinates[2] ?? 0,
  at: f.properties.time,
  tsunami: f.properties.tsunami === 1,
  felt: f.properties.felt,
  alert: f.properties.alert,
  mmi: f.properties.mmi,
  url: f.properties.url,
});

@Injectable({ providedIn: 'root' })
export class UsgsService {
  private readonly http = inject(HttpClient);

  recent(): Observable<UsgsQuake[]> {
    return this.http
      .get<{ features: Feature[] }>(`${BASE}/earthquakes/feed/v1.0/summary/2.5_week.geojson`)
      .pipe(map((r) => r.features.map(toQuake)));
  }

  search(f: SearchFilter): Observable<SearchResult> {
    let params = new HttpParams().set('starttime', `${f.fromYear}-01-01`).set('endtime', `${f.toYear}-12-31`).set('minmagnitude', f.minMag);
    if (f.center) {
      params = params.set('latitude', f.center.lat).set('longitude', f.center.lng).set('maxradiuskm', f.center.radiusKm);
    } else if (f.view) {
      params = params.set('minlatitude', f.view.minLat).set('maxlatitude', f.view.maxLat).set('minlongitude', f.view.minLng).set('maxlongitude', f.view.maxLng);
    }
    const items = this.http
      .get<{ features: Feature[] }>(`${BASE}/fdsnws/event/1/query`, { params: params.set('format', 'geojson').set('orderby', 'magnitude').set('limit', 2000) })
      .pipe(map((r) => r.features.map(toQuake)));
    const total = this.http.get(`${BASE}/fdsnws/event/1/count`, { params, responseType: 'text' }).pipe(map(Number));
    return forkJoin({ items, total });
  }

  top(): Observable<UsgsQuake[]> {
    const year = new Date().getFullYear();
    return this.search({ region: 'world', view: null, center: null, fromYear: 1946, toYear: year, minMag: 8 }).pipe(map((r) => r.items.slice(0, 20)));
  }
}
