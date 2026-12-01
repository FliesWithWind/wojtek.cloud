// Hero crops of src/assets/photos/at-the-helm.jpg (2000 x 1333), cut by scripts/crop-hero.mjs into
// src/assets/hero/. Boxes are in source pixels, measured on the photograph by eye and checked by
// tests/hero-crop.test.mjs: the head and upper body must stay inside every box with a clear margin.
export const SOURCE = { file: 'src/assets/photos/at-the-helm.jpg', width: 2000, height: 1333 };

// Measured on the source: cap top to beard, and the whole upper body down to the hand on the wheel.
export const HEAD = { left: 840, top: 30, right: 1050, bottom: 250 };
export const BODY = { left: 740, top: 30, right: 1225, bottom: 720 };

type Box = { left: number; top: number; width: number; height: number };
export const CROPS: Record<'wide' | 'phone', Box & { out: string }> = {
  // 3:4 portrait for the desktop frame: the owner centred on the face, the wheel in the lower half.
  wide: { left: 480, top: 0, width: 1000, height: 1333, out: 'src/assets/hero/helm-wide.jpg' },
  // Square for phones: face in the top fifth, wheel still in frame.
  phone: { left: 380, top: 0, width: 1200, height: 1200, out: 'src/assets/hero/helm-phone.jpg' },
};
