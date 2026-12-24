import { asyncScheduler, interval, map, Observable, SchedulerLike, takeWhile } from 'rxjs';

export const simClock = (speed: number, duration: number, from = 0, tickMs = 50, scheduler: SchedulerLike = asyncScheduler): Observable<number> =>
  interval(tickMs, scheduler).pipe(
    map((i) => Math.min(duration, from + (((i + 1) * tickMs) / 1000) * speed)),
    takeWhile((t) => t < duration, true),
  );
