import * as THREE from 'three';
import { channel } from '@dalamud-dr/webview';
import { createJobMedallion, type JobMedallionHandle } from './jobMedallion';
import { NativeModelCache } from './nativeModelLoader';
import {
  buildMockPacket,
  decodeMapPacket,
  decodeSandboxPacket,
  type SandboxMapPacket,
  type SandboxMeta,
  type SandboxPacket,
  type StageAnchorMode,
} from './protocol';
import {
  createBossVoxel,
  createCompass3D,
  createEnemyVoxel,
  createNpcVoxel,
  createWaymarkBeacon,
  type WaymarkBeacon,
} from './voxelModels';

export interface SandboxEngineOptions {
  camSync: boolean;
  showMapFloor: boolean;
  pixelArt: boolean;
  stageMode: StageAnchorMode;
  arenaRadius: number;
  maxEntities: number;
  mockRaid: boolean;
  isOpen: boolean;
}

interface ActorSlot {
  root: THREE.Group;
  hitboxRing: THREE.Mesh;
  medallion: JobMedallionHandle;
  nativeMesh: THREE.Mesh;
  nativeModelId: number;
  variants: {
    boss: THREE.Group;
    enemy: THREE.Group;
    npc: THREE.Group;
  };
}

interface AoeSlot {
  root: THREE.Group;
  circleOuter: THREE.Mesh;
  circleFill: THREE.Mesh;
  coneOuter: THREE.Mesh;
  coneFill: THREE.Mesh;
  lineOuter: THREE.Mesh;
  lineFill: THREE.Mesh;
  donutMesh: THREE.Mesh;
}

interface WorldTrailPoint {
  wx: number;
  wy: number;
  wz: number;
}

const FLOOR_VS = `
  varying vec2 vUv;
  varying vec3 vLocalPos;
  void main() {
    vUv = uv;
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOOR_FS = `
  uniform sampler2D uMapTex;
  uniform vec2 uCenterXZ;
  uniform float uHalfSpan;
  uniform float uArenaRadius;
  uniform float uHasMap;
  varying vec2 vUv;
  varying vec3 vLocalPos;
  void main() {
    float r = length(vLocalPos.xz);
    if (r > uArenaRadius) discard;

    float edgeFade = 1.0 - smoothstep(uArenaRadius * 0.88, uArenaRadius, r);
    vec3 col = vec3(0.06, 0.14, 0.28);
    float alpha = 0.28 * edgeFade;

    if (uHasMap > 0.5) {
      vec2 mapUv = (vLocalPos.xz - uCenterXZ) / (uHalfSpan * 2.0) + 0.5;
      if (mapUv.x >= 0.0 && mapUv.x <= 1.0 && mapUv.y >= 0.0 && mapUv.y <= 1.0) {
        vec4 tex = texture2D(uMapTex, mapUv);
        float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(0.08, 0.22, 0.44), vec3(0.42, 0.88, 1.0), luma);
        alpha = max(alpha, tex.a * clamp(0.24 + luma * 0.72, 0.0, 0.82) * edgeFade);
      }
    }

    // Subtle 16-bit holographic floor tile grid
    float gx = abs(fract(vLocalPos.x * 0.2) - 0.5);
    float gz = abs(fract(vLocalPos.z * 0.2) - 0.5);
    float grid = step(0.475, max(gx, gz));
    col += vec3(0.18, 0.45, 0.72) * grid * 0.22;

    gl_FragColor = vec4(col, alpha);
  }
`;

export class SandboxEngine {
  private readonly stage: HTMLElement;
  private readonly onMetaLine: (line: string) => void;
  private readonly onCamSyncOff: () => void;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.5, 450);

  private readonly floorUniforms: {
    uMapTex: { value: THREE.DataTexture };
    uCenterXZ: { value: THREE.Vector2 };
    uHalfSpan: { value: number };
    uArenaRadius: { value: number };
    uHasMap: { value: number };
  };
  private readonly floorMesh: THREE.Mesh;
  private readonly pulseRing: THREE.Mesh;
  private readonly rangeRings: THREE.Mesh[] = [];
  private readonly trailGeo: THREE.BufferGeometry;
  private readonly trailLine: THREE.Line;
  private readonly playerMedallion: JobMedallionHandle;
  private readonly compass;
  private readonly nativeModels = new NativeModelCache();
  private readonly actors: ActorSlot[] = [];
  private readonly waymarks: WaymarkBeacon[] = [];
  private readonly aoes: AoeSlot[] = [];

  private readonly sandboxCh;
  private readonly mapCh;
  private readonly unsubSandbox: () => void;
  private readonly unsubMap: () => void;

  private opts: SandboxEngineOptions;
  private meta: SandboxMeta | undefined;
  private orbitYaw = 0;
  private orbitPitch = 0.64;
  private camDist = 36;
  private dragging = false;
  private lastMx = 0;
  private lastMy = 0;
  private uploadedMapKey = '';
  private hasMap = false;

  private lastTerr = -1;
  private pinnedOrigin: { x: number; y: number; z: number } | null = null;
  private latchedArenaXZ: { x: number; z: number } | null = null;
  private arenaOriginY: number | null = null;
  private latestPacket: SandboxPacket | null = null;

  private readonly trailPoints: WorldTrailPoint[] = [];
  private rafId = 0;
  private lastRenderMs = 0;
  private disposed = false;

  constructor(
    stage: HTMLElement,
    initialOpts: SandboxEngineOptions,
    onMetaLine: (line: string) => void,
    onCamSyncOff: () => void,
  ) {
    this.stage = stage;
    this.opts = { ...initialOpts };
    this.onMetaLine = onMetaLine;
    this.onCamSyncOff = onCamSyncOff;

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.domElement.className = 'absolute inset-0 block h-full w-full';
    stage.prepend(this.renderer.domElement);

    // Diorama lighting
    this.scene.add(new THREE.HemisphereLight('#bfe9ff', '#172038', 1.2));
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.35);
    keyLight.position.set(16, 28, 18);
    this.scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#49d9ff', 0.75);
    rimLight.position.set(-18, 12, -18);
    this.scene.add(rimLight);

    // Map texture + circular holographic floor
    const blankTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
    blankTex.needsUpdate = true;
    this.floorUniforms = {
      uMapTex: { value: blankTex },
      uCenterXZ: { value: new THREE.Vector2(0, 0) },
      uHalfSpan: { value: 256 },
      uArenaRadius: { value: initialOpts.arenaRadius },
      uHasMap: { value: 0 },
    };
    const floorMat = new THREE.ShaderMaterial({
      uniforms: this.floorUniforms,
      vertexShader: FLOOR_VS,
      fragmentShader: FLOOR_FS,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const floorGeo = new THREE.PlaneGeometry(140, 140);
    floorGeo.rotateX(-Math.PI / 2);
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.position.y = -0.02;
    this.scene.add(this.floorMesh);

    [0.33, 0.66].forEach((f) => {
      const rm = new THREE.Mesh(
        new THREE.RingGeometry(0.985, 1.0, 48),
        new THREE.MeshBasicMaterial({ color: '#5fa4ff', transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
      );
      rm.rotation.x = -Math.PI / 2;
      rm.position.y = 0.01;
      rm.scale.setScalar(initialOpts.arenaRadius * f);
      this.rangeRings.push(rm);
      this.scene.add(rm);
    });

    this.pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.97, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: '#4de8ff', transparent: true, opacity: 0.4, side: THREE.DoubleSide }),
    );
    this.pulseRing.rotation.x = -Math.PI / 2;
    this.pulseRing.position.y = 0.02;
    this.scene.add(this.pulseRing);

    this.compass = createCompass3D(initialOpts.arenaRadius);
    this.scene.add(this.compass.group);

    this.trailGeo = new THREE.BufferGeometry();
    this.trailLine = new THREE.Line(
      this.trailGeo,
      new THREE.LineBasicMaterial({ color: '#48f2ff', transparent: true, opacity: 0.75 }),
    );
    this.scene.add(this.trailLine);

    this.playerMedallion = createJobMedallion(true);
    this.scene.add(this.playerMedallion.root);

    // Pre-allocate 16 actor slots supporting PC medallions, native .mdl meshes, and voxel fallbacks
    const emptyGeo = new THREE.BufferGeometry();
    for (let i = 0; i < 16; i++) {
      const root = new THREE.Group();
      root.visible = false;
      const hitboxRing = new THREE.Mesh(
        new THREE.RingGeometry(0.94, 1.0, 28),
        new THREE.MeshBasicMaterial({ color: '#ff8a5c', transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
      );
      hitboxRing.rotation.x = -Math.PI / 2;
      hitboxRing.position.y = 0.04;
      root.add(hitboxRing);

      const medallion = createJobMedallion(false);
      medallion.root.visible = false;

      const nativeMesh = new THREE.Mesh(emptyGeo, this.nativeModels.bossMat);
      nativeMesh.visible = false;

      const variants = {
        boss: createBossVoxel(),
        enemy: createEnemyVoxel(),
        npc: createNpcVoxel(),
      };
      root.add(medallion.root, nativeMesh, variants.boss, variants.enemy, variants.npc);
      this.scene.add(root);
      this.actors.push({ root, hitboxRing, medallion, nativeMesh, nativeModelId: 0, variants });
    }

    // Pre-allocate 8 waymark beacons (A..D, 1..4)
    for (let i = 0; i < 8; i++) {
      const wm = createWaymarkBeacon(i);
      wm.group.visible = false;
      this.scene.add(wm.group);
      this.waymarks.push(wm);
    }

    // Pre-allocate 8 AOE telegraph slots
    const aoeOuterMat = new THREE.MeshBasicMaterial({
      color: '#ff6e42',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const aoeFillMat = new THREE.MeshBasicMaterial({
      color: '#ff492e',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const root = new THREE.Group();
      root.visible = false;
      const circleOuter = new THREE.Mesh(new THREE.CircleGeometry(1, 32), aoeOuterMat);
      circleOuter.rotation.x = -Math.PI / 2;
      const circleFill = new THREE.Mesh(new THREE.CircleGeometry(1, 32), aoeFillMat);
      circleFill.rotation.x = -Math.PI / 2;
      circleFill.position.y = 0.01;

      const coneOuter = new THREE.Mesh(new THREE.CircleGeometry(1, 24, Math.PI / 2 - 0.55, 1.1), aoeOuterMat);
      coneOuter.rotation.x = Math.PI / 2;
      const coneFill = new THREE.Mesh(new THREE.CircleGeometry(1, 24, Math.PI / 2 - 0.55, 1.1), aoeFillMat);
      coneFill.rotation.x = Math.PI / 2;
      coneFill.position.y = 0.01;

      const rectGeo = new THREE.PlaneGeometry(1, 1);
      rectGeo.translate(0, 0.5, 0);
      const lineOuter = new THREE.Mesh(rectGeo, aoeOuterMat);
      lineOuter.rotation.x = Math.PI / 2;
      const lineFill = new THREE.Mesh(rectGeo, aoeFillMat);
      lineFill.rotation.x = Math.PI / 2;
      lineFill.position.y = 0.01;

      const donutMesh = new THREE.Mesh(new THREE.RingGeometry(0.45, 1.0, 32), aoeFillMat);
      donutMesh.rotation.x = -Math.PI / 2;

      root.add(circleOuter, circleFill, coneOuter, coneFill, lineOuter, lineFill, donutMesh);
      this.scene.add(root);
      this.aoes.push({ root, circleOuter, circleFill, coneOuter, coneFill, lineOuter, lineFill, donutMesh });
    }

    this.sandboxCh = channel<SandboxPacket | null>('example.sandbox', {
      transport: 'stream',
      decode: decodeSandboxPacket,
    });
    this.mapCh = channel<SandboxMapPacket | null>('example.sandbox.map', {
      transport: 'stream',
      decode: decodeMapPacket,
    });
    this.unsubSandbox = this.sandboxCh.subscribe(() => {});
    this.unsubMap = this.mapCh.subscribe(() => {});

    stage.addEventListener('pointerdown', this.onDown);
    stage.addEventListener('pointermove', this.onMove);
    stage.addEventListener('pointerup', this.onUp);
    stage.addEventListener('pointercancel', this.onUp);
    stage.addEventListener('wheel', this.onWheel, { passive: false });
    document.addEventListener('visibilitychange', this.ensureLoop);

    this.ensureLoop();
  }

  public setOptions(next: SandboxEngineOptions, meta?: SandboxMeta): void {
    const prevPixel = this.opts.pixelArt;
    this.opts = { ...next };
    this.meta = meta;
    this.floorUniforms.uArenaRadius.value = next.arenaRadius;
    this.compass.setRadius(next.arenaRadius);
    this.rangeRings.forEach((rm, idx) => {
      rm.scale.setScalar(next.arenaRadius * (idx === 0 ? 0.33 : 0.66));
    });
    if (prevPixel !== next.pixelArt && this.floorUniforms.uMapTex.value) {
      const tex = this.floorUniforms.uMapTex.value;
      tex.minFilter = next.pixelArt ? THREE.NearestFilter : THREE.LinearFilter;
      tex.magFilter = next.pixelArt ? THREE.NearestFilter : THREE.LinearFilter;
      tex.needsUpdate = true;
    }
    this.ensureLoop();
  }

  public pinStage(): boolean {
    const pkt = this.latestPacket;
    if (!pkt) return false;
    const ac = this.meta?.arenaCenter;
    this.pinnedOrigin =
      ac && ac.source !== 'none'
        ? { x: ac.x, y: ac.y, z: ac.z }
        : { x: pkt.px, y: pkt.py, z: pkt.pz };
    return true;
  }

  public unpinStage(): void {
    this.pinnedOrigin = null;
  }

  public resetCamera(): void {
    this.orbitPitch = 0.64;
    this.camDist = this.opts.arenaRadius * 1.25;
    this.trailPoints.length = 0;
    this.latchedArenaXZ = null;
    this.arenaOriginY = null;
    this.trailGeo.setFromPoints([]);
  }

  public setZoomForRadius(radius: number): void {
    this.camDist = radius * 1.25;
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.unsubSandbox();
    this.unsubMap();
    document.removeEventListener('visibilitychange', this.ensureLoop);
    this.stage.removeEventListener('pointerdown', this.onDown);
    this.stage.removeEventListener('pointermove', this.onMove);
    this.stage.removeEventListener('pointerup', this.onUp);
    this.stage.removeEventListener('pointercancel', this.onUp);
    this.stage.removeEventListener('wheel', this.onWheel);
    this.playerMedallion.dispose();
    for (const actor of this.actors) {
      actor.medallion.dispose();
    }
    this.nativeModels.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.stage) {
      this.stage.removeChild(this.renderer.domElement);
    }
  }

  private resolveStageOrigin(
    pkt: SandboxPacket,
  ): { x: number; y: number; z: number; label: string } {
    if (this.pinnedOrigin) {
      return { ...this.pinnedOrigin, label: 'Pinned' };
    }
    if (this.opts.stageMode === 'follow') {
      return { x: pkt.px, y: pkt.py, z: pkt.pz, label: 'Follow' };
    }
    if (this.opts.mockRaid) {
      return { x: 0, y: 0, z: 0, label: 'Arena' };
    }

    const wantArena = this.opts.stageMode === 'arena' || this.opts.stageMode === 'auto';
    if (wantArena) {
      const ac = this.meta?.arenaCenter;
      if (ac && ac.source !== 'none') {
        if (this.arenaOriginY === null || Math.abs(pkt.py - this.arenaOriginY) > 10) {
          this.arenaOriginY = Math.abs(pkt.py - ac.y) > 10 ? pkt.py : ac.y;
        }
        const label =
          ac.source === 'eventRange'
            ? 'Arena:LGB'
            : ac.source === 'map'
              ? 'Arena:Map'
              : 'Arena:Marks';
        return { x: ac.x, y: this.arenaOriginY, z: ac.z, label };
      }

      if (this.opts.stageMode === 'arena') {
        if (this.arenaOriginY === null || Math.abs(pkt.py - this.arenaOriginY) > 10) {
          this.arenaOriginY = pkt.py;
        }
        const maxOffsetDist = Math.max(this.opts.arenaRadius * 1.6, 65);
        if (
          !this.latchedArenaXZ ||
          Math.hypot(pkt.px - this.latchedArenaXZ.x, pkt.pz - this.latchedArenaXZ.z) > maxOffsetDist
        ) {
          this.latchedArenaXZ = { x: pkt.px, z: pkt.pz };
        }
        return { x: this.latchedArenaXZ.x, y: this.arenaOriginY, z: this.latchedArenaXZ.z, label: 'Arena:Latched' };
      }
    }

    return { x: pkt.px, y: pkt.py, z: pkt.pz, label: 'Follow' };
  }

  private readonly onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.dragging = true;
    this.lastMx = e.clientX;
    this.lastMy = e.clientY;
    this.opts.camSync = false;
    this.onCamSyncOff();
    this.stage.setPointerCapture(e.pointerId);
  };

  private readonly onMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.orbitYaw -= (e.clientX - this.lastMx) * 0.008;
    this.orbitPitch = Math.max(0.22, Math.min(1.42, this.orbitPitch + (e.clientY - this.lastMy) * 0.008));
    this.lastMx = e.clientX;
    this.lastMy = e.clientY;
  };

  private readonly onUp = () => {
    this.dragging = false;
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.camDist = Math.max(12, Math.min(85, this.camDist + e.deltaY * 0.025));
  };

  private readonly ensureLoop = () => {
    if (!this.disposed && !document.hidden && this.opts.isOpen && !this.rafId) {
      this.rafId = requestAnimationFrame(this.render);
    }
  };

  private readonly render = (nowMs: number) => {
    if (this.disposed) return;
    if (document.hidden || !this.opts.isOpen) {
      this.rafId = 0;
      return;
    }
    if (!this.dragging && this.lastRenderMs && nowMs - this.lastRenderMs < 30) {
      this.rafId = requestAnimationFrame(this.render);
      return;
    }
    this.lastRenderMs = nowMs;

    const w = Math.max(100, Math.round(this.stage.clientWidth));
    const h = Math.max(80, Math.round(this.stage.clientHeight));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const t = nowMs * 0.001;
    const live = this.sandboxCh.getSnapshot();
    const mapData = this.mapCh.getSnapshot();
    const pkt = this.opts.mockRaid ? buildMockPacket(t) : live;
    this.latestPacket = pkt ?? null;

    if (pkt && pkt.terr !== this.lastTerr) {
      this.lastTerr = pkt.terr;
      this.pinnedOrigin = null;
      this.latchedArenaXZ = null;
      this.arenaOriginY = null;
      this.trailPoints.length = 0;
    }

    if (mapData) {
      const mKey = `${mapData.mapId}:${mapData.w}x${mapData.h}`;
      if (mKey !== this.uploadedMapKey) {
        this.uploadedMapKey = mKey;
        const tex = new THREE.DataTexture(mapData.rgba, mapData.w, mapData.h, THREE.RGBAFormat);
        tex.minFilter = this.opts.pixelArt ? THREE.NearestFilter : THREE.LinearFilter;
        tex.magFilter = this.opts.pixelArt ? THREE.NearestFilter : THREE.LinearFilter;
        tex.needsUpdate = true;
        this.floorUniforms.uMapTex.value.dispose();
        this.floorUniforms.uMapTex.value = tex;
        this.hasMap = true;
      }
    }

    // Exact FFXIV camera alignment: DirH=0 faces North (-Z), so eye sits at +Z (+sin(camH), Y, +cos(camH))
    if (pkt && this.opts.camSync && !this.opts.mockRaid) {
      this.orbitYaw = pkt.camH;
    }
    const yaw = this.opts.camSync && !this.opts.mockRaid && pkt ? pkt.camH : this.orbitYaw;
    this.camera.position.set(
      Math.sin(yaw) * Math.cos(this.orbitPitch) * this.camDist,
      Math.sin(this.orbitPitch) * this.camDist,
      Math.cos(yaw) * Math.cos(this.orbitPitch) * this.camDist,
    );
    this.camera.lookAt(0, 0.6, 0);

    const origin = pkt ? this.resolveStageOrigin(pkt) : { x: 0, y: 0, z: 0, label: 'Follow' };

    if (this.opts.showMapFloor && !this.opts.mockRaid && mapData && pkt && this.hasMap) {
      this.floorUniforms.uHasMap.value = 1;
      this.floorUniforms.uHalfSpan.value = 102400 / mapData.sizeFactor;
      this.floorUniforms.uCenterXZ.value.set(-mapData.offsetX - origin.x, -mapData.offsetY - origin.z);
    } else {
      this.floorUniforms.uHasMap.value = 0;
    }

    const pulseR = (t * 9) % this.opts.arenaRadius;
    this.pulseRing.scale.setScalar(Math.max(0.2, pulseR));
    (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - pulseR / this.opts.arenaRadius) * 0.42);

    if (pkt) {
      const pStageX = pkt.px - origin.x;
      const pStageY = pkt.py - origin.y;
      const pStageZ = pkt.pz - origin.z;

      this.playerMedallion.root.position.set(pStageX, pStageY, pStageZ);
      this.playerMedallion.setJob(pkt.pJobId, pkt.pRole);
      this.playerMedallion.update(pkt.pRot, yaw, t, 0);

      // Trail in world space projected onto the active stage origin
      const lastTp = this.trailPoints[this.trailPoints.length - 1];
      if (!lastTp || Math.hypot(pkt.px - lastTp.wx, pkt.pz - lastTp.wz) > 0.35) {
        this.trailPoints.push({ wx: pkt.px, wy: pkt.py, wz: pkt.pz });
        if (this.trailPoints.length > 44) this.trailPoints.shift();
      }
      this.trailGeo.setFromPoints(
        this.trailPoints.map((pt) => new THREE.Vector3(pt.wx - origin.x, pt.wy - origin.y + 0.1, pt.wz - origin.z)),
      );

      const cap = Math.min(this.actors.length, this.opts.maxEntities, pkt.entities.length);
      let aoeIdx = 0;
      for (let i = 0; i < this.actors.length; i++) {
        const slot = this.actors[i];
        if (i >= cap) {
          slot.root.visible = false;
          continue;
        }
        const e = pkt.entities[i];
        const sx = pStageX + e.dx;
        const sy = pStageY + e.dy;
        const sz = pStageZ + e.dz;
        slot.root.visible = true;
        slot.root.position.set(sx, sy, sz);

        const isBoss = e.kind === 1 || e.isBoss > 0.5;
        const isPc = !isBoss && e.kind === 3;
        const nativeModel = !isPc && e.modelCharaId > 0 ? this.nativeModels.getOrRequest(e.modelCharaId) : null;

        if (isPc) {
          slot.root.rotation.y = 0;
          slot.medallion.root.visible = true;
          slot.nativeMesh.visible = false;
          slot.variants.boss.visible = false;
          slot.variants.enemy.visible = false;
          slot.variants.npc.visible = false;
          slot.medallion.setJob(e.jobId);
          slot.medallion.update(e.rot, yaw, t, i * 0.7);
        } else if (nativeModel) {
          slot.root.rotation.y = e.rot;
          slot.medallion.root.visible = false;
          slot.variants.boss.visible = false;
          slot.variants.enemy.visible = false;
          slot.variants.npc.visible = false;
          slot.nativeMesh.visible = true;
          if (slot.nativeModelId !== e.modelCharaId) {
            slot.nativeModelId = e.modelCharaId;
            slot.nativeMesh.geometry = nativeModel.geometry;
          }
          slot.nativeMesh.material = isBoss
            ? this.nativeModels.bossMat
            : e.kind === 2
              ? this.nativeModels.enemyMat
              : this.nativeModels.npcMat;
          let scale = Math.max(
            0.35,
            Math.min(2.2, (Math.max(0.6, e.rad) * 1.1) / Math.max(0.55, nativeModel.radius)),
          );
          const scaledH = nativeModel.height * scale;
          if (scaledH > 6.5) scale *= 6.5 / scaledH;
          if (scaledH < 1.35) scale *= 1.35 / scaledH;
          slot.nativeMesh.scale.setScalar(scale);
        } else {
          slot.root.rotation.y = e.rot;
          slot.medallion.root.visible = false;
          slot.nativeMesh.visible = false;
          slot.variants.boss.visible = isBoss;
          slot.variants.enemy.visible = !isBoss && e.kind === 2;
          slot.variants.npc.visible = !isBoss && e.kind >= 4;
          if (slot.variants.npc.visible) slot.variants.npc.rotation.y = t * 1.4;
        }

        slot.hitboxRing.scale.setScalar(Math.min(8, Math.max(0.4, e.rad)));
        (slot.hitboxRing.material as THREE.MeshBasicMaterial).color.set(
          e.kind === 1 ? '#ff5c8a' : e.kind === 2 ? '#ff9447' : e.kind === 3 ? '#59a6ff' : '#ffd257',
        );

        if (e.castProg > 0 && e.castShape > 0 && aoeIdx < this.aoes.length) {
          const aoe = this.aoes[aoeIdx++];
          aoe.root.visible = true;
          const r = Math.max(0.8, e.castRange || 6);
          const p = Math.max(0.06, Math.min(1, e.castProg));
          aoe.circleOuter.visible = e.castShape === 1 || e.castShape === 4;
          aoe.circleFill.visible = aoe.circleOuter.visible;
          aoe.coneOuter.visible = e.castShape === 2;
          aoe.coneFill.visible = e.castShape === 2;
          aoe.lineOuter.visible = e.castShape === 3;
          aoe.lineFill.visible = e.castShape === 3;
          aoe.donutMesh.visible = e.castShape === 5;

          if (aoe.circleOuter.visible) {
            aoe.root.position.set(pStageX + e.castDx, sy + 0.03, pStageZ + e.castDz);
            aoe.root.rotation.y = 0;
            aoe.circleOuter.scale.setScalar(r);
            aoe.circleFill.scale.setScalar(r * p);
          } else if (aoe.coneOuter.visible) {
            aoe.root.position.set(sx, sy + 0.03, sz);
            aoe.root.rotation.y = e.rot;
            aoe.coneOuter.scale.setScalar(r);
            aoe.coneFill.scale.setScalar(r * p);
          } else if (aoe.lineOuter.visible) {
            const hw = Math.max(1.0, (e.castWidth || 2.5) * 2);
            aoe.root.position.set(sx, sy + 0.03, sz);
            aoe.root.rotation.y = e.rot;
            aoe.lineOuter.scale.set(hw, r, 1);
            aoe.lineFill.scale.set(hw, r * p, 1);
          } else if (aoe.donutMesh.visible) {
            aoe.root.position.set(pStageX + e.castDx, sy + 0.03, pStageZ + e.castDz);
            aoe.root.rotation.y = 0;
            aoe.donutMesh.scale.setScalar(r);
          }
        }
      }
      for (let i = aoeIdx; i < this.aoes.length; i++) {
        this.aoes[i].root.visible = false;
      }

      for (let i = 0; i < this.waymarks.length; i++) {
        const slot = this.waymarks[i];
        if (i < pkt.waymarks.length) {
          const wm = pkt.waymarks[i];
          slot.group.visible = true;
          slot.group.position.set(pStageX + wm.dx, pStageY + wm.dy, pStageZ + wm.dz);
          slot.cube.rotation.y = t * 1.8 + i;
        } else {
          slot.group.visible = false;
        }
      }

      const zoneLbl = this.meta?.zoneName ? this.meta.zoneName : `Zone ${pkt.terr}`;
      const mapLbl = this.hasMap ? 'Map:On' : 'Map:None';
      const pixLbl = this.opts.pixelArt ? '16-bit' : 'Smooth';
      const mdlCount = this.nativeModels.getLoadedCount();
      this.onMetaLine(
        this.opts.mockRaid
          ? `Mock Raid · ${origin.label} · 8 Jobs · 4 beacons · ${pixLbl}`
          : `${zoneLbl} (${pkt.terr}) · ${origin.label} · ${mapLbl} · MDL:${mdlCount} · ${cap}/${this.opts.maxEntities} actors · ${pkt.waymarks.length} marks`,
      );
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.render);
  };
}
