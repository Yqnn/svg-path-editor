import { getSubPathBounds } from './get-sub-path-bounds';
import { SvgPath } from './svg';

export const deleteSubPath = (svg: SvgPath, index: number) => {
  if (!svg.path[index]) {
    return;
  }
  const { start, end } = getSubPathBounds(svg, index);
  if (start === 0 && end === svg.path.length) {
    return;
  }

  // Keep the next subpath in place if its move is relative to the deleted one.
  const next = svg.path[end];
  const relative = next?.relative;
  if (relative) {
    next.setRelative(false);
  }
  svg.path.splice(start, end - start);
  svg.refreshAbsolutePositions();
  if (relative) {
    next.setRelative(true);
  }
};
