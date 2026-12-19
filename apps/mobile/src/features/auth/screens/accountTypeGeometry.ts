/** Shared seams: the first rises to the right, the second falls. */
export function getAccountTypeGeometry(width: number, rowHeight: number) {
  const height = rowHeight * 3;
  const slant = Math.min(18, width * 0.055, rowHeight * 0.14);
  const firstLeft = rowHeight + slant;
  const firstRight = rowHeight - slant;
  const secondLeft = 2 * rowHeight - slant;
  const secondRight = 2 * rowHeight + slant;

  const panels = [
    {
      path: `M 0 0 H ${width} V ${firstRight} L 0 ${firstLeft} Z`,
      imageTop: 0,
      imageHeight: firstLeft,
      touchTop: 0,
      touchHeight: firstRight,
    },
    {
      path: `M 0 ${firstLeft} L ${width} ${firstRight} V ${secondRight} L 0 ${secondLeft} Z`,
      imageTop: firstRight,
      imageHeight: secondRight - firstRight,
      touchTop: firstLeft,
      touchHeight: secondLeft - firstLeft,
    },
    {
      path: `M 0 ${secondLeft} L ${width} ${secondRight} V ${height} H 0 Z`,
      imageTop: secondLeft,
      imageHeight: height - secondLeft,
      touchTop: secondRight,
      touchHeight: height - secondRight,
    },
  ] as const;

  return {
    height,
    slant,
    panels,
    seams: `M 0 ${firstLeft} L ${width} ${firstRight} M 0 ${secondLeft} L ${width} ${secondRight}`,
  };
}
