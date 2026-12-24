import { Injectable, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { retry, timer } from 'rxjs';
import { webSocket } from 'rxjs/webSocket';
import { quakeReceived } from '../quake/quake.state';
import { Quake } from '../quake/quake.store';

@Injectable({ providedIn: 'root' })
export class CableService {
  private readonly store = inject(Store);

  connect() {
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/quakes`;
    webSocket<Quake>(url)
      .pipe(retry({ delay: () => timer(3000) }))
      .subscribe((quake) => this.store.dispatch(quakeReceived({ quake })));
  }
}
