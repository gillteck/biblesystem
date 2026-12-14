/** Largest whole-pixel font size that fits; measurements use unscaled stage coordinates. */
export function fitFontSize(maxSize: number, fits: (size: number) => boolean): number {
  let low = 1;
  let high = Math.max(1, Math.floor(maxSize));
  let best = 1;
  while (low <= high) {
    const size = Math.floor((low + high) / 2);
    if (fits(size)) {
      best = size;
      low = size + 1;
    } else {
      high = size - 1;
    }
  }
  return best;
}