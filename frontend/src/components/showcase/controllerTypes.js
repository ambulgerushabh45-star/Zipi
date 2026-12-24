/**
 * Shared controller type definitions for the Zipi Controller reveal page
 * and 3D viewer. Military uses a plain solid olive green (no camo/leaf pattern).
 */
export const CONTROLLER_TYPES = [
  {
    id: 'original',
    label: 'Original',
    swatch: '#2382d6',
    swatchSecondary: '#9aa3ad',
    description: 'Original grey chassis with blue accents, black antennas and display.',
    // 3D PBR material colours
    colors: {
      lightGrey: 0x9aa3ad,
      midGrey: 0x6f7882,
      darkGrey: 0x3b4148,
      gripRubber: 0x2c3035,
      accent: 0x2382d6,
      accentDark: 0x165a9c,
    },
    // Subtle colour tint for the single-image PHOTO stage (none for Original)
    photoTint: null,
  },
  {
    id: 'surveillance',
    label: 'Surveillance',
    swatch: '#c4ccd4',
    swatchSecondary: '#7e8894',
    description: 'Silver finish chassis with matte slate trim, black antennas and display.',
    colors: {
      lightGrey: 0xd0d6dd,
      midGrey: 0xaab2bc,
      darkGrey: 0x66707c,
      gripRubber: 0x3c424a,
      accent: 0x8f99a4,
      accentDark: 0x5c6672,
    },
    photoTint: 'grayscale(1) brightness(1.14) contrast(1.06)',
  },
  {
    id: 'agriculture',
    label: 'Agriculture',
    swatch: '#b89168',
    swatchSecondary: '#8c6946',
    description: 'Almond brown chassis with warm brown trim, black antennas and display.',
    colors: {
      lightGrey: 0xc9a882,
      midGrey: 0xa6825b,
      darkGrey: 0x5e442c,
      gripRubber: 0x3d2c1d,
      accent: 0x8c633c,
      accentDark: 0x5e3f23,
    },
    photoTint: 'sepia(0.82) saturate(1.18) brightness(0.96) contrast(1.04) hue-rotate(-10deg)',
  },
  {
    id: 'military',
    label: 'Military',
    swatch: '#4a5d3a',
    swatchSecondary: '#354529',
    description: 'Plain solid olive green chassis, matte finish, black antennas and display.',
    colors: {
      lightGrey: 0x5c7048,
      midGrey: 0x4a5d3a,
      darkGrey: 0x324026,
      gripRubber: 0x242e1c,
      accent: 0x3d4f2f,
      accentDark: 0x28361e,
    },
    photoTint: 'sepia(0.75) hue-rotate(48deg) saturate(1.1) brightness(0.82) contrast(1.08)',
  },
];

export function getControllerType(id) {
  return CONTROLLER_TYPES.find((t) => t.id === id) || CONTROLLER_TYPES[0];
}
