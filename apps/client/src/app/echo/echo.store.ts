import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, exhaustMap, pipe, switchMap, tap } from 'rxjs';

export interface EchoReport { id: number; intensity: number; distance_km: number; media_url: string | null; media_type: string | null }

export const MAX_DELAY_S = 8;
const S_WAVE_KM_S = 3.5;

export const echoParams = (km: number) => ({
  delay: Math.min(MAX_DELAY_S, km / S_WAVE_KM_S),
  rate: Math.max(0.6, 1 - km / 1500),
  cutoff: Math.max(180, 4000 * Math.exp(-km / 150)),
  gain: Math.max(0.1, 1 / (1 + km / 40)),
});

export const EchoStore = signalStore(
  { providedIn: 'root' },
  withState({ reports: [] as EchoReport[], sending: false }),
  withComputed(({ reports }) => ({
    timeline: computed(() =>
      [...reports()].sort((a, b) => a.distance_km - b.distance_km).map((r) => ({ ...r, arrival: echoParams(r.distance_km).delay })),
    ),
  })),
  withMethods((store, http = inject(HttpClient)) => ({
    load: rxMethod<number>(
      pipe(switchMap((id) => http.get<EchoReport[]>(`/api/v1/seismic_events/${id}/felt_reports`).pipe(tap((reports) => patchState(store, { reports }))))),
    ),
    submit: rxMethod<{ eventId: number; form: FormData }>(
      pipe(
        tap(() => patchState(store, { sending: true })),
        exhaustMap(({ eventId, form }) =>
          http.post<EchoReport>(`/api/v1/seismic_events/${eventId}/felt_reports`, form).pipe(
            tap((r) => patchState(store, (s) => ({ reports: [...s.reports, r], sending: false }))),
            catchError(() => { patchState(store, { sending: false }); return EMPTY; }),
          ),
        ),
      ),
    ),
  })),
);
