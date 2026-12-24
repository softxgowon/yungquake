import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { View } from '../geo/geo';
import { ReplayStore } from '../replay/replay.store';
import { UsgsQuake } from './usgs.service';
import { MapComponent } from '../map/map.component';
import { CatalogStore, MIN_YEAR, REGIONS } from './catalog.store';
import { PlaceSearchComponent } from './place-search.component';

const ALERTS: Record<string, string> = {
  green: 'зелёный: потери и ущерб маловероятны',
  yellow: 'жёлтый: возможны локальные потери и ущерб',
  orange: 'оранжевый: вероятны значительные потери и ущерб',
  red: 'красный: вероятны крупные потери и ущерб, нужна международная помощь',
};

@Component({
  selector: 'yq-archive',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [MatButtonModule, MapComponent, PlaceSearchComponent, DatePipe],
  template: `
    <div class="grid gap-4 p-4 xl:grid-cols-[340px_1fr]">
      <aside class="plate flex flex-col gap-4 self-start p-4">
        <h1 class="text-xl font-semibold">Архив землетрясений</h1>

        <div class="flex flex-col gap-2">
          <span class="text-sm">Найти место: город, регион или страна</span>
          <yq-place-search placeholder="Например: Спитак, Камчатка, Чили" (picked)="catalog.applyPlace($event)" />
        </div>
        @if (catalog.placeLabel(); as label) { <p class="rounded-lg bg-mauve/30 p-2 text-sm">Показан район: {{ label }}</p> }
        @if (f().center; as c) {
          <label class="flex flex-col gap-1 text-sm">Радиус вокруг точки
            <select class="plate bg-cherry px-3 py-2" (change)="catalog.setRadius(+$any($event.target).value)">
              @for (r of radii; track r) { <option [value]="r" [selected]="r === c.radiusKm">{{ r }} км</option> }
            </select>
          </label>
        }

        <label class="flex flex-col gap-1 text-sm">
          Готовый регион
          <select class="plate bg-cherry px-3 py-2" (change)="catalog.setRegion($any($event.target).value)">
            @for (r of regions; track r.id) { <option [value]="r.id" [selected]="r.id === f().region">{{ r.name }}</option> }
            @if (f().region === 'custom') { <option value="custom" selected>Область на карте</option> }
            @if (f().region === 'place') { <option value="place" selected>Найденное место</option> }
          </select>
        </label>
        <div class="flex gap-3">
          <label class="flex flex-1 flex-col gap-1 text-sm">С года
            <input type="number" class="plate w-full bg-cherry px-3 py-2" [min]="minYear" [max]="thisYear" [value]="f().fromYear" (change)="catalog.setFilter({ fromYear: +$any($event.target).value })" />
          </label>
          <label class="flex flex-1 flex-col gap-1 text-sm">По год
            <input type="number" class="plate w-full bg-cherry px-3 py-2" [min]="minYear" [max]="thisYear" [value]="f().toYear" (change)="catalog.setFilter({ toYear: +$any($event.target).value })" />
          </label>
        </div>
        <label class="flex flex-col gap-1 text-sm">
          Минимальная магнитуда: M{{ f().minMag }}
          <input type="range" min="2.5" max="9" step="0.5" [value]="f().minMag" (input)="catalog.setFilter({ minMag: +$any($event.target).value })" />
        </label>
        <button mat-flat-button [disabled]="catalog.searching()" (click)="catalog.search()">{{ catalog.searching() ? 'Загрузка…' : 'Показать' }}</button>
        <p class="text-sm opacity-80">Каталог USGS охватывает весь мир с 1946 года, но до 1970-х в нём надёжно только сильные события (примерно от M6 и выше).</p>
        <ul class="flex flex-col gap-1 text-sm">
          <li><span class="mr-2 inline-block h-3 w-3 rounded-full" style="background:#ff5a1f"></span>очаг мельче 70 км</li>
          <li><span class="mr-2 inline-block h-3 w-3 rounded-full" style="background:#c4bfac"></span>70–300 км</li>
          <li><span class="mr-2 inline-block h-3 w-3 rounded-full" style="background:#9a7a8a"></span>глубже 300 км</li>
        </ul>
      </aside>

      <div class="flex min-w-0 flex-col gap-4">
        <div class="plate h-[60vh] min-h-[420px] overflow-hidden">
          <yq-map [quakes]="catalog.results()" [view]="view()" [focus]="f().center" [selectedId]="catalog.selected()?.id ?? null" (boxSelected)="onBox($event)" (quakePicked)="onPick($event)" />
        </div>
        <p class="text-sm opacity-80">Колесо мыши и кнопки +/− меняют масштаб. Чтобы найти события в области, выделите её мышью, удерживая Shift.</p>

        @if (catalog.searchError()) {
          <p class="plate p-4">Не удалось загрузить каталог USGS. Проверьте интернет и попробуйте ещё раз.</p>
        } @else if (catalog.searched()) {
          <section class="plate flex flex-col gap-3 p-4">
            <h2 class="text-lg font-semibold">Найдено: {{ catalog.total() }}</h2>
            @if (catalog.total() === 0) {
              <p class="text-sm">Землетрясений с такими параметрами не найдено. Снизьте порог магнитуды или расширьте период.</p>
            } @else {
              @if (strongest(); as s) {
                <p class="text-sm">Сильнейшее: M{{ s.mag.toFixed(1) }}, {{ s.at | date: 'dd.MM.yyyy' : 'UTC' }}, {{ s.place }}.</p>
              }
              @if (catalog.total() > catalog.results().length) {
                <p class="text-sm opacity-80">На карте показаны {{ catalog.results().length }} самых сильных. Сузьте регион или поднимите порог магнитуды, чтобы увидеть остальные.</p>
              }
              <div class="max-h-96 overflow-auto">
                <table class="w-full text-left text-sm">
                  <thead><tr class="bg-mauve/25"><th class="p-2">Дата (UTC)</th><th class="p-2">M</th><th class="p-2">Место</th><th class="p-2">Глубина</th></tr></thead>
                  <tbody>
                    @for (q of top(); track q.id) {
                      <tr class="cursor-pointer hover:bg-mauve/30" [class.selected-row]="q.id === catalog.selected()?.id" (click)="catalog.select(q)">
                        <td class="p-2">{{ q.at | date: 'dd.MM.yyyy HH:mm' : 'UTC' }}</td><td class="p-2 font-semibold">{{ q.mag.toFixed(1) }}</td>
                        <td class="p-2">{{ q.place }}</td><td class="p-2">{{ q.depth.toFixed(0) }} км</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </section>
        } @else {
          <p class="plate p-4">Найдите место или выберите регион и период, затем нажмите «Показать».</p>
        }

        @if (catalog.selected(); as q) {
          <section class="plate flex flex-col gap-2 p-4">
            <h2 class="text-lg font-semibold">M{{ q.mag.toFixed(1) }} · {{ q.place }}</h2>
            <p>{{ q.at | date: 'dd.MM.yyyy HH:mm:ss' : 'UTC' }} UTC · координаты {{ q.lat.toFixed(2) }}, {{ q.lng.toFixed(2) }} · глубина очага {{ q.depth.toFixed(1) }} км</p>
            @if (q.tsunami) { <p>Для события выпускалось предупреждение о цунами.</p> }
            @if (q.felt) { <p>Сообщений «я почувствовал» в USGS: {{ q.felt }}.</p> }
            @if (q.mmi) { <p>Максимальная расчётная интенсивность по шкале Меркалли: {{ q.mmi.toFixed(1) }}.</p> }
            @if (q.alert) { <p>Оценка USGS PAGER: {{ alerts[q.alert] }}.</p> }
            <div class="flex flex-wrap items-center gap-4">
              <button mat-flat-button (click)="toReplay(q)">Воспроизвести в проигрывателе</button>
              <a [href]="q.url" target="_blank" rel="noopener" class="underline">Страница события на USGS</a>
            </div>
          </section>
        }
      </div>
    </div>
  `,
})
export class ArchiveComponent {
  protected readonly catalog = inject(CatalogStore);
  private readonly replay = inject(ReplayStore);
  private readonly router = inject(Router);
  protected readonly regions = REGIONS;
  protected readonly alerts = ALERTS;
  protected readonly radii = [100, 300, 500, 1000];
  protected readonly minYear = MIN_YEAR;
  protected readonly thisYear = new Date().getFullYear();
  protected readonly f = this.catalog.filter;
  protected readonly view = this.catalog.mapView;
  protected readonly top = computed(() => this.catalog.results().slice(0, 100));
  protected readonly strongest = computed(() => this.catalog.results()[0] ?? null);

  constructor() {
    if (!this.catalog.searched()) this.catalog.search();
  }

  protected toReplay(q: UsgsQuake) {
    this.replay.addQuake(q);
    this.router.navigateByUrl('/replay');
  }

  protected onPick(id: string) {
    this.catalog.select(this.catalog.results().find((q) => q.id === id) ?? null);
  }

  protected onBox(view: View) {
    this.catalog.setBox(view);
    this.catalog.search();
  }
}
