import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createBiogas3D,
  createDrone3D,
  createKacangan3D,
  createRumput3D,
  createSawitTree3D,
  DroneRig,
  SawitTreeRig,
  SimpleCropRig,
} from '../game/models3d';
import { CameraPreset, EntityType, FarmSnapshot, GroundType } from '../game/types';

interface Plantation3DCanvasProps {
  snapshotRef: React.MutableRefObject<FarmSnapshot>;
  cameraPreset: CameraPreset;
  selectedTile: { x: number; y: number } | null;
  onSelectTile: (coords: { x: number; y: number } | null) => void;
}

interface ProjectedEffect {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  opacity: number;
}

interface TileSlot3D {
  x: number;
  y: number;
  group: THREE.Group;
  soilMesh: THREE.Mesh;
  soilMat: THREE.MeshStandardMaterial;
  furrows: THREE.Group;
  hitMesh: THREE.Mesh;
  activeEntity: EntityType | null;
  cropHolder: THREE.Group;
  sawitRig?: SawitTreeRig;
  simpleRig?: SimpleCropRig;
}

const CELL_STEP = 1.56;
const _vec3 = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _colorTarget = new THREE.Color();

function gridToWorld(gx: number, gy: number, worldSize: number): { wx: number; wz: number } {
  const half = (worldSize - 1) / 2;
  return {
    wx: (gx - half) * CELL_STEP,
    wz: -(gy - half) * CELL_STEP,
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Plantation3DCanvas: React.FC<Plantation3DCanvasProps> = ({
  snapshotRef,
  cameraPreset,
  selectedTile,
  onSelectTile,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraPresetRef = useRef<CameraPreset>(cameraPreset);
  const selectedTileRef = useRef<{ x: number; y: number } | null>(selectedTile);
  const onSelectTileRef = useRef(onSelectTile);
  const presetTransitionRef = useRef<boolean>(true);
  const [contextLost, setContextLost] = useState(false);
  const [floatingLabels, setFloatingLabels] = useState<ProjectedEffect[]>([]);

  cameraPresetRef.current = cameraPreset;
  selectedTileRef.current = selectedTile;
  onSelectTileRef.current = onSelectTile;

  // Trigger smooth camera preset transition whenever cameraPreset prop changes
  useEffect(() => {
    presetTransitionRef.current = true;
  }, [cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    // Scene & Plain Cozy Sky Backdrop (like The Farmer Was Replaced)
    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xdbe9dc);
    scene.background = bgColor;
    scene.fog = null;

    // Studio Environment Reflection Map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(5.6, 5.8, 6.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 36;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.target.set(0, 0.35, 0);

    controls.addEventListener('start', () => {
      if (cameraPresetRef.current !== 'follow') {
        presetTransitionRef.current = false;
      }
    });

    // Warm Sunlit Tropical Daylight Rig
    const hemiLight = new THREE.HemisphereLight(0xfffbeb, 0x6b533b, 0.92);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e0, 2.05);
    keyLight.position.set(8, 14, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 38;
    const shadowBound = 11;
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9f99d, 0.45);
    rimLight.position.set(-7, 6, -8);
    scene.add(rimLight);

    // Clean Floating Plantation Island Base (no busy perimeter props)
    const terracePadMat = new THREE.MeshStandardMaterial({
      color: 0x7c593c,
      roughness: 0.9,
      flatShading: true,
    });
    const terracePad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.24, 1), terracePadMat);
    terracePad.position.y = -0.14;
    terracePad.receiveShadow = true;
    scene.add(terracePad);

    const islandShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 1.12),
      new THREE.MeshBasicMaterial({
        color: 0x5c7361,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    islandShadow.rotation.x = -Math.PI / 2;
    islandShadow.position.y = -0.34;
    scene.add(islandShadow);

    // Drone 3D Model
    const droneRig: DroneRig = createDrone3D();
    scene.add(droneRig.group);

    // Selection & Drone Target Tile Markers (polygonOffset to prevent Z-fighting)
    const markerGeo = new THREE.RingGeometry(0.66, 0.73, 4);
    markerGeo.rotateZ(Math.PI / 4);
    markerGeo.rotateX(-Math.PI / 2);

    const droneMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const droneMarker = new THREE.Mesh(markerGeo, droneMarkerMat);
    droneMarker.position.y = 0.025;
    scene.add(droneMarker);

    const selectMarkerMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const selectMarker = new THREE.Mesh(markerGeo, selectMarkerMat);
    selectMarker.position.y = 0.028;
    selectMarker.visible = false;
    scene.add(selectMarker);

    // Grid Container
    const gridGroup = new THREE.Group();
    scene.add(gridGroup);

    // 3D Harvest Burst Particles & Ground Rings Container
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    const particleGeo = new THREE.OctahedronGeometry(0.062, 0);
    const ringGeo = new THREE.RingGeometry(0.22, 0.34, 18);
    ringGeo.rotateX(-Math.PI / 2);

    interface BurstParticle {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      rotX: number;
      rotY: number;
      baseScale: number;
    }
    interface HarvestBurst {
      age: number;
      ring: THREE.Mesh;
      ringMat: THREE.MeshBasicMaterial;
      particles: BurstParticle[];
      particleMats: THREE.MeshBasicMaterial[];
    }

    const activeBursts: HarvestBurst[] = [];
    const seenHarvestIds = new Set<number>();
    const tileShakeTimers = new Map<string, number>();

    let builtWorldSize = 0;
    let tileSlots: TileSlot3D[][] = [];
    let hitMeshes: THREE.Mesh[] = [];

    const soilGeo = new THREE.BoxGeometry(1.42, 0.16, 1.42);
    const furrowGeo = new THREE.BoxGeometry(1.18, 0.028, 0.12);
    const furrowMat = new THREE.MeshStandardMaterial({
      color: 0x331f12,
      roughness: 0.96,
      flatShading: true,
    });
    const hitGeo = new THREE.BoxGeometry(1.5, 0.35, 1.5);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const disposeGroup = (grp: THREE.Object3D) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    };

    const rebuildGrid = (worldSize: number) => {
      for (let x = 0; x < tileSlots.length; x++) {
        for (let y = 0; y < tileSlots[x].length; y++) {
          const s = tileSlots[x][y];
          s.soilMat.dispose();
          if (s.sawitRig) disposeGroup(s.sawitRig.group);
          if (s.simpleRig) disposeGroup(s.simpleRig.group);
          gridGroup.remove(s.group);
        }
      }
      tileSlots = [];
      hitMeshes = [];

      const padSpan = worldSize * CELL_STEP + 0.46;
      terracePad.scale.set(padSpan, 1, padSpan);
      islandShadow.scale.set(padSpan, padSpan, 1);

      for (let x = 0; x < worldSize; x++) {
        const col: TileSlot3D[] = [];
        for (let y = 0; y < worldSize; y++) {
          const tileGroup = new THREE.Group();
          const { wx, wz } = gridToWorld(x, y, worldSize);
          tileGroup.position.set(wx, 0, wz);

          const soilMat = new THREE.MeshStandardMaterial({
            color: 0x2a4a2a,
            roughness: 0.9,
            metalness: 0.02,
            flatShading: true,
          });
          const soilMesh = new THREE.Mesh(soilGeo, soilMat);
          soilMesh.position.y = -0.08;
          soilMesh.receiveShadow = true;
          soilMesh.castShadow = true;
          tileGroup.add(soilMesh);

          const furrows = new THREE.Group();
          for (const zOff of [-0.42, -0.14, 0.14, 0.42]) {
            const ridge = new THREE.Mesh(furrowGeo, furrowMat);
            ridge.position.set(0, 0.008, zOff);
            ridge.receiveShadow = true;
            furrows.add(ridge);
          }
          furrows.visible = false;
          tileGroup.add(furrows);

          const hitMesh = new THREE.Mesh(hitGeo, hitMat);
          hitMesh.position.y = 0.12;
          hitMesh.userData = { gx: x, gy: y };
          hitMesh.layers.set(1);
          tileGroup.add(hitMesh);
          hitMeshes.push(hitMesh);

          const cropHolder = new THREE.Group();
          tileGroup.add(cropHolder);

          gridGroup.add(tileGroup);
          col.push({
            x,
            y,
            group: tileGroup,
            soilMesh,
            soilMat,
            furrows,
            hitMesh,
            activeEntity: null,
            cropHolder,
          });
        }
        tileSlots.push(col);
      }

      builtWorldSize = worldSize;
    };

    const syncSlotEntity = (slot: TileSlot3D, nextEntity: EntityType | null) => {
      if (slot.activeEntity === nextEntity) return;

      if (slot.sawitRig) {
        slot.cropHolder.remove(slot.sawitRig.group);
        disposeGroup(slot.sawitRig.group);
        slot.sawitRig = undefined;
      }
      if (slot.simpleRig) {
        slot.cropHolder.remove(slot.simpleRig.group);
        disposeGroup(slot.simpleRig.group);
        slot.simpleRig = undefined;
      }

      slot.activeEntity = nextEntity;
      if (!nextEntity) return;

      if (nextEntity === EntityType.SawitTenera || nextEntity === EntityType.SawitUnggul) {
        const rig = createSawitTree3D(
          nextEntity === EntityType.SawitUnggul ? 'unggul' : 'tenera'
        );
        // Deterministic slight rotation per plot for natural organic look
        rig.group.rotation.y = ((slot.x * 7 + slot.y * 13) % 8) * 0.45;
        slot.sawitRig = rig;
        slot.cropHolder.add(rig.group);
      } else {
        const rig =
          nextEntity === EntityType.Rumput
            ? createRumput3D()
            : nextEntity === EntityType.Kacangan
            ? createKacangan3D()
            : createBiogas3D();
        rig.group.rotation.y = ((slot.x * 5 + slot.y * 11) % 6) * 0.5;
        slot.simpleRig = rig;
        slot.cropHolder.add(rig.group);
      }
    };

    // Raycasting for tile clicks (distinguish click vs orbit drag)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const { gx, gy } = hits[0].object.userData as { gx: number; gy: number };
        onSelectTileRef.current({ x: gx, y: gy });
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver for crisp container fitting
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    // Pre-compile shaders on GPU devices
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const spawnHarvestBurst = (
      gx: number,
      gy: number,
      colorHex: string,
      worldSize: number,
      entity?: EntityType
    ) => {
      if (activeBursts.length >= 16) {
        const oldest = activeBursts.shift();
        if (oldest) {
          fxGroup.remove(oldest.ring);
          oldest.ringMat.dispose();
          for (const p of oldest.particles) fxGroup.remove(p.mesh);
          for (const m of oldest.particleMats) m.dispose();
        }
      }

      const { wx, wz } = gridToWorld(gx, gy, worldSize);
      const isTree = entity === EntityType.SawitTenera || entity === EntityType.SawitUnggul;
      const startY = isTree ? 0.85 : 0.28;

      const primaryMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const leafMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const goldenMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const particleMats = [primaryMat, leafMat, goldenMat];

      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(wx, 0.045, wz);
      ring.scale.setScalar(0.5);
      fxGroup.add(ring);

      const particles: BurstParticle[] = [];
      const count = isTree ? 11 : 8;
      for (let i = 0; i < count; i++) {
        const mat = i % 3 === 0 ? leafMat : i % 3 === 1 ? primaryMat : goldenMat;
        const mesh = new THREE.Mesh(particleGeo, mat);
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = (isTree ? 1.55 : 1.15) + Math.random() * 1.15;
        const baseScale = 0.75 + Math.random() * 0.65;
        mesh.position.set(
          wx + Math.cos(angle) * 0.08,
          startY + Math.random() * 0.15,
          wz + Math.sin(angle) * 0.08
        );
        mesh.scale.setScalar(baseScale);
        fxGroup.add(mesh);
        particles.push({
          mesh,
          vx: Math.cos(angle) * speed,
          vy: (isTree ? 2.4 : 1.8) + Math.random() * 1.3,
          vz: Math.sin(angle) * speed,
          rotX: (Math.random() - 0.5) * 10,
          rotY: (Math.random() - 0.5) * 10,
          baseScale,
        });
      }

      activeBursts.push({ age: 0, ring, ringMat, particles, particleMats });
    };

    // Main render/animation loop
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let lastLabelSync = 0;
    let prevDroneX = snapshotRef.current.visualX;
    let prevDroneY = snapshotRef.current.visualY;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(0.1, (nowMs - lastNow) / 1000);
      lastNow = nowMs;
      const elapsed = nowMs / 1000;

      const snap = snapshotRef.current;
      if (snap.worldSize !== builtWorldSize) {
        rebuildGrid(snap.worldSize);
        presetTransitionRef.current = true;
      }

      // Detect newly emitted harvest effects -> trigger plant shake + 3D burst particles
      for (const eff of snap.effects) {
        if (eff.kind === 'harvest' && !seenHarvestIds.has(eff.id)) {
          seenHarvestIds.add(eff.id);
          if (seenHarvestIds.size > 120) {
            const firstId = seenHarvestIds.values().next().value;
            if (firstId !== undefined) seenHarvestIds.delete(firstId);
          }
          tileShakeTimers.set(`${eff.x},${eff.y}`, 1);
          spawnHarvestBurst(eff.x, eff.y, eff.color, snap.worldSize, eff.entity);
        }
      }

      // Update active 3D harvest burst particles & expanding ground rings
      for (let i = activeBursts.length - 1; i >= 0; i--) {
        const b = activeBursts[i];
        b.age += dt * 2.15;
        if (b.age >= 1) {
          fxGroup.remove(b.ring);
          b.ringMat.dispose();
          for (const p of b.particles) fxGroup.remove(p.mesh);
          for (const m of b.particleMats) m.dispose();
          activeBursts.splice(i, 1);
          continue;
        }
        const ringScale = 0.5 + b.age * 2.1;
        b.ring.scale.setScalar(ringScale);
        b.ringMat.opacity = (1 - b.age) * 0.72;

        const shrink = Math.max(0.01, 1 - b.age * b.age);
        for (const p of b.particles) {
          p.vy -= 9.5 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y = Math.max(0.04, p.mesh.position.y + p.vy * dt);
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.x += p.rotX * dt;
          p.mesh.rotation.y += p.rotY * dt;
          p.mesh.scale.setScalar(p.baseScale * shrink);
        }
      }

      // Sync every tile mesh & growth state
      for (let x = 0; x < snap.worldSize; x++) {
        for (let y = 0; y < snap.worldSize; y++) {
          const tile = snap.tiles[x]?.[y];
          const slot = tileSlots[x]?.[y];
          if (!tile || !slot) continue;

          // Soil color (Semak vs TanahGembur + moisture darkening)
          const isGembur = tile.ground === GroundType.TanahGembur;
          slot.furrows.visible = isGembur;
          _colorTarget.setHex(isGembur ? 0x573722 : 0x2b4a2b);
          if (tile.water > 0.04) {
            const wetMix = Math.min(0.45, tile.water * 0.45);
            _colorTarget.lerp(new THREE.Color(0x1f3a47), wetMix);
          }
          slot.soilMat.color.lerp(_colorTarget, Math.min(1, dt * 10));

          syncSlotEntity(slot, tile.entity);

          // Apply lively plant/tile harvest shake & bounce when harvested
          const shakeKey = `${x},${y}`;
          const shakeTimer = tileShakeTimers.get(shakeKey) ?? 0;
          if (shakeTimer > 0) {
            const nextTimer = Math.max(0, shakeTimer - dt * 3.1);
            if (nextTimer <= 0) {
              tileShakeTimers.delete(shakeKey);
              slot.cropHolder.rotation.set(0, 0, 0);
              slot.cropHolder.scale.setScalar(1);
              slot.soilMesh.position.y = -0.08;
            } else {
              tileShakeTimers.set(shakeKey, nextTimer);
              const osc = Math.sin((1 - nextTimer) * Math.PI * 6) * nextTimer;
              slot.cropHolder.rotation.z = osc * 0.24;
              slot.cropHolder.rotation.x = Math.cos((1 - nextTimer) * Math.PI * 5) * nextTimer * 0.14;
              const bounce = 1 + Math.sin(nextTimer * Math.PI) * 0.14;
              slot.cropHolder.scale.set(bounce, 1 - Math.sin(nextTimer * Math.PI) * 0.12, bounce);
              slot.soilMesh.position.y = -0.08 - Math.sin(nextTimer * Math.PI) * 0.035;
            }
          }

          const g = Math.max(0.05, tile.growth);
          const mature = tile.growth >= 1;
          const sway = Math.sin(elapsed * 1.9 + x * 1.1 + y * 0.8);

          if (slot.sawitRig) {
            const rig = slot.sawitRig;
            // Seedling -> Mature fruiting palm progression
            const trunkVisScale = THREE.MathUtils.clamp((g - 0.15) / 0.85, 0.08, 1);
            rig.trunk.scale.set(
              0.55 + trunkVisScale * 0.45,
              trunkVisScale,
              0.55 + trunkVisScale * 0.45
            );
            const crownBaseY =
              (tile.entity === EntityType.SawitUnggul ? 0.96 : 0.78) * trunkVisScale;
            rig.crown.position.y = crownBaseY;
            const crownScale = 0.36 + g * 0.64;
            rig.crown.scale.setScalar(crownScale);
            rig.crown.rotation.z = sway * 0.032;

            // Fruit bunches (TBS) emerge clearly from growth 0.58 -> 1.0
            const fruitFactor = THREE.MathUtils.clamp((g - 0.55) / 0.45, 0, 1);
            rig.fruits.visible = fruitFactor > 0.02;
            rig.fruits.scale.setScalar(Math.max(0.01, fruitFactor));
            rig.matureHalo.visible = mature;
          } else if (slot.simpleRig) {
            const rig = slot.simpleRig;
            const s = 0.35 + g * 0.65;
            rig.foliage.scale.set(s, 0.28 + g * 0.72, s);
            rig.foliage.rotation.z = sway * 0.04;
            if (rig.blossoms) {
              rig.blossoms.visible = g >= 0.85;
            }
            if (rig.readyAccent) {
              rig.readyAccent.rotation.y += dt * (mature ? 2.6 : 0.6);
            }
          }
        }
      }

      // Drone 3D positioning, harvest dip, tilt, rotor spin, and flip
      const droneWorld = gridToWorld(snap.visualX, snap.visualY, snap.worldSize);
      const dip = Math.sin((snap.harvestDipProgress ?? 0) * Math.PI);
      const hoverY = 1.56 + Math.sin(elapsed * 4.2) * 0.055 - dip * 0.54;
      droneRig.group.position.set(droneWorld.wx, 0, droneWorld.wz);
      droneRig.body.position.y = hoverY;
      droneRig.sensorLight.scale.setScalar(1 + dip * 0.75);
      droneRig.shadow.scale.setScalar(1 + dip * 0.16);

      const velX = (snap.visualX - prevDroneX) / Math.max(0.008, dt);
      const velY = (snap.visualY - prevDroneY) / Math.max(0.008, dt);
      prevDroneX = snap.visualX;
      prevDroneY = snap.visualY;

      const targetRoll = THREE.MathUtils.clamp(-velX * 0.055, -0.28, 0.28);
      const targetPitch = THREE.MathUtils.clamp(-velY * 0.055, -0.28, 0.28) + dip * 0.18;
      droneRig.body.rotation.z = THREE.MathUtils.damp(droneRig.body.rotation.z, targetRoll, 10, dt);
      droneRig.body.rotation.x = THREE.MathUtils.damp(
        droneRig.body.rotation.x,
        targetPitch + (snap.flipProgress > 0 ? (1 - snap.flipProgress) * Math.PI * 2 : 0),
        12,
        dt
      );
      if (snap.flipProgress === 0) {
        droneRig.body.rotation.x = THREE.MathUtils.damp(droneRig.body.rotation.x, targetPitch, 10, dt);
      }

      droneRig.turboRing.visible = snap.turboActive;
      if (snap.turboActive) {
        droneRig.turboRing.rotation.z += dt * 3.5;
      }

      const spinRate = snap.turboActive ? 28 : 19;
      for (const rotor of droneRig.rotors) {
        const dir = (rotor.userData.spinDir as number) || 1;
        rotor.rotation.y += dt * spinRate * dir;
      }

      // Update drone tile marker & selected tile marker
      const dTileWorld = gridToWorld(snap.droneX, snap.droneY, snap.worldSize);
      droneMarker.position.set(dTileWorld.wx, 0.025, dTileWorld.wz);

      const sel = selectedTileRef.current;
      if (sel && sel.x < snap.worldSize && sel.y < snap.worldSize) {
        const sTileWorld = gridToWorld(sel.x, sel.y, snap.worldSize);
        selectMarker.position.set(sTileWorld.wx, 0.028, sTileWorld.wz);
        selectMarker.visible = true;
      } else {
        selectMarker.visible = false;
      }

      // Smooth Camera Preset Transitions
      const preset = cameraPresetRef.current;
      const distScale = Math.max(0.65, snap.worldSize / 3.2);

      if (preset === 'follow') {
        _targetLookAt.set(droneWorld.wx, 0.75, droneWorld.wz);
        controls.target.lerp(_targetLookAt, Math.min(1, dt * 6.5));
        if (presetTransitionRef.current) {
          _targetCamPos.set(droneWorld.wx + 3.4, 3.8, droneWorld.wz + 4.1);
          camera.position.lerp(_targetCamPos, Math.min(1, dt * 4.5));
          if (camera.position.distanceTo(_targetCamPos) < 0.08) {
            presetTransitionRef.current = false;
          }
        }
      } else if (presetTransitionRef.current) {
        if (preset === 'top') {
          _targetCamPos.set(0, 7.6 * distScale, 0.01);
          _targetLookAt.set(0, 0, 0);
        } else {
          // Isometric 3/4 view
          _targetCamPos.set(4.6 * distScale, 4.9 * distScale, 5.4 * distScale);
          _targetLookAt.set(0, 0.35, 0);
        }
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 6, dt);

        if (camera.position.distanceTo(_targetCamPos) < 0.05) {
          presetTransitionRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Project floating harvest/action popups cleanly to DOM overlay at ~20Hz
      if (nowMs - lastLabelSync >= 45) {
        lastLabelSync = nowMs;
        if (snap.effects.length === 0) {
          setFloatingLabels((prev) => (prev.length === 0 ? prev : []));
        } else {
          const cw = container.clientWidth;
          const ch = container.clientHeight;
          const projected: ProjectedEffect[] = [];
          for (const eff of snap.effects) {
            const ew = gridToWorld(eff.x, eff.y, snap.worldSize);
            _vec3.set(ew.wx, 1.1 + eff.age * 0.9, ew.wz);
            _vec3.project(camera);
            if (_vec3.z <= 1) {
              projected.push({
                id: eff.id,
                x: ((_vec3.x + 1) / 2) * cw,
                y: (-(_vec3.y - 1) / 2) * ch,
                text: eff.text,
                color: eff.color,
                opacity: Math.max(0, 1 - eff.age),
              });
            }
          }
          setFloatingLabels(projected);
        }
      }

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(() => tick(performance.now()), 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);

      particleGeo.dispose();
      ringGeo.dispose();
      disposeGroup(scene);
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [snapshotRef]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#dbe9dc]">
      {/* Dedicated empty Three.js WebGL mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Projected 3D floating harvest/action text (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {floatingLabels.map((lbl) => (
          <div
            key={lbl.id}
            style={{
              transform: `translate(${lbl.x}px, ${lbl.y}px) translate(-50%, -50%)`,
              opacity: lbl.opacity,
              color: lbl.color,
            }}
            className="absolute top-0 left-0 text-xs font-bold whitespace-nowrap bg-[#fbf7ee]/95 px-2 py-0.5 rounded-md border border-[#cbbba0] shadow-sm"
          >
            {lbl.text}
          </div>
        ))}
      </div>

      {/* Subtle Orbit Controls Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-[#fbf7ee]/95 border border-[#cbbba0] text-[11px] font-medium text-[#5c4d3c]">
        Seret untuk putar 3D · Gulir untuk zoom · Klik petak
      </div>

      {/* Graceful fallback if WebGL context is lost */}
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#fbf7ee]/95 text-center p-6">
          <div className="space-y-2 max-w-sm">
            <h3 className="font-display text-base font-semibold text-[#2c251d]">
              Tampilan 3D Sedang Dipulihkan
            </h3>
            <p className="text-xs text-[#6e5e4b]">
              Peramban sedang memuat ulang konteks 3D kebun sawit.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
