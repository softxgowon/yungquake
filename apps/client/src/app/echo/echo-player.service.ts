import { Injectable } from '@angular/core';
import { EchoReport, echoParams } from './echo.store';

@Injectable({ providedIn: 'root' })
export class EchoPlayer {
  private ctx?: AudioContext;

  async play(report: EchoReport) {
    if (!report.media_url) return;
    const ctx = (this.ctx ??= new AudioContext());
    const buffer = await ctx.decodeAudioData(await (await fetch(report.media_url)).arrayBuffer());
    const p = echoParams(report.distance_km);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = p.rate;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = p.cutoff;
    const gain = ctx.createGain();
    gain.gain.value = p.gain;
    src.connect(lowpass).connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime + p.delay);
  }
}
