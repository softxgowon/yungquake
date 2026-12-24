import { TestScheduler } from 'rxjs/testing';
import { describe, expect, it } from 'vitest';
import { Quake, quakeBurst, tensionOf } from './quake.store';

const q = (id: string, mag: number): Quake => ({ id, mag, lat: 0, lng: 0, at: 0 });

describe('quakeBurst', () => {
  const scheduler = () => new TestScheduler((a, b) => expect(a).toEqual(b));

  it('схлопывает пачку толчков в самый сильный', () => {
    scheduler().run(({ cold, expectObservable }) => {
      const [a, b, c] = [q('a', 3), q('b', 6), q('c', 4)];
      const source = cold('a 10ms b 10ms c', { a, b, c });
      expectObservable(source.pipe(quakeBurst(100)), '^ 150ms !').toBe('100ms x', { x: b });
    });
  });

  it('не эмитит на пустых окнах', () => {
    scheduler().run(({ cold, expectObservable }) => {
      expectObservable(cold<Quake>('-').pipe(quakeBurst(100)), '^ 350ms !').toBe('-');
    });
  });
});

describe('tensionOf', () => {
  it('падает с расстоянием и ограничен единицей', () => {
    expect(tensionOf(9, 0)).toBe(1);
    expect(tensionOf(6, 1000)).toBeLessThan(tensionOf(6, 10));
  });
});
