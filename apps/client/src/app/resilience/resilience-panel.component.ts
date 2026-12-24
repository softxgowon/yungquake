import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { BUILDINGS, ResilienceStore } from './resilience.store';

@Component({
  selector: 'yq-resilience-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonToggleModule],
  template: `
    <section class="plate flex max-h-[60vh] w-full flex-col gap-3 overflow-y-auto p-4">
      <h2 class="text-lg font-semibold">Устойчивость районов</h2>
      <mat-button-toggle-group hideSingleSelectionIndicator [value]="store.filter()" (change)="store.setFilter($event.value)" aria-label="тип застройки">
        <mat-button-toggle [value]="null">Все</mat-button-toggle>
        @for (b of buildings; track b.value) { <mat-button-toggle [value]="b.value">{{ b.label }}</mat-button-toggle> }
      </mat-button-toggle-group>
      @for (c of store.ranking(); track $index) {
        <div class="flex flex-col gap-1">
          <div class="flex justify-between text-sm">
            <span>{{ label(c.building_type) }}, {{ c.lat.toFixed(2) }}, {{ c.lng.toFixed(2) }}</span>
            <span>{{ c.score }} ({{ c.samples }} отметок)</span>
          </div>
          <div class="h-2 rounded bg-cherry shadow-inset">
            <div class="h-2 rounded bg-mauve" [style.width.%]="c.score"></div>
          </div>
        </div>
      } @empty {
        <p class="text-sm">Пока мало данных: индекс считается, когда в районе набирается пять отметок с типом дома.</p>
      }
    </section>
  `,
})
export class ResiliencePanelComponent {
  protected readonly store = inject(ResilienceStore);
  protected readonly buildings = BUILDINGS;

  constructor() { this.store.load(); }

  protected label(type: string) { return BUILDINGS.find((b) => b.value === type)?.label ?? type; }
}
