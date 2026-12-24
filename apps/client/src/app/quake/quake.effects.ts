import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { concatMap, tap, withLatestFrom } from 'rxjs';
import { Notifier } from './notifier.service';
import { quakeReceived, selectAlertsEnabled } from './quake.state';
import { QuakeStore } from './quake.store';

@Injectable()
export class QuakeEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly notifier = inject(Notifier);
  private readonly quakes = inject(QuakeStore);

  readonly alert$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(quakeReceived),
        withLatestFrom(this.store.select(selectAlertsEnabled)),
        concatMap(([{ quake }, enabled]) => {
          if (enabled) { this.notifier.vibrate(); this.notifier.push(quake); }
          return [quake];
        }),
        tap((quake) => this.quakes.ingest(quake)),
      ),
    { dispatch: false },
  );
}
