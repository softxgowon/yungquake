import { createAction, createFeatureSelector, createReducer, createSelector, on, props } from '@ngrx/store';
import { Quake } from './quake.store';

export const quakeReceived = createAction('[cable] quake received', props<{ quake: Quake }>());
export const setAlertsEnabled = createAction('[settings] set alerts enabled', props<{ enabled: boolean }>());

export interface SettingsState { alertsEnabled: boolean }
export const settingsReducer = createReducer<SettingsState>(
  { alertsEnabled: true },
  on(setAlertsEnabled, (s, { enabled }) => ({ ...s, alertsEnabled: enabled })),
);
const selectSettings = createFeatureSelector<SettingsState>('settings');
export const selectAlertsEnabled = createSelector(selectSettings, (s) => s.alertsEnabled);
