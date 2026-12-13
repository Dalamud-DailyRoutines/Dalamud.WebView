import * as THREE from 'three';
import { invoke } from '@dalamud-dr/webview';

interface ModelPayloadResponse {
  ok: boolean;
  modelCharaId?: number;
  vertCount?: number;
  triCount?: number;
  height?: number;
  radius?: number;
  dataB64?: string;
}

export interface CachedNativeModel {
  geometry: THREE.BufferGeometry;
  height: number;
  radius: number;
  vertCount: number;
  triCount: number;
}

const MAX_CACHE_ENTRIES = 48;
const POS_DEQUANT_SCALE = 1 / 256;

function decodeModelBuffer(res: ModelPayloadResponse): CachedNativeModel | null {
  if (!res.ok || !res.dataB64 || !res.vertCount || !res.triCount) return null;

  const rawStr = atob(res.dataB64);
  const bytes = new Uint8Array(rawStr.length);
  for (let i = 0; i < rawStr.length; i++) {
    bytes[i] = rawStr.charCodeAt(i);
  }

  const vCount = res.vertCount;
  const iCount = res.triCount * 3;
  const posBytes = vCount * 6;
  const normBytes = vCount * 3;
  if (bytes.byteLength < posBytes + normBytes + iCount * 2) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const indices = new Uint16Array(iCount);

  for (let i = 0; i < vCount; i++) {
    const pOff = i * 6;
    positions[i * 3 + 0] = view.getInt16(pOff, true) * POS_DEQUANT_SCALE;
    positions[i * 3 + 1] = view.getInt16(pOff + 2, true) * POS_DEQUANT_SCALE;
    positions[i * 3 + 2] = view.getInt16(pOff + 4, true) * POS_DEQUANT_SCALE;

    const nOff = posBytes + i * 3;
    normals[i * 3 + 0] = view.getInt8(nOff) / 127;
    normals[i * 3 + 1] = view.getInt8(nOff + 1) / 127;
    normals[i * 3 + 2] = view.getInt8(nOff + 2) / 127;
  }

  const idxBase = posBytes + normBytes;
  for (let i = 0; i < iCount; i++) {
    indices[i] = view.getUint16(idxBase + i * 2, true);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();

  return {
    geometry,
    height: Math.max(0.25, res.height ?? 1.5),
    radius: Math.max(0.25, res.radius ?? 0.6),
    vertCount: vCount,
    triCount: res.triCount,
  };
}

export class NativeModelCache {
  private readonly cache = new Map<number, CachedNativeModel | null>();
  private readonly inflight = new Set<number>();

  public readonly bossMat = new THREE.MeshStandardMaterial({
    color: '#fca5a5',
    emissive: '#be123c',
    emissiveIntensity: 0.45,
    roughness: 0.36,
    metalness: 0.25,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  public readonly enemyMat = new THREE.MeshStandardMaterial({
    color: '#fdba74',
    emissive: '#c2410c',
    emissiveIntensity: 0.38,
    roughness: 0.42,
    metalness: 0.2,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  public readonly npcMat = new THREE.MeshStandardMaterial({
    color: '#fde68a',
    emissive: '#b45309',
    emissiveIntensity: 0.32,
    roughness: 0.45,
    metalness: 0.18,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  public getOrRequest(modelCharaId: number): CachedNativeModel | null {
    if (modelCharaId <= 0) return null;
    if (this.cache.has(modelCharaId)) {
      return this.cache.get(modelCharaId) ?? null;
    }

    if (!this.inflight.has(modelCharaId)) {
      this.inflight.add(modelCharaId);
      invoke<ModelPayloadResponse>('example.sandbox.model', { modelCharaId })
        .then((res) => {
          if (this.cache.size >= MAX_CACHE_ENTRIES) {
            this.clearCachedGeometries();
          }
          this.cache.set(modelCharaId, decodeModelBuffer(res));
        })
        .catch(() => {
          this.cache.set(modelCharaId, null);
        })
        .finally(() => {
          this.inflight.delete(modelCharaId);
        });
    }

    return null;
  }

  public getLoadedCount(): number {
    let count = 0;
    for (const entry of this.cache.values()) {
      if (entry) count++;
    }
    return count;
  }

  public dispose(): void {
    this.clearCachedGeometries();
    this.bossMat.dispose();
    this.enemyMat.dispose();
    this.npcMat.dispose();
  }

  private clearCachedGeometries(): void {
    for (const entry of this.cache.values()) {
      entry?.geometry.dispose();
    }
    this.cache.clear();
  }
}
