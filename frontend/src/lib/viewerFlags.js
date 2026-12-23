/**
 * Feature gate for the real-time primitive 3D viewer (ControllerViewer3D).
 *
 * Single source of truth: the "3D view" tab on the ZIPI Controller product
 * page and the Photo / 3D toggle on the showcase gallery both read this flag,
 * so flipping it to `false` hides the viewer everywhere at once. The viewer
 * chunk itself is loaded lazily, so nothing three.js-related is downloaded
 * while the flag is off or the tab is unopened.
 */
export const ENABLE_PRIMITIVE_3D = true;
