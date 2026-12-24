import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, concatMap, pipe, switchMap, tap, timer } from 'rxjs';
import { View, WORLD } from '../geo/geo';
import { Place } from './geocode.service';
import { placeFilter } from './place-filter';
import { SearchFilter, UsgsQuake, UsgsService } from './usgs.service';

export const MIN_YEAR = 1946;

export const REGIONS: { id: string; name: string; view: View | null }[] = [
  { id: 'world', name: 'Весь мир', view: null },
  { id: 'japan', name: 'Япония', view: { minLat: 29, maxLat: 46, minLng: 128, maxLng: 148 } },
  { id: 'indonesia', name: 'Индонезия', view: { minLat: -12, maxLat: 7, minLng: 94, maxLng: 142 } },
  { id: 'philippines', name: 'Филиппины', view: { minLat: 4, maxLat: 21, minLng: 115, maxLng: 128 } },
  { id: 'china', name: 'Китай и Тибет', view: { minLat: 18, maxLat: 43, minLng: 73, maxLng: 124 } },
  { id: 'himalaya', name: 'Гималаи и Непал', view: { minLat: 24, maxLat: 38, minLng: 66, maxLng: 98 } },
  { id: 'iran', name: 'Иран и Закавказье', view: { minLat: 24, maxLat: 42, minLng: 42, maxLng: 64 } },
  { id: 'turkey', name: 'Турция и Ближний Восток', view: { minLat: 29, maxLat: 43, minLng: 24, maxLng: 49 } },
  { id: 'mediterranean', name: 'Средиземноморье', view: { minLat: 33, maxLat: 47, minLng: -10, maxLng: 24 } },
  { id: 'kamchatka', name: 'Камчатка и Курилы', view: { minLat: 42, maxLat: 62, minLng: 140, maxLng: 172 } },
  { id: 'alaska', name: 'Аляска и Алеутские острова', view: { minLat: 50, maxLat: 72, minLng: -172, maxLng: -130 } },
  { id: 'california', name: 'Калифорния и запад США', view: { minLat: 30, maxLat: 49, minLng: -128, maxLng: -108 } },
  { id: 'mexico', name: 'Мексика и Центральная Америка', view: { minLat: 7, maxLat: 33, minLng: -120, maxLng: -80 } },
  { id: 'caribbean', name: 'Карибский бассейн', view: { minLat: 8, maxLat: 24, minLng: -88, maxLng: -58 } },
  { id: 'andes', name: 'Анды (Чили, Перу)', view: { minLat: -56, maxLat: 2, minLng: -82, maxLng: -64 } },
  { id: 'newzealand', name: 'Новая Зеландия', view: { minLat: -48, maxLat: -33, minLng: 165, maxLng: 180 } },
  { id: 'africa', name: 'Восточная Африка (рифт)', view: { minLat: -20, maxLat: 16, minLng: 28, maxLng: 48 } },
  { id: 'north-europe', name: 'Северная Европа и Балтика', view: { minLat: 53, maxLat: 72, minLng: 4, maxLng: 35 } },
];

const initialFilter = (): SearchFilter => ({ region: 'world', view: null, center: null, fromYear: MIN_YEAR, toYear: new Date().getFullYear(), minMag: 7 });

export const CatalogStore = signalStore(
  { providedIn: 'root' },
  withState({
    recent: [] as UsgsQuake[],
    recentError: false,
    pulse: null as UsgsQuake | null,
    filter: initialFilter(),
    results: [] as UsgsQuake[],
    total: 0,
    searching: false,
    searched: false,
    searchError: false,
    selected: null as UsgsQuake | null,
    placeLabel: null as string | null,
  }),
  withComputed(({ recent, filter }) => ({
    mapView: computed((): View => {
      const c = filter().center;
      if (!c) return filter().view ?? WORLD;
      const dLat = c.radiusKm / 111;
      const dLng = dLat / Math.max(0.2, Math.cos((c.lat * Math.PI) / 180));
      return { minLat: Math.max(-90, c.lat - dLat), maxLat: Math.min(90, c.lat + dLat), minLng: c.lng - dLng, maxLng: c.lng + dLng };
    }),
    stats: computed(() => {
      const now = Date.now();
      return { day: recent().filter((q) => now - q.at < 86_400_000).length, max: Math.max(0, ...recent().map((q) => q.mag)) };
    }),
    latest: computed(() => [...recent()].sort((a, b) => b.at - a.at).slice(0, 8)),
  })),
  withMethods((store, usgs = inject(UsgsService)) => {
    const pulse = rxMethod<UsgsQuake>(pipe(concatMap((q) => timer(700).pipe(tap(() => patchState(store, { pulse: q }))))));
    const search = rxMethod<void>(
        pipe(
          tap(() => patchState(store, { searching: true, searchError: false })),
          switchMap(() =>
            usgs.search(store.filter()).pipe(
              tap((r) => patchState(store, { results: r.items, total: r.total, searching: false, searched: true, selected: null })),
              catchError(() => {
                patchState(store, { searching: false, searchError: true });
                return EMPTY;
              }),
            ),
          ),
        ),
      );
    return {
      search,
      pulseNow: (q: UsgsQuake) => pulse(q),
      select: (selected: UsgsQuake | null) => patchState(store, { selected }),
      setFilter: (part: Partial<SearchFilter>) => patchState(store, (s) => ({ filter: { ...s.filter, ...part } })),
      setRegion(id: string) {
        const region = REGIONS.find((r) => r.id === id);
        if (!region) return;
        patchState(store, (s) => ({ placeLabel: null, filter: { ...s.filter, region: id, view: region.view, center: null, minMag: region.view ? 5 : 7 } }));
      },
      setBox: (view: View) => patchState(store, (s) => ({ placeLabel: null, filter: { ...s.filter, region: 'custom', view, center: null, minMag: Math.min(s.filter.minMag, 5) } })),
      setRadius: (radiusKm: number) => patchState(store, (s) => ({ filter: { ...s.filter, center: s.filter.center ? { ...s.filter.center, radiusKm } : null } })),
      applyPlace(p: Place) {
        patchState(store, (s) => ({ placeLabel: p.name, filter: { ...s.filter, region: 'place', ...placeFilter(p) } }));
        search();
      },
      loadRecent: rxMethod<void>(
        pipe(
          switchMap(() =>
            timer(0, 60_000).pipe(
              switchMap(() =>
                usgs.recent().pipe(
                  catchError(() => {
                    patchState(store, { recentError: true });
                    return EMPTY;
                  }),
                ),
              ),
            ),
          ),
          tap((list) => {
            const known = new Set(store.recent().map((q) => q.id));
            const first = known.size === 0;
            const picked = first ? [...list].sort((a, b) => b.mag - a.mag).slice(0, 4) : list.filter((q) => !known.has(q.id) && q.mag >= 4).slice(0, 4);
            patchState(store, { recent: list, recentError: false });
            picked.forEach((q) => pulse(q));
          }),
        ),
      ),
    };
  }),
);
