import * as THREE from 'three';
import { createCompassPadMesh, createCompassPadTexture } from './createCompassPad';
import { getControllerType } from './controllerTypes';

function roundedRectShape(w, h, rTop, rBottom = rTop) {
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

function roundedBox(w, h, d, r, material, rBottom = r) {
  const bevel = Math.min(0.018, d / 4, w / 4, h / 4);
  const shape = roundedRectShape(
    Math.max(0.01, w - bevel * 2),
    Math.max(0.01, h - bevel * 2),
    Math.max(0.005, r - bevel),
    Math.max(0.005, rBottom - bevel)
  );
  const depth = Math.max(0.01, d - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, material);
}

/**
 * Procedural 3D model of the Zipi Controller matching the actual prototype
 * photos (public/images/products/zipi-controller/03_Previous_Studio_Angles/):
 * - Two-tone grey side modules with dark-grey ribbed rubber grips
 * - Large black tablet-style central display with light-grey top corner clamps
 * - Two tall vertical black tapered antennas behind the display
 * - Blue bottom strip under the display with a centered recessed port
 * - Two recessed light-grey gimbal thumbsticks with blue knurled tips
 * - Left module: 2x2 grid of 4 blue buttons, top blue button, metal toggle, blue rear knob
 * - Right module: round dark button, top blue button, metal toggle, blue rear knob
 *
 * Returns the same API shape as buildZipiNanoDrone so Drone3DViewer can
 * render both products with identical controls and SOLID/CLAY/CAD modes.
 */
export function buildZipiController(typeId = 'original') {
  const initialType = getControllerType(typeId);
  const root = new THREE.Group();
  const controller = new THREE.Group();
  root.add(controller);

  const materialList = [];
  const track = (mat) => {
    materialList.push(mat);
    return mat;
  };

  // Materials matched to the selected controller type (plain solid colours)
  const bodyLightGreyMat = track(
    new THREE.MeshStandardMaterial({
      color: initialType.colors.lightGrey,
      roughness: 0.44,
      metalness: 0.14,
    })
  );
  const bodyMidGreyMat = track(
    new THREE.MeshStandardMaterial({
      color: initialType.colors.midGrey,
      roughness: 0.5,
      metalness: 0.16,
    })
  );
  const bodyDarkGreyMat = track(
    new THREE.MeshStandardMaterial({
      color: initialType.colors.darkGrey,
      roughness: 0.62,
      metalness: 0.12,
    })
  );
  const gripRubberMat = track(
    new THREE.MeshStandardMaterial({
      color: initialType.colors.gripRubber,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const blueAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: initialType.colors.accent,
      roughness: 0.36,
      metalness: 0.18,
    })
  );
  const blueDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: initialType.colors.accentDark,
      roughness: 0.45,
      metalness: 0.15,
    })
  );
  const blackAntennaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14171a,
      roughness: 0.55,
      metalness: 0.12,
    })
  );
  const bezelBlackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x101317,
      roughness: 0.35,
      metalness: 0.25,
    })
  );
  const screenGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0e12,
      roughness: 0.12,
      metalness: 0.65,
    })
  );
  const metalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0d6dc,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const portInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x090c10,
      roughness: 0.8,
      metalness: 0.1,
    })
  );

  // Dimensions scaled nicely for the Drone3DViewer camera (approx span ~2.6 units wide)
  const displayW = 1.56;
  const displayH = 1.08;
  const displayD = 0.095;
  const displayY = 0.24;

  // =========================================================
  // 1. CENTRAL BLACK TABLET DISPLAY & GREY CORNER CLAMPS
  // =========================================================
  const tabletBody = roundedBox(displayW, displayH, displayD, 0.06, bezelBlackMat);
  tabletBody.position.set(0, displayY, 0);
  controller.add(tabletBody);

  // Subtle dark grey metallic edge band on the display housing
  const tabletRear = roundedBox(displayW - 0.04, displayH - 0.04, 0.02, 0.05, bodyDarkGreyMat);
  tabletRear.position.set(0, displayY, -displayD / 2 - 0.002);
  controller.add(tabletRear);

  // Glossy black screen face (front)
  const screenFace = new THREE.Mesh(
    new THREE.PlaneGeometry(displayW - 0.14, displayH - 0.11),
    screenGlassMat
  );
  screenFace.position.set(0, displayY, displayD / 2 + 0.002);
  controller.add(screenFace);

  // Small home-button ring on the right side of the tablet bezel (visible in photos)
  const homeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.026, 0.004, 10, 24),
    bodyDarkGreyMat
  );
  homeRing.position.set(displayW / 2 - 0.042, displayY, displayD / 2 + 0.003);
  controller.add(homeRing);

  // Light-grey rounded top corner clamps hugging the tablet display
  [-1, 1].forEach((side) => {
    const clampCap = roundedBox(0.16, 0.18, displayD + 0.075, 0.04, bodyLightGreyMat);
    clampCap.position.set(side * (displayW / 2 - 0.03), displayY + displayH / 2 - 0.02, 0);
    controller.add(clampCap);

    // Side vertical rail going down from corner clamp to module
    const rail = roundedBox(0.075, 0.56, displayD + 0.055, 0.025, bodyMidGreyMat);
    rail.position.set(side * (displayW / 2 + 0.015), displayY + 0.12, 0);
    controller.add(rail);
  });

  // =========================================================
  // 2. BLUE BOTTOM STRIP WITH CENTERED RECESSED PORT
  // =========================================================
  const bottomStripW = displayW + 0.04;
  const bottomStripH = 0.165;
  const bottomStripD = 0.2;
  const bottomStripY = -0.34;

  const bottomStrip = roundedBox(bottomStripW, bottomStripH, bottomStripD, 0.03, blueAccentMat);
  bottomStrip.position.set(0, bottomStripY, 0.02);
  controller.add(bottomStrip);

  // Slightly raised blue side ribs on the bottom bar (matches prototype seam lines)
  [-0.52, 0.52].forEach((rx) => {
    const ridge = roundedBox(0.08, bottomStripH + 0.015, bottomStripD + 0.018, 0.015, blueAccentMat);
    ridge.position.set(rx, bottomStripY, 0.02);
    controller.add(ridge);
  });

  // Recessed port bevel + dark USB-C opening in the front center
  const portFrame = roundedBox(0.19, 0.068, 0.03, 0.018, blueDarkMat);
  portFrame.position.set(0, bottomStripY + 0.015, bottomStripD / 2 + 0.016);
  controller.add(portFrame);

  const portHole = roundedBox(0.135, 0.034, 0.035, 0.012, portInnerMat);
  portHole.position.set(0, bottomStripY + 0.015, bottomStripD / 2 + 0.02);
  controller.add(portHole);

  // Rear dark port indicator on the blue bar
  const rearPort = roundedBox(0.11, 0.04, 0.02, 0.01, portInnerMat);
  rearPort.position.set(0, bottomStripY, -bottomStripD / 2 + 0.018);
  controller.add(rearPort);

  // =========================================================
  // 3. TWO TALL VERTICAL BLACK TAPERED ANTENNAS
  // =========================================================
  const makeAntenna = (xPos) => {
    const ant = new THREE.Group();

    // Knurled base collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.048, 0.14, 18),
      blackAntennaMat
    );
    collar.position.y = 0.07;
    ant.add(collar);

    // Lower thicker whip section
    const lowerWhip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.044, 0.52, 18),
      blackAntennaMat
    );
    lowerWhip.position.y = 0.38;
    ant.add(lowerWhip);

    // Upper tapered section
    const upperWhip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.036, 0.54, 18),
      blackAntennaMat
    );
    upperWhip.position.y = 0.9;
    ant.add(upperWhip);

    // Rounded antenna tip cap
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 16, 12),
      blackAntennaMat
    );
    tip.scale.set(1, 1.35, 1);
    tip.position.y = 1.18;
    ant.add(tip);

    ant.position.set(xPos, displayY + displayH / 2 - 0.04, -0.02);
    return ant;
  };

  controller.add(makeAntenna(-0.48));
  controller.add(makeAntenna(0.48));

  // =========================================================
  // 4. LEFT & RIGHT ERGONOMIC GREY MODULES
  // =========================================================
  const makeModule = (side) => {
    const mod = new THREE.Group();
    const modW = 0.44;
    const modH = 0.72;
    const modD = 0.36;

    // Lower dark-grey main shell
    const lowerShell = roundedBox(modW, modH, modD, 0.07, bodyDarkGreyMat, 0.11);
    lowerShell.position.set(0, -0.02, 0);
    mod.add(lowerShell);

    // Upper light-grey angled shoulder cap
    const upperCap = roundedBox(modW - 0.02, 0.2, modD - 0.02, 0.06, bodyLightGreyMat);
    upperCap.position.set(0, 0.26, -0.01);
    mod.add(upperCap);

    // Mid-grey inner wrap panel bridging toward the tablet
    const bridge = roundedBox(0.14, 0.58, modD - 0.04, 0.04, bodyMidGreyMat);
    bridge.position.set(-side * 0.19, -0.06, -0.01);
    mod.add(bridge);

    // Outer ribbed rubber side grip
    const gripBlock = roundedBox(0.05, 0.48, modD - 0.08, 0.02, gripRubberMat);
    gripBlock.position.set(side * (modW / 2 - 0.005), -0.04, -0.02);
    mod.add(gripBlock);

    for (let i = -3; i <= 3; i++) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.016, modD - 0.1),
        bodyDarkGreyMat
      );
      rib.position.set(side * (modW / 2 + 0.018), -0.04 + i * 0.058, -0.02);
      mod.add(rib);
    }

    // Light-grey front bezel housing the gimbal dome
    const gimbalPlate = roundedBox(0.28, 0.3, 0.04, 0.05, bodyLightGreyMat);
    gimbalPlate.position.set(0, 0.05, modD / 2 - 0.005);
    mod.add(gimbalPlate);

    // Dark recessed gimbal well
    const gimbalWell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.095, 0.05, 28),
      bodyDarkGreyMat
    );
    gimbalWell.rotation.x = Math.PI / 2;
    gimbalWell.position.set(0, 0.05, modD / 2 + 0.002);
    mod.add(gimbalWell);

    // Light-grey inner dome sphere
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 24, 16),
      bodyLightGreyMat
    );
    dome.position.set(0, 0.05, modD / 2 - 0.02);
    mod.add(dome);

    // Metallic stick shaft
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.14, 16),
      metalMat
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.05, modD / 2 + 0.08);
    mod.add(shaft);

    // Blue knurled thumbstick tip (distinctive in the prototype photos)
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.024, 0.095, 18),
      blueAccentMat
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.05, modD / 2 + 0.155);
    mod.add(tip);

    // Top blue rectangular shoulder button
    const topBtn = roundedBox(0.16, 0.045, 0.12, 0.018, blueAccentMat);
    topBtn.position.set(side * 0.02, 0.365, -0.02);
    mod.add(topBtn);

    // Top metallic toggle switch
    const toggleBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.032, 0.04, 14),
      metalMat
    );
    toggleBase.position.set(-side * 0.08, 0.37, 0.04);
    mod.add(toggleBase);

    const toggleStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.014, 0.11, 12),
      metalMat
    );
    toggleStem.position.set(-side * 0.08, 0.43, 0.04);
    toggleStem.rotation.z = side * 0.12;
    mod.add(toggleStem);

    // Rear-top angled blue rotary knob
    const knobGroup = new THREE.Group();
    const knobNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.052, 0.07, 18),
      bodyMidGreyMat
    );
    knobNeck.rotation.x = Math.PI / 2;
    knobGroup.add(knobNeck);

    const knobHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.064, 0.095, 22),
      blueAccentMat
    );
    knobHead.rotation.x = Math.PI / 2;
    knobHead.position.z = -0.07;
    knobGroup.add(knobHead);

    knobGroup.position.set(side * 0.08, 0.25, -modD / 2 - 0.02);
    knobGroup.rotation.x = 0.28;
    knobGroup.rotation.y = side * -0.22;
    mod.add(knobGroup);

    // Small dark corner screw/sensor detail near inner top
    const screw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12),
      bezelBlackMat
    );
    screw.rotation.x = Math.PI / 2;
    screw.position.set(-side * 0.15, 0.21, modD / 2 + 0.01);
    mod.add(screw);

    if (side < 0) {
      // LEFT MODULE: 2x2 grid of four blue buttons below the thumbstick
      const btnPositions = [
        [-0.072, -0.185],
        [0.072, -0.185],
        [-0.072, -0.275],
        [0.072, -0.275],
      ];
      btnPositions.forEach(([bx, by]) => {
        const btn = roundedBox(0.12, 0.068, 0.042, 0.018, blueAccentMat);
        btn.position.set(bx, by, modD / 2 + 0.014);
        mod.add(btn);
      });
    } else {
      // RIGHT MODULE: single round dark button below the thumbstick
      const roundBtnBezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.068, 0.025, 24),
        bodyDarkGreyMat
      );
      roundBtnBezel.rotation.x = Math.PI / 2;
      roundBtnBezel.position.set(0, -0.21, modD / 2 + 0.006);
      mod.add(roundBtnBezel);

      const roundBtnCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.054, 0.036, 24),
        bezelBlackMat
      );
      roundBtnCap.rotation.x = Math.PI / 2;
      roundBtnCap.position.set(0, -0.21, modD / 2 + 0.02);
      mod.add(roundBtnCap);
    }

    mod.position.set(side * (displayW / 2 + modW / 2 - 0.03), -0.08, 0.02);
    return mod;
  };

  controller.add(makeModule(-1));
  controller.add(makeModule(1));

  // Position slightly above the holographic compass launchpad
  controller.position.y = 0.06;

  // Grounded 360° holographic compass launchpad (shared with drone)
  const padTex = createCompassPadTexture();
  if (padTex) {
    const pad = createCompassPadMesh(padTex, -0.58, 3.85);
    root.add(pad);
  }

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

  let activeMode = 'solid';
  const setVariant = (nextTypeId) => {
    const nextType = getControllerType(nextTypeId);
    const updates = [
      [bodyLightGreyMat, nextType.colors.lightGrey],
      [bodyMidGreyMat, nextType.colors.midGrey],
      [bodyDarkGreyMat, nextType.colors.darkGrey],
      [gripRubberMat, nextType.colors.gripRubber],
      [blueAccentMat, nextType.colors.accent],
      [blueDarkMat, nextType.colors.accentDark],
    ];
    updates.forEach(([mat, hex]) => {
      const orig = originalStates.get(mat);
      if (orig?.color) orig.color.setHex(hex);
      if (activeMode === 'solid') {
        mat.color.setHex(hex);
        mat.needsUpdate = true;
      }
    });
  };

  const setRenderMode = (mode) => {
    activeMode = mode;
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
        mat.transparent = false;
        mat.opacity = 1.0;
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

  const dispose = () => {
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
    if (padTex) padTex.dispose();
  };

  return {
    group: root,
    drone: controller, // kept under same key for Drone3DViewer hover float
    propellers: [],
    hasPropellers: false,
    setRenderMode,
    setVariant,
    dispose,
  };
}
