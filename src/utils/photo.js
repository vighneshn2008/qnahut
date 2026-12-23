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

const LONGEST_EDGE = 1400;

/** Shrinks a picture to what a projector can show, keeping its shape. */
export async function fitPicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = Math.min(1, LONGEST_EDGE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.86);
  } catch {
    throw new Error('That picture could not be opened.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

const MAX_SOUND_BYTES = 8 * 1024 * 1024;

export function readSound(file) {
  if (file.size > MAX_SOUND_BYTES) {
    return Promise.reject(new Error('That sound is over 8 MB. Use a shorter clip or an MP3.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('That sound could not be opened.'));
    reader.readAsDataURL(file);
  });
}
