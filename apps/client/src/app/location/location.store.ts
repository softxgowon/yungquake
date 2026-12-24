import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { QuakeStore } from '../quake/quake.store';

export type LocationStatus = 'idle' | 'asking' | 'denied' | 'unavailable' | 'timeout' | 'unsupported';

export const LocationStore = signalStore(
  { providedIn: 'root' },
  withState({ status: 'idle' as LocationStatus, picking: false, manual: false }),
  withMethods((store, quakes = inject(QuakeStore)) => {
    const request = (onDone?: () => void) => {
      if (!navigator.geolocation) {
        patchState(store, { status: 'unsupported' });
        return;
      }
      patchState(store, { status: 'asking', picking: false });
      navigator.geolocation.getCurrentPosition(
        (p) => {
          quakes.setUser({ lat: p.coords.latitude, lng: p.coords.longitude });
          patchState(store, { status: 'idle', manual: false });
          onDone?.();
        },
        (e) => patchState(store, { status: e.code === e.PERMISSION_DENIED ? 'denied' : e.code === e.TIMEOUT ? 'timeout' : 'unavailable' }),
        { timeout: 10_000, maximumAge: 300_000 },
      );
    };
    return {
      request,
      async restore() {
        try {
          const permission = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
          if (permission?.state === 'granted') request();
        } catch {
          return;
        }
      },
      startPicking: () => patchState(store, { picking: true }),
      stopPicking: () => patchState(store, { picking: false }),
      pick(lat: number, lng: number) {
        quakes.setUser({ lat, lng });
        patchState(store, { picking: false, manual: true, status: 'idle' });
      },
    };
  }),
);
