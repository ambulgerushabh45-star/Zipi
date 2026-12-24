import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { useReducedMotion } from 'framer-motion';
import {
  Box,
  Fan,
  Hand,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildZipiNanoDrone } from './buildZipiNanoDrone';
import { buildZipiController } from './buildZipiController';

const CAMERA_PRESETS = [
  { id: 'iso', label: '3D Iso', pos: [2.6, 1.9, 3.2] },
  { id: 'front', label: 'Front', pos: [0, 0.55, 4.0] },
  { id: 'right', label: 'Right', pos: [4.1, 0.65, 0] },
  { id: 'rear', label: 'Rear', pos: [0, 0.75, -4.1] },
  { id: 'left', label: 'Left', pos: [-4.1, 0.65, 0] },
  { id: 'top', label: 'Top', pos: [0, 4.3, 0.08] },
  { id: 'bottom', label: 'Bottom', pos: [0, -3.7, 0.5] },
];

const RENDER_MODES = [
  { id: 'solid', label: 'Solid' },
  { id: 'clay', label: 'Clay' },
  { id: 'cad', label: 'CAD' },
];

const DEFAULT_CAM = new THREE.Vector3(2.6, 1.9, 3.2);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.05, 0);

function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

function fitObjectToSize(object, targetSpan = 2.75) {
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetSpan / maxDim;
  object.scale.multiplyScalar(scale);
  object.position.sub(center.multiplyScalar(scale));
  object.position.y += 0.12;
}

function applyRenderModeToExternal(object, originalMaterials, mode) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    if (mode === 'cad') {
      child.material = new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00a8cc,
        emissiveIntensity: 0.75,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      });
    } else if (mode === 'clay') {
      child.material = new THREE.MeshStandardMaterial({
        color: 0xc2c8d0,
        roughness: 0.58,
        metalness: 0.06,
      });
    } else {
      const orig = originalMaterials.get(child.uuid);
      if (orig) child.material = orig;
    }
  });
}

export default function Drone3DViewer({
  product,
  className = '',
  isPhone = false,
  initialPreset = 'iso',
  variant = 'original',
}) {
  const prefersReducedMotion = useReducedMotion();
  const isController = product?.id === 'zipi-controller';
  const mountRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const droneApiRef = useRef(null);
  const externalModelRef = useRef(null);
  const externalOrigMatsRef = useRef(new Map());
  const flyTargetRef = useRef(null);

  const [autoRotate, setAutoRotate] = useState(!prefersReducedMotion && initialPreset === 'iso');
  const [spinProps, setSpinProps] = useState(!prefersReducedMotion);
  const [renderMode, setRenderMode] = useState('solid');
  const [heading, setHeading] = useState(39);
  const [interacted, setInteracted] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState('');
  const [activePreset, setActivePreset] = useState(initialPreset || 'iso');

  const autoRotateRef = useRef(autoRotate);
  const spinPropsRef = useRef(spinProps);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const renderModeRef = useRef(renderMode);
  const variantRef = useRef(variant);

  autoRotateRef.current = autoRotate;
  spinPropsRef.current = spinProps;
  reducedMotionRef.current = prefersReducedMotion;
  renderModeRef.current = renderMode;
  variantRef.current = variant;

  const model3dUrl = typeof product?.model3d === 'string' ? product.model3d.trim() : '';

  // Sync render mode across procedural or external GLB/STL model
  useEffect(() => {
    if (externalModelRef.current) {
      applyRenderModeToExternal(externalModelRef.current, externalOrigMatsRef.current, renderMode);
    } else {
      droneApiRef.current?.setRenderMode(renderMode);
    }
  }, [renderMode]);

  // Sync controller type variant (Original / Surveillance / Agriculture / Military)
  useEffect(() => {
    droneApiRef.current?.setVariant?.(variant);
  }, [variant]);

  // Keep OrbitControls autoRotate synced with toggle
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate && !prefersReducedMotion;
    }
  }, [autoRotate, prefersReducedMotion]);

  // Initialize Three.js scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return undefined;
    }

    let cancelled = false;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Realistic studio reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    const startPreset = CAMERA_PRESETS.find((p) => p.id === initialPreset);
    camera.position.set(...(startPreset ? startPreset.pos : [DEFAULT_CAM.x, DEFAULT_CAM.y, DEFAULT_CAM.z]));
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 1.85;
    controls.maxDistance = 8.4;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI - 0.04; // Orbit completely above AND underneath
    controls.autoRotate = autoRotateRef.current && !reducedMotionRef.current;
    controls.autoRotateSpeed = 1.1;
    controlsRef.current = controls;

    // 3-point aerospace studio lighting
    const hemi = new THREE.HemisphereLight(0xe5f6ff, 0x162030, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
    keyLight.position.set(4.5, 6.2, 5.0);
    scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight(0x00d8ff, 1.35);
    cyanRim.position.set(-4.5, 2.4, -4.2);
    scene.add(cyanRim);

    const warmFill = new THREE.DirectionalLight(0xffe0b2, 0.85);
    warmFill.position.set(3.5, -2.5, 2.5);
    scene.add(warmFill);

    const bottomFill = new THREE.DirectionalLight(0x4fd1ff, 0.55);
    bottomFill.position.set(0, -5.0, 0);
    scene.add(bottomFill);

    // Build procedural 3D model (also provides the compass pad)
    const droneApi = isController ? buildZipiController(variantRef.current) : buildZipiNanoDrone();
    scene.add(droneApi.group);
    droneApiRef.current = droneApi;
    droneApi.setRenderMode(renderModeRef.current);

    let loadedExternal = null;
    const origMats = externalOrigMatsRef.current;
    origMats.clear();

    // Optional external high-poly mesh (.glb / .gltf / .stl from Meshy.ai etc.)
    if (model3dUrl) {
      setModelLoading(true);
      setModelError('');
      const isStl = model3dUrl.toLowerCase().endsWith('.stl');

      const onModelReady = (meshGroup) => {
        if (cancelled) return;
        fitObjectToSize(meshGroup, 2.75);
        meshGroup.traverse((child) => {
          if (child.isMesh) origMats.set(child.uuid, child.material);
        });
        droneApi.drone.visible = false;
        scene.add(meshGroup);
        loadedExternal = meshGroup;
        externalModelRef.current = meshGroup;
        applyRenderModeToExternal(meshGroup, origMats, renderModeRef.current);
        setModelLoading(false);
      };

      const onModelFail = () => {
        if (cancelled) return;
        setModelLoading(false);
        setModelError('Could not load external 3D mesh; showing built-in 3D model.');
        droneApi.drone.visible = true;
      };

      if (isStl) {
        new STLLoader().load(
          model3dUrl,
          (geometry) => {
            geometry.computeVertexNormals();
            const mat = new THREE.MeshStandardMaterial({
              color: 0xc2c8d0,
              roughness: 0.52,
              metalness: 0.12,
            });
            const mesh = new THREE.Mesh(geometry, mat);
            mesh.rotation.x = -Math.PI / 2;
            const wrapper = new THREE.Group();
            wrapper.add(mesh);
            onModelReady(wrapper);
          },
          undefined,
          onModelFail
        );
      } else {
        new GLTFLoader().load(
          model3dUrl,
          (gltf) => onModelReady(gltf.scene),
          undefined,
          onModelFail
        );
      }
    }

    // Stop auto-orbit when user grabs with hand/mouse
    const onControlStart = () => {
      flyTargetRef.current = null;
      setInteracted(true);
      if (autoRotateRef.current) {
        setAutoRotate(false);
        controls.autoRotate = false;
      }
    };
    controls.addEventListener('start', onControlStart);

    // Resize handling
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    // Animation loop
    let rafId = 0;
    let lastTime = performance.now();
    let lastHeading = -1;

    const animate = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth preset camera fly-to
      if (flyTargetRef.current) {
        const alpha = reducedMotionRef.current ? 1 : 1 - Math.pow(0.001, dt);
        camera.position.lerp(flyTargetRef.current, alpha);
        controls.target.lerp(DEFAULT_TARGET, alpha);
        if (camera.position.distanceTo(flyTargetRef.current) < 0.03) {
          camera.position.copy(flyTargetRef.current);
          flyTargetRef.current = null;
        }
      }

      // Spin propellers on the procedural 3D model
      if (!loadedExternal && droneApi.propellers?.length && spinPropsRef.current && !reducedMotionRef.current) {
        for (const prop of droneApi.propellers) {
          prop.rotation.y += prop.userData.spin * dt * 22;
        }
      }

      // Subtle hover float
      if (!reducedMotionRef.current) {
        const baseY = isController ? 0.06 : 0.12;
        const amp = isController ? 0.015 : 0.025;
        const hoverY = baseY + Math.sin(now * 0.002) * amp;
        if (loadedExternal) {
          loadedExternal.position.y = hoverY;
        } else {
          droneApi.drone.position.y = hoverY;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      const deg =
        Math.round(
          normalizeDeg((Math.atan2(camera.position.x, camera.position.z) * 180) / Math.PI)
        ) % 360;
      if (deg !== lastHeading) {
        lastHeading = deg;
        setHeading(deg);
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      if (loadedExternal) {
        loadedExternal.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m.dispose());
          }
        });
      }
      origMats.clear();
      externalModelRef.current = null;
      droneApi.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      controlsRef.current = null;
      cameraRef.current = null;
      droneApiRef.current = null;
    };
  }, [model3dUrl, isController, initialPreset]);

  useEffect(() => {
    if (!initialPreset) return;
    const preset = CAMERA_PRESETS.find((p) => p.id === initialPreset);
    if (!preset) return;
    setActivePreset(preset.id);
    if (preset.id !== 'iso') setAutoRotate(false);
    flyTargetRef.current = new THREE.Vector3(...preset.pos);
  }, [initialPreset]);

  const flyToPreset = useCallback((preset) => {
    setAutoRotate(false);
    setInteracted(true);
    setActivePreset(preset.id);
    flyTargetRef.current = new THREE.Vector3(...preset.pos);
  }, []);

  const resetCamera = useCallback(() => {
    setActivePreset('iso');
    flyTargetRef.current = DEFAULT_CAM.clone();
    setAutoRotate(!prefersReducedMotion);
  }, [prefersReducedMotion]);

  const zoomStep = useCallback((factor) => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    if (!cam || !controls) return;
    flyTargetRef.current = null;
    const dir = new THREE.Vector3().subVectors(cam.position, controls.target);
    const nextLen = THREE.MathUtils.clamp(dir.length() * factor, 1.85, 8.4);
    dir.setLength(nextLen);
    cam.position.copy(controls.target).add(dir);
    controls.update();
  }, []);

  const headingLabel =
    heading < 45 || heading >= 315
      ? 'FRONT'
      : heading < 135
        ? 'RIGHT'
        : heading < 225
          ? 'REAR'
          : 'LEFT';

  if (webglError) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-3xl border border-cyan-400/35 bg-[#040910] p-6 text-center font-mono text-xs text-slate-300">
        WebGL 3D view is unavailable in this browser. Switch back to Photo or Hologram view to inspect {product?.name || 'this drone'}.
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border border-cyan-400/35 bg-[#040910] shadow-[0_0_60px_rgba(0,200,232,0.16)] ${className}`}
    >
      {/* WebGL 3D Canvas Stage */}
      <div
        className={`relative w-full select-none overflow-hidden ${
          isPhone ? 'h-[52dvh] min-h-[320px]' : 'aspect-square'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(0,200,232,0.18) 0%, rgba(5,12,24,0.95) 58%, #03070d 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(rgba(0,200,232,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(0,200,232,0.12) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        {/* Three.js Canvas Mount */}
        <div
          ref={mountRef}
          role="application"
          aria-roledescription="3D model viewer"
          aria-label={`${product?.name || 'ZIPI Nano Drone'} interactive 3D model. Drag with mouse or touch to rotate 360 degrees in any direction. Scroll or pinch to zoom.`}
          className="relative z-10 h-full w-full cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'none' }}
        />

        {/* Loading overlay for external GLB/STL */}
        {modelLoading && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#040910]/60 backdrop-blur-sm">
            <span className="rounded-full border border-cyan-400/40 bg-[#050e1a] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-cyan-200">
              Loading 3D Mesh…
            </span>
          </div>
        )}

        {/* Top HUD Badges */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-cyan-400/40 bg-[#050e1a]/85 p-0.5 backdrop-blur">
            <Box className="ml-2 h-3 w-3 text-cyan-300" aria-hidden="true" />
            {RENDER_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={renderMode === m.id}
                onClick={() => setRenderMode(m.id)}
                className={`rounded-full px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-wider transition ${
                  renderMode === m.id
                    ? 'bg-cyan-300 text-[#031018]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <span
            aria-live="polite"
            className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-[#050e1a]/85 px-3 py-1 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur"
          >
            <span className="text-cyan-300">{String(heading).padStart(3, '0')}°</span>
            <span className="text-slate-500">·</span>
            <span className="text-[10px] tracking-wider text-slate-200">
              {headingLabel}
            </span>
          </span>
        </div>

        {modelError && (
          <div className="pointer-events-none absolute left-3 top-14 z-20 rounded-lg border border-amber-400/40 bg-[#050e1a]/90 px-2.5 py-1 font-mono text-[10px] text-amber-200">
            {modelError}
          </div>
        )}

        {/* Drag hint pill */}
        {!interacted && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2">
            <div className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-cyan-300/45 bg-[#050e1a]/90 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-100 shadow-[0_0_24px_rgba(0,200,232,0.28)] backdrop-blur">
              <Hand className="h-3.5 w-3.5 animate-pulse text-cyan-300" aria-hidden="true" />
              <span>Drag to orbit full 3D · 360°</span>
            </div>
          </div>
        )}

        {/* Right Floating Tool Stack */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAutoRotate((prev) => !prev);
              setInteracted(true);
            }}
            aria-label={autoRotate ? 'Pause auto-orbit' : 'Play auto-orbit'}
            aria-pressed={autoRotate}
            title={autoRotate ? 'Pause auto-orbit' : 'Auto-orbit'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
              autoRotate
                ? 'border-cyan-300 bg-cyan-300 text-[#031018]'
                : 'border-white/20 bg-[#050e1a]/85 text-slate-200 hover:border-cyan-400 hover:text-white'
            }`}
          >
            {autoRotate ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {!model3dUrl && !isController && (
            <button
              type="button"
              onClick={() => setSpinProps((prev) => !prev)}
              aria-label={spinProps ? 'Stop propellers' : 'Spin propellers'}
              aria-pressed={spinProps}
              title={spinProps ? 'Stop propellers' : 'Spin propellers'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                spinProps
                  ? 'border-cyan-300 bg-cyan-300 text-[#031018]'
                  : 'border-white/20 bg-[#050e1a]/85 text-slate-200 hover:border-cyan-400 hover:text-white'
              }`}
            >
              <Fan
                className={`h-3.5 w-3.5 ${spinProps && !prefersReducedMotion ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}

          <button
            type="button"
            onClick={() => zoomStep(0.82)}
            aria-label="Zoom in"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#050e1a]/85 text-slate-200 backdrop-blur transition hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => zoomStep(1.22)}
            aria-label="Zoom out"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#050e1a]/85 text-slate-200 backdrop-blur transition hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={resetCamera}
            aria-label="Reset 3D camera"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#050e1a]/85 text-slate-200 backdrop-blur transition hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Camera Angle Presets Strip */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-cyan-400/20 bg-[#07101c]/95 px-3 py-3 sm:px-4">
        {CAMERA_PRESETS.map((preset) => {
          const isActive = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => flyToPreset(preset)}
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                isActive
                  ? 'border-cyan-300 bg-cyan-300 text-[#031018]'
                  : 'border-white/15 bg-white/[0.04] text-slate-200 hover:border-cyan-300 hover:text-cyan-200'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
        <span className="ml-auto font-mono text-[9px] uppercase tracking-wider text-slate-500">
          {model3dUrl ? 'Custom 3D Mesh (.GLB/.STL)' : 'Real-time WebGL 3D Model'}
        </span>
      </div>
    </div>
  );
}
