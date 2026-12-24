import { Injectable, effect, inject } from '@angular/core';
import { QuakeStore } from './quake.store';

@Injectable({ providedIn: 'root' })
export class TensionTheme {
  private readonly store = inject(QuakeStore);

  private readonly sync = effect(() => document.documentElement.style.setProperty('--tension', String(this.store.tension())));
}
