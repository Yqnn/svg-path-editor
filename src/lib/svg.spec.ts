import { Point, SvgPath } from './svg';

const swordPath =
  `M 4 8 L 10 1 L 13 0 L 12 3 L 5 9 C 6 10 6 11 7 10 C 7 11 8 12 7 12 A 1.42 1.42 0 0 1 6 13 ` +
  `A 5 5 0 0 0 4 10 Q 3.5 9.9 3.5 10.5 T 2 11.8 T 1.2 11 T 2.5 9.5 T 3 9 A 5 5 90 0 0 0 7 A 1.42 1.42 0 0 1 1 6 ` +
  `C 1 5 2 6 3 6 C 2 7 3 7 4 8 M 10 1 L 10 3 L 12 3 L 10.2 2.8 L 10 1`;

const minifiedSwordPath =
  `M4 8 10 1 13 0 12 3 5 9C6 10 6 11 7 10 7 11 8 12 7 12A1.42 1.42 0 016 13 5 5 0 004 10` +
  `Q3.5 9.9 3.5 10.5T2 11.8 1.2 11 2.5 9.5 3 9A5 5 90 000 7 1.42 1.42 0 011 6C1 5 2 6 3 6 2 7 3 7 4 8M10 1 10 3` +
  ` 12 3 10.2 2.8 10 1`;

describe('SvgPath', () => {
  it('should decode and rencode the sword path', () => {
    const svg = new SvgPath(swordPath);
    expect(svg.asString()).toEqual(swordPath);
  });

  it('should minify the sword path', () => {
    const svg = new SvgPath(swordPath);
    expect(svg.asString(3, true)).toEqual(minifiedSwordPath);
  });

  it('should merge lines', () => {
    expect(new SvgPath(`m 0 0 l 1 1 l 1 2`).asString(3, true)).toEqual(`m0 0 1 1 1 2`);
    expect(new SvgPath(`M 0 0 L 1 1 L 1 2`).asString(3, true)).toEqual(`M0 0 1 1 1 2`);
    expect(new SvgPath(`m 0 0 L 1 1 l 1 2 l 3 3`).asString(3, true)).toEqual(`m0 0L1 1l1 2 3 3`);
    expect(new SvgPath(`M 0 0 l 1 1 L 1 2 L 3 3`).asString(3, true)).toEqual(`M0 0l1 1L1 2 3 3`);
    expect(new SvgPath(`m 0.1 0.2 l 0.6 0.5 l 0.3 0.4`).asString(3, true)).toEqual(`m.1.2.6.5.3.4`);
  });

  it('should merge consecutive commands', () => {
    const path =
      `M -7 -7 L -6 -7 L -6 -6 V -5 V -4 H -5 H -4 ` +
      `C -4 -5 -3 -4 -3 -5 C -4 -5 -3 -4 -3 -5 S -2 -7 -2 -6 S -1 -6 -1 -5 ` +
      `Q -1 -4 -2 -4 Q -2 -3 -3 -3 T -4 -2 T -5 -1 ` +
      `A 1 1 0 0 0 -6 -2.1 A 0.1 1 0 0 0 -7 -3 z`;
    const minifiedPath =
      `M-7-7-6-7-6-6V-5-4H-5-4` +
      `C-4-5-3-4-3-5-4-5-3-4-3-5S-2-7-2-6-1-6-1-5` +
      `Q-1-4-2-4-2-3-3-3T-4-2-5-1` +
      `A1 1 0 00-6-2.1.1 1 0 00-7-3z`;
    expect(new SvgPath(path).asString(3, true)).toEqual(minifiedPath);
  });

  it('should rotate horizontal and vertical lines by 180 degrees around a point', () => {
    expect(new SvgPath('M 1 2 H 5 V 10 Z').rotate(3, 4, 180).asString()).toEqual(
      'M 5 6 H 1 V -2 Z',
    );
    expect(new SvgPath('m 1 2 h 4 v 8 z').rotate(3, 4, 180).asString()).toEqual(
      'm 5 6 h -4 v -8 z',
    );
  });

  it('should expose the midpoint of a large arc as a control point', () => {
    const controls = new SvgPath('M 0 0 A 5 5 0 1 1 10 0').controlLocations();
    expect(controls).toHaveLength(1);
    expect(controls[0].x).toBeCloseTo(5);
    expect(controls[0].y).toBeCloseTo(-5);
    expect(controls[0].movable).toBe(true);

    const flipped = new SvgPath('M 0 0 A 5 5 0 1 0 10 0').controlLocations();
    expect(flipped[0].x).toBeCloseTo(5);
    expect(flipped[0].y).toBeCloseTo(5);

    const ellipse = new SvgPath('M 0 0 A 10 5 0 1 1 20 0').controlLocations();
    expect(ellipse[0].x).toBeCloseTo(10);
    expect(ellipse[0].y).toBeCloseTo(-5);

    const relative = new SvgPath('M 1 1 a 5 5 0 1 1 10 0').controlLocations();
    expect(relative[0].x).toBeCloseTo(6);
    expect(relative[0].y).toBeCloseTo(-4);
  });

  it('should not expose a midpoint control point for a small arc', () => {
    expect(new SvgPath('M 0 0 A 5 5 0 0 1 10 0').controlLocations()).toHaveLength(0);
  });

  it('should scale the radii when the large arc midpoint is dragged', () => {
    const svg = new SvgPath('M 0 0 A 6 6 0 1 1 10 0');
    const control = svg.controlLocations()[0];
    expect(control.y).toBeCloseTo(-(6 + Math.sqrt(11)));

    svg.setLocation(control, new Point(5, -12));

    // Radius r with r + sqrt(r^2 - 25) = 12 is 169 / 24.
    expect(svg.path[1].values[0]).toBeCloseTo(169 / 24);
    expect(svg.path[1].values[1]).toBeCloseTo(169 / 24);
    const moved = svg.controlLocations()[0];
    expect(moved.x).toBeCloseTo(5);
    expect(moved.y).toBeCloseTo(-12);
  });
});
