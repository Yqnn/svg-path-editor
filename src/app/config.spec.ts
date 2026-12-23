import { TestBed } from '@angular/core/testing';

import { Config, DEFAULT_GRID_SETTINGS } from './config';

describe('Config', () => {
  let service: Config;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(Config);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should default to the grid settings matching the legacy behavior', () => {
    expect(service.showTicks).toBe(DEFAULT_GRID_SETTINGS.showTicks);
    expect(service.gridPrimaryAuto).toBe(DEFAULT_GRID_SETTINGS.gridPrimaryAuto);
    expect(service.gridPrimarySpacing).toBe(DEFAULT_GRID_SETTINGS.gridPrimarySpacing);
    expect(service.gridSecondaryEnabled).toBe(DEFAULT_GRID_SETTINGS.gridSecondaryEnabled);
    expect(service.gridSecondarySubdivisions).toBe(DEFAULT_GRID_SETTINGS.gridSecondarySubdivisions);
  });
});
