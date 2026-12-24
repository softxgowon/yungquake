import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { QuakeStore } from '../quake/quake.store';
import { EchoPlayer } from './echo-player.service';
import { BUILDINGS } from '../resilience/resilience.store';
import { EchoStore, MAX_DELAY_S } from './echo.store';

@Component({
  selector: 'yq-echo-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatButtonToggleModule],
  template: `
    @if (quakes.current(); as quake) {
      <section class="plate flex w-full flex-col gap-4 p-4">
        <h2 class="text-lg font-semibold">Я почувствовал</h2>
        <mat-button-toggle-group hideSingleSelectionIndicator [value]="intensity()" (change)="intensity.set($event.value)" aria-label="сила тряски">
          @for (n of [1, 2, 3, 4, 5]; track n) { <mat-button-toggle [value]="n">{{ n }}</mat-button-toggle> }
        </mat-button-toggle-group>
        <mat-button-toggle-group [value]="building()" (change)="building.set($event.value)" aria-label="тип дома">
          @for (b of buildings; track b.value) { <mat-button-toggle [value]="b.value">{{ b.label }}</mat-button-toggle> }
        </mat-button-toggle-group>
        <label class="cursor-pointer">
          <span class="plate block px-4 py-2 text-center">Прикрепить аудио или видео</span>
          <input type="file" accept="audio/*,video/*" capture class="sr-only" (change)="send(quake.id, $event)" />
        </label>

        <div class="relative h-14" role="group" aria-label="шкала прихода волны">
          <div class="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-mauve"></div>
          @for (r of echo.timeline(); track r.id) {
            <button class="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-parchment" [disabled]="!r.media_url"
              [style.left.%]="(r.arrival / maxDelay) * 100" [style.width.px]="10 + r.intensity * 4" [style.height.px]="10 + r.intensity * 4"
              [attr.aria-label]="'прослушать отметку в ' + r.distance_km + ' км от эпицентра'" (click)="player.play(r)"></button>
          }
        </div>
      </section>
    }
  `,
})
export class EchoPanelComponent {
  protected readonly quakes = inject(QuakeStore);
  protected readonly echo = inject(EchoStore);
  protected readonly player = inject(EchoPlayer);
  protected readonly intensity = signal(3);
  protected readonly building = signal('apartment_complex');
  protected readonly buildings = BUILDINGS;
  protected readonly maxDelay = MAX_DELAY_S;

  constructor() {
    effect(() => { const q = this.quakes.current(); if (q) this.echo.load(Number(q.id)); });
  }

  send(eventId: string, e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    const pos = this.quakes.user();
    if (!file || !pos) return;
    const form = new FormData();
    form.set('intensity', String(this.intensity()));
    form.set('building_type', this.building());
    form.set('lat', String(pos.lat));
    form.set('lng', String(pos.lng));
    form.set('media', file);
    this.echo.submit({ eventId: Number(eventId), form });
  }
}
