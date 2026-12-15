import * as THREE from 'three';
import { resourceUrl } from '@dalamud-dr/webview';

export type JobRoleKind = 'tank' | 'healer' | 'dps' | 'other';

interface JobInfo {
  abbr: string;
  role: JobRoleKind;
}

const JOB_META: Record<number, JobInfo> = {
  1: { abbr: 'GLA', role: 'tank' },
  2: { abbr: 'PGL', role: 'dps' },
  3: { abbr: 'MRD', role: 'tank' },
  4: { abbr: 'LNC', role: 'dps' },
  5: { abbr: 'ARC', role: 'dps' },
  6: { abbr: 'CNJ', role: 'healer' },
  7: { abbr: 'THM', role: 'dps' },
  8: { abbr: 'CRP', role: 'other' },
  9: { abbr: 'BSM', role: 'other' },
  10: { abbr: 'ARM', role: 'other' },
  11: { abbr: 'GSM', role: 'other' },
  12: { abbr: 'LTW', role: 'other' },
  13: { abbr: 'WVR', role: 'other' },
  14: { abbr: 'ALC', role: 'other' },
  15: { abbr: 'CUL', role: 'other' },
  16: { abbr: 'MIN', role: 'other' },
  17: { abbr: 'BTN', role: 'other' },
  18: { abbr: 'FSH', role: 'other' },
  19: { abbr: 'PLD', role: 'tank' },
  20: { abbr: 'MNK', role: 'dps' },
  21: { abbr: 'WAR', role: 'tank' },
  22: { abbr: 'DRG', role: 'dps' },
  23: { abbr: 'BRD', role: 'dps' },
  24: { abbr: 'WHM', role: 'healer' },
  25: { abbr: 'BLM', role: 'dps' },
  26: { abbr: 'ACN', role: 'dps' },
  27: { abbr: 'SMN', role: 'dps' },
  28: { abbr: 'SCH', role: 'healer' },
  29: { abbr: 'ROG', role: 'dps' },
  30: { abbr: 'NIN', role: 'dps' },
  31: { abbr: 'MCH', role: 'dps' },
  32: { abbr: 'DRK', role: 'tank' },
  33: { abbr: 'AST', role: 'healer' },
  34: { abbr: 'SAM', role: 'dps' },
  35: { abbr: 'RDM', role: 'dps' },
  36: { abbr: 'BLU', role: 'dps' },
  37: { abbr: 'GNB', role: 'tank' },
  38: { abbr: 'DNC', role: 'dps' },
  39: { abbr: 'RPR', role: 'dps' },
  40: { abbr: 'SGE', role: 'healer' },
  41: { abbr: 'VPR', role: 'dps' },
  42: { abbr: 'PCT', role: 'dps' },
};

const ROLE_COLORS: Record<JobRoleKind, { base: string; rim: string; glow: string }> = {
  tank: { base: '#2563eb', rim: '#93c5fd', glow: '#3b82f6' },
  healer: { base: '#16a34a', rim: '#86efac', glow: '#22c55e' },
  dps: { base: '#e11d48', rim: '#fda4af', glow: '#f43f5e' },
  other: { base: '#a16207', rim: '#fde68a', glow: '#eab308' },
};

const sharedPedestalGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.16, 20);
const sharedCoinBezelGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.13, 24);
sharedCoinBezelGeo.rotateX(Math.PI / 2);
const sharedCoinFaceGeo = new THREE.CircleGeometry(0.54, 24);
const sharedRoleRingGeo = new THREE.RingGeometry(0.58, 0.72, 24);
const sharedLocalAuraGeo = new THREE.RingGeometry(0.8, 0.94, 28);
const sharedPointerGeo = new THREE.ConeGeometry(0.24, 0.42, 4);
sharedPointerGeo.rotateX(Math.PI / 2);

const jobTexCache = new Map<string, THREE.CanvasTexture>();

function resolveJobInfo(jobId: number, roleHint?: number): JobInfo {
  const known = JOB_META[jobId];
  if (known) return known;
  if (roleHint === 1) return { abbr: 'TNK', role: 'tank' };
  if (roleHint === 2) return { abbr: 'HLR', role: 'healer' };
  if (roleHint === 3) return { abbr: 'DPS', role: 'dps' };
  return { abbr: jobId > 0 ? `#${jobId}` : 'PC', role: 'other' };
}

function drawBadgeCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  info: JobInfo,
  nativeImg?: HTMLImageElement,
): void {
  const palette = ROLE_COLORS[info.role];
  const r = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(r, r * 0.75, size * 0.08, r, r, r);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(1, '#0b1020');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(r, r, r - 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = palette.rim;
  ctx.lineWidth = 5;
  ctx.stroke();

  if (nativeImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 10, 0, Math.PI * 2);
    ctx.clip();
    const pad = size * 0.13;
    ctx.drawImage(nativeImg, pad, pad, size - pad * 2, size - pad * 2);
    ctx.restore();
    return;
  }

  ctx.fillStyle = palette.rim;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px "Segoe UI", sans-serif';
  ctx.fillText(info.abbr, r, r + 2);
}

function getJobTexture(jobId: number, roleHint?: number): THREE.CanvasTexture {
  const info = resolveJobInfo(jobId, roleHint);
  const key = `${jobId}:${info.role}`;
  const cached = jobTexCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawBadgeCanvas(ctx, size, info);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  jobTexCache.set(key, tex);

  if (jobId > 0) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawBadgeCanvas(ctx, size, info, img);
      tex.needsUpdate = true;
    };
    img.src = resourceUrl(`icons/${62100 + jobId}?hr=1`);
  }

  return tex;
}

export interface JobMedallionHandle {
  root: THREE.Group;
  setJob: (jobId: number, roleHint?: number) => void;
  update: (rot: number, cameraYaw: number, t: number, phase: number) => void;
  dispose: () => void;
}

export function createJobMedallion(isLocalPlayer: boolean): JobMedallionHandle {
  const root = new THREE.Group();
  const baseGroup = new THREE.Group();
  const coinGroup = new THREE.Group();

  const pedestalMat = new THREE.MeshStandardMaterial({
    color: isLocalPlayer ? '#2dd4bf' : '#2563eb',
    emissive: isLocalPlayer ? '#0d9488' : '#1d4ed8',
    emissiveIntensity: 0.4,
    roughness: 0.3,
    metalness: 0.55,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: isLocalPlayer ? '#99f6e4' : '#93c5fd',
    emissive: isLocalPlayer ? '#14b8a6' : '#3b82f6',
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.72,
  });
  const roleRingMat = new THREE.MeshBasicMaterial({
    color: isLocalPlayer ? '#4af2ff' : '#60a5fa',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const pointerMat = new THREE.MeshBasicMaterial({
    color: isLocalPlayer ? '#4af2ff' : '#93c5fd',
  });
  const faceMat = new THREE.MeshBasicMaterial({
    map: getJobTexture(0, 0),
    transparent: true,
  });

  const pedestal = new THREE.Mesh(sharedPedestalGeo, pedestalMat);
  pedestal.position.y = 0.08;
  baseGroup.add(pedestal);

  const roleRing = new THREE.Mesh(sharedRoleRingGeo, roleRingMat);
  roleRing.rotation.x = -Math.PI / 2;
  roleRing.position.y = 0.04;
  baseGroup.add(roleRing);

  const pointer = new THREE.Mesh(sharedPointerGeo, pointerMat);
  pointer.position.set(0, 0.14, 0.64);
  baseGroup.add(pointer);

  if (isLocalPlayer) {
    const auraRing = new THREE.Mesh(
      sharedLocalAuraGeo,
      new THREE.MeshBasicMaterial({
        color: '#4af2ff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      }),
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.03;
    baseGroup.add(auraRing);
  }

  const bezel = new THREE.Mesh(sharedCoinBezelGeo, bezelMat);
  coinGroup.add(bezel);

  const frontFace = new THREE.Mesh(sharedCoinFaceGeo, faceMat);
  frontFace.position.z = 0.072;
  coinGroup.add(frontFace);

  const backFace = new THREE.Mesh(sharedCoinFaceGeo, faceMat);
  backFace.position.z = -0.072;
  backFace.rotation.y = Math.PI;
  coinGroup.add(backFace);

  coinGroup.position.y = isLocalPlayer ? 1.38 : 1.24;
  root.add(baseGroup, coinGroup);

  let appliedKey = '';

  const setJob = (jobId: number, roleHint?: number) => {
    const info = resolveJobInfo(jobId, roleHint);
    const key = `${jobId}:${info.role}`;
    if (key === appliedKey) return;
    appliedKey = key;

    const palette = ROLE_COLORS[info.role];
    pedestalMat.color.set(palette.base);
    pedestalMat.emissive.set(palette.base);
    bezelMat.color.set(palette.rim);
    bezelMat.emissive.set(palette.glow);
    roleRingMat.color.set(isLocalPlayer ? '#4af2ff' : palette.glow);
    pointerMat.color.set(isLocalPlayer ? '#4af2ff' : palette.rim);
    faceMat.map = getJobTexture(jobId, roleHint);
    faceMat.needsUpdate = true;
  };

  setJob(0, 0);

  return {
    root,
    setJob,
    update(rot, cameraYaw, t, phase) {
      baseGroup.rotation.y = rot;
      coinGroup.rotation.y = cameraYaw;
      coinGroup.position.y = (isLocalPlayer ? 1.36 : 1.22) + Math.sin(t * 2.8 + phase) * 0.06;
    },
    dispose() {
      pedestalMat.dispose();
      bezelMat.dispose();
      roleRingMat.dispose();
      pointerMat.dispose();
      faceMat.dispose();
    },
  };
}
