/** The largest size with the picture's proportions that fits the box (for receipt images). */
export function fitInBox(
  picture: { readonly width: number; readonly height: number },
  boxWidth: number,
  boxHeight: number,
): { width: number; height: number } {
  if (picture.width <= 0 || picture.height <= 0) {
    return { width: 0, height: 0 };
  }
  const scale = Math.min(boxWidth / picture.width, boxHeight / picture.height);
  return { width: picture.width * scale, height: picture.height * scale };
}
