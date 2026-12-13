export type StageAnchorMode = 'auto' | 'arena' | 'follow';

export interface SandboxEntity {
  dx: number;
  dy: number;
  dz: number;
  rot: number;
  rad: number;
  kind: number;
  hpRatio: number;
  castProg: number;
  castShape: number;
  castRange: number;
  castWidth: number;
  castDx: number;
  castDz: number;
  isBoss: number;
  jobId: number;
  modelCharaId: number;
}

export interface SandboxWaymark {
  dx: number;
  dy: number;
  dz: number;
  idx: number;
}

export interface SandboxPacket {
  px: number;
  py: number;
  pz: number;
  pRot: number;
  camH: number;
  terr: number;
  pJobId: number;
  pRole: number;
  entities: SandboxEntity[];
  waymarks: SandboxWaymark[];
  mockConeDir?: number;
}

export interface SandboxMapPacket {
  w: number;
  h: number;
  sizeFactor: number;
  offsetX: number;
  offsetY: number;
  mapId: number;
  rgba: Uint8Array;
}

export interface SandboxArenaCenter {
  x: number;
  y: number;
  z: number;
  radius: number;
  source: string;
}

export interface SandboxMeta {
  zoneName: string;
  territory: number;
  mapId: number;
  sizeFactor: number;
  hasMap: boolean;
  isDuty?: boolean;
  arenaCenter?: SandboxArenaCenter;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  castName: string;
  castElapsed: number;
  castTotal: number;
}

export const WAYMARK_LABELS = ['A', 'B', 'C', 'D', '1', '2', '3', '4'] as const;
export const WAYMARK_COLORS = [
  '#ff5c8f',
  '#ffd640',
  '#52adff',
  '#c770ff',
  '#ff5c8f',
  '#ffd640',
  '#52adff',
  '#c770ff',
] as const;

const HEADER_BYTES = 40;
const ENTITY_BYTES = 64;
const WAYMARK_OFFSET = HEADER_BYTES + 16 * ENTITY_BYTES;
const PACKET_BYTES = WAYMARK_OFFSET + 8 * 16;

export function decodeSandboxPacket(view: DataView): SandboxPacket | null {
  if (view.byteLength < PACKET_BYTES) return null;
  const px = view.getFloat32(0, true);
  const py = view.getFloat32(4, true);
  const pz = view.getFloat32(8, true);
  const pRot = view.getFloat32(12, true);
  const camH = view.getFloat32(16, true);
  const terr = view.getFloat32(20, true);
  const eCnt = Math.min(16, Math.max(0, Math.round(view.getFloat32(24, true))));
  const wCnt = Math.min(8, Math.max(0, Math.round(view.getFloat32(28, true))));
  const pJobId = Math.max(0, Math.round(view.getFloat32(32, true)));
  const pRole = Math.max(0, Math.round(view.getFloat32(36, true)));

  const entities: SandboxEntity[] = [];
  for (let i = 0; i < eCnt; i++) {
    const b = HEADER_BYTES + i * ENTITY_BYTES;
    entities.push({
      dx: view.getFloat32(b, true),
      dy: view.getFloat32(b + 4, true),
      dz: view.getFloat32(b + 8, true),
      rot: view.getFloat32(b + 12, true),
      rad: view.getFloat32(b + 16, true),
      kind: view.getFloat32(b + 20, true),
      hpRatio: view.getFloat32(b + 24, true),
      castProg: view.getFloat32(b + 28, true),
      castShape: view.getFloat32(b + 32, true),
      castRange: view.getFloat32(b + 36, true),
      castWidth: view.getFloat32(b + 40, true),
      castDx: view.getFloat32(b + 44, true),
      castDz: view.getFloat32(b + 48, true),
      isBoss: view.getFloat32(b + 52, true),
      jobId: Math.max(0, Math.round(view.getFloat32(b + 56, true))),
      modelCharaId: Math.max(0, Math.round(view.getFloat32(b + 60, true))),
    });
  }

  const waymarks: SandboxWaymark[] = [];
  for (let i = 0; i < wCnt; i++) {
    const b = WAYMARK_OFFSET + i * 16;
    waymarks.push({
      dx: view.getFloat32(b, true),
      dy: view.getFloat32(b + 4, true),
      dz: view.getFloat32(b + 8, true),
      idx: Math.round(view.getFloat32(b + 12, true)),
    });
  }

  return { px, py, pz, pRot, camH, terr, pJobId, pRole, entities, waymarks };
}

export function decodeMapPacket(view: DataView): SandboxMapPacket | null {
  if (view.byteLength < 24) return null;
  const w = Math.round(view.getFloat32(0, true));
  const h = Math.round(view.getFloat32(4, true));
  const sizeFactor = view.getFloat32(8, true) || 100;
  const offsetX = view.getFloat32(12, true);
  const offsetY = view.getFloat32(16, true);
  const mapId = Math.round(view.getFloat32(20, true));
  if (w <= 0 || h <= 0 || view.byteLength < 24 + w * h * 4) return null;
  const rgba = new Uint8Array(view.buffer, view.byteOffset + 24, w * h * 4);
  return { w, h, sizeFactor, offsetX, offsetY, mapId, rgba };
}

const MOCK_PARTY_JOBS = [21, 24, 40, 34, 39, 38, 42] as const;

export function buildMockPacket(t: number): SandboxPacket {
  // Move local player in a small orbit across a fixed (0, 0) arena center so Arena Anchor feels tangible.
  const px = Math.sin(t * 0.55) * 6.5;
  const pz = 6.5 + Math.cos(t * 0.55) * 3.5;
  const bossX = 0;
  const bossZ = -6;
  const pRot = Math.atan2(bossX - px, bossZ - pz);
  const dir = Math.sin(t * 0.45) * 1.1;

  const entities: SandboxEntity[] = [
    {
      dx: bossX - px,
      dy: 0,
      dz: bossZ - pz,
      rot: dir,
      rad: 3.4,
      kind: 1,
      hpRatio: 0.78,
      castProg: (t * 0.32) % 1,
      castShape: 2,
      castRange: 19,
      castWidth: 3,
      castDx: bossX - px,
      castDz: bossZ - pz,
      isBoss: 1,
      jobId: 0,
      modelCharaId: 0,
    },
  ];

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + t * 0.28;
    const r = 8.5 + Math.sin(t * 0.9 + i) * 2.0;
    const wx = Math.sin(a) * r;
    const wz = Math.cos(a) * r;
    entities.push({
      dx: wx - px,
      dy: 0,
      dz: wz - pz,
      rot: Math.atan2(bossX - wx, bossZ - wz),
      rad: 0.55,
      kind: 3,
      hpRatio: 1,
      castProg: 0,
      castShape: 0,
      castRange: 0,
      castWidth: 0,
      castDx: 0,
      castDz: 0,
      isBoss: 0,
      jobId: MOCK_PARTY_JOBS[i],
      modelCharaId: 0,
    });
  }

  const worldWaymarks: [number, number, number][] = [
    [0, -16, 0],
    [16, 0, 1],
    [0, 16, 2],
    [-16, 0, 3],
  ];
  const waymarks: SandboxWaymark[] = worldWaymarks.map(([wx, wz, idx]) => ({
    dx: wx - px,
    dy: 0,
    dz: wz - pz,
    idx,
  }));

  return {
    px,
    py: 0,
    pz,
    pRot,
    camH: 0,
    terr: 999,
    pJobId: 19,
    pRole: 1,
    entities,
    waymarks,
    mockConeDir: dir,
  };
}
