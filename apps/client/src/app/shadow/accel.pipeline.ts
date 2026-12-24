import { asyncScheduler, bufferTime, filter, map, Observable, scan, SchedulerLike, throttleTime } from 'rxjs';

export const rms = (xs: number[]) => (xs.length ? Math.sqrt(xs.reduce((s, v) => s + v * v, 0) / xs.length) : 0);

export const noiseLevel = (windowMs = 200, alpha = 0.3, scheduler: SchedulerLike = asyncScheduler) => (src: Observable<number>) =>
  src.pipe(
    bufferTime(windowMs, scheduler),
    filter((batch) => batch.length > 0),
    map(rms),
    scan((avg, v) => avg + alpha * (v - avg), 0),
  );

export const shakeTrigger = (threshold = 1.5, cooldownMs = 10_000, scheduler: SchedulerLike = asyncScheduler) => (src: Observable<number>) =>
  src.pipe(filter((level) => level >= threshold), throttleTime(cooldownMs, scheduler));
