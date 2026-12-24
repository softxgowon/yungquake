import { TestScheduler } from 'rxjs/testing';
import { describe, expect, it } from 'vitest';
import { noiseLevel, rms, shakeTrigger } from './accel.pipeline';

const scheduler = () => new TestScheduler((a, b) => expect(a).toEqual(b));

describe('rms', () => {
  it('считает среднеквадратичное и устойчив к пустому окну', () => {
    expect(rms([3, 4])).toBeCloseTo(3.5355, 3);
    expect(rms([])).toBe(0);
  });
});

describe('noiseLevel', () => {
  it('сглаживает уровень между окнами', () => {
    scheduler().run(({ cold, expectObservable }) => {
      const source = cold('a 49ms b 50ms c', { a: 2, b: 2, c: 0 });
      expectObservable(source.pipe(noiseLevel(100, 0.5)), '^ 250ms !').toBe('100ms a 99ms b', { a: 2 * 0.5 + 0, b: 1 + 0.5 * (0 - 1) });
    });
  });
});

describe('shakeTrigger', () => {
  it('пропускает только первое превышение в период охлаждения', () => {
    scheduler().run(({ cold, expectObservable }) => {
      const source = cold('a 9ms b 10ms c 100ms d', { a: 1, b: 2, c: 3, d: 4 });
      expectObservable(source.pipe(shakeTrigger(1.5, 50)), '^ 200ms !').toBe('10ms x 111ms y', { x: 2, y: 4 });
    });
  });
});
