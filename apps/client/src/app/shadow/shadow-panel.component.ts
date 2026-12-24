import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ShadowStore } from './shadow.store';

const MAX_LEVEL = 3;
const W = 240;
const H = 60;

@Component({
  selector: 'yq-shadow-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule],
  template: `
    <section class="plate flex w-full flex-col gap-3 p-4">
      <h2 class="text-lg font-semibold">Шум города</h2>
      <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" class="h-16 w-full rounded shadow-inset" role="img" aria-label="график вибраций телефона">
        <line x1="0" [attr.x2]="w" [attr.y1]="threshold" [attr.y2]="threshold" stroke="#68525c" stroke-dasharray="4 4" />
        <polyline [attr.points]="points()" fill="none" [attr.stroke]="store.level() >= 1.5 ? '#ff5a1f' : '#c4bfac'" stroke-width="2" stroke-linejoin="round" />
      </svg>
      <button mat-flat-button (click)="store.active() ? store.stop() : store.start()">
        {{ store.active() ? 'Остановить сейсмограф' : 'Включить сейсмограф' }}
      </button>
      @if (store.active()) {
        <p class="text-sm"><b>{{ status() }}</b>, уровень {{ store.level().toFixed(2) }} м/с²</p>
        @if (store.simulated()) {
          <p class="text-sm">Датчик движения не найден: на компьютере акселерометра обычно нет, поэтому показан демо-сигнал. На сервер он не отправляется.</p>
          <button mat-flat-button (click)="store.shake()">Имитировать толчок</button>
        } @else {
          <p class="text-sm">Срабатываний: {{ store.triggers() }}. Положите телефон на ровную поверхность.</p>
        }
      }
      <details class="text-sm">
        <summary class="cursor-pointer">Как это работает</summary>
        <p class="mt-2 opacity-90">Телефон измеряет вибрации акселерометром. Каждые 0,2 секунды считается среднее значение, и график показывает его сглаженную величину. Когда линия поднимается выше пунктира (1,5 м/с²), устройство отправляет сигнал на сервер, не чаще раза в 10 секунд. Если в одной области за минуту сработают пять и больше телефонов, сервер отметит возможный толчок.</p>
      </details>
    </section>
  `,
})
export class ShadowPanelComponent {
  protected readonly store = inject(ShadowStore);
  protected readonly w = W;
  protected readonly h = H;
  protected readonly threshold = H - Math.min(1, 1.5 / MAX_LEVEL) * (H - 4) - 2;
  protected readonly status = computed(() => {
    const l = this.store.level();
    return l >= 1.5 ? 'Возможный толчок' : l >= 0.5 ? 'Вибрация' : 'Спокойно';
  });
  protected readonly points = computed(() =>
    this.store.history().map((v, i, a) => `${(i / Math.max(1, a.length - 1)) * W},${H - Math.min(1, v / MAX_LEVEL) * (H - 4) - 2}`).join(' '),
  );
}
