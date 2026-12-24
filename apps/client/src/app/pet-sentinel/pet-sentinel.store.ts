import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, exhaustMap, pipe, switchMap, tap } from 'rxjs';

export const ANIMALS = ['dog', 'cat', 'bird', 'horse', 'rodent', 'fish'] as const;
export type Animal = (typeof ANIMALS)[number];
export interface PetCell { lat: number; lng: number; total: number }
export interface PetReportInput { animal: Animal; lat: number; lng: number }

export type ReportStatus = 'idle' | 'sent' | 'error';

export const PetSentinelStore = signalStore(
  { providedIn: 'root' },
  withState({ cells: [] as PetCell[], sending: false, status: 'idle' as ReportStatus }),
  withComputed(({ cells }) => ({
    hotspots: computed(() => cells().map((c) => ({ ...c, strength: Math.min(1, c.total / 20) }))),
  })),
  withMethods((store, http = inject(HttpClient)) => {
    const load = rxMethod<void>(
      pipe(switchMap(() => http.get<PetCell[]>('/api/v1/pet_reports').pipe(tap((cells) => patchState(store, { cells })), catchError(() => EMPTY)))),
    );
    const report = rxMethod<PetReportInput>(
      pipe(
        tap(() => patchState(store, { sending: true, status: 'idle' })),
        exhaustMap((body) =>
          http.post('/api/v1/pet_reports', body).pipe(
            tap(() => {
              patchState(store, { sending: false, status: 'sent' });
              load();
            }),
            catchError(() => {
              patchState(store, { sending: false, status: 'error' });
              return EMPTY;
            }),
          ),
        ),
      ),
    );
    return { load, report };
  }),
);
