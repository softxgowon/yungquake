import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, distinctUntilChanged, filter, map, of, switchMap, tap } from 'rxjs';
import { GeocodeService, Place } from './geocode.service';

@Component({
  selector: 'yq-place-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    <input type="search" role="combobox" autocomplete="off" aria-label="Поиск места" [attr.aria-expanded]="showList()"
      [placeholder]="placeholder()" [value]="text()" class="plate w-full bg-cherry px-4 py-2 text-sm"
      (input)="onInput($any($event.target).value)" (keydown)="onKey($event)" (focus)="open.set(true)" (blur)="open.set(false)" />
    @if (showList()) {
      <ul role="listbox" class="plate absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-auto p-1 shadow-xl">
        @if (loading()) { <li class="p-2 text-sm opacity-70">Ищу…</li> }
        @for (p of items(); track p.name; let i = $index) {
          <li role="option" class="cursor-pointer rounded-lg px-3 py-2 text-sm hover:bg-mauve/40" [class.selected-row]="i === active()"
            [attr.aria-selected]="i === active()" (mousedown)="$event.preventDefault(); pick(p)">{{ p.name }}</li>
        }
        @if (empty()) { <li class="p-2 text-sm opacity-70">Ничего не найдено</li> }
      </ul>
    }
  `,
})
export class PlaceSearchComponent {
  readonly placeholder = input('Найти город, регион или страну');
  readonly picked = output<Place>();

  protected readonly text = signal('');
  protected readonly items = signal<Place[]>([]);
  protected readonly loading = signal(false);
  protected readonly empty = signal(false);
  protected readonly open = signal(false);
  protected readonly active = signal(-1);

  private readonly geocoder = inject(GeocodeService);
  private readonly input$ = new Subject<string>();

  constructor() {
    this.input$
      .pipe(
        map((q) => q.trim()),
        tap((q) => {
          if (q.length < 2) {
            this.items.set([]);
            this.loading.set(false);
            this.empty.set(false);
          }
        }),
        debounceTime(450),
        filter((q) => q.length >= 2),
        distinctUntilChanged(),
        tap(() => this.loading.set(true)),
        switchMap((q) => this.geocoder.find(q).pipe(catchError(() => of([] as Place[])))),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((items) => {
        this.items.set(items);
        this.empty.set(items.length === 0);
        this.loading.set(false);
        this.active.set(-1);
      });
  }

  protected showList() {
    return this.open() && (this.loading() || this.items().length > 0 || this.empty());
  }

  protected onInput(value: string) {
    this.text.set(value);
    this.open.set(true);
    this.input$.next(value);
  }

  protected onKey(e: KeyboardEvent) {
    const n = this.items().length;
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault();
      this.active.set((this.active() + 1) % n);
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault();
      this.active.set((this.active() - 1 + n) % n);
    } else if (e.key === 'Enter' && n) {
      e.preventDefault();
      this.pick(this.items()[Math.max(0, this.active())]);
    } else if (e.key === 'Escape') {
      this.open.set(false);
    }
  }

  protected pick(p: Place) {
    this.text.set(p.name);
    this.open.set(false);
    this.items.set([]);
    this.picked.emit(p);
  }
}
