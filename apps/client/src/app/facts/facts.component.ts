import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BIGGEST, SECTIONS } from './facts.data';

@Component({
  selector: 'yq-facts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [RouterLink],
  template: `
    <div class="mx-auto flex max-w-5xl flex-col gap-6 p-4 pb-10">
      <h1 class="text-3xl font-semibold">Землетрясения: факты и последствия</h1>
      <p>Короткий справочник по тому, как возникают землетрясения, как их измеряют и чем они опасны. Как это выглядит под землёй, смотрите в разделе <a routerLink="/crust" class="underline">«Земная кора 3D»</a>, а статистику по любому региону мира в <a routerLink="/archive" class="underline">архиве за 80 лет</a>.</p>
      @for (s of sections; track s.title) {
        <section class="plate p-5">
          <h2 class="mb-3 text-xl font-semibold">{{ s.title }}</h2>
          <ul class="flex list-disc flex-col gap-2 pl-5">
            @for (item of s.items; track item) { <li>{{ item }}</li> }
          </ul>
        </section>
      }
      <section class="plate p-5">
        <h2 class="mb-3 text-xl font-semibold">Крупнейшие и самые смертоносные</h2>
        <p class="mb-3 text-sm opacity-80">Числа погибших для старых событий приблизительные, источники расходятся.</p>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead><tr class="opacity-70"><th class="p-2">Год</th><th class="p-2">Место</th><th class="p-2">Mw</th><th class="p-2">Что произошло</th></tr></thead>
            <tbody>
              @for (q of biggest; track q.year + q.place) {
                <tr class="align-top"><td class="p-2">{{ q.year }}</td><td class="p-2 font-semibold">{{ q.place }}</td><td class="p-2">{{ q.mag }}</td><td class="p-2">{{ q.note }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class FactsComponent {
  protected readonly sections = SECTIONS;
  protected readonly biggest = BIGGEST;
}
