import { GridSettings, computeGrid } from './grid';

function settings(overrides: Partial<GridSettings> = {}): GridSettings {
  return {
    viewPortX: 0,
    viewPortY: 0,
    viewPortWidth: 30,
    viewPortHeight: 30,
    canvasWidth: 1000,
    primaryAuto: true,
    primarySpacing: 5,
    secondaryEnabled: true,
    secondarySubdivisions: 5,
    ...overrides,
  };
}

describe('computeGrid', () => {
  it('shows the primary and secondary grids by default', () => {
    const grid = computeGrid(settings());
    expect(grid.xGridPrimary.slice(0, 3)).toEqual([0, 5, 10]);
    expect(grid.yGridPrimary.slice(0, 3)).toEqual([0, 5, 10]);
    expect(grid.xGridSecondary.slice(0, 3)).toEqual([0, 1, 2]);
    expect(grid.yGridSecondary.slice(0, 3)).toEqual([0, 1, 2]);
  });

  it('uses automatic spacing for the primary grid by default', () => {
    const grid = computeGrid(settings({ viewPortWidth: 200, viewPortHeight: 200 }));
    expect(grid.xGridPrimary.slice(0, 3)).toEqual([0, 50, 100]);
    expect(grid.xGridSecondary.slice(0, 3)).toEqual([0, 10, 20]);
  });

  it('computes automatic primary spacing independently of secondary subdivisions', () => {
    const withFewSubdivisions = computeGrid(
      settings({ viewPortWidth: 200, viewPortHeight: 200, secondarySubdivisions: 2 }),
    );
    const withManySubdivisions = computeGrid(
      settings({ viewPortWidth: 200, viewPortHeight: 200, secondarySubdivisions: 10 }),
    );
    expect(withFewSubdivisions.xGridPrimary).toEqual(withManySubdivisions.xGridPrimary);
    expect(withFewSubdivisions.xGridPrimary.slice(0, 3)).toEqual([0, 50, 100]);
  });

  it('supports a fixed primary grid spacing when automatic spacing is disabled', () => {
    const grid = computeGrid(settings({ primaryAuto: false, primarySpacing: 4 }));
    expect(grid.xGridPrimary.slice(0, 4)).toEqual([0, 4, 8, 12]);
    expect(grid.yGridPrimary.slice(0, 4)).toEqual([0, 4, 8, 12]);
  });

  it('divides the primary grid into the requested number of secondary subdivisions', () => {
    const grid = computeGrid(
      settings({ primaryAuto: false, primarySpacing: 4, secondarySubdivisions: 4 }),
    );
    expect(grid.xGridSecondary.slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(grid.yGridSecondary.slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
  });

  it('makes the secondary grid optional', () => {
    const grid = computeGrid(settings({ secondaryEnabled: false }));
    expect(grid.xGridSecondary).toEqual([]);
    expect(grid.yGridSecondary).toEqual([]);
    expect(grid.xGridPrimary.slice(0, 3)).toEqual([0, 5, 10]);
  });

  it('hides the secondary grid first when zooming out with a fixed spacing', () => {
    const grid = computeGrid(
      settings({ primaryAuto: false, viewPortWidth: 120, viewPortHeight: 120 }),
    );
    expect(grid.xGridSecondary).toEqual([]);
    expect(grid.yGridSecondary).toEqual([]);
    expect(grid.xGridPrimary.slice(0, 3)).toEqual([0, 5, 10]);
  });

  it('hides the primary grid as well when zoomed out further', () => {
    const grid = computeGrid(
      settings({ primaryAuto: false, viewPortWidth: 1000, viewPortHeight: 1000 }),
    );
    expect(grid.xGridSecondary).toEqual([]);
    expect(grid.yGridSecondary).toEqual([]);
    expect(grid.xGridPrimary).toEqual([]);
    expect(grid.yGridPrimary).toEqual([]);
  });

  it('falls back to defaults for invalid values', () => {
    const grid = computeGrid(
      settings({
        primaryAuto: false,
        primarySpacing: 0,
        secondarySubdivisions: 0,
      }),
    );
    expect(grid.xGridPrimary.slice(0, 3)).toEqual([0, 5, 10]);
    expect(grid.xGridSecondary.slice(0, 3)).toEqual([0, 1, 2]);
  });
});
