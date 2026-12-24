import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogStore } from './catalog.store';

@Component({
  selector: 'yq-live-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink],
  template: `
    <section class="plate flex flex-col gap-3 p-4">
      <h2 class="text-lg font-semibold">Сейчас на Земле</h2>
      @if (catalog.recentError()) {
        <p class="text-sm">Не удалось загрузить данные USGS. Проверьте интернет.</p>
      } @else if (!catalog.recent().length) {
        <p class="text-sm">Загружаю данные USGS…</p>
      } @else {
        <p class="text-sm">За сутки: {{ catalog.stats().day }}. За неделю: {{ catalog.recent().length }} (от M2.5), сильнейший M{{ catalog.stats().max.toFixed(1) }}.</p>
        <ul class="flex flex-col gap-1">
          @for (q of catalog.latest(); track q.id) {
            <li>
              <button class="w-full rounded-lg px-2 py-1 text-left text-sm hover:bg-mauve/30" (click)="catalog.pulseNow(q)">
                <b class="mr-1 rounded-md bg-mauve px-1.5 py-0.5 text-parchment">M{{ q.mag.toFixed(1) }}</b> {{ q.place }}
                <span class="opacity-70">{{ q.at | date: 'dd.MM HH:mm' }}</span>
              </button>
            </li>
          }
        </ul>
        <a routerLink="/archive" class="text-sm text-parchment underline">Архив за 80 лет</a>
      }
    </section>
  `,
})
export class LivePanelComponent {
  protected readonly catalog = inject(CatalogStore);
}
