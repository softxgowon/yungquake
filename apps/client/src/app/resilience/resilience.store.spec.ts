import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ResilienceStore } from './resilience.store';

describe('ResilienceStore', () => {
  let store: InstanceType<typeof ResilienceStore>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(ResilienceStore);
    store.load();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/resilience').flush([
      { lat: 1, lng: 1, building_type: 'stalin', samples: 9, score: 80 },
      { lat: 2, lng: 2, building_type: 'apartment_complex', samples: 6, score: 40 },
      { lat: 3, lng: 3, building_type: 'stalin', samples: 5, score: 95 },
    ]);
  });

  it('сортирует рейтинг по убыванию индекса', () => {
    expect(store.ranking().map((c) => c.score)).toEqual([95, 80, 40]);
  });

  it('фильтрует по типу застройки', () => {
    store.setFilter('apartment_complex');
    expect(store.ranking().map((c) => c.score)).toEqual([40]);
  });
});
