import { Routes } from '@angular/router';
import { CrustComponent } from './crust/crust.component';
import { FactsComponent } from './facts/facts.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./home/home.component').then((m) => m.HomeComponent) },
  { path: 'archive', loadComponent: () => import('./catalog/archive.component').then((m) => m.ArchiveComponent) },
  { path: 'replay', loadComponent: () => import('./replay/replay.component').then((m) => m.ReplayComponent) },
  { path: 'crust', component: CrustComponent },
  { path: 'facts', component: FactsComponent },
  { path: '**', redirectTo: '' },
];
