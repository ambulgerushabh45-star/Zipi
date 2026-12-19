/**
 * Navigation light positions as percentages of the drone image container.
 * Adjust these constants to position lights on different drone models.
 */
export const NAV_LIGHT_POSITIONS = {
  // Red (port/left) - front left arm tip
  red: { left: '18%', top: '38%' },
  // Green (starboard/right) - front right arm tip
  green: { left: '82%', top: '38%' },
  // White strobe - rear center (tail)
  strobe: { left: '50%', top: '68%' },
  // White anti-collision - top center (body)
  beacon: { left: '50%', top: '32%' },
};

// Controller-specific navigation light positions (for Zipi Controller)
// These are percentages of the controller image container
export const CONTROLLER_NAV_LIGHT_POSITIONS = {
  // Blue accent light strip at bottom - left end
  leftStrip: { left: '15%', top: '88%' },
  // Blue accent light strip at bottom - right end
  rightStrip: { left: '85%', top: '88%' },
  // Power button indicator (top center)
  powerIndicator: { left: '50%', top: '12%' },
  // Status LED near screen (top right)
  statusLed: { left: '88%', top: '22%' },
};

// For backward compatibility, also provide a map of product IDs to their light positions
export const PRODUCT_NAV_LIGHT_POSITIONS = {
  'recon-raven': NAV_LIGHT_POSITIONS,
  'guardian-sentry': {
    red: { left: '15%', top: '40%' },
    green: { left: '85%', top: '40%' },
    strobe: { left: '50%', top: '70%' },
    beacon: { left: '50%', top: '30%' },
  },
  'valkyrie-sar': {
    red: { left: '20%', top: '35%' },
    green: { left: '80%', top: '35%' },
    strobe: { left: '50%', top: '65%' },
    beacon: { left: '50%', top: '33%' },
  },
  'terra-spray-x40': {
    red: { left: '15%', top: '42%' },
    green: { left: '85%', top: '42%' },
    strobe: { left: '50%', top: '72%' },
    beacon: { left: '50%', top: '28%' },
  },
  'agriscan-ndvi': {
    red: { left: '18%', top: '38%' },
    green: { left: '82%', top: '38%' },
    strobe: { left: '50%', top: '68%' },
    beacon: { left: '50%', top: '32%' },
  },
  'fieldmapper-aero': {
    red: { left: '18%', top: '38%' },
    green: { left: '82%', top: '38%' },
    strobe: { left: '50%', top: '68%' },
    beacon: { left: '50%', top: '32%' },
  },
  'apex-pro': {
    red: { left: '18%', top: '38%' },
    green: { left: '82%', top: '38%' },
    strobe: { left: '50%', top: '68%' },
    beacon: { left: '50%', top: '32%' },
  },
  'zipi-controller': CONTROLLER_NAV_LIGHT_POSITIONS,
};