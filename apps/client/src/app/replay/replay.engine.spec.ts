import { TestScheduler } from 'rxjs/testing';
import { describe, expect, it } from 'vitest';
import { simClock } from './replay.engine';

const scheduler = () => new TestScheduler((a, b) => expect(a).toEqual(b));

describe('simClock', () => {
  it('идет с заданной скоростью и завершается на длительности', () => {
    scheduler().run(({ expectObservable }) => {
      expectObservable(simClock(2, 3, 0, 500)).toBe('500ms a 499ms b 499ms (c|)', { a: 1, b: 2, c: 3 });
    });
  });

  it('продолжает с заданной точки и не превышает длительность', () => {
    scheduler().run(({ expectObservable }) => {
      expectObservable(simClock(10, 12, 10, 500)).toBe('500ms (a|)', { a: 12 });
    });
  });
});
