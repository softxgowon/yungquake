import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { PetSentinelStore } from './pet-sentinel.store';

describe('PetSentinelStore', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  it('считает силу тревоги и ограничивает ее единицей', () => {
    const store = TestBed.inject(PetSentinelStore);
    store.load();
    http.expectOne('/api/v1/pet_reports').flush([{ lat: 1, lng: 2, total: 5 }, { lat: 3, lng: 4, total: 50 }]);
    expect(store.hotspots().map((h) => h.strength)).toEqual([0.25, 1]);
  });

  it('игнорирует повторную отправку, пока идет первая', () => {
    const store = TestBed.inject(PetSentinelStore);
    store.report({ animal: 'cat', lat: 1, lng: 2 });
    store.report({ animal: 'dog', lat: 1, lng: 2 });
    const req = http.expectOne('/api/v1/pet_reports');
    expect(store.sending()).toBe(true);
    req.flush({ id: 1 });
    expect(store.sending()).toBe(false);
    http.expectOne({ method: 'GET', url: '/api/v1/pet_reports' }).flush([]);
    http.verify();
  });
});
