import * as THREE from 'three';

function createCarbonTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#1d2128';
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const alt = ((x + y) / cell) % 2 === 0;
      const grad = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (alt) {
        grad.addColorStop(0, '#323842');
        grad.addColorStop(0.5, '#1e232a');
        grad.addColorStop(1, '#15181e');
      } else {
        grad.addColorStop(0, '#15181e');
        grad.addColorStop(0.5, '#252b34');
        grad.addColorStop(1, '#363e4a');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell, cell);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createFdmTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#1d2026';
  ctx.fillRect(0, 0, 256, 256);

  // Fine matte 3D-printed FDM layer lines
  for (let y = 0; y < 256; y += 2) {
    const shade = 27 + ((y * 11) % 10);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
    ctx.fillRect(0, y, 256, 1.2);
  }

  // Subtle surface micro-speckle matching matte filament
  for (let i = 0; i < 650; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(px, py, 2, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function createLayerBumpTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  for (let y = 0; y < 128; y += 2) {
    const v = y % 4 === 0 ? 175 : 100;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 128, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  return texture;
}

function createArmLabelTexture(text, color = '#f59e0b') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = color;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createPadTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(c, c, 40, c, c, 470);
  glow.addColorStop(0, 'rgba(0, 200, 232, 0.14)');
  glow.addColorStop(0.55, 'rgba(0, 200, 232, 0.04)');
  glow.addColorStop(1, 'rgba(0, 200, 232, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(0, 200, 232, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 430, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0, 200, 232, 0.2)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(c, c, 370, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI * 2) / 36;
    const major = i % 9 === 0;
    const mid = i % 3 === 0;
    const r0 = major ? 400 : mid ? 412 : 420;
    ctx.strokeStyle = major ? 'rgba(0, 224, 255, 0.88)' : 'rgba(0, 200, 232, 0.36)';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.sin(a) * r0, c + Math.cos(a) * r0);
    ctx.lineTo(c + Math.sin(a) * 430, c + Math.cos(a) * 430);
    ctx.stroke();
  }

  const labels = [
    { angle: 0, text: 'FRONT 0°' },
    { angle: Math.PI / 2, text: '90° RIGHT' },
    { angle: Math.PI, text: '180° REAR' },
    { angle: (Math.PI * 3) / 2, text: '270° LEFT' },
  ];
  ctx.fillStyle = 'rgba(130, 235, 255, 0.82)';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const item of labels) {
    ctx.save();
    ctx.translate(c + Math.sin(item.angle) * 468, c + Math.cos(item.angle) * 468);
    ctx.rotate(-item.angle);
    ctx.fillText(item.text, 0, 0);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createRoundedRectShape(w, h, r) {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

// Slightly squared cinewhoop super-ellipse path matching real Pavo/Lens-75 ducts
function createSquirclePoints(radius, n, segments) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const x = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / n) * radius;
    const y = Math.sign(st) * Math.pow(Math.abs(st), 2 / n) * radius;
    pts.push(new THREE.Vector2(x, y));
  }
  return pts;
}

function createSquircleDuctGeometry(outerR = 0.63, innerR = 0.575, height = 0.24, n = 2.55) {
  const outerPts = createSquirclePoints(outerR, n, 56);
  const innerPts = createSquirclePoints(innerR, n, 56).reverse();

  const shape = new THREE.Shape(outerPts);
  const hole = new THREE.Path(innerPts);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geom.translate(0, 0, -height / 2);
  geom.rotateX(Math.PI / 2);
  return geom;
}

function createSquircleRimGeometry(radius = 0.605, n = 2.55, tube = 0.013) {
  const pts2d = createSquirclePoints(radius, n, 56);
  const pts3d = pts2d.map((p) => new THREE.Vector3(p.x, 0, p.y));
  const curve = new THREE.CatmullRomCurve3(pts3d, true);
  return new THREE.TubeGeometry(curve, 64, tube, 8, true);
}

function createPropBladeGeometry(direction) {
  // Sleek narrow cinewhoop 3-blade scimitar profile matching the real photo
  const shape = new THREE.Shape();
  shape.moveTo(0.05, -0.022);
  shape.bezierCurveTo(0.16, -0.06, 0.34, -0.095, 0.465, -0.048);
  shape.quadraticCurveTo(0.515, -0.018, 0.505, 0.026);
  shape.bezierCurveTo(0.465, 0.072, 0.31, 0.068, 0.15, 0.04);
  shape.quadraticCurveTo(0.08, 0.028, 0.05, 0.018);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geom.translate(0, 0, -0.005);
  geom.rotateX(Math.PI / 2);
  if (direction < 0) geom.scale(1, 1, -1);
  geom.rotateX(direction * 0.28);
  return geom;
}

// Sculpted front TPU camera shroud with true circular lens opening
function createCameraShroudGeometry() {
  const s = new THREE.Shape();
  // Rounded hexagonal-boxy front profile matching the real photo!
  s.moveTo(-0.21, -0.23);
  s.quadraticCurveTo(0, -0.29, 0.21, -0.23);
  s.lineTo(0.26, -0.1);
  s.lineTo(0.26, 0.16);
  s.quadraticCurveTo(0.24, 0.26, 0.12, 0.27);
  s.lineTo(-0.12, 0.27);
  s.quadraticCurveTo(-0.24, 0.26, -0.26, 0.16);
  s.lineTo(-0.26, -0.1);
  s.closePath();

  // Deep circular camera lens cutout
  const hole = new THREE.Path();
  hole.absarc(0, 0.015, 0.168, 0, Math.PI * 2, true);
  s.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(s, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 4,
    curveSegments: 28,
  });
  geom.translate(0, 0, -0.17);
  return geom;
}

function createDamperBobbin() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.78,
    metalness: 0.06,
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.045, 16), mat);
  top.position.y = 0.065;
  const neck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14), mat);
  neck1.position.y = 0.03;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), mat);
  bulb.scale.set(1, 0.78, 1);
  bulb.position.y = -0.01;
  const neck2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14), mat);
  neck2.position.y = -0.05;
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.045, 16), mat);
  bot.position.y = -0.085;
  g.add(top, neck1, bulb, neck2, bot);
  return { group: g, material: mat };
}

/**
 * Builds a high-fidelity procedural 3D model closely matched to the real
 * ZIPI Nano Drone (compact-fpv) photos:
 * - Squared-off clear-smoked polycarbonate cinewhoop ducts with corner feet
 * - Inverted brushless motors (gold open-window bell + copper stator + purple ring)
 * - Hanging 3-blade translucent smoked props inside ducts
 * - Sculpted chamfered black TPU front camera shroud with real circular cutout
 * - Dumbbell rubber vibration dampers flanking the camera
 * - Narrow tall matte-black 3D-printed top cover
 * - Short twin upright-rear dipole antennas
 * - Front-right white XT battery connector (beveled + collar + black cap + red/black wires)
 */
export function buildZipiNanoDrone() {
  const root = new THREE.Group();
  root.name = 'zipi-nano-drone';

  const drone = new THREE.Group();
  drone.name = 'drone-body';
  root.add(drone);

  // Procedural textures
  const carbonTex = createCarbonTexture();
  const fdmTex = createFdmTexture();
  const layerBumpTex = createLayerBumpTexture();
  const armLabelTex = createArmLabelTexture('LENS 75', '#f59e0b');
  const plugLabelTex = createArmLabelTexture('RUNCAM', '#9ba3af');
  const padTex = createPadTexture();

  // Materials
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: carbonTex,
    roughness: 0.4,
    metalness: 0.36,
  });

  const tpuBlackMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: fdmTex,
    bumpMap: layerBumpTex,
    bumpScale: 0.005,
    roughness: 0.65,
    metalness: 0.08,
  });

  // Crystal-smoked translucent polycarbonate ducts matching the real photo
  const ductMat = new THREE.MeshPhysicalMaterial({
    color: 0x7c7066,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const ductRimMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b3530,
    transparent: true,
    opacity: 0.72,
    roughness: 0.16,
    metalness: 0.18,
    clearcoat: 0.9,
  });

  const propMat = new THREE.MeshPhysicalMaterial({
    color: 0x45403b,
    transparent: true,
    opacity: 0.66,
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 0.9,
    side: THREE.DoubleSide,
  });

  // Bright anodized gold/amber motor bell matching the photo
  const motorGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe3a52b,
    roughness: 0.2,
    metalness: 0.93,
  });

  // Subtle purple anodized motor mounting ring visible under the carbon arm!
  const motorPurpleMat = new THREE.MeshStandardMaterial({
    color: 0x4b3b8c,
    roughness: 0.28,
    metalness: 0.85,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc9692d,
    roughness: 0.28,
    metalness: 0.9,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc6cfd9,
    roughness: 0.22,
    metalness: 0.92,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x191d23,
    roughness: 0.34,
    metalness: 0.75,
  });

  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0xdbe5ef,
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x132620,
    roughness: 0.52,
    metalness: 0.35,
  });

  const ledCyanMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00c8e8,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x071321,
    roughness: 0.03,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    iridescence: 0.9,
    iridescenceIOR: 1.38,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x14171c,
    roughness: 0.85,
    metalness: 0.02,
  });

  const plugWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe3e6ea,
    roughness: 0.42,
    metalness: 0.04,
  });

  const plugBlackMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.48,
    metalness: 0.14,
  });

  const wireRedMat = new THREE.MeshStandardMaterial({
    color: 0xcf2929,
    roughness: 0.52,
    metalness: 0.04,
  });

  const wireBlackMat = new THREE.MeshStandardMaterial({
    color: 0x15171b,
    roughness: 0.58,
    metalness: 0.04,
  });

  const materialList = [
    carbonMat,
    tpuBlackMat,
    ductMat,
    ductRimMat,
    propMat,
    motorGoldMat,
    motorPurpleMat,
    copperMat,
    steelMat,
    darkMetalMat,
    stripeMat,
    pcbMat,
    ledCyanMat,
    lensGlassMat,
    rubberMat,
    plugWhiteMat,
    plugBlackMat,
    wireRedMat,
    wireBlackMat,
  ];

  // =========================================================
  // 1. MOTOR & DUCT POSITIONS (wide compact cinewhoop stance)
  // =========================================================
  const motorPositions = [
    { x: -0.78, z: 0.72, spin: 1, name: 'front-left' },
    { x: 0.78, z: 0.72, spin: -1, name: 'front-right' },
    { x: -0.78, z: -0.72, spin: -1, name: 'rear-left' },
    { x: 0.78, z: -0.72, spin: 1, name: 'rear-right' },
  ];

  const ductGeom = createSquircleDuctGeometry(0.64, 0.585, 0.24, 2.5);
  const upperRimGeom = createSquircleRimGeometry(0.618, 2.5, 0.011);
  const lowerRimGeom = createSquircleRimGeometry(0.606, 2.5, 0.016);
  const bladeCWGeom = createPropBladeGeometry(1);
  const bladeCCWGeom = createPropBladeGeometry(-1);
  const propellers = [];

  const screwHeadGeom = new THREE.CylinderGeometry(0.017, 0.017, 0.015, 10);
  const standoffGeom = new THREE.CylinderGeometry(0.032, 0.032, 0.26, 14);
  const ductFootGeom = new THREE.CylinderGeometry(0.036, 0.02, 0.07, 12);

  // =========================================================
  // 2. SQUARED TRANSLUCENT DUCTS, OPEN-BELL GOLD MOTORS & PROPS
  // =========================================================
  for (const m of motorPositions) {
    // Squared-off smoke-clear cinewhoop duct
    const duct = new THREE.Mesh(ductGeom, ductMat);
    duct.position.set(m.x, -0.09, m.z);
    duct.rotation.y = Math.atan2(m.x, m.z) * 0.0; // aligned to drone X/Z axes like real frame
    duct.name = `duct-${m.name}`;
    drone.add(duct);

    // Crisp upper & lower rim edge lines catching studio highlights
    const upperRim = new THREE.Mesh(upperRimGeom, ductRimMat);
    upperRim.position.set(m.x, 0.04, m.z);
    drone.add(upperRim);

    const lowerRim = new THREE.Mesh(lowerRimGeom, ductRimMat);
    lowerRim.position.set(m.x, -0.22, m.z);
    drone.add(lowerRim);

    // Molded landing-peg foot protruding slightly downward at each outer corner
    const footAngle = Math.atan2(m.x, m.z);
    const foot = new THREE.Mesh(ductFootGeom, ductRimMat);
    foot.position.set(
      m.x + Math.sin(footAngle) * 0.62,
      -0.25,
      m.z + Math.cos(footAngle) * 0.62
    );
    drone.add(foot);

    // Inverted brushless motor mounted right BELOW the carbon top motor pad
    const motorGroup = new THREE.Group();
    motorGroup.position.set(m.x, 0.04, m.z);
    motorGroup.name = `motor-${m.name}`;
    drone.add(motorGroup);

    // Thin purple anodized motor base ring sitting right under the carbon arm
    const purpleRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.168, 0.022, 24),
      motorPurpleMat
    );
    purpleRing.position.y = -0.012;
    motorGroup.add(purpleRing);

    // Visible wound copper stator core inside the open bell
    const statorCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.132, 0.105, 12),
      copperMat
    );
    statorCore.position.y = -0.08;
    motorGroup.add(statorCore);

    // Individual copper coil bumps around stator for authentic close-up detail
    for (let c = 0; c < 9; c++) {
      const ca = (c * Math.PI * 2) / 9;
      const coil = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.085, 0.045),
        copperMat
      );
      coil.position.set(Math.cos(ca) * 0.125, -0.075, Math.sin(ca) * 0.125);
      coil.rotation.y = -ca;
      motorGroup.add(coil);
    }

    // Open-windowed gold anodized motor bell: lower thick band + 6 vertical spokes + upper rim
    const bellBottomRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.164, 0.028, 12, 32),
      motorGoldMat
    );
    bellBottomRing.rotation.x = Math.PI / 2;
    bellBottomRing.position.y = -0.12;
    motorGroup.add(bellBottomRing);

    const bellTopRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.158, 0.016, 10, 28),
      motorGoldMat
    );
    bellTopRing.rotation.x = Math.PI / 2;
    bellTopRing.position.y = -0.036;
    motorGroup.add(bellTopRing);

    for (let sp = 0; sp < 6; sp++) {
      const spa = (sp * Math.PI * 2) / 6;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.09, 0.022),
        motorGoldMat
      );
      spoke.position.set(Math.cos(spa) * 0.162, -0.078, Math.sin(spa) * 0.162);
      spoke.rotation.y = -spa;
      motorGroup.add(spoke);
    }

    // Center steel motor shaft going down to the hanging 3-blade prop
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.22, 16),
      steelMat
    );
    shaft.position.y = -0.11;
    motorGroup.add(shaft);

    // Lower dark prop-mount collar
    const motorCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.152, 0.152, 0.022, 24),
      darkMetalMat
    );
    motorCap.position.y = -0.148;
    motorGroup.add(motorCap);

    // 3-blade translucent smoked propeller hanging cleanly inside the duct
    const propGroup = new THREE.Group();
    propGroup.position.set(m.x, -0.125, m.z);
    propGroup.userData.spin = m.spin;
    propGroup.name = `prop-${m.name}`;
    drone.add(propGroup);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.076, 0.048, 20),
      darkMetalMat
    );
    propGroup.add(hub);

    const bGeom = m.spin > 0 ? bladeCWGeom : bladeCCWGeom;
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(bGeom, propMat);
      blade.rotation.y = (b * Math.PI * 2) / 3;
      propGroup.add(blade);
    }
    propellers.push(propGroup);
  }

  // Molded duct joiner bridges between front & rear ducts (visible in top.webp)
  for (const side of [-1, 1]) {
    const sideBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.055, 0.28),
      ductRimMat
    );
    sideBridge.position.set(side * 0.78, -0.09, 0);
    drone.add(sideBridge);

    const centerBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.04, 0.065),
      carbonMat
    );
    centerBridge.position.set(side * 0.44, 0.065, 0);
    drone.add(centerBridge);
  }

  // =========================================================
  // 3. CARBON-FIBER X-FRAME PLATES & ARMS (matches real top.webp!)
  // =========================================================
  // Slim bottom structural plate connecting motors & center bay
  const lowerShape = createRoundedRectShape(0.84, 1.5, 0.14);
  const lowerPlateGeom = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  lowerPlateGeom.rotateX(Math.PI / 2);

  const lowerPlate = new THREE.Mesh(lowerPlateGeom, carbonMat);
  lowerPlate.position.y = -0.175;
  drone.add(lowerPlate);

  // Upper X-frame center spine plate
  const upperShape = createRoundedRectShape(0.68, 1.48, 0.11);
  const upperPlateGeom = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  upperPlateGeom.rotateX(Math.PI / 2);

  const upperPlate = new THREE.Mesh(upperPlateGeom, carbonMat);
  upperPlate.position.y = 0.075;
  drone.add(upperPlate);

  // 4 upper diagonal carbon arms + motor pad crowns + 4 micro screws each
  for (const m of motorPositions) {
    const start = new THREE.Vector3(m.x * 0.22, 0.068, m.z * 0.2);
    const end = new THREE.Vector3(m.x, 0.068, m.z);
    const dir = new THREE.Vector3().subVectors(end, start);
    const length = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const angle = Math.atan2(dir.x, dir.z);

    // Wide beveled carbon upper arm
    const armTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.038, length + 0.16),
      carbonMat
    );
    armTop.position.copy(mid);
    armTop.rotation.y = angle;
    drone.add(armTop);

    // Twin crisp white alignment stripes along each arm
    for (const sOffset of [-0.03, 0.03]) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.015, 0.006, length * 0.52),
        stripeMat
      );
      stripe.position.set(
        mid.x + Math.cos(angle) * sOffset,
        mid.y + 0.022,
        mid.z - Math.sin(angle) * sOffset
      );
      stripe.rotation.y = angle;
      drone.add(stripe);
    }

    // Yellow "LENS 75" decal on front-left arm matching the real photo!
    if (m.name === 'front-left' && armLabelTex) {
      const labelPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.07),
        new THREE.MeshBasicMaterial({ map: armLabelTex, transparent: true })
      );
      labelPlane.rotation.x = -Math.PI / 2;
      labelPlane.rotation.z = angle + Math.PI / 2;
      labelPlane.position.set(mid.x - 0.04, mid.y + 0.024, mid.z + 0.03);
      drone.add(labelPlane);
    }

    // Rounded carbon motor mount cap right above the motor
    const motorPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.185, 0.038, 24),
      carbonMat
    );
    motorPad.position.set(m.x, 0.068, m.z);
    drone.add(motorPad);

    // 4 silver micro hex bolts on top of motor pad
    for (let s = 0; s < 4; s++) {
      const sa = (s * Math.PI) / 2 + Math.PI / 4;
      const screw = new THREE.Mesh(screwHeadGeom, steelMat);
      screw.position.set(
        m.x + Math.cos(sa) * 0.098,
        0.092,
        m.z + Math.sin(sa) * 0.098
      );
      drone.add(screw);
    }

    // Front/rear structural carbon standoffs
    const standoff = new THREE.Mesh(standoffGeom, darkMetalMat);
    standoff.position.set(m.x * 0.56, -0.055, m.z * 0.42);
    drone.add(standoff);
  }

  // Central side frame arms protruding left/right
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.18), carbonMat);
    wing.position.set(side * 0.4, 0.075, 0.0);
    drone.add(wing);

    const wingBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.044, 14),
      steelMat
    );
    wingBolt.position.set(side * 0.49, 0.08, 0.0);
    drone.add(wingBolt);

    const sidePost = new THREE.Mesh(standoffGeom, darkMetalMat);
    sidePost.position.set(side * 0.33, -0.055, 0.0);
    drone.add(sidePost);
  }

  // =========================================================
  // 4. INTERNAL FLIGHT STACK (FC / ESC PCB + SUBTLE LED)
  // =========================================================
  const fcPcb = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.028, 0.62), pcbMat);
  fcPcb.position.set(0, -0.055, -0.02);
  drone.add(fcPcb);

  const escPcb = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.026, 0.58), pcbMat);
  escPcb.position.set(0, -0.11, -0.02);
  drone.add(escPcb);

  const mcu = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.18), darkMetalMat);
  mcu.position.set(0, -0.032, 0.02);
  drone.add(mcu);

  // Subtle status LEDs inside the rear bay
  for (const side of [-0.16, 0.16]) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), ledCyanMat);
    led.position.set(side, -0.04, -0.32);
    drone.add(led);
  }

  // 4 steel stack standoffs
  for (const sx of [-0.23, 0.23]) {
    for (const sz of [-0.25, 0.22]) {
      const sOff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.26, 12),
        steelMat
      );
      sOff.position.set(sx, -0.05, sz);
      drone.add(sOff);
    }
  }

  // =========================================================
  // 5. NARROW TALL MATTE-BLACK 3D-PRINTED TOP COVER (exact match!)
  // =========================================================
  const coverShape = createRoundedRectShape(0.45, 0.92, 0.022);
  const coverGeom = new THREE.ExtrudeGeometry(coverShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  coverGeom.rotateX(Math.PI / 2);

  const topCover = new THREE.Mesh(coverGeom, tpuBlackMat);
  topCover.position.set(0, 0.37, -0.14);
  topCover.name = 'top-cover';
  drone.add(topCover);

  // Rear mounting collar + silver hex screw
  const rearMount = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.038, 0.22),
    tpuBlackMat
  );
  rearMount.position.set(0, 0.095, -0.68);
  drone.add(rearMount);

  const rearScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.022, 14),
    steelMat
  );
  rearScrew.position.set(0, 0.118, -0.71);
  drone.add(rearScrew);

  // =========================================================
  // 6. SCULPTED FRONT FPV CAMERA SHROUD (true circular cutout!)
  // =========================================================
  const camGroup = new THREE.Group();
  camGroup.position.set(0, 0.06, 0.72);
  camGroup.rotation.x = -0.12; // Slight upward FPV flight tilt matching the real photo!
  camGroup.name = 'fpv-camera';
  drone.add(camGroup);

  // Carbon side cheek brackets with twin white stripes
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.3, 0.44),
      carbonMat
    );
    cheek.position.set(side * 0.29, 0.02, -0.02);
    camGroup.add(cheek);

    // Twin crisp white alignment stripes right next to camera
    for (const st of [-0.016, 0.016]) {
      const cStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.14, 0.016),
        stripeMat
      );
      cStripe.position.set(side * 0.316, 0.05, 0.05 + st);
      camGroup.add(cStripe);
    }

    // Side pivot bolt
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.032, 14),
      steelMat
    );
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(side * 0.315, 0.06, -0.04);
    camGroup.add(bolt);

    // Iconic front dumbbell rubber vibration dampers flanking the camera!
    const damper = createDamperBobbin();
    damper.group.position.set(side * 0.31, -0.06, 0.21);
    camGroup.add(damper.group);
    materialList.push(damper.material);
  }

  // Real extruded chamfered front camera shroud with hollow lens hole
  const shroudGeom = createCameraShroudGeometry();
  const shroud = new THREE.Mesh(shroudGeom, tpuBlackMat);
  shroud.position.set(0, 0.01, 0.09);
  camGroup.add(shroud);

  // Small silver center screw on top of the camera visor
  const visorScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.022, 12),
    steelMat
  );
  visorScrew.position.set(0, 0.298, 0.04);
  camGroup.add(visorScrew);

  // Inner dark square camera core sitting behind the cutout
  const camCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.36, 0.28),
    darkMetalMat
  );
  camCore.position.set(0, 0.015, -0.02);
  camGroup.add(camCore);

  // Stepped dark aluminum lens barrel recessed cleanly inside the shroud hole
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.162, 0.18, 32),
    darkMetalMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.015, 0.14);
  camGroup.add(barrel);

  // Subtle internal glossy aperture ring
  const apertureRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.118, 0.008, 10, 28),
    steelMat
  );
  apertureRing.position.set(0, 0.015, 0.22);
  camGroup.add(apertureRing);

  // Multi-coated convex glass lens deep inside the shroud
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.45),
    lensGlassMat
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 0.015, 0.145);
  camGroup.add(lens);

  // =========================================================
  // 7. SHORT TWIN REAR DIPOLE ANTENNAS (exact slight V angle!)
  // =========================================================
  for (const side of [-1, 1]) {
    const antBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.1, 0.1),
      tpuBlackMat
    );
    antBase.position.set(side * 0.1, 0.21, -0.62);
    drone.add(antBase);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.026, 0.36, 12),
      rubberMat
    );
    mast.position.set(side * 0.125, 0.39, -0.74);
    mast.rotation.x = -0.52;
    mast.rotation.z = side * -0.1;
    mast.name = `antenna-${side < 0 ? 'left' : 'right'}`;
    drone.add(mast);

    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.02, 0.055, 12),
      tpuBlackMat
    );
    tip.position.set(side * 0.142, 0.545, -0.835);
    tip.rotation.x = -0.52;
    tip.rotation.z = side * -0.1;
    drone.add(tip);
  }

  // =========================================================
  // 8. FRONT-RIGHT WHITE XT CONNECTOR + BLACK CAP (exact match!)
  // =========================================================
  const redCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 0.03, 0.22),
    new THREE.Vector3(0.32, 0.06, 0.3),
    new THREE.Vector3(0.41, 0.14, 0.34),
  ]);
  const blackCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 0.01, 0.15),
    new THREE.Vector3(0.34, 0.03, 0.22),
    new THREE.Vector3(0.43, 0.12, 0.27),
  ]);
  drone.add(
    new THREE.Mesh(new THREE.TubeGeometry(redCurve, 16, 0.024, 10, false), wireRedMat)
  );
  drone.add(
    new THREE.Mesh(new THREE.TubeGeometry(blackCurve, 16, 0.024, 10, false), wireBlackMat)
  );

  const plugGroup = new THREE.Group();
  plugGroup.position.set(0.51, 0.2, 0.31);
  plugGroup.rotation.set(0.14, 0.22, -0.78);
  plugGroup.name = 'battery-connector';
  drone.add(plugGroup);

  // Beveled white XT housing matching the photo
  const whiteBodyShape = createRoundedRectShape(0.21, 0.27, 0.035);
  const whiteBodyGeom = new THREE.ExtrudeGeometry(whiteBodyShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  whiteBodyGeom.translate(0, 0, -0.08);
  plugGroup.add(new THREE.Mesh(whiteBodyGeom, plugWhiteMat));

  // Raised molded collar band on white plug
  const plugCollar = new THREE.Mesh(
    new THREE.BoxGeometry(0.255, 0.055, 0.205),
    plugWhiteMat
  );
  plugCollar.position.y = 0.05;
  plugGroup.add(plugCollar);

  // Subtle embossed "RUNCAM" label on front face of plug
  if (plugLabelTex) {
    const plugLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.045),
      new THREE.MeshBasicMaterial({ map: plugLabelTex, transparent: true })
    );
    plugLabel.rotation.z = Math.PI / 2;
    plugLabel.position.set(0, -0.04, 0.095);
    plugGroup.add(plugLabel);
  }

  // Matte black upper sleeve/cap protruding outward
  const plugBlackTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.094, 0.19, 16),
    plugBlackMat
  );
  plugBlackTip.scale.set(1.18, 1.0, 0.85);
  plugBlackTip.position.y = 0.21;
  plugGroup.add(plugBlackTip);

  // Gold-plated dual pins faintly visible inside the plug opening
  for (const px of [-0.038, 0.038]) {
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.019, 0.06, 12),
      motorGoldMat
    );
    pin.position.set(px, 0.285, 0);
    plugGroup.add(pin);
  }

  // Float slightly above the compass launchpad
  drone.position.y = 0.14;

  // =========================================================
  // 9. GROUNDED 360° HOLOGRAPHIC COMPASS LAUNCHPAD
  // =========================================================
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(3.85, 3.85),
    new THREE.MeshBasicMaterial({
      map: padTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = -0.34;
  pad.name = 'compass-pad';
  root.add(pad);

  // Store original PBR states for Solid / Clay / CAD switching
  const originalStates = new Map();
  materialList.forEach((mat) => {
    originalStates.set(mat, {
      wireframe: mat.wireframe,
      color: mat.color ? mat.color.clone() : null,
      emissive: mat.emissive ? mat.emissive.clone() : null,
      emissiveIntensity: mat.emissiveIntensity ?? 0,
      opacity: mat.opacity,
      transparent: mat.transparent,
      roughness: mat.roughness,
      metalness: mat.metalness,
    });
  });

  const setRenderMode = (mode) => {
    materialList.forEach((mat) => {
      const orig = originalStates.get(mat);
      if (!orig) return;
      if (mode === 'cad') {
        mat.wireframe = true;
        mat.transparent = true;
        mat.opacity = 0.65;
        if (mat.color) mat.color.setHex(0x00e5ff);
        if (mat.emissive) {
          mat.emissive.setHex(0x00a8cc);
          mat.emissiveIntensity = 0.85;
        }
        if (mat.roughness !== undefined) mat.roughness = 0.35;
        if (mat.metalness !== undefined) mat.metalness = 0.1;
      } else if (mode === 'clay') {
        mat.wireframe = false;
        mat.transparent = mat === ductMat;
        mat.opacity = mat === ductMat ? 0.88 : 1.0;
        if (mat.color) mat.color.setHex(0xbcc2ca);
        if (mat.emissive) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
        if (mat.roughness !== undefined) mat.roughness = 0.62;
        if (mat.metalness !== undefined) mat.metalness = 0.05;
      } else {
        mat.wireframe = orig.wireframe;
        mat.transparent = orig.transparent;
        mat.opacity = orig.opacity;
        if (mat.color && orig.color) mat.color.copy(orig.color);
        if (mat.emissive && orig.emissive) {
          mat.emissive.copy(orig.emissive);
          mat.emissiveIntensity = orig.emissiveIntensity;
        }
        if (mat.roughness !== undefined) mat.roughness = orig.roughness;
        if (mat.metalness !== undefined) mat.metalness = orig.metalness;
      }
      mat.needsUpdate = true;
    });
  };

  const setHologramMode = (enabled) => setRenderMode(enabled ? 'cad' : 'solid');

  const dispose = () => {
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    carbonTex?.dispose();
    fdmTex?.dispose();
    layerBumpTex?.dispose();
    armLabelTex?.dispose();
    plugLabelTex?.dispose();
    padTex?.dispose();
  };

  return { group: root, drone, propellers, pad, setRenderMode, setHologramMode, dispose };
}
