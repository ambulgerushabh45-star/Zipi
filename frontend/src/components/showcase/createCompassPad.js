import * as THREE from 'three';

/**
 * Shared 360° holographic compass launchpad texture used by the real-time
 * WebGL 3D viewers (drone and controller).
 */
export function createCompassPadTexture() {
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

export function createCompassPadMesh(padTex, y = -0.34, span = 3.85) {
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(span, span),
    new THREE.MeshBasicMaterial({
      map: padTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = y;
  pad.name = 'compass-pad';
  return pad;
}
