const SIZE = 320;

/** Crops a picture to a small square, so photos never slow the quiz down. */
export async function squarePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const edge = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.getContext('2d').drawImage(
      image,
      (image.naturalWidth - edge) / 2,
      // Faces sit above the middle of a tall photo.
      (image.naturalHeight - edge) * 0.35,
      edge,
      edge,
      0,
      0,
      SIZE,
      SIZE,
    );
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch {
    throw new Error('That picture could not be opened.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
