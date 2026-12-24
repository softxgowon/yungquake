import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap } from 'rxjs';

export type BuildingType = 'apartment_complex' | 'stalin' | 'private_house';
export interface ResilienceCell { lat: number; lng: number; building_type: BuildingType; samples: number; score: number }
export const BUILDINGS: { value: BuildingType; label: string }[] = [
  { value: 'apartment_complex', label: 'ЖК' },
  { value: 'stalin', label: 'Сталинка' },
  { value: 'private_house', label: 'Частный дом' },
];

export const ResilienceStore = signalStore(
  { providedIn: 'root' },
  withState({ cells: [] as ResilienceCell[], filter: null as BuildingType | null }),
  withComputed(({ cells, filter }) => ({
    ranking: computed(() => cells().filter((c) => !filter() || c.building_type === filter()).sort((a, b) => b.score - a.score)),
  })),
  withMethods((store, http = inject(HttpClient)) => ({
    setFilter: (filter: BuildingType | null) => patchState(store, { filter }),
    load: rxMethod<void>(pipe(switchMap(() => http.get<ResilienceCell[]>('/api/v1/resilience').pipe(tap((cells) => patchState(store, { cells })))))),
  })),
);
