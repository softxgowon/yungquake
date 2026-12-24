import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuakeStore } from './quake.store';
import { TensionTheme } from './tension-theme.service';

describe('TensionTheme', () => {
  afterEach(() => vi.useRealTimers());

  it('пишет напряжение в css-переменную после схлопывания пачки', () => {
    vi.useFakeTimers();
    TestBed.inject(TensionTheme);
    const store = TestBed.inject(QuakeStore);
    store.setUser({ lat: 10, lng: 10 });
    store.ingest({ id: '1', mag: 9, lat: 10, lng: 10, at: 0 });
    vi.advanceTimersByTime(100);
    TestBed.tick();
    expect(document.documentElement.style.getPropertyValue('--tension')).toBe('1');
  });
});
