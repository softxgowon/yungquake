import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, effect, inject, input, output, signal } from '@angular/core';
import * as L from 'leaflet';
import { View } from '../geo/geo';

export interface MapQuake { id: string; mag: number; lat: number; lng: number; depth: number }
export interface MapPoint { lat: number; lng: number; mag: number }
export interface MapWaves { lat: number; lng: number; pKm: number; sKm: number }
export interface MapMark { lat: number; lng: number; intensity: number }
export interface MapRing { lat: number; lng: number; strength: number }
export interface MapFocus { lat: number; lng: number; radiusKm: number }

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const depthColor = (depth: number) => (depth < 70 ? '#ff5a1f' : depth < 300 ? '#e2d9c4' : '#9a7a8a');
const sizeOf = (mag: number) => Math.max(3, (mag - 1.5) * 1.8);

@Component({
  selector: 'yq-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'yq-map block h-full w-full' },
  template: '',
})
export class MapComponent implements OnDestroy {
  readonly quakes = input<MapQuake[]>([]);
  readonly view = input<View | null>(null);
  readonly focus = input<MapFocus | null>(null);
  readonly selectedId = input<string | null>(null);
  readonly pulse = input<MapPoint | null>(null);
  readonly waves = input<MapWaves | null>(null);
  readonly marks = input<MapMark[]>([]);
  readonly rings = input<MapRing[]>([]);
  readonly userPoint = input<{ lat: number; lng: number } | null>(null);
  readonly boxSelected = output<View>();
  readonly quakePicked = output<string>();
  readonly mapClicked = output<{ lat: number; lng: number }>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly map = signal<L.Map | null>(null);
  private readonly quakeLayer = L.layerGroup();
  private readonly markLayer = L.layerGroup();
  private readonly ringLayer = L.layerGroup();
  private focusLayer?: L.Circle;
  private selectedLayer?: L.CircleMarker;
  private waveP?: L.Circle;
  private waveS?: L.Circle;
  private userLayer?: L.CircleMarker;
  private lastView = '';
  private observer?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      const map = L.map(this.el.nativeElement, { preferCanvas: true, worldCopyJump: true, minZoom: 2, zoomSnap: 0.5 }).setView([25, 10], 2);
      L.tileLayer(TILES, { maxZoom: 19, className: 'yq-tiles', attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      this.quakeLayer.addTo(map);
      this.markLayer.addTo(map);
      this.ringLayer.addTo(map);
      map.on('boxzoomend', (e: L.LeafletEvent) => {
        const b = (e as unknown as { boxZoomBounds: L.LatLngBounds }).boxZoomBounds;
        this.boxSelected.emit({ minLat: b.getSouth(), maxLat: b.getNorth(), minLng: b.getWest(), maxLng: b.getEast() });
      });
      map.on('click', (e: L.LeafletMouseEvent) => this.mapClicked.emit({ lat: e.latlng.lat, lng: e.latlng.lng }));
      this.observer = new ResizeObserver(() => map.invalidateSize());
      this.observer.observe(this.el.nativeElement);
      this.map.set(map);
    });

    effect(() => {
      const m = this.map();
      const v = this.view();
      if (!m || !v) return;
      const key = JSON.stringify(v);
      if (key === this.lastView) return;
      this.lastView = key;
      m.fitBounds([[v.minLat, v.minLng], [v.maxLat, v.maxLng]]);
    });

    effect(() => {
      if (!this.map()) return;
      this.quakeLayer.clearLayers();
      for (const q of this.quakes()) {
        const color = depthColor(q.depth);
        L.circleMarker([q.lat, q.lng], { radius: sizeOf(q.mag), color, fillColor: color, fillOpacity: 0.75, weight: 1 })
          .on('click', () => this.quakePicked.emit(q.id))
          .addTo(this.quakeLayer);
      }
    });

    effect(() => {
      const m = this.map();
      const q = this.quakes().find((x) => x.id === this.selectedId());
      this.selectedLayer?.remove();
      this.selectedLayer = m && q ? L.circleMarker([q.lat, q.lng], { radius: sizeOf(q.mag) + 6, color: '#ffffff', weight: 2, fill: false, interactive: false }).addTo(m) : undefined;
    });

    effect(() => {
      const m = this.map();
      const f = this.focus();
      this.focusLayer?.remove();
      this.focusLayer = m && f ? L.circle([f.lat, f.lng], { radius: f.radiusKm * 1000, color: '#ff5a1f', weight: 2, dashArray: '6 4', fill: false, interactive: false }).addTo(m) : undefined;
    });

    effect(() => {
      const m = this.map();
      const p = this.pulse();
      if (m && p) this.spawnRipple(m, p);
    });

    effect(() => {
      const m = this.map();
      const w = this.waves();
      if (!m) return;
      if (!w) {
        this.waveP?.remove();
        this.waveS?.remove();
        this.waveP = this.waveS = undefined;
        return;
      }
      if (!this.waveP || !this.waveS) {
        this.waveP = L.circle([w.lat, w.lng], { radius: 1, color: '#e2d9c4', weight: 2, fill: false, interactive: false }).addTo(m);
        this.waveS = L.circle([w.lat, w.lng], { radius: 1, color: '#ff5a1f', weight: 3, fillColor: '#ff5a1f', fillOpacity: 0.12, interactive: false }).addTo(m);
      }
      this.waveP.setLatLng([w.lat, w.lng]).setRadius(w.pKm * 1000);
      this.waveS.setLatLng([w.lat, w.lng]).setRadius(w.sKm * 1000);
    });

    effect(() => {
      if (!this.map()) return;
      this.markLayer.clearLayers();
      for (const f of this.marks()) {
        L.circleMarker([f.lat, f.lng], { radius: 4 + f.intensity, color: '#ff5a1f', fillColor: '#ff5a1f', fillOpacity: 0.8, weight: 1, interactive: false }).addTo(this.markLayer);
      }
    });

    effect(() => {
      if (!this.map()) return;
      this.ringLayer.clearLayers();
      for (const r of this.rings()) {
        L.circle([r.lat, r.lng], { radius: 25_000 + r.strength * 40_000, color: '#e2d9c4', weight: 2, dashArray: '4 6', fill: false, interactive: false }).addTo(this.ringLayer);
      }
    });
  }

  private readonly userEffect = effect(() => {
    const m = this.map();
    const u = this.userPoint();
    this.userLayer?.remove();
    this.userLayer = m && u ? L.circleMarker([u.lat, u.lng], { radius: 7, color: '#ffffff', weight: 2, fillColor: '#e2d9c4', fillOpacity: 1, interactive: false }).addTo(m) : undefined;
  });

  ngOnDestroy() {
    this.observer?.disconnect();
    this.map()?.remove();
  }

  private spawnRipple(map: L.Map, p: MapPoint) {
    const maxMeters = 30_000 * p.mag * p.mag;
    const circle = L.circle([p.lat, p.lng], { radius: 1, color: '#ff5a1f', weight: 2, fillColor: '#ff5a1f', fillOpacity: 0.25, interactive: false }).addTo(map);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 3500);
      circle.setRadius(maxMeters * (1 - (1 - t) ** 3));
      circle.setStyle({ opacity: 1 - t, fillOpacity: 0.25 * (1 - t) });
      if (t < 1) requestAnimationFrame(step);
      else circle.remove();
    };
    requestAnimationFrame(step);
  }
}
