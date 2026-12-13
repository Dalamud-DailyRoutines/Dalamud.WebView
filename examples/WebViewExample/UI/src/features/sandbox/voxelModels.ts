import * as THREE from 'three';
import { WAYMARK_COLORS, WAYMARK_LABELS } from './protocol';

function makeMat(color: string, emissive = '#000000', emissiveIntensity = 0.2, opacity = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness: 0.42,
    metalness: 0.12,
    flatShading: true,
    transparent: opacity < 1,
    opacity,
  });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function makeSpriteLabel(text: string, subText: string, color: string, size = 128): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(10, 15, 28, 0.85)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (subText) {
    ctx.font = '800 50px "Segoe UI", sans-serif';
    ctx.fillText(text, size / 2, size * 0.42);
    ctx.font = '700 26px "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#e5f4ff';
    ctx.fillText(subText, size / 2, size * 0.72);
  } else {
    ctx.font = '800 56px "Segoe UI", sans-serif';
    ctx.fillText(text, size / 2, size * 0.52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 2.4, 1);
  return sprite;
}

/** 16-bit chibi Warrior of Light facing local +Z. */
export function createPlayerVoxel(): THREE.Group {
  const g = new THREE.Group();
  const cyan = makeMat('#4af2ff', '#168ea6', 0.45);
  const armor = makeMat('#d4e3f7', '#2b4770', 0.15);
  const skin = makeMat('#ffe0c2', '#4a3525', 0.08);
  const dark = makeMat('#222a3d');

  // Boots + legs
  addBox(g, 0.24, 0.42, 0.28, -0.18, 0.21, 0, dark);
  addBox(g, 0.24, 0.42, 0.28, 0.18, 0.21, 0, dark);
  // Torso + cyan pauldrons
  addBox(g, 0.66, 0.64, 0.42, 0, 0.76, 0, armor);
  addBox(g, 0.28, 0.26, 0.46, -0.45, 0.96, 0, cyan);
  addBox(g, 0.28, 0.26, 0.46, 0.45, 0.96, 0, cyan);
  // Pixel head + glowing visor facing +Z
  addBox(g, 0.56, 0.54, 0.54, 0, 1.38, 0, skin);
  addBox(g, 0.60, 0.18, 0.58, 0, 1.62, -0.02, armor);
  addBox(g, 0.44, 0.14, 0.10, 0, 1.38, 0.28, cyan);
  // Forward crystal sword pointing +Z
  addBox(g, 0.12, 0.12, 0.92, 0.44, 0.72, 0.46, cyan);

  // Glowing ground base ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.82, 24),
    new THREE.MeshBasicMaterial({ color: '#4af2ff', side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  return g;
}

/** 16-bit horned crimson/obsidian Boss voxel figure facing local +Z. */
export function createBossVoxel(): THREE.Group {
  const g = new THREE.Group();
  const body = makeMat('#2b1726', '#450d24', 0.25);
  const crimson = makeMat('#ff4b72', '#a81236', 0.55);
  const gold = makeMat('#ffd05b', '#7a5410', 0.25);

  addBox(g, 0.42, 0.65, 0.42, -0.34, 0.33, 0, body);
  addBox(g, 0.42, 0.65, 0.42, 0.34, 0.33, 0, body);
  addBox(g, 1.24, 1.05, 0.78, 0, 1.18, 0, body);
  addBox(g, 0.48, 0.42, 0.14, 0, 1.22, 0.40, crimson);
  // Pauldrons + horns
  addBox(g, 0.45, 0.44, 0.72, -0.82, 1.48, 0, crimson);
  addBox(g, 0.45, 0.44, 0.72, 0.82, 1.48, 0, crimson);
  addBox(g, 0.74, 0.68, 0.70, 0, 2.08, 0.04, body);
  addBox(g, 0.56, 0.18, 0.12, 0, 2.08, 0.39, gold);
  addBox(g, 0.18, 0.52, 0.18, -0.38, 2.58, -0.05, gold);
  addBox(g, 0.18, 0.52, 0.18, 0.38, 2.58, -0.05, gold);

  // Forward arrow chevron on ground (+Z)
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.85, 4),
    new THREE.MeshBasicMaterial({ color: '#ff5c8a' }),
  );
  cone.rotation.x = Math.PI / 2;
  cone.position.set(0, 0.14, 1.45);
  g.add(cone);

  return g;
}

/** 16-bit amber fiend voxel figure facing local +Z. */
export function createEnemyVoxel(): THREE.Group {
  const g = new THREE.Group();
  const shell = makeMat('#422518', '#52210b', 0.2);
  const glow = makeMat('#ff9447', '#b8490b', 0.48);

  addBox(g, 0.68, 0.76, 0.50, 0, 0.58, 0, shell);
  addBox(g, 0.48, 0.44, 0.48, 0, 1.20, 0, shell);
  addBox(g, 0.38, 0.14, 0.12, 0, 1.22, 0.25, glow);
  addBox(g, 0.22, 0.24, 0.22, -0.44, 0.76, 0.15, glow);
  addBox(g, 0.22, 0.24, 0.22, 0.44, 0.76, 0.15, glow);
  return g;
}

/** 16-bit cobalt teammate voxel figure facing local +Z. */
export function createPartyVoxel(): THREE.Group {
  const g = new THREE.Group();
  const coat = makeMat('#3a74d8', '#153978', 0.25);
  const skin = makeMat('#ffe0c2');
  const visor = makeMat('#8fd3ff', '#318ce7', 0.45);

  addBox(g, 0.52, 0.56, 0.36, 0, 0.54, 0, coat);
  addBox(g, 0.46, 0.44, 0.46, 0, 1.06, 0, skin);
  addBox(g, 0.36, 0.12, 0.10, 0, 1.06, 0.24, visor);
  addBox(g, 0.48, 0.14, 0.48, 0, 1.28, -0.02, coat);
  return g;
}

/** 16-bit golden crystal obelisk for NPC / interactive object. */
export function createNpcVoxel(): THREE.Group {
  const g = new THREE.Group();
  const crystal = makeMat('#ffd766', '#9e7012', 0.4);
  const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystal);
  oct.position.y = 0.85;
  oct.scale.set(0.75, 1.35, 0.75);
  g.add(oct);
  return g;
}

export interface Compass3D {
  group: THREE.Group;
  setRadius: (radius: number) => void;
}

/** 3D holographic perimeter compass with N/E/S/W extruded pins and upright badges. */
export function createCompass3D(initialRadius: number): Compass3D {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#4ad8ff',
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  const tickMat = new THREE.MeshBasicMaterial({ color: '#64d2ff', transparent: true, opacity: 0.72 });
  const northMat = new THREE.MeshBasicMaterial({ color: '#61f4ff' });
  const cardMat = new THREE.MeshBasicMaterial({ color: '#8ab8ff', transparent: true, opacity: 0.8 });

  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.015, 64), ringMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.04;
  group.add(outerRing);

  const ticks: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const isCard = i % 6 === 0;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(isCard ? 0.32 : 0.14, isCard ? 0.24 : 0.10, isCard ? 1.2 : 0.55),
      isCard ? (i === 0 ? northMat : cardMat) : tickMat,
    );
    ticks.push(tick);
    group.add(tick);
  }

  // N = -Z, E = +X, S = +Z, W = -X
  const dirs: { label: string; sub: string; color: string; angle: number; isN?: boolean }[] = [
    { label: 'N', sub: '北', color: '#61f4ff', angle: Math.PI, isN: true },
    { label: 'E', sub: '东', color: '#8bb8ff', angle: Math.PI / 2 },
    { label: 'S', sub: '南', color: '#8bb8ff', angle: 0 },
    { label: 'W', sub: '西', color: '#8bb8ff', angle: -Math.PI / 2 },
  ];

  const cardNodes = dirs.map((d) => {
    const holder = new THREE.Group();
    const ptr = new THREE.Mesh(
      new THREE.ConeGeometry(d.isN ? 0.62 : 0.42, d.isN ? 1.45 : 0.95, 4),
      d.isN ? northMat : cardMat,
    );
    ptr.rotation.y = Math.PI / 4;
    ptr.position.y = 0.75;
    holder.add(ptr);

    const sprite = makeSpriteLabel(d.label, d.sub, d.color, 128);
    sprite.position.y = d.isN ? 2.85 : 2.35;
    sprite.scale.set(d.isN ? 3.1 : 2.35, d.isN ? 3.1 : 2.35, 1);
    holder.add(sprite);

    group.add(holder);
    return { holder, angle: d.angle };
  });

  const setRadius = (radius: number) => {
    outerRing.scale.set(radius, radius, 1);
    ticks.forEach((tick, i) => {
      const a = (i / 24) * Math.PI * 2;
      tick.position.set(Math.sin(a) * radius, 0.12, -Math.cos(a) * radius);
      tick.rotation.y = -a;
    });
    cardNodes.forEach(({ holder, angle }) => {
      const r = radius + 1.8;
      holder.position.set(Math.sin(angle) * r, 0, Math.cos(angle) * r);
    });
  };

  setRadius(initialRadius);
  return { group, setRadius };
}

export interface WaymarkBeacon {
  group: THREE.Group;
  cube: THREE.Mesh;
}

/** Creates an FFXIV 3D field waymark beacon (circle for A-D, square for 1-4 + pillar + badge). */
export function createWaymarkBeacon(index: number): WaymarkBeacon {
  const idx = index >= 0 && index < 8 ? index : 0;
  const col = WAYMARK_COLORS[idx];
  const label = WAYMARK_LABELS[idx];
  const isSquare = idx >= 4;

  const group = new THREE.Group();

  const groundMat = new THREE.MeshBasicMaterial({
    color: col,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  const ground = new THREE.Mesh(
    isSquare ? new THREE.RingGeometry(1.15, 1.45, 4) : new THREE.RingGeometry(1.1, 1.38, 24),
    groundMat,
  );
  ground.rotation.x = -Math.PI / 2;
  if (isSquare) ground.rotation.z = Math.PI / 4;
  ground.position.y = 0.06;
  group.add(ground);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.48, 3.2, isSquare ? 4 : 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  pillar.position.y = 1.65;
  group.add(pillar);

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.56, 0.56),
    makeMat(col, col, 0.55),
  );
  cube.position.y = 2.45;
  group.add(cube);

  const sprite = makeSpriteLabel(label, '', col, 128);
  sprite.position.y = 3.65;
  sprite.scale.set(2.2, 2.2, 1);
  group.add(sprite);

  return { group, cube };
}
