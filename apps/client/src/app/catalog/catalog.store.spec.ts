import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CatalogStore } from './catalog.store';

describe('CatalogStore', () => {
  let store: InstanceType<typeof CatalogStore>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(CatalogStore);
  });

  it('по умолчанию ищет сильные землетрясения мира с 1946 года', () => {
    expect(store.filter()).toMatchObject({ region: 'world', view: null, fromYear: 1946, minMag: 7 });
  });

  it('при выборе региона подставляет границы и понижает порог магнитуды', () => {
    store.setRegion('japan');
    expect(store.filter().view).toEqual({ minLat: 29, maxLat: 46, minLng: 128, maxLng: 148 });
    expect(store.filter().minMag).toBe(5);
  });

  it('область на карте становится регионом custom', () => {
    store.setBox({ minLat: 1, maxLat: 2, minLng: 3, maxLng: 4 });
    expect(store.filter().region).toBe('custom');
  });
});
