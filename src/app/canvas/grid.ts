export interface GridSettings {
  viewPortX: number;
  viewPortY: number;
  viewPortWidth: number;
  viewPortHeight: number;
  canvasWidth: number;
  primaryAuto: boolean;
  primarySpacing: number;
  secondaryEnabled: boolean;
  secondarySubdivisions: number;
}

export interface GridLines {
  xGridPrimary: number[];
  yGridPrimary: number[];
  xGridSecondary: number[];
  yGridSecondary: number[];
}

export const DEFAULT_PRIMARY_SPACING = 5;
export const DEFAULT_SECONDARY_SUBDIVISIONS = 5;
export const MIN_PRIMARY_GRID_PIXEL_SPACING = 8;
export const MIN_SECONDARY_GRID_PIXEL_SPACING = 10;

const AUTO_PRIMARY_GRID_STEP_FACTOR = 5;

function round(value: number): number {
  return Math.round(value * 1e10) / 1e10;
}

function buildLines(origin: number, length: number, step: number): number[] {
  const start = Math.floor(origin / step) * step;
  const count = Math.ceil(length / step) + 2;
  return Array.from({ length: count }, (_, i) => round(start + i * step));
}

function isVisibleOnScreen(
  step: number,
  canvasWidth: number,
  viewPortWidth: number,
  minPixelSpacing: number,
): boolean {
  if (canvasWidth <= 0 || viewPortWidth <= 0) {
    return true;
  }
  return (step * canvasWidth) / viewPortWidth >= minPixelSpacing;
}

function getAutoPrimarySpacing(canvasWidth: number, viewPortWidth: number): number {
  if (canvasWidth <= 0 || viewPortWidth <= 0) {
    return DEFAULT_PRIMARY_SPACING;
  }
  const raw = (MIN_SECONDARY_GRID_PIXEL_SPACING * viewPortWidth) / canvasWidth;
  const exponent = Math.ceil(Math.log10(Math.max(raw, 1e-10)));
  const step = Math.pow(10, Math.max(exponent, -4));
  return step * AUTO_PRIMARY_GRID_STEP_FACTOR;
}

export function computeGrid(settings: GridSettings): GridLines {
  const subdivisions =
    Number.isFinite(settings.secondarySubdivisions) && settings.secondarySubdivisions >= 1
      ? Math.floor(settings.secondarySubdivisions)
      : DEFAULT_SECONDARY_SUBDIVISIONS;
  const primarySpacing = settings.primaryAuto
    ? getAutoPrimarySpacing(settings.canvasWidth, settings.viewPortWidth)
    : Number.isFinite(settings.primarySpacing) && settings.primarySpacing > 0
      ? settings.primarySpacing
      : DEFAULT_PRIMARY_SPACING;
  const secondarySpacing = primarySpacing / subdivisions;

  const primaryVisible = isVisibleOnScreen(
    primarySpacing,
    settings.canvasWidth,
    settings.viewPortWidth,
    MIN_PRIMARY_GRID_PIXEL_SPACING,
  );
  const secondaryVisible =
    settings.secondaryEnabled &&
    primaryVisible &&
    isVisibleOnScreen(
      secondarySpacing,
      settings.canvasWidth,
      settings.viewPortWidth,
      MIN_SECONDARY_GRID_PIXEL_SPACING,
    );

  return {
    xGridPrimary: primaryVisible
      ? buildLines(settings.viewPortX, settings.viewPortWidth, primarySpacing)
      : [],
    yGridPrimary: primaryVisible
      ? buildLines(settings.viewPortY, settings.viewPortHeight, primarySpacing)
      : [],
    xGridSecondary: secondaryVisible
      ? buildLines(settings.viewPortX, settings.viewPortWidth, secondarySpacing)
      : [],
    yGridSecondary: secondaryVisible
      ? buildLines(settings.viewPortY, settings.viewPortHeight, secondarySpacing)
      : [],
  };
}
