import { deleteSubPath } from './delete-sub-path';
import { SvgPath } from './svg';

describe('deleteSubPath', () => {
  it('removes a whole closed subpath and preserves the following relative move', () => {
    const svg = new SvgPath('M 1 2 L 4 5 M 6 6 L 8 8 Z m 2 3 l 1 1');
    deleteSubPath(svg, 3);
    expect(svg.asString()).toBe('M 1 2 L 4 5 m 4 4 l 1 1');
  });

  it('can remove the first and last subpaths', () => {
    const svg = new SvgPath('M 2 3 L 6 8 m 1 2 h 3 M 8 8 Z');
    deleteSubPath(svg, 0);
    expect(svg.asString()).toBe('m 7 10 h 3 M 8 8 Z');
    deleteSubPath(svg, 3);
    expect(svg.asString()).toBe('m 7 10 h 3');
  });

  it('ignores stale selections and protects the only subpath', () => {
    const svg = new SvgPath('M 0 0 L 1 2');
    deleteSubPath(svg, -1);
    deleteSubPath(svg, 1);
    expect(svg.asString()).toBe('M 0 0 L 1 2');
  });
});
