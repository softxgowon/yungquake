import { Injectable } from '@angular/core';
import { Quake } from './quake.store';

@Injectable({ providedIn: 'root' })
export class Notifier {
  vibrate() { navigator.vibrate?.([200, 100, 200]); }

  push(q: Quake) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(`Толчок магнитудой ${q.mag}`);
  }
}
