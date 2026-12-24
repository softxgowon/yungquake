import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { LocationStore } from '../location/location.store';
import { QuakeStore } from '../quake/quake.store';
import { ANIMALS, Animal, PetSentinelStore } from './pet-sentinel.store';

const LABELS: Record<Animal, string> = { dog: 'Собака', cat: 'Кошка', bird: 'Птица', horse: 'Лошадь', rodent: 'Грызун', fish: 'Рыбки' };

@Component({
  selector: 'yq-pet-report-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatButtonToggleModule],
  template: `
    <div class="plate flex max-w-xl flex-col gap-3 p-4">
      <mat-button-toggle-group hideSingleSelectionIndicator [value]="animal()" (change)="animal.set($event.value)" aria-label="выберите животное">
        @for (a of animals; track a) { <mat-button-toggle [value]="a">{{ labels[a] }}</mat-button-toggle> }
      </mat-button-toggle-group>
      <button mat-flat-button [disabled]="pets.sending() || loc.status() === 'asking'" (click)="send()">Мой питомец ведет себя странно</button>

      @if (loc.picking()) {
        <p class="text-sm">Нажмите на карту, чтобы указать, где вы находитесь.</p>
        <button mat-flat-button (click)="loc.stopPicking()">Отмена</button>
      } @else if (loc.status() === 'asking') {
        <p class="text-sm">Ждём ответ браузера на запрос геопозиции. Если окно с запросом не появилось, посмотрите на значок слева от адреса или укажите точку на карте.</p>
      } @else if (loc.status() === 'denied') {
        <p class="text-sm">Доступ к геопозиции запрещён для этого сайта. Разрешите его (значок слева от адреса) или укажите точку на карте.</p>
        <button mat-flat-button (click)="loc.startPicking()">Указать на карте</button>
      } @else if (loc.status() !== 'idle') {
        <p class="text-sm">Браузер не смог определить местоположение. Укажите точку на карте вручную.</p>
        <button mat-flat-button (click)="loc.startPicking()">Указать на карте</button>
      } @else if (!user()) {
        <p class="text-sm">Нажмите кнопку: браузер спросит разрешение на геопозицию. Можно также <a class="cursor-pointer underline" (click)="loc.startPicking()">указать точку на карте</a>.</p>
      } @else if (pets.status() === 'sent') {
        <p class="text-sm">Спасибо, отчёт отправлен. Слой тревоги появится на карте, когда в этом районе за сутки наберётся три отчёта.</p>
      } @else if (pets.status() === 'error') {
        <p class="text-sm">Не удалось отправить отчёт. Проверьте, что сервер запущен.</p>
      } @else {
        <p class="text-sm">Ваше местоположение {{ loc.manual() ? 'указано вручную' : 'определено' }}, оно отмечено на карте. <a class="cursor-pointer underline" (click)="loc.startPicking()">Изменить</a></p>
      }
    </div>
  `,
})
export class PetReportButtonComponent {
  protected readonly pets = inject(PetSentinelStore);
  protected readonly loc = inject(LocationStore);
  protected readonly user = inject(QuakeStore).user;
  protected readonly animals = ANIMALS;
  protected readonly labels = LABELS;
  protected readonly animal = signal<Animal>('dog');

  protected send() {
    if (this.user()) this.sendNow();
    else this.loc.request(() => this.sendNow());
  }

  private sendNow() {
    const pos = this.user();
    if (pos) this.pets.report({ animal: this.animal(), ...pos });
  }
}
