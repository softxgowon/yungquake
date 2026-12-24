import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { asyncScheduler, bufferTime, filter, map, Observable, pipe, SchedulerLike, tap } from 'rxjs';

export interface Quake { id: string; mag: number; lat: number; lng: number; at: number }
interface QuakeState { current: Quake | null; user: { lat: number; lng: number } | null; feed: Quake[] }

export const distanceKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

export const tensionOf = (mag: number, km: number) => Math.min(1, Math.max(0, (mag / 9) * Math.exp(-km / 500)));

export const quakeBurst = (ms = 100, scheduler: SchedulerLike = asyncScheduler) => (src: Observable<Quake>) =>
  src.pipe(
    bufferTime(ms, scheduler),
    filter((batch) => batch.length > 0),
    map((batch) => batch.reduce((top, q) => (q.mag > top.mag ? q : top))),
  );

export const QuakeStore = signalStore(
  { providedIn: 'root' },
  withState<QuakeState>({ current: null, user: null, feed: [] }),
  withComputed(({ current, user }) => ({
    tension: computed(() => (current() && user() ? tensionOf(current()!.mag, distanceKm(current()!, user()!)) : 0)),
  })),
  withMethods((store) => ({
    setUser: (user: { lat: number; lng: number }) => patchState(store, { user }),
    ingest: rxMethod<Quake>(
      pipe(
        quakeBurst(100),
        tap((q) => patchState(store, (s) => ({ current: q, feed: [q, ...s.feed].slice(0, 200) }))),
      ),
    ),
  })),
);
