import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { CrustScene, STAGE_START } from './crust-scene';

const STAGES = [
  { short: 'Напряжение', title: 'Накопление напряжения', text: 'Плиты по обе стороны разлома медленно движутся в противоположные стороны, но трение держит разлом «запертым». Горные породы упруго деформируются, как сжатая пружина, а дорога на поверхности постепенно изгибается. Так проходят десятки и сотни лет.' },
  { short: 'Разрыв', title: 'Разрыв и упругая отдача', text: 'Напряжение превысило прочность породы, и разлом за секунды проскальзывает на метры. Накопленная энергия высвобождается, блоки отскакивают назад, а часть смещения остаётся навсегда: дорога оказывается разорванной. Точка начала разрыва под землёй называется очагом (гипоцентром), точка над ним на поверхности эпицентром.' },
  { short: 'Волны', title: 'Сейсмические волны', text: 'От очага расходятся объёмные волны: быстрые продольные P (светлая сфера) и более медленные поперечные S (оранжевая сфера), которые несут основной удар. Дойдя до поверхности, они порождают поверхностные волны, заметные на сетке: именно они раскачивают здания сильнее всего.' },
  { short: 'Последствия', title: 'Последствия', text: 'Дома, оказавшиеся ближе всего к разлому, не выдерживают колебаний и обрушиваются. Дальше следуют афтершоки, оползни, разжижение грунта, пожары и разрыв коммуникаций. Если очаг под морем, смещение дна поднимает цунами.' },
];

const LAYERS = [
  { color: '#c4bfac', name: 'Земная кора: 5–10 км под океанами, 30–70 км под континентами' },
  { color: '#68525c', name: 'Верхняя мантия: вместе с корой образует литосферные плиты' },
  { color: '#3d1b26', name: 'Глубокая мантия: твёрдая, но течёт медленно, до 2900 км' },
  { color: '#ff5a1f', name: 'Разлом и очаг землетрясения' },
];

@Component({
  selector: 'yq-crust',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, RouterLink],
  host: { class: 'block h-full' },
  template: `
    <div class="grid h-full min-h-[560px] gap-4 p-4 lg:grid-cols-[1fr_400px]">
      <div #host class="plate relative min-h-[420px] overflow-hidden">
        @if (error()) { <p class="p-6">Не удалось запустить 3D: браузер не поддерживает WebGL.</p> }
      </div>
      <aside class="plate flex flex-col gap-4 overflow-y-auto p-4">
        <h1 class="text-xl font-semibold">Что происходит при землетрясении</h1>
        <div class="flex flex-wrap gap-2">
          @for (s of stages; track s.title; let i = $index) {
            <button mat-flat-button [class.opacity-60]="stage() !== i" (click)="go(i)">{{ i + 1 }}. {{ s.short }}</button>
          }
        </div>
        <div>
          <h2 class="font-semibold">{{ stages[stage()].title }}</h2>
          <p class="mt-1 text-sm">{{ stages[stage()].text }}</p>
        </div>
        <button mat-flat-button (click)="toggle()">{{ paused() ? 'Продолжить' : 'Пауза' }}</button>
        <p class="text-sm opacity-80">Вращайте модель мышью, колесо приближает. Схема условная: масштаб и скорости упрощены.</p>
        <ul class="flex flex-col gap-2 text-sm">
          @for (l of layers; track l.name) {
            <li class="flex items-start gap-2"><span class="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm" [style.background]="l.color"></span>{{ l.name }}</li>
          }
        </ul>
        <p class="text-sm">Ниже мантии лежит жидкое внешнее ядро (до глубины около 5150 км) и твёрдое внутреннее ядро радиусом около 1220 км. <a routerLink="/facts" class="underline">Подробные факты и последствия</a></p>
      </aside>
    </div>
  `,
})
export class CrustComponent implements OnDestroy {
  protected readonly stages = STAGES;
  protected readonly layers = LAYERS;
  protected readonly stage = signal(0);
  protected readonly paused = signal(false);
  protected readonly error = signal(false);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private scene?: CrustScene;

  constructor() {
    afterNextRender(() => {
      try {
        this.scene = new CrustScene(this.host().nativeElement);
        this.scene.onStage = (i) => this.stage.set(i);
      } catch {
        this.error.set(true);
      }
    });
  }

  ngOnDestroy() {
    this.scene?.dispose();
  }

  protected go(i: number) {
    this.scene?.seek(STAGE_START[i] + 0.01);
  }

  protected toggle() {
    if (!this.scene) return;
    this.scene.paused = !this.scene.paused;
    this.paused.set(this.scene.paused);
  }
}
