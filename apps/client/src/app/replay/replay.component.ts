import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { Place } from '../catalog/geocode.service';
import { PlaceSearchComponent } from '../catalog/place-search.component';
import { placeFilter } from '../catalog/place-filter';
import { MIN_YEAR } from '../catalog/catalog.store';
import { View } from '../geo/geo';
import { MapComponent, MapQuake, MapWaves } from '../map/map.component';
import { ReplayEvent, ReplayStore, SPEEDS } from './replay.store';

const P_KM_S = 6.5;
const S_KM_S = 3.7;

@Component({
  selector: 'yq-replay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  imports: [DatePipe, MatButtonModule, MatButtonToggleModule, MapComponent, PlaceSearchComponent],
  template: `
    <div class="grid gap-4 p-4 lg:h-full lg:grid-cols-[340px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <aside class="plate flex min-h-0 flex-col gap-3 p-4">
        <h1 class="text-xl font-semibold">Проигрыватель</h1>
        <p class="text-sm opacity-80">Выберите землетрясение и нажмите «Играть»: сейсмические волны разойдутся от эпицентра в ускоренном времени.</p>

        <section class="flex flex-col gap-2 rounded-xl bg-mauve/15 p-3">
          <h2 class="text-base font-semibold">Добавить землетрясение</h2>
          <p class="text-xs opacity-80">Любое событие каталога USGS с 1946 года: задайте место, годы и магнитуду.</p>
          <yq-place-search placeholder="Место (необязательно)" (picked)="onPlace($event)" />
          @if (place(); as p) { <p class="text-xs opacity-80">Район: {{ p.name }}</p> }
          <div class="flex gap-2">
            <label class="flex flex-1 flex-col gap-1 text-xs">С года
              <input type="number" class="plate w-full bg-cherry px-2 py-1" [min]="minYear" [max]="thisYear" [value]="fromYear()" (change)="fromYear.set(+$any($event.target).value)" />
            </label>
            <label class="flex flex-1 flex-col gap-1 text-xs">По год
              <input type="number" class="plate w-full bg-cherry px-2 py-1" [min]="minYear" [max]="thisYear" [value]="toYear()" (change)="toYear.set(+$any($event.target).value)" />
            </label>
          </div>
          <label class="flex flex-col gap-1 text-xs">Магнитуда от M{{ minMag() }}
            <input type="range" min="2.5" max="9" step="0.5" [value]="minMag()" (input)="minMag.set(+$any($event.target).value)" />
          </label>
          <button mat-flat-button [disabled]="store.candidatesLoading()" (click)="find()">{{ store.candidatesLoading() ? 'Ищу…' : 'Найти' }}</button>
          @if (store.candidatesError()) { <p class="text-xs">Не удалось загрузить каталог USGS. Проверьте интернет.</p> }
          @if (found()) {
            @if (store.candidates().length) {
              <p class="text-xs opacity-80">Найдено {{ store.candidatesTotal() }}, показаны {{ store.candidates().length }} сильнейших. Нажмите на событие, чтобы добавить его.</p>
              <ul class="flex max-h-56 flex-col gap-1 overflow-y-auto">
                @for (q of store.candidates(); track q.id) {
                  <li>
                    <button class="w-full rounded-lg bg-mauve/20 px-2 py-1 text-left text-sm hover:bg-mauve/45" (click)="store.addQuake(q)">
                      <b>M{{ q.mag.toFixed(1) }}</b> · {{ q.at | date: 'dd.MM.yyyy' : 'UTC' }}
                      <span class="block text-xs opacity-80">{{ q.place }}</span>
                    </button>
                  </li>
                }
              </ul>
            } @else if (!store.candidatesLoading()) {
              <p class="text-xs">Ничего не найдено. Снизьте магнитуду или расширьте годы.</p>
            }
          }
        </section>

        <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          @for (e of store.events(); track e.id) {
            <button class="rounded-xl bg-mauve/20 px-3 py-2 text-left hover:bg-mauve/45" [class.selected-row]="isSelected(e)" (click)="store.select(e.id)">
              <b>M{{ e.mag.toFixed(1) }}</b> · {{ e.occurred_at | date: 'dd.MM.yyyy' : 'UTC' }}
              <span class="block text-sm opacity-80">{{ e.title ?? 'Событие из базы приложения' }}</span>
            </button>
          } @empty {
            <p class="text-sm">Нет событий для воспроизведения. Добавьте землетрясение выше.</p>
          }
        </div>
      </aside>

      <section class="flex min-h-0 flex-col gap-3">
        <div class="plate h-[55vh] min-h-[360px] overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
          <yq-map [quakes]="quakes()" [view]="view()" [waves]="waves()" [marks]="store.visibleFelt()" />
        </div>
        <div class="plate flex flex-col gap-3 p-4">
          @if (store.data()) {
            <div class="flex flex-wrap items-center gap-3">
              <button mat-flat-button (click)="store.playing() ? store.pause() : store.play()">{{ store.playing() ? 'Пауза' : 'Играть' }}</button>
              <mat-button-toggle-group hideSingleSelectionIndicator [value]="store.speed()" (change)="store.setSpeed($event.value)" aria-label="скорость воспроизведения">
                @for (s of speeds; track s) { <mat-button-toggle [value]="s">{{ s }}x</mat-button-toggle> }
              </mat-button-toggle-group>
              <span class="text-sm">Время от толчка: {{ clockLabel() }}</span>
            </div>
            <input type="range" min="0" [max]="store.duration()" [value]="store.clock()" (input)="store.seek(+$any($event.target).value)" aria-label="время воспроизведения" />
            <p class="text-sm">
              @if (waves(); as w) {
                Волна P (светлая) прошла около {{ w.pKm.toFixed(0) }} км, волна S (оранжевая) около {{ w.sKm.toFixed(0) }} км.
              } @else {
                Волны появятся, когда вы запустите воспроизведение.
              }
              @if (store.data()!.felt.length) { Отметок «я почувствовал»: {{ store.visibleFelt().length }} из {{ store.data()!.felt.length }}. }
            </p>
          } @else {
            <p class="text-sm">Выберите землетрясение слева.</p>
          }
        </div>
      </section>
    </div>
  `,
})
export class ReplayComponent implements OnDestroy {
  protected readonly store = inject(ReplayStore);
  protected readonly speeds = SPEEDS;
  protected readonly minYear = MIN_YEAR;
  protected readonly thisYear = new Date().getFullYear();
  protected readonly fromYear = signal(MIN_YEAR);
  protected readonly toYear = signal(new Date().getFullYear());
  protected readonly minMag = signal(7);
  protected readonly place = signal<Place | null>(null);
  protected readonly found = signal(false);

  protected readonly quakes = computed<MapQuake[]>(() => {
    const e = this.store.data()?.event;
    return e ? [{ id: String(e.id), mag: e.mag, lat: e.lat, lng: e.lng, depth: 10 }] : [];
  });

  protected readonly view = computed<View | null>(() => {
    const e = this.store.data()?.event;
    if (!e) return null;
    const km = Math.min(6000, Math.max(300, this.store.duration() * P_KM_S * 1.05));
    const dLat = km / 111;
    const dLng = Math.min(180, dLat / Math.max(0.2, Math.cos((e.lat * Math.PI) / 180)));
    return { minLat: Math.max(-85, e.lat - dLat), maxLat: Math.min(85, e.lat + dLat), minLng: e.lng - dLng, maxLng: e.lng + dLng };
  });

  protected readonly waves = computed<MapWaves | null>(() => {
    const e = this.store.data()?.event;
    const c = this.store.clock();
    return e && c > 0 ? { lat: e.lat, lng: e.lng, pKm: c * P_KM_S, sKm: c * S_KM_S } : null;
  });

  protected readonly clockLabel = computed(() => {
    const c = Math.floor(this.store.clock());
    return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`;
  });

  constructor() {
    this.store.loadEvents();
  }

  ngOnDestroy() {
    this.store.pause();
  }

  protected onPlace(p: Place) {
    this.place.set(p);
    this.minMag.set(placeFilter(p).minMag);
  }

  protected find() {
    const p = this.place();
    const pf = p ? placeFilter(p) : null;
    this.found.set(true);
    this.store.findCandidates({ region: p ? 'place' : 'world', view: pf?.view ?? null, center: pf?.center ?? null, fromYear: this.fromYear(), toYear: this.toYear(), minMag: this.minMag() });
  }

  protected isSelected(e: ReplayEvent) {
    return this.store.data()?.event.id === e.id;
  }
}
