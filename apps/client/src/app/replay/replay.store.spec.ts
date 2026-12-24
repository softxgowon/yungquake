import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReplayStore } from './replay.store';

describe('ReplayStore', () => {
  let store: InstanceType<typeof ReplayStore>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(ReplayStore);
    store.select(5);
    TestBed.inject(HttpTestingController).expectOne('/api/v1/seismic_events/5/replay').flush({
      event: { id: 5, mag: 7.1, lat: 0, lng: 0, occurred_at: '2026-01-01T00:00:00Z' },
      felt: [
        { lat: 1, lng: 1, intensity: 4, offset_s: 10 },
        { lat: 2, lng: 2, intensity: 3, offset_s: 120 },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('длительность равна последней отметке плюс запас', () => {
    expect(store.duration()).toBe(130);
  });

  it('показывает только отметки, которые уже наступили по часам', () => {
    store.seek(60);
    expect(store.visibleFelt().map((f) => f.offset_s)).toEqual([10]);
  });

  it('двигает часы в ускоренном режиме и встает на паузу', () => {
    vi.useFakeTimers();
    try {
      store.play();
      vi.advanceTimersByTime(1000);
      expect(store.clock()).toBe(60);
      store.pause();
      expect(store.playing()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('добавляет землетрясение из архива в начало списка и выбирает его', () => {
    store.addQuake({ id: 'us1', mag: 7.2, place: 'Тест', lat: 1, lng: 2, depth: 10, at: 0, tsunami: false, felt: null, alert: null, mmi: null, url: '' });
    expect(store.events()[0].id).toBe('us1');
    expect(store.data()?.event.id).toBe('us1');
    expect(store.duration()).toBe(1200);
  });
});
