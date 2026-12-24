import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideZonelessChangeDetection, signal } from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideStore } from '@ngrx/store';
import { routes } from './app.routes';
import { QuakeEffects } from './quake/quake.effects';
import { settingsReducer } from './quake/quake.state';

export const navigationError = signal<string | null>(null);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withNavigationErrorHandler((e) => {
        console.error('Ошибка навигации', e.error);
        const message = String((e.error as Error)?.message ?? e.error);
        const staleBundle = /dynamically imported module|Loading chunk|Importing a module script failed/i.test(message);
        if (staleBundle && sessionStorage.getItem('yq-reloaded') !== e.url) {
          sessionStorage.setItem('yq-reloaded', e.url);
          window.location.assign(e.url);
          return;
        }
        navigationError.set(message);
      }),
    ),
    provideHttpClient(),
    provideAnimationsAsync(),
    provideStore({ settings: settingsReducer }),
    provideEffects(QuakeEffects),
  ],
};
