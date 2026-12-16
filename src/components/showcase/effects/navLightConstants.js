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