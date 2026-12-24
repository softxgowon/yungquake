import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { navigationError } from './app.config';
import { CatalogStore } from './catalog/catalog.store';
import { Place } from './catalog/geocode.service';
import { PlaceSearchComponent } from './catalog/place-search.component';
import { PetSentinelStore } from './pet-sentinel/pet-sentinel.store';
import { LocationStore } from './location/location.store';
import { TensionTheme } from './quake/tension-theme.service';
import { CableService } from './realtime/cable.service';

@Component({
  selector: 'yq-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, PlaceSearchComponent],
  template: `
    <div class="flex h-screen flex-col">
      <header class="plate relative z-30 m-3 flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2">
        <a routerLink="/" class="flex items-center gap-3">
          <img src="logo.svg" alt="" class="h-9 w-9" />
          <span class="text-xl font-semibold tracking-wide">YungQuake</span>
        </a>
        <nav class="flex flex-wrap gap-2">
          @for (l of links; track l.path) {
            <a [routerLink]="l.path" routerLinkActive="bg-mauve text-cherry" [routerLinkActiveOptions]="{ exact: l.path === '/' }"
              class="rounded-xl px-4 py-2 transition-colors hover:bg-mauve/40">{{ l.label }}</a>
          }
        </nav>
        <yq-place-search class="ml-auto min-w-[260px] flex-1 sm:max-w-md" (picked)="onPlace($event)" />
      </header>
      @if (navError(); as e) {
        <p class="plate mx-3 mb-3 p-3 text-sm">Не удалось открыть страницу: {{ e }}</p>
      }
      <main class="min-h-0 flex-1 overflow-y-auto"><router-outlet /></main>
    </div>
  `,
})
export class AppComponent {
  private readonly catalog = inject(CatalogStore);
  private readonly router = inject(Router);
  protected readonly navError = navigationError;
  protected readonly links = [
    { path: '/', label: 'Карта' },
    { path: '/archive', label: 'Архив за 80 лет' },
    { path: '/replay', label: 'Проигрыватель' },
    { path: '/crust', label: 'Земная кора 3D' },
    { path: '/facts', label: 'Факты и последствия' },
  ];

  constructor() {
    inject(PetSentinelStore).load();
    this.catalog.loadRecent();
    inject(TensionTheme);
    inject(CableService).connect();
    inject(LocationStore).restore();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => navigationError.set(null));
  }

  protected onPlace(place: Place) {
    this.catalog.applyPlace(place);
    this.router.navigateByUrl('/archive');
  }
}
