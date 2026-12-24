import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import useDeviceProfile from '@/hooks/useDeviceProfile';

/**
 * Real-time 3D viewer for the ZIPI Controller.
 *
 * - The model is built from primitives only (rounded boxes, cylinders, spheres,
 *   rings, an extruded trapezoid) with proportions expressed as fractions of a
 *   total width of 1.0. It makes no claims about size, weight or specifications.
 * - Materials are grouped as shell / accents / frame / sticks / antennas /
 *   icon / toggles and tween 300 ms between the manifest colourways; the
 *   screen, the octagonal recesses and the antenna rods stay black throughout.
 * - Drag orbits, wheel/pinch zooms (distance + polar limits keep the model in
 *   frame), view buttons ease the camera over ~600 ms.
 * - Look: radial spotlight backdrop, a PMREM RoomEnvironment for image based
 *   lighting, a cool white rim light, plus a ground shadow ellipse and a faint
 *   ground ring with the live angle label.
 * - Rendering pauses when the tab is hidden or the viewer scrolls off-screen,
 *   pixel ratio is capped (2, or 1.5 on low-power devices) and every geometry,
 *   material, texture, environment and the renderer are disposed on unmount.
 * - No auto-rotate for prefers-reduced-motion. If WebGL is unavailable or
 *   anything fails, the first Design prototype photo is shown instead — never
 *   a blank box.
 */

const VIEW_PRESETS = [
  { id: 'iso', label: '3D ISO', theta: Math.PI / 4, phi: 1.13 },
  { id: 'front', label: 'FRONT', theta: 0, phi: Math.PI / 2 },
  { id: 'right', label: 'RIGHT', theta: Math.PI / 2, phi: Math.PI / 2 },
  { id: 'rear', label: 'REAR', theta: Math.PI, phi: Math.PI / 2 },
  { id: 'left', label: 'LEFT', theta: (3 * Math.PI) / 2, phi: Math.PI / 2 },
  { id: 'top', label: 'TOP', theta: 0, phi: 0.2 },
  { id: 'bottom', label: 'BOTTOM', theta: 0, phi: Math.PI - 0.2 },
];

const VIEW_MS = 600; // camera view transitions ≈ 600 ms
const ZOOM_MS = 320;
/* Auto-rotate resumes this long after the last drag/wheel gesture ends. */
const AUTO_ROTATE_RESUME_MS = 3000;
/* A double-tap (touch) within this window and distance resets the camera. */
const TAP_RESET_MS = 320;
const TAP_RESET_PX = 24;
const DEFAULT_DISTANCE = 2.3;
const MIN_DISTANCE = 1.4;
const MAX_DISTANCE = 3.8;
const MIN_POLAR = 0.16;
const MAX_POLAR = Math.PI - 0.16;
const TARGET = new THREE.Vector3(0, 0.06, 0);
const CARDINALS = ['FRONT', 'RIGHT', 'REAR', 'LEFT'];

/* ------------------------------------------------------------- colourways */
/* Concept renders only: colours never imply size, weight or specifications.
   Material groups tween between colourways over 300 ms. Fixed in EVERY
   colourway: the screen, the octagonal grip recesses and the vent dots stay
   black, and the left-grip toggle stays red. */
const COLOURWAY_TWEEN_MS = 300;
const COLOUR_ROLES = ['shell', 'accents', 'frame', 'sticks', 'antennas', 'icon', 'toggles'];

const BASE_COLOURWAYS = [
  {
    id: 'original',
    name: 'Original',
    palette: ['#0B0B0C', '#F2F2F2', '#2F7CFF', '#C0392B'],
    shell: '#0B0B0C',
    accents: '#F2F2F2',
    frame: '#111111',
    sticks: '#0B0B0C',
    antennas: '#0B0B0C',
    icon: '#2F7CFF',
    toggles: '#C0392B',
  },
  {
    id: 'agriculture',
    name: 'Agriculture',
    palette: ['#8B6B4A', '#E8D9C3', '#000000', '#C0392B'],
    shell: '#8B6B4A',
    accents: '#E8D9C3',
    frame: '#000000',
    sticks: '#000000',
    antennas: '#000000',
    icon: '#2F7CFF',
    toggles: '#C0392B',
  },
  {
    id: 'surveillance',
    name: 'Surveillance',
    palette: ['#2B2F36', '#5B636E', '#22D3EE', '#C0392B'],
    shell: '#2B2F36',
    accents: '#5B636E',
    frame: '#000000',
    sticks: '#000000',
    antennas: '#000000',
    icon: '#22D3EE',
    toggles: '#C0392B',
  },
  {
    id: 'military',
    name: 'Military',
    palette: ['#4B5320', '#8B7B5A', '#000000', '#C0392B'],
    // Grips + top corners olive, accent strips tan, centre block / screen
    // frame / sticks / antennas black. The blue power icon stays blue.
    shell: '#4B5320',
    accents: '#8B7B5A',
    frame: '#000000',
    sticks: '#000000',
    antennas: '#000000',
    icon: '#2F7CFF',
    toggles: '#C0392B',
  },
];

/* A blue colourway only exists when the manifest lists one; when it does, the
   accent strips and the four left-grip buttons take #1E6BFF (both are the
   `accents` material group). */
const BLUE_COLOURWAY = {
  id: 'blue',
  name: 'Blue',
  palette: ['#0B0B0C', '#1E6BFF', '#2F7CFF', '#C0392B'],
  shell: '#0B0B0C',
  accents: '#1E6BFF',
  frame: '#111111',
  sticks: '#0B0B0C',
  antennas: '#0B0B0C',
  icon: '#2F7CFF',
  toggles: '#C0392B',
};

const manifestListsBlue = (product) =>
  Array.isArray(product?.colourways) &&
  product.colourways.some((way) => way && /blue/i.test(`${way.id || ''} ${way.name || ''}`));

const colourwaysFor = (product) =>
  manifestListsBlue(product) ? [...BASE_COLOURWAYS, BLUE_COLOURWAY] : BASE_COLOURWAYS;

const findColourway = (id, list = BASE_COLOURWAYS) =>
  list.find((entry) => entry.id === id) || list[0];

/* ------------------------------------------------------------ display modes */
const MODE_TWEEN_MS = 300;
const DISPLAY_MODES = [
  { id: 'solid', name: 'SOLID' },
  { id: 'white', name: 'WHITE' },
  { id: 'hologram', name: 'HOLOGRAM' },
  { id: 'xray', name: 'X-RAY' },
];
const MODE_STATE = {
  solid: { white: false, cyan: false, opacity: 1, wire: false, edge: 0, matte: false, glow: 0 },
  white: { white: true, cyan: false, opacity: 1, wire: false, edge: 0, matte: true, glow: 0 },
  hologram: { white: false, cyan: true, opacity: 0.55, wire: true, edge: 0, matte: false, glow: 1 },
  xray: { white: false, cyan: false, opacity: 0.15, wire: false, edge: 0.7, matte: false, glow: 0 },
};
const WHITE_COLOR = new THREE.Color(0xf4f6f8);
const CYAN_COLOR = new THREE.Color(0x22d3ee);
const BLACK_COLOR = new THREE.Color(0x000000);

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wrapAngle = (angle) => ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
const shortestDelta = (from, to) => {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
};

/* ------------------------------------------------------------------ model */

function roundedRectShape(w, h, rTop, rBottom) {
  const x = -w / 2;
  const y = -h / 2;
  const rt = Math.min(rTop, w / 2, h / 2);
  const rb = Math.min(rBottom, w / 2, h / 2);
  const shape = new THREE.Shape();
  shape.moveTo(x + rt, y + h);
  shape.lineTo(x + w - rt, y + h);
  shape.quadraticCurveTo(x + w, y + h, x + w, y + h - rt);
  shape.lineTo(x + w, y + rb);
  shape.quadraticCurveTo(x + w, y, x + w - rb, y);
  shape.lineTo(x + rb, y);
  shape.quadraticCurveTo(x, y, x, y + rb);
  shape.lineTo(x, y + h - rt);
  shape.quadraticCurveTo(x, y + h, x + rt, y + h);
  return shape;
}

/** Rounded box from an extruded rounded rectangle (bevel softens every edge).
 *  `hole` optionally punches a rounded rectangular opening through it, which
 *  is what lets the display sit genuinely recessed behind a thin frame. */
function roundedBox(w, h, d, r, material, rBottom = r, hole = null) {
  const bevel = Math.min(0.006, d / 4, w / 4, h / 4);
  const shape = roundedRectShape(
    Math.max(0.002, w - bevel * 2),
    Math.max(0.002, h - bevel * 2),
    Math.max(0.001, r - bevel),
    Math.max(0.001, rBottom - bevel)
  );
  if (hole) {
    const [holeW, holeH, holeR] = hole;
    const inner = roundedRectShape(holeW, holeH, holeR, holeR);
    shape.holes.push(new THREE.Path(inner.getPoints(32)));
  }
  const depth = Math.max(0.002, d - bevel * 2);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geometry, material);
}

/** Trapezoid plate (wider at the bottom) extruded to a shallow depth. */
function trapezoidPlate(wTop, wBottom, h, d, material) {
  const shape = new THREE.Shape();
  shape.moveTo(-wBottom / 2, -h / 2);
  shape.lineTo(wBottom / 2, -h / 2);
  shape.lineTo(wTop / 2, h / 2);
  shape.lineTo(-wTop / 2, h / 2);
  shape.closePath();
  const bevel = Math.min(0.003, d / 4, h / 4);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 4,
  });
  geometry.translate(0, 0, -Math.max(0.002, d - bevel * 2) / 2);
  return new THREE.Mesh(geometry, material);
}

/**
 * Handheld console built from primitives. Total width ≈ 1.0:
 * display slab 0.55 × 0.31, grips 0.25 each, lower block 0.5 × 0.12,
 * antennas 0.12 tall, body depth 0.12.
 */
function buildController() {
  const group = new THREE.Group();

  /* Materials are tagged with a colourway group in userData. The groups in
     COLOUR_ROLES (shell, accents, frame, sticks, antennas, icon, toggles)
     tween between colourways; everything else (screen, recesses, vent dots)
     stays black in every colourway. */
  const tag = (mat, role) => {
    mat.userData.role = role;
    mat.userData.base0 = mat.color.clone();
    mat.userData.emissive0 = mat.emissive ? mat.emissive.clone() : null;
    mat.userData.emissiveI0 = mat.emissiveIntensity ?? 1;
    mat.userData.rough0 = mat.roughness ?? null;
    mat.userData.metal0 = mat.metalness ?? null;
    return mat;
  };

  // shell: grips + antenna bases (the "top corners" of the body)
  const shellMat = tag(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.55, metalness: 0.25 }), 'shell');
  // accents: grip strips, stick rings, the four buttons, the light toggle,
  // the fine side lines on the display frame — and, when the manifest lists a
  // blue colourway, these all become #1E6BFF.
  const accentMat = tag(new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.35, metalness: 0.05 }), 'accents');
  // frame: display frame + lower centre block + rear plate
  const frameMat = tag(new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5, metalness: 0.3 }), 'frame');
  const stickMat = tag(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.42, metalness: 0.2 }), 'sticks');
  const antennaMat = tag(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.5, metalness: 0.15 }), 'antennas');
  // icon: the blue power glyph on the trapezoid plate
  const iconMat = tag(new THREE.MeshStandardMaterial({
    color: 0x2f7cff,
    emissive: 0x2f7cff,
    emissiveIntensity: 0.7,
    roughness: 0.3,
    metalness: 0,
  }), 'icon');
  // toggles: the left-grip red toggle, red in every colourway
  const toggleMat = tag(new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.45, metalness: 0.1 }), 'toggles');
  const screenMat = tag(new THREE.MeshStandardMaterial({ color: 0x02050a, roughness: 0.08, metalness: 0.7 }), 'screen');
  const recessMat = tag(new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: 0.85, metalness: 0 }), 'recess');
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xbfe9ff,
    transparent: true,
    opacity: 0.05,
    depthWrite: false,
  });
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.05,
    depthWrite: false,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x00c8e8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const tickMat = new THREE.MeshBasicMaterial({ color: 0x00c8e8, transparent: true, opacity: 0.35 });

  /* Central display: a thin frame with a real opening, the black screen
     recessed behind it, fine light side lines on the frame face, then the
     faint glass and streak. Outer slab 0.55 × 0.31, opening 0.50 × 0.26. */
  const bezel = roundedBox(0.55, 0.31, 0.09, 0.03, frameMat, 0.03, [0.5, 0.26, 0.012]);
  bezel.position.set(0, 0.13, 0);
  group.add(bezel);

  // Recessed: the screen's front face sits 0.005 behind the frame's front.
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.25, 0.02), screenMat);
  screen.position.set(0, 0.13, 0.03);
  group.add(screen);

  // Fine light side lines flanking the display, proud of the frame face.
  [-1, 1].forEach((side) => {
    const sideLine = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.24, 0.006), accentMat);
    sideLine.position.set(side * 0.265, 0.13, 0.045);
    group.add(sideLine);
  });

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.25), glassMat);
  glass.position.set(0, 0.13, 0.0415);
  group.add(glass);

  const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.05), streakMat);
  streak.position.set(-0.06, 0.17, 0.042);
  streak.rotation.z = -0.42;
  group.add(streak);

  /* Grips (left / right): shell body, light accent strips on the lower and
     rear edges, an octagonal recess with a light ring holding a black
     thumbstick, then the per-side controls. */
  const makeGrip = (side) => {
    const grip = new THREE.Group();

    const body = roundedBox(0.25, 0.36, 0.12, 0.03, shellMat, 0.09);
    grip.add(body);

    // Lower edge strip
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.024, 0.126), accentMat);
    strip.position.set(0, -0.16, 0);
    grip.add(strip);

    // Rear edge strip
    const rearStrip = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.02, 0.012), accentMat);
    rearStrip.position.set(0, -0.06, -0.062);
    grip.add(rearStrip);

    /* Octagonal recess with a light ring holding a black thumbstick */
    const recess = new THREE.Mesh(new THREE.CircleGeometry(0.062, 8), recessMat);
    recess.position.set(0, 0.055, 0.061);
    grip.add(recess);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.062, 0.076, 8), accentMat);
    ring.position.set(0, 0.055, 0.063);
    grip.add(ring);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.045, 18), stickMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.055, 0.084);
    grip.add(shaft);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.031, 20, 14), stickMat);
    cap.position.set(0, 0.055, 0.104);
    grip.add(cap);

    if (side < 0) {
      /* Left grip: red toggle outboard of the stick, plus a 2x2 grid of four
         light-grey buttons below it. */
      const redToggle = roundedBox(0.026, 0.05, 0.016, 0.007, toggleMat);
      redToggle.position.set(-0.1, 0.055, 0.066);
      grip.add(redToggle);

      const offsets = [
        [-0.027, 0.027],
        [0.027, 0.027],
        [-0.027, -0.027],
        [0.027, -0.027],
      ];
      offsets.forEach(([bx, by]) => {
        const button = roundedBox(0.042, 0.042, 0.014, 0.008, accentMat);
        button.position.set(bx, -0.075 + by, 0.064);
        grip.add(button);
      });
    } else {
      /* Right grip: light toggle outboard of the stick, a round ball-style
         joystick at its lower right, and a light socket ring around it. */
      const lightToggle = roundedBox(0.026, 0.05, 0.016, 0.007, accentMat);
      lightToggle.position.set(0.1, 0.055, 0.066);
      grip.add(lightToggle);

      const socket = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 10, 26), accentMat);
      socket.position.set(0.055, -0.085, 0.063);
      grip.add(socket);

      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.033, 20, 14), stickMat);
      ball.position.set(0.055, -0.085, 0.072);
      grip.add(ball);
    }

    grip.position.set(side * 0.375, -0.02, 0);
    return grip;
  };

  group.add(makeGrip(-1));
  group.add(makeGrip(1));

  /* Lower centre block (0.5 × 0.12, depth 0.12): vent dots across its top
     face and the blue power icon on a trapezoid plate. */
  const block = roundedBox(0.5, 0.12, 0.12, 0.02, frameMat);
  block.position.set(0, -0.085, 0.015);
  group.add(block);

  const ventGeometry = new THREE.CylinderGeometry(0.006, 0.006, 0.006, 10);
  for (let i = -4; i <= 4; i += 1) {
    [0.053, 0.066].forEach((z) => {
      const dot = new THREE.Mesh(ventGeometry, recessMat);
      dot.position.set(i * 0.05, -0.025, z);
      group.add(dot);
    });
  }

  const plate = trapezoidPlate(0.062, 0.078, 0.05, 0.012, frameMat);
  plate.position.set(0, -0.085, 0.078);
  group.add(plate);

  const powerArc = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0024, 8, 26, Math.PI * 1.6), iconMat);
  powerArc.position.set(0, -0.088, 0.085);
  powerArc.rotation.z = Math.PI * 0.7;
  group.add(powerArc);

  const powerStem = new THREE.Mesh(new THREE.BoxGeometry(0.0048, 0.017, 0.003), iconMat);
  powerStem.position.set(0, -0.077, 0.085);
  group.add(powerStem);

  /* Rear flat plate carrying a vent grille */
  const rearPlate = roundedBox(0.5, 0.26, 0.014, 0.02, frameMat);
  rearPlate.position.set(0, 0.02, -0.052);
  group.add(rearPlate);

  const slatGeometry = new THREE.BoxGeometry(0.32, 0.012, 0.008);
  for (let row = 0; row < 5; row += 1) {
    const slat = new THREE.Mesh(slatGeometry, recessMat);
    slat.position.set(0, 0.1 - row * 0.038, -0.058);
    group.add(slat);
  }

  /* Two thin antennas rising from the top corners, angled outward (0.12 tall) */
  const makeAntenna = (side) => {
    const antenna = new THREE.Group();

    const base = roundedBox(0.034, 0.02, 0.05, 0.006, shellMat);
    base.position.y = 0.004;
    antenna.add(base);

    const rodGeometry = new THREE.CylinderGeometry(0.008, 0.009, 0.12, 12);
    rodGeometry.translate(0, 0.06, 0);
    const rod = new THREE.Mesh(rodGeometry, antennaMat);
    antenna.add(rod);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), antennaMat);
    tip.position.y = 0.12;
    antenna.add(tip);

    antenna.position.set(side * 0.235, 0.285, 0);
    antenna.rotation.z = side * -0.26;
    return antenna;
  };

  group.add(makeAntenna(-1));
  group.add(makeAntenna(1));

  /* Faint ground ring with cardinal ticks */
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.514, 96), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = -0.213;
  group.add(groundRing);

  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.002, 0.03), tickMat);
    tick.position.set(Math.sin(angle) * 0.507, -0.213, Math.cos(angle) * 0.507);
    tick.rotation.y = angle;
    group.add(tick);
  }

  /* Gentle floating shadow ellipse under the model (soft radial gradient) */
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shadowCtx = shadowCanvas.getContext('2d');
  if (shadowCtx) {
    const gradient = shadowCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(0,0,0,0.85)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.35)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    shadowCtx.fillStyle = gradient;
    shadowCtx.fillRect(0, 0, 128, 128);
  }
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.212;
  shadow.renderOrder = -1;
  shadow.userData.isShadow = true;
  group.add(shadow);

  return group;
}

/* --------------------------------------------------------------- component */

export default function ControllerViewer3D({ product }) {
  const prefersReducedMotion = useReducedMotion();
  const { saveData, slowConnection } = useDeviceProfile();
  const lowPower = Boolean(
    saveData ||
      slowConnection ||
      (typeof navigator !== 'undefined' &&
        Number(navigator.hardwareConcurrency) > 0 &&
        Number(navigator.hardwareConcurrency) <= 2) ||
      (typeof navigator !== 'undefined' &&
        Number(navigator.deviceMemory) > 0 &&
        Number(navigator.deviceMemory) <= 2)
  );

  const hostRef = useRef(null);
  const apiRef = useRef(null);
  const lowPowerRef = useRef(lowPower);
  const autoRotateRef = useRef(false);
  const reducedRef = useRef(false);
  const [searchParams] = useSearchParams();

  const [fallback, setFallback] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [activeView, setActiveView] = useState('iso');
  const [autoRotate, setAutoRotate] = useState(false);
  const [angleLabel, setAngleLabel] = useState('FRONT 0°');
  const [ready, setReady] = useState(false);
  // First-view hint ("Drag to rotate · Pinch to zoom") — fades for good after
  // the first interaction with the viewer.
  const [hintHidden, setHintHidden] = useState(false);
  // Timestamp until which auto-rotate stays paused (Infinity while dragging).
  const rotateResumeAtRef = useRef(0);
  // Last touch tap, for double-tap-to-reset (mice use dblclick).
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  // Where the current touch gesture started, so only real taps (not drags)
  // count towards a double-tap.
  const stageDownRef = useRef(null);

  // Colourway comes from the URL query (?colour=military), written by the
  // shared "Colour options (concept renders)" panel on the product page.
  // The 3D view shows exactly the colourways the manifest lists (plus blue
  // only when the manifest itself lists one).
  const colourways = useMemo(() => colourwaysFor(product), [product]);
  const colourwaysRef = useRef(colourways);
  useEffect(() => {
    colourwaysRef.current = colourways;
  }, [colourways]);

  const rawColour = searchParams.get('colour');
  const colourId = colourways.some((entry) => entry.id === rawColour) ? rawColour : 'original';
  const [modeId, setModeId] = useState('solid');

  const colourRef = useRef(colourId);
  const modeRef = useRef(modeId);
  const readyRef = useRef(false);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    reducedRef.current = Boolean(prefersReducedMotion);
  }, [prefersReducedMotion]);

  // No auto-rotate by default when the user prefers reduced motion.
  useEffect(() => {
    setAutoRotate(!prefersReducedMotion);
  }, [prefersReducedMotion]);

  // Push colourway / display-mode choices into the three.js scene.
  useEffect(() => {
    colourRef.current = colourId;
    apiRef.current?.setColour(colourId);
  }, [colourId]);

  useEffect(() => {
    modeRef.current = modeId;
    apiRef.current?.setMode(modeId);
  }, [modeId]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let disposed = false;
    readyRef.current = false;
    setReady(false);
    let renderer = null;
    let rafId = 0;
    let inView = true;
    let pageVisible = document.visibilityState !== 'hidden';
    let lastLabel = 'FRONT 0°';
    let environment = null;
    let environmentScene = null;
    let backgroundTexture = null;
    const cam = { anim: null };

    /* WebGL availability / runtime errors fall back to the product photo. */
    const enterFallback = () => {
      if (disposed) return;
      stopLoop();
      renderer?.domElement?.remove?.();
      setFallback(true);
    };

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback(true);
      return undefined;
    }

    if (!renderer.getContext()) {
      renderer.dispose();
      setFallback(true);
      return undefined;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPowerRef.current ? 1.5 : 2));

    const canvas = renderer.domElement;
    canvas.className = 'block h-full w-full';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      enterFallback();
    });
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

    /* Radial spotlight backdrop #24364a → #060d18, generated in code. */
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 256;
    bgCanvas.height = 256;
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      const bgGradient = bgCtx.createRadialGradient(128, 104, 8, 128, 128, 178);
      bgGradient.addColorStop(0, '#24364a');
      bgGradient.addColorStop(1, '#060d18');
      bgCtx.fillStyle = bgGradient;
      bgCtx.fillRect(0, 0, 256, 256);
      const bgTexture = new THREE.CanvasTexture(bgCanvas);
      bgTexture.colorSpace = THREE.SRGBColorSpace;
      scene.background = bgTexture;
      backgroundTexture = bgTexture;
    }

    /* Soft three-point lighting with a cool white rim, plus a PMREM
       RoomEnvironment for image based lighting (no external HDR files). */
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
    keyLight.position.set(2.4, 3.2, 2.2);
    const fillLight = new THREE.DirectionalLight(0x9fd6ff, 0.9);
    fillLight.position.set(-2.6, 1.1, 1.8);
    const rimLight = new THREE.DirectionalLight(0xdfefff, 1.7);
    rimLight.position.set(-1.2, 2.4, -2.8);
    const hemisphere = new THREE.HemisphereLight(0x9adfff, 0x0a1220, 0.5);
    const ambient = new THREE.AmbientLight(0x1e2a3d, 0.45);
    scene.add(keyLight, fillLight, rimLight, hemisphere, ambient);

    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      environmentScene = new RoomEnvironment();
      environment = pmrem.fromScene(environmentScene, 0.04);
      pmrem.dispose();
      if (environment) {
        scene.environment = environment.texture;
        scene.environmentIntensity = 0.55;
      }
    } catch {
      environment = null;
      environmentScene = null;
    }

    const model = buildController();
    scene.add(model);
    const shadow = model.children.find((child) => child.userData.isShadow);

    /* Colourway-managed materials + x-ray edge outlines on the larger parts. */
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x00c8e8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const managed = [];
    const seenMaterials = new Set();
    model.traverse((object) => {
      const material = object.material;
      if (material && material.userData.role && !seenMaterials.has(material)) {
        seenMaterials.add(material);
        managed.push(material);
      }
      if (object.isMesh && !object.userData.isShadow && object.geometry.type !== 'PlaneGeometry') {
        object.geometry.computeBoundingSphere();
        const radius = object.geometry.boundingSphere?.radius ?? 0;
        if (radius >= 0.05) {
          object.add(new THREE.LineSegments(new THREE.EdgesGeometry(object.geometry, 24), edgeMaterial));
        }
      }
    });

    /* Appearance state: colourway tween + display-mode tween. */
    const roleColors = {};
    const initialColour = findColourway(colourRef.current, colourwaysRef.current);
    COLOUR_ROLES.forEach((role) => {
      roleColors[role] = new THREE.Color(initialColour[role]);
    });
    let currentMode = MODE_STATE[modeRef.current] ? modeRef.current : 'solid';
    let modeAnim = null;
    let colourAnim = null;
    let appearanceDirty = true;

    const baseColorFor = (material) => {
      const role = material.userData.role;
      return COLOUR_ROLES.includes(role) ? roleColors[role] : material.userData.base0;
    };

    /* Blend every managed material between two display modes (k = 0..1),
       using the live colourway colours as the "base" look. */
    const applyAppearance = (k, fromMode, toMode) => {
      const from = MODE_STATE[fromMode];
      const to = MODE_STATE[toMode];
      edgeMaterial.opacity = from.edge + (to.edge - from.edge) * k;
      managed.forEach((material) => {
        const fromColor = from.white ? WHITE_COLOR : from.cyan ? CYAN_COLOR : baseColorFor(material);
        const toColor = to.white ? WHITE_COLOR : to.cyan ? CYAN_COLOR : baseColorFor(material);
        material.color.copy(fromColor).lerp(toColor, k);

        const opacity = from.opacity + (to.opacity - from.opacity) * k;
        material.opacity = opacity;
        material.transparent = opacity < 0.999;
        material.depthWrite = opacity > 0.99;

        if ('wireframe' in material) material.wireframe = k >= 0.5 ? to.wire : from.wire;

        if (material.emissive) {
          const fromEm = from.glow > 0 ? CYAN_COLOR : from.white ? BLACK_COLOR : material.userData.emissive0;
          const toEm = to.glow > 0 ? CYAN_COLOR : to.white ? BLACK_COLOR : material.userData.emissive0;
          material.emissive.copy(fromEm).lerp(toEm, k);
          const fromI = from.glow > 0 ? 0.9 : material.userData.emissiveI0;
          const toI = to.glow > 0 ? 0.9 : material.userData.emissiveI0;
          material.emissiveIntensity = fromI + (toI - fromI) * k;
        }

        if (material.roughness !== undefined) {
          const r0 = material.userData.rough0;
          const m0 = material.userData.metal0;
          const fromR = from.matte ? 1 : r0;
          const toR = to.matte ? 1 : r0;
          const fromM = from.matte ? 0 : m0;
          const toM = to.matte ? 0 : m0;
          material.roughness = fromR + (toR - fromR) * k;
          material.metalness = fromM + (toM - fromM) * k;
        }
      });
    };

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false; // orbit + zoom only: the model can never be lost
    controls.minDistance = MIN_DISTANCE;
    controls.maxDistance = MAX_DISTANCE;
    controls.minPolarAngle = MIN_POLAR;
    controls.maxPolarAngle = MAX_POLAR;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 0.7;

    const readSpherical = () => {
      const offset = camera.position.clone().sub(TARGET);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      return { theta: spherical.theta, phi: spherical.phi, distance: spherical.radius };
    };

    const applySpherical = (theta, phi, distance) => {
      const spherical = new THREE.Spherical(
        clamp(distance, MIN_DISTANCE, MAX_DISTANCE),
        clamp(phi, MIN_POLAR, MAX_POLAR),
        theta
      );
      camera.position.setFromSpherical(spherical).add(TARGET);
    };

    const animateTo = (target, duration) => {
      const from = readSpherical();
      const to = {
        theta: target.theta ?? from.theta,
        phi: target.phi ?? from.phi,
        distance: clamp(target.distance ?? from.distance, MIN_DISTANCE, MAX_DISTANCE),
      };
      if (reducedRef.current || duration <= 0) {
        cam.anim = null;
        applySpherical(to.theta, to.phi, to.distance);
        return;
      }
      cam.anim = {
        t0: performance.now(),
        duration,
        from,
        to: {
          theta: from.theta + shortestDelta(from.theta, to.theta),
          phi: to.phi,
          distance: to.distance,
        },
      };
    };

    // A fresh drag/wheel gesture cancels any running camera transition and
    // pauses auto-rotate; rotation resumes AUTO_ROTATE_RESUME_MS (3s) after
    // the gesture ends, so the model settles before it starts turning again.
    controls.addEventListener('start', () => {
      cam.anim = null;
      rotateResumeAtRef.current = Number.POSITIVE_INFINITY;
    });
    controls.addEventListener('end', () => {
      rotateResumeAtRef.current = performance.now() + AUTO_ROTATE_RESUME_MS;
    });

    // The first-view hint ("Drag to rotate · Pinch to zoom") fades away on
    // the very first interaction with the canvas — drag or wheel/pinch.
    const hideHint = () => setHintHidden(true);
    canvas.addEventListener('pointerdown', hideHint, { once: true });
    canvas.addEventListener('wheel', hideHint, { once: true, passive: true });

    apiRef.current = {
      goToView(id) {
        const preset = VIEW_PRESETS.find((view) => view.id === id);
        if (preset) animateTo({ theta: preset.theta, phi: preset.phi }, VIEW_MS);
      },
      zoomBy(factor) {
        const current = readSpherical();
        animateTo({ theta: current.theta, phi: current.phi, distance: current.distance * factor }, ZOOM_MS);
      },
      reset() {
        const iso = VIEW_PRESETS[0];
        animateTo({ theta: iso.theta, phi: iso.phi, distance: DEFAULT_DISTANCE }, VIEW_MS);
      },
      setColour(id) {
        const next = findColourway(id, colourwaysRef.current);
        const from = {};
        const to = {};
        COLOUR_ROLES.forEach((role) => {
          from[role] = roleColors[role].clone();
          to[role] = new THREE.Color(next[role]);
        });
        const changed = COLOUR_ROLES.some((role) => !from[role].equals(to[role]));
        if (!changed) {
          appearanceDirty = true;
          return;
        }
        if (reducedRef.current) {
          COLOUR_ROLES.forEach((role) => roleColors[role].copy(to[role]));
          colourAnim = null;
          appearanceDirty = true;
          return;
        }
        colourAnim = { t0: performance.now(), duration: COLOURWAY_TWEEN_MS, from, to };
      },
      setMode(id) {
        if (!MODE_STATE[id] || (id === currentMode && !modeAnim)) return;
        if (reducedRef.current) {
          currentMode = id;
          modeAnim = null;
          appearanceDirty = true;
          return;
        }
        modeAnim = { t0: performance.now(), duration: MODE_TWEEN_MS, from: currentMode, to: id };
      },
    };

    /* Camera start pose (3D ISO) */
    applySpherical(VIEW_PRESETS[0].theta, VIEW_PRESETS[0].phi, DEFAULT_DISTANCE);
    controls.update();

    const resize = () => {
      if (!renderer) return;
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    const frame = (time) => {
      rafId = 0;
      if (disposed || !pageVisible || !inView) return;
      try {
        if (cam.anim) {
          const anim = cam.anim;
          const t = Math.min(1, (time - anim.t0) / anim.duration);
          const eased = easeInOutCubic(t);
          applySpherical(
            anim.from.theta + (anim.to.theta - anim.from.theta) * eased,
            anim.from.phi + (anim.to.phi - anim.from.phi) * eased,
            anim.from.distance + (anim.to.distance - anim.from.distance) * eased
          );
          if (t >= 1) cam.anim = null;
        }

        /* Colourway tween (300 ms) + display-mode tween (300 ms). */
        if (colourAnim) {
          const ck = easeInOutCubic(Math.min(1, (time - colourAnim.t0) / colourAnim.duration));
          COLOUR_ROLES.forEach((role) => {
            roleColors[role].copy(colourAnim.from[role]).lerp(colourAnim.to[role], ck);
          });
          if (ck >= 1) colourAnim = null;
          appearanceDirty = true;
        }
        if (modeAnim) {
          const mk = easeInOutCubic(Math.min(1, (time - modeAnim.t0) / modeAnim.duration));
          const done = mk >= 1;
          applyAppearance(done ? 1 : mk, modeAnim.from, modeAnim.to);
          if (done) {
            currentMode = modeAnim.to;
            modeAnim = null;
            appearanceDirty = false;
          }
        } else if (appearanceDirty) {
          applyAppearance(1, currentMode, currentMode);
          appearanceDirty = false;
        }

        /* Auto-rotate only when it is switched on, no camera transition is
           running, and the post-gesture idle window (3s) has elapsed. */
        controls.autoRotate =
          !cam.anim && autoRotateRef.current && time >= rotateResumeAtRef.current;
        controls.autoRotateSpeed = 1.1;
        controls.update();

        /* Subtle idle breathing (off for reduced motion and low-power) with
           the shadow ellipse easing the opposite way. */
        const lift =
          !reducedRef.current && !lowPowerRef.current ? Math.sin(time * 0.0011) * 0.007 : 0;
        model.position.y = lift;
        if (shadow) {
          const shadowScale = 1 - lift * 3.5;
          shadow.scale.set(1.35 * shadowScale, 0.9 * shadowScale, 1);
          shadow.material.opacity = 0.5 - lift * 5;
        }

        renderer.render(scene, camera);

        /* Shimmer ends on the very first rendered frame. */
        if (!readyRef.current) {
          readyRef.current = true;
          setReady(true);
        }

        const theta = Math.atan2(camera.position.x - TARGET.x, camera.position.z - TARGET.z);
        const degrees = wrapAngle(theta) * (180 / Math.PI);
        const cardinal = CARDINALS[Math.round(degrees / 90) % 4];
        const label = `${cardinal} ${Math.round(degrees) % 360}\u00B0`;
        if (label !== lastLabel) {
          lastLabel = label;
          setAngleLabel(label);
        }

        rafId = requestAnimationFrame(frame);
      } catch {
        enterFallback();
      }
    };

    const startLoop = () => {
      if (!rafId && !disposed && pageVisible && inView) rafId = requestAnimationFrame(frame);
    };
    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    /* Pause when the tab is hidden or the viewer is off-screen. */
    const onVisibilityChange = () => {
      pageVisible = document.visibilityState !== 'hidden';
      if (pageVisible && inView && !disposed) startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView && pageVisible && !disposed) startLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(host);

    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      apiRef.current = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      controls.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        const material = object.material;
        if (Array.isArray(material)) {
          material.forEach((entry) => {
            entry.map?.dispose?.();
            entry.dispose?.();
          });
        } else if (material) {
          material.map?.dispose?.();
          material.dispose?.();
        }
      });
      environment?.dispose?.();
      backgroundTexture?.dispose?.();
      if (environmentScene) {
        environmentScene.traverse((object) => {
          object.geometry?.dispose?.();
          const material = object.material;
          if (Array.isArray(material)) material.forEach((entry) => entry?.dispose?.());
          else material?.dispose?.();
        });
        environmentScene.dispose?.();
      }
      canvas.remove();
      renderer.dispose();
      renderer = null;
    };
  }, []);

  const handleView = (id) => {
    setHintHidden(true);
    setActiveView(id);
    apiRef.current?.goToView(id);
  };

  const handleZoom = (factor) => {
    setHintHidden(true);
    apiRef.current?.zoomBy(factor);
  };

  const handleReset = () => {
    setHintHidden(true);
    setActiveView('iso');
    apiRef.current?.reset();
  };

  /* Double-tap (touch) resets the camera; mice are covered by onDoubleClick
     on the stage. Only real taps count: the gesture must start and end within
     a few pixels and quickly, so a drag's pointerup never matches. */
  const handleStagePointerDown = (event) => {
    stageDownRef.current = { x: event.clientX, y: event.clientY };
  };

  const handleStageTap = (event) => {
    if (event.pointerType === 'mouse') return;
    const down = stageDownRef.current;
    stageDownRef.current = null;
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 12) return;
    const now = performance.now();
    const previous = lastTapRef.current;
    const moved = Math.hypot(event.clientX - previous.x, event.clientY - previous.y);
    if (previous.time && now - previous.time < TAP_RESET_MS && moved < TAP_RESET_PX) {
      lastTapRef.current = { time: 0, x: 0, y: 0 };
      handleReset();
      return;
    }
    lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
  };

  /* WebGL failure falls back to the first Design prototype image (the views
     are ordered front → angle → left → right → back → top by the page). */
  const photoSrc = product?.views?.[0]?.src || product?.image || product?.gallery?.[0] || '';
  const photoAlt = product?.views?.[0]?.label
    ? `${product.name} — ${product.views[0].label} view`
    : product?.imageAlt || `${product?.name || 'Controller'} product photo`;

  const controlButtonClass = (active) =>
    `zipi-press flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-3.5 font-mono text-[11px] font-bold uppercase tracking-widest transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8E8] ${
      active
        ? 'border-[#00C8E8] bg-[#00C8E8]/15 text-[#00C8E8] shadow-[0_0_14px_rgba(0,200,232,0.25)]'
        : 'border-white/10 bg-[#080F1B]/80 text-[#AAB7C6] hover:border-[#00C8E8]/60 hover:text-white'
    }`;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Viewer stage. `touch-action: none` keeps drags and pinch inside the
          viewer; page scrolling still works for any touch that starts
          outside it. */}
      <div
        ref={hostRef}
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStageTap}
        onDoubleClick={handleReset}
        style={{ touchAction: 'none' }}
        className="relative h-[60dvh] max-h-[620px] min-h-[300px] w-full min-w-0 overflow-hidden rounded-3xl border border-[#101B2A] bg-[#07111F]/60"
      >
        {fallback ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4">
            {photoSrc && !photoFailed && (
              <img
                src={photoSrc}
                alt={photoAlt}
                decoding="async"
                onError={() => setPhotoFailed(true)}
                className="max-h-full w-auto max-w-full object-contain"
              />
            )}
            <span className="text-center font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
              {photoFailed ? '3D view unavailable' : '3D view unavailable — showing photo'}
            </span>
          </div>
        ) : (
          <>
            {/* Provenance tag for the interactive 3D preview */}
            <span className="pointer-events-none absolute left-3 top-3 z-10 max-w-[calc(100%-1.5rem)] rounded-full border border-[#00C8E8]/35 bg-[#040910]/80 px-2.5 py-1 font-mono text-[9px] font-bold uppercase leading-snug tracking-[0.16em] text-[#00C8E8] backdrop-blur">
              Design prototype · interactive 3D preview
            </span>
            {/* First-view hint: fades out for good after the first drag,
                pinch or wheel (or any view/zoom/reset button). */}
            <span
              className={`pointer-events-none absolute bottom-12 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#00C8E8]/35 bg-[#040910]/85 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#00C8E8] backdrop-blur transition-opacity duration-500 motion-reduce:transition-none ${
                hintHidden ? 'opacity-0' : 'opacity-100'
              }`}
            >
              Drag to rotate · Pinch to zoom
            </span>
            <span
              aria-live="polite"
              className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-[#00C8E8]/35 bg-[#040910]/85 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#00C8E8]"
            >
              {angleLabel}
            </span>
            {!ready && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
              >
                <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-[#00C8E8]/15 to-transparent" />
                <span className="relative font-mono text-[10px] uppercase tracking-[0.22em] text-[#00C8E8]/80">
                  Loading 3D model
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {!fallback && (
        <>
          {/* Camera view buttons — horizontally scrollable, 44px touch targets */}
          <div
            role="group"
            aria-label="Camera views"
            className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto pb-1"
          >
            {VIEW_PRESETS.map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => handleView(view.id)}
                aria-pressed={activeView === view.id}
                title={`${view.label} view`}
                className={controlButtonClass(activeView === view.id)}
              >
                {view.label}
              </button>
            ))}
          </div>

          {/* Auto-rotate / zoom / reset */}
          <div
            role="group"
            aria-label="Viewer controls"
            className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              onClick={() => {
                // Pressing Play explicitly starts rotation right away, even if
                // the 3s idle window after the last gesture has not elapsed.
                if (!autoRotate) rotateResumeAtRef.current = 0;
                setAutoRotate((value) => !value);
              }}
              aria-pressed={autoRotate}
              title={autoRotate ? 'Pause auto-rotate' : 'Start auto-rotate'}
              className={controlButtonClass(autoRotate)}
            >
              {autoRotate ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              <span>{autoRotate ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleZoom(0.8)}
              title="Zoom in"
              className={controlButtonClass(false)}
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
              <span>Zoom in</span>
            </button>
            <button
              type="button"
              onClick={() => handleZoom(1.25)}
              title="Zoom out"
              className={controlButtonClass(false)}
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
              <span>Zoom out</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Reset view"
              className={controlButtonClass(false)}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          {/* Display modes */}
          <div
            role="group"
            aria-label="Display mode"
            className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto pb-1"
          >
            {DISPLAY_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setModeId(mode.id)}
                aria-pressed={modeId === mode.id}
                title={`${mode.name} display mode`}
                className={controlButtonClass(modeId === mode.id)}
              >
                {mode.name}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
