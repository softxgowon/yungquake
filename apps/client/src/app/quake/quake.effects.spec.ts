import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { Observable } from 'rxjs';
import { TestScheduler } from 'rxjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Notifier } from './notifier.service';
import { QuakeEffects } from './quake.effects';
import { quakeReceived, selectAlertsEnabled } from './quake.state';
import { Quake, QuakeStore } from './quake.store';

const quake: Quake = { id: '1', mag: 6, lat: 0, lng: 0, at: 0 };

describe('QuakeEffects', () => {
  let actions$: Observable<unknown>;
  const notifier = { vibrate: vi.fn(), push: vi.fn() };
  const quakes = { ingest: vi.fn() };
  let store: MockStore;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        QuakeEffects,
        provideMockActions(() => actions$),
        provideMockStore({ selectors: [{ selector: selectAlertsEnabled, value: true }] }),
        { provide: Notifier, useValue: notifier },
        { provide: QuakeStore, useValue: quakes },
      ],
    });
    store = TestBed.inject(MockStore);
  });

  it('вибрация, пуш и обновление карты идут по порядку', () => {
    new TestScheduler((a, b) => expect(a).toEqual(b)).run(({ hot, expectObservable }) => {
      actions$ = hot('-a', { a: quakeReceived({ quake }) });
      expectObservable(TestBed.inject(QuakeEffects).alert$).toBe('-a', { a: quake });
    });
    const order = [notifier.vibrate, notifier.push, quakes.ingest].map((f) => f.mock.invocationCallOrder[0]);
    expect(order).toEqual([...order].sort((x, y) => x - y));
    expect(quakes.ingest).toHaveBeenCalledWith(quake);
  });

  it('при выключенных оповещениях обновляет только карту', () => {
    store.overrideSelector(selectAlertsEnabled, false);
    new TestScheduler((a, b) => expect(a).toEqual(b)).run(({ hot, expectObservable }) => {
      actions$ = hot('a', { a: quakeReceived({ quake }) });
      expectObservable(TestBed.inject(QuakeEffects).alert$).toBe('a', { a: quake });
    });
    expect(notifier.vibrate).not.toHaveBeenCalled();
    expect(quakes.ingest).toHaveBeenCalledWith(quake);
  });
});
