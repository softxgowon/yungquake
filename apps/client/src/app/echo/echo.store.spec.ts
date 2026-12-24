import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { EchoStore, MAX_DELAY_S, echoParams } from './echo.store';

describe('echoParams', () => {
  it('с расстоянием звук запаздывает, глохнет и становится тише', () => {
    const near = echoParams(2);
    const far = echoParams(300);
    expect(far.delay).toBeGreaterThan(near.delay);
    expect(far.cutoff).toBeLessThan(near.cutoff);
    expect(far.gain).toBeLessThan(near.gain);
    expect(far.rate).toBeLessThan(near.rate);
  });

  it('ограничивает задержку сверху', () => {
    expect(echoParams(10_000).delay).toBe(MAX_DELAY_S);
  });
});

describe('EchoStore', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  it('сортирует шкалу по расстоянию', () => {
    const store = TestBed.inject(EchoStore);
    store.load(7);
    http.expectOne('/api/v1/seismic_events/7/felt_reports').flush([
      { id: 1, intensity: 2, distance_km: 40, media_url: null, media_type: null },
      { id: 2, intensity: 4, distance_km: 5, media_url: null, media_type: null },
    ]);
    expect(store.timeline().map((r) => r.id)).toEqual([2, 1]);
  });
});
