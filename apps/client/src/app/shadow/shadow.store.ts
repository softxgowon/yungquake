import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { EMPTY, Subscription, catchError, defer, exhaustMap, filter, fromEvent, interval, map, share, timeout } from 'rxjs';
import { QuakeStore } from '../quake/quake.store';
import { noiseLevel, shakeTrigger } from './accel.pipeline';

const HISTORY = 80;

async function allowMotion(): Promise<boolean> {
  try {
    const ctor = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
    return ctor.requestPermission ? (await ctor.requestPermission()) === 'granted' : true;
  } catch {
    return false;
  }
}

let burstUntil = 0;
let burstAmp = 0;
let drift = 0.3;

const demoSignal$ = defer(() =>
  interval(20).pipe(
    map(() => {
      const now = performance.now();
      if (now > burstUntil && Math.random() < 0.0006) {
        burstUntil = now + 1200 + Math.random() * 1500;
        burstAmp = 1.5 + Math.random() * 2.5;
      }
      drift = Math.min(0.8, Math.max(0.15, drift + (Math.random() - 0.5) * 0.03));
      return Math.random() * (drift + (now < burstUntil ? burstAmp : 0));
    }),
  ),
);

export const ShadowStore = signalStore(
  { providedIn: 'root' },
  withState({ active: false, simulated: false, level: 0, history: [] as number[], triggers: 0 }),
  withMethods((store, http = inject(HttpClient), quakes = inject(QuakeStore)) => {
    let sub: Subscription | undefined;
    return {
      async start() {
        if (store.active()) return;
        const real = typeof DeviceMotionEvent !== 'undefined' && (await allowMotion());
        const fallback$ = defer(() => {
          patchState(store, { simulated: true });
          return demoSignal$;
        });
        const motion$ = fromEvent<DeviceMotionEvent>(window, 'devicemotion').pipe(
          map((e) => e.acceleration),
          filter((a): a is DeviceMotionEventAcceleration => !!a && a.x != null),
          map((a) => Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0)),
          timeout({ first: 1500, with: () => fallback$ }),
        );
        const level$ = (real ? motion$ : fallback$).pipe(noiseLevel(), share());
        patchState(store, { active: true, simulated: false, level: 0, history: [] });
        sub = level$.subscribe((level) => patchState(store, (s) => ({ level, history: [...s.history.slice(-(HISTORY - 1)), level] })));
        sub.add(
          level$
            .pipe(
              shakeTrigger(),
              exhaustMap((level) => {
                patchState(store, (s) => ({ triggers: s.triggers + 1 }));
                const pos = quakes.user();
                return pos && !store.simulated() ? http.post('/api/v1/shadow_signals', { level, ...pos }).pipe(catchError(() => EMPTY)) : EMPTY;
              }),
            )
            .subscribe(),
        );
      },
      shake() {
        burstUntil = performance.now() + 2200;
        burstAmp = 3.2;
      },
      stop() {
        sub?.unsubscribe();
        patchState(store, { active: false, simulated: false, level: 0, history: [] });
      },
    };
  }),
);
