import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { CatalogStore } from '../catalog/catalog.store';
import { LocationStore } from '../location/location.store';
import { LivePanelComponent } from '../catalog/live-panel.component';
import { EchoPanelComponent } from '../echo/echo-panel.component';
import { MapComponent, MapPoint } from '../map/map.component';
import { PetReportButtonComponent } from '../pet-sentinel/pet-report-button.component';
import { PetSentinelStore } from '../pet-sentinel/pet-sentinel.store';
import { QuakeStore } from '../quake/quake.store';
import { ResiliencePanelComponent } from '../resilience/resilience-panel.component';
import { ShadowPanelComponent } from '../shadow/shadow-panel.component';

@Component({
  selector: 'yq-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  imports: [MapComponent, LivePanelComponent, ShadowPanelComponent, ResiliencePanelComponent, EchoPanelComponent, PetReportButtonComponent],
  template: `
    <div class="relative min-h-full lg:h-full">
      <yq-map class="home-map absolute inset-0" [class.picking]="loc.picking()" [quakes]="catalog.recent()" [pulse]="pulse()" [rings]="pets.hotspots()" [userPoint]="quakes.user()" (quakePicked)="onPick($event)" (mapClicked)="onMapClick($event)" />
      <div class="pointer-events-none relative grid grid-cols-1 gap-4 p-4 lg:h-full lg:grid-cols-[320px_minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)]">
        <div class="pointer-events-auto flex max-h-full min-h-0 flex-col gap-4 self-start lg:overflow-y-auto">
          <yq-live-panel class="pointer-events-auto" />
          <yq-shadow-panel class="pointer-events-auto" />
        </div>
        <div class="pointer-events-none flex min-h-0 flex-wrap content-end items-end justify-center gap-4">
          <yq-pet-report-button class="pointer-events-auto" />
        </div>
        <div class="pointer-events-auto flex max-h-full min-h-0 flex-col gap-4 self-start lg:overflow-y-auto">
          <yq-resilience-panel class="pointer-events-auto" />
          <yq-echo-panel class="pointer-events-auto" />
        </div>
      </div>
    </div>
  `,
})
export class HomeComponent {
  protected readonly catalog = inject(CatalogStore);
  protected readonly pets = inject(PetSentinelStore);
  protected readonly quakes = inject(QuakeStore);
  protected readonly loc = inject(LocationStore);
  protected readonly pulse = signal<MapPoint | null>(null);

  constructor() {
    effect(() => {
      const p = this.catalog.pulse();
      if (p) this.pulse.set({ lat: p.lat, lng: p.lng, mag: p.mag });
    });
    effect(() => {
      const q = this.quakes.current();
      if (q) this.pulse.set({ lat: q.lat, lng: q.lng, mag: q.mag });
    });
  }

  protected onMapClick(p: { lat: number; lng: number }) {
    if (this.loc.picking()) this.loc.pick(p.lat, p.lng);
  }

  protected onPick(id: string) {
    const q = this.catalog.recent().find((x) => x.id === id);
    if (q) this.catalog.pulseNow(q);
  }
}
