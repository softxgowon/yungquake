import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { UsgsService } from './usgs.service';

describe('UsgsService', () => {
  let http: HttpTestingController;
  let service: UsgsService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(UsgsService);
  });

  it('передает границы региона и годы в запрос и считает общее число', () => {
    let result: unknown;
    service.search({ region: 'japan', center: null, view: { minLat: 29, maxLat: 46, minLng: 128, maxLng: 148 }, fromYear: 1950, toYear: 2020, minMag: 6 }).subscribe((r) => (result = r));
    const query = http.expectOne((r) => r.url.endsWith('/query'));
    expect(query.request.params.get('minlatitude')).toBe('29');
    expect(query.request.params.get('starttime')).toBe('1950-01-01');
    expect(query.request.params.get('orderby')).toBe('magnitude');
    query.flush({ features: [{ id: 'a', properties: { mag: 7.1, place: 'Тест', time: 0, tsunami: 1, felt: null, alert: null, mmi: null, url: 'u' }, geometry: { coordinates: [140, 35, 20] } }] });
    http.expectOne((r) => r.url.endsWith('/count')).flush('42');
    expect(result).toMatchObject({ total: 42, items: [{ id: 'a', mag: 7.1, lat: 35, lng: 140, depth: 20, tsunami: true }] });
  });

  it('без региона не отправляет границы', () => {
    service.search({ region: 'world', center: null, view: null, fromYear: 1946, toYear: 2026, minMag: 7 }).subscribe();
    const query = http.expectOne((r) => r.url.endsWith('/query'));
    expect(query.request.params.has('minlatitude')).toBe(false);
    query.flush({ features: [] });
    http.expectOne((r) => r.url.endsWith('/count')).flush('0');
  });

  it('для населенного пункта ищет по радиусу вокруг точки', () => {
    service.search({ region: 'place', view: null, center: { lat: 40.8, lng: 44.3, radiusKm: 300 }, fromYear: 1946, toYear: 2026, minMag: 4 }).subscribe();
    const query = http.expectOne((r) => r.url.endsWith('/query'));
    expect(query.request.params.get('latitude')).toBe('40.8');
    expect(query.request.params.get('maxradiuskm')).toBe('300');
    expect(query.request.params.has('minlatitude')).toBe(false);
    query.flush({ features: [] });
    http.expectOne((r) => r.url.endsWith('/count')).flush('0');
  });
});
