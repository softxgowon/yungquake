import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, Subscription, catchError, filter, map, of, pipe, switchMap, tap } from 'rxjs';
import { SearchFilter, UsgsQuake, UsgsService } from '../catalog/usgs.service';
import { simClock } from './replay.engine';

export interface ReplayEvent { id: number | string; mag: number; lat: number; lng: number; occurred_at: string; title?: string }
export interface ReplayFelt { lat: number; lng: number; intensity: number; offset_s: number }
export interface ReplayData { event: ReplayEvent; felt: ReplayFelt[] }

export const SPEEDS = [30, 60, 120] as const;

const toEvent = (q: UsgsQuake): ReplayEvent => ({ id: q.id, mag: q.mag, lat: q.lat, lng: q.lng, occurred_at: new Date(q.at).toISOString(), title: q.place });

export const ReplayStore = signalStore(
  { providedIn: 'root' },
  withState({
    base: [] as ReplayEvent[],
    added: [] as ReplayEvent[],
    data: null as ReplayData | null,
    clock: 0,
    speed: 60,
    playing: false,
    candidates: [] as UsgsQuake[],
    candidatesTotal: 0,
    candidatesLoading: false,
    candidatesError: false,
  }),
  withComputed(({ base, added, data, clock }) => {
    const duration = computed(() => {
      const felt = data()?.felt ?? [];
      return felt.length ? Math.max(30, Math.max(...felt.map((f) => f.offset_s)) + 10) : 1200;
    });
    return {
      events: computed(() => [...added(), ...base()]),
      duration,
      visibleFelt: computed(() => data()?.felt.filter((f) => f.offset_s <= clock()) ?? []),
    };
  }),
  withMethods((store, http = inject(HttpClient), usgs = inject(UsgsService)) => {
    let sub: Subscription | undefined;
    const pause = () => {
      sub?.unsubscribe();
      patchState(store, { playing: false });
    };
    const play = () => {
      if (!store.data()) return;
      sub?.unsubscribe();
      const from = store.clock() >= store.duration() ? 0 : store.clock();
      patchState(store, { playing: true, clock: from });
      sub = simClock(store.speed(), store.duration(), from).subscribe({
        next: (clock) => patchState(store, { clock }),
        complete: () => patchState(store, { playing: false }),
      });
    };
    const select = rxMethod<number | string>(
      pipe(
        tap(pause),
        switchMap((id) =>
          typeof id === 'string'
            ? of(store.events().find((e) => e.id === id)).pipe(
                filter((e): e is ReplayEvent => !!e),
                map((event): ReplayData => ({ event, felt: [] })),
              )
            : http.get<ReplayData>(`/api/v1/seismic_events/${id}/replay`),
        ),
        tap((data) => patchState(store, { data, clock: 0 })),
      ),
    );
    return {
      play,
      pause,
      select,
      seek: (clock: number) => patchState(store, { clock }),
      setSpeed(speed: number) {
        patchState(store, { speed });
        if (store.playing()) play();
      },
      addQuake(q: UsgsQuake) {
        const event = toEvent(q);
        patchState(store, (s) => ({ added: s.added.some((e) => e.id === event.id) ? s.added : [event, ...s.added] }));
        select(event.id);
      },
      findCandidates: rxMethod<SearchFilter>(
        pipe(
          tap(() => patchState(store, { candidatesLoading: true, candidatesError: false })),
          switchMap((f) =>
            usgs.search(f).pipe(
              tap((r) => patchState(store, { candidates: r.items.slice(0, 50), candidatesTotal: r.total, candidatesLoading: false })),
              catchError(() => {
                patchState(store, { candidatesLoading: false, candidatesError: true });
                return EMPTY;
              }),
            ),
          ),
        ),
      ),
      loadEvents: rxMethod<void>(
        pipe(
          filter(() => store.base().length === 0),
          switchMap(() =>
            http.get<ReplayEvent[]>('/api/v1/seismic_events').pipe(
              catchError(() => of([] as ReplayEvent[])),
              switchMap((events) =>
                events.length
                  ? of(events)
                  : usgs.top().pipe(
                      map((list) => list.map(toEvent)),
                      catchError(() => of([] as ReplayEvent[])),
                    ),
              ),
            ),
          ),
          tap((base) => patchState(store, { base })),
        ),
      ),
    };
  }),
);
