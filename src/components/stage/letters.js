import * as THREE from 'three';

/**
 * QNAHUT as solid 3D letters. The outlines are those of the brand's typeface,
 * Unbounded at weight 800, in thousandths of the type size.
 */
const LETTERS = [
  {
    width: 971,
    outline:
      '945,-58 662,-58 616,-4 562,-13 499,-17 440,-16 378,-9 319,5 266,24 216,49 172,80 144,104 122,127 101,154 82,184 66,215 53,248 42,290 37,327 34,363 35,405 40,449 48,485 59,518 78,558 96,589 116,616 141,643 174,672 208,696 251,719 292,736 336,750 379,759 430,765 480,767 539,765 592,759 634,750 678,736 720,719 762,696 799,670 830,643 854,616 876,587 899,547 914,511 926,468 933,431 936,387 935,345 930,299 920,256 908,223 893,192 870,154 843,121 814,92',
    hole: '324,242 350,223 378,209 413,198 447,192 345,312 621,312 665,262 681,286 692,312 699,343 701,368 700,399 696,425 685,456 671,481 646,508 610,533 570,549 523,558 473,560 418,553 378,541 340,520 312,496 289,464 277,432 270,392 271,344 280,307 289,286 300,269',
  },
  {
    width: 983,
    outline: '65,0 65,750 366,750 693,265 693,750 919,750 919,0 627,0 290,499 290,0',
  },
  {
    width: 977,
    outline: '-1,0 334,750 642,750 978,0 729,0 672,135 304,135 247,0',
    hole: '382,321 594,321 488,574',
  },
  {
    width: 947,
    outline:
      '65,0 65,750 298,750 298,485 649,485 649,750 882,750 882,0 649,0 649,279 298,279 298,0',
  },
  {
    width: 884,
    outline:
      '141,97 112,133 87,175 69,223 59,270 55,323 55,750 288,750 288,334 294,289 302,266 313,246 328,228 344,215 364,204 386,197 435,190 468,192 496,196 520,204 536,213 553,225 569,244 580,263 588,284 593,310 595,338 595,750 828,750 828,323 824,269 812,216 790,165 762,121 727,82 698,58 666,37 630,19 591,4 555,-6 515,-12 471,-16 425,-17 385,-14 342,-8 299,2 261,16 232,29 197,50 167,73',
  },
  {
    width: 829,
    outline: '298,0 298,543 20,543 20,750 809,750 809,543 531,543 531,0',
  },
];

const pointsOf = (text) =>
  text.split(' ').map((pair) => new THREE.Vector2(...pair.split(',').map((n) => n / 1000)));

/** One geometry per letter, standing on the ground in the middle of its own space. */
export function letterShapes({ size = 1, depth = 0.24 } = {}) {
  let x = 0;
  const letters = LETTERS.map(({ width, outline, hole }) => {
    const shape = new THREE.Shape(pointsOf(outline));
    if (hole) shape.holes.push(new THREE.Path(pointsOf(hole)));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.018,
      bevelOffset: -0.018,
      bevelSegments: 3,
    });
    const wide = width / 1000;
    geometry.translate(-wide / 2, 0, -depth / 2).scale(size, size, size);
    const letter = { geometry, x: (x + wide / 2) * size };
    x += wide;
    return letter;
  });
  return letters.map((letter) => ({ ...letter, x: letter.x - (x * size) / 2 }));
}
