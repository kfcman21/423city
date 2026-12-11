import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RotateCcw, Box } from 'lucide-react';
import { ISLAND_GRID } from '../data/curriculumData';
import { CityMetrics, StudentState, TerrainType } from '../types';
import { getTripoModel } from '../store/tripoStore';
import {
  buildProceduralAvatar,
  buildProceduralObservatory,
  buildProceduralTile,
} from '../three/proceduralModels';

interface Island3DCanvasProps {
  student: StudentState;
  metrics: CityMetrics;
  readOnly?: boolean;
  onCellClick: (x: number, y: number) => void;
  onOpenTripoStudio: () => void;
  onWebGLFallback?: () => void;
}

const TERRAIN_COLOR_3D: Record<TerrainType, { color: number; h: number }> = {
  sea: { color: 0x38bdf8, h: 0.14 },
  beach: { color: 0xfde68a, h: 0.24 },
  plain: { color: 0x4ade80, h: 0.28 },
  mountain: { color: 0x10b981, h: 0.45 },
  river: { color: 0x0ea5e9, h: 0.18 },
  housing_lot: { color: 0xbef264, h: 0.3 },
  facility_lot: { color: 0x93c5fd, h: 0.3 },
  mainland: { color: 0x2dd4bf, h: 0.32 },
};

const COLS = 10;
const ROWS = 8;

function gridToWorld(gx: number, gy: number): [number, number] {
  return [gx - COLS / 2 + 0.5, gy - ROWS / 2 + 0.5];
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData?.sharedAsset) return;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });
}

function clearGroupSafely(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    disposeObject3D(child);
  }
}

function normalizeModel(root: THREE.Object3D, targetSize: number, targetHeightScale = 1): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = root.clone(true);
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.sharedAsset = true;
    }
  });
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetSize / maxDim;
  clone.scale.set(scale, scale * targetHeightScale, scale);
  clone.position.set(
    -center.x * scale,
    -box.min.y * scale * targetHeightScale,
    -center.z * scale,
  );
  wrapper.add(clone);
  return wrapper;
}

export const Island3DCanvas: React.FC<Island3DCanvasProps> = ({
  student,
  metrics,
  readOnly = false,
  onCellClick,
  onOpenTripoStudio,
  onWebGLFallback,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCellClickRef = useRef(onCellClick);
  onCellClickRef.current = onCellClick;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const harmonyStatusRef = useRef(metrics.harmonyStatus);
  harmonyStatusRef.current = metrics.harmonyStatus;

  const [tripoVersion, setTripoVersion] = useState(0);
  const [sceneNonce, setSceneNonce] = useState(0);
  const [loadedTripoSlots, setLoadedTripoSlots] = useState<string[]>([]);
  const [webglError, setWebglError] = useState(false);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gltfCacheRef = useRef<Map<string, THREE.Object3D | null>>(new Map());
  const manifestSlotsRef = useRef<Set<string> | null>(null);
  const buildingsGroupRef = useRef<THREE.Group | null>(null);
  const avatarGroupRef = useRef<THREE.Group | null>(null);
  const observatoryGroupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const birdRef = useRef<THREE.Group | null>(null);

  // SSE/폴링으로 새 state 참조가 들어와도 실제 내 섬 타일 내용이 같으면 3D 재구축하지 않음!
  const tilesSignature = useMemo(
    () =>
      student.tiles
        .map((t) => `${t.x},${t.y},${t.tileId},${t.floors}`)
        .sort()
        .join('|'),
    [student.tiles],
  );
  const latestTilesRef = useRef(student.tiles);
  latestTilesRef.current = student.tiles;

  useEffect(() => {
    const onTripoUpdated = (e: Event) => {
      const slotId = (e as CustomEvent<{ slotId: string }>).detail?.slotId;
      if (slotId) gltfCacheRef.current.delete(slotId);
      setTripoVersion((v) => v + 1);
    };
    window.addEventListener('423city_tripo_updated', onTripoUpdated);
    return () => window.removeEventListener('423city_tripo_updated', onTripoUpdated);
  }, []);

  async function resolveTripoGLTF(slotId: string): Promise<THREE.Object3D | null> {
    if (gltfCacheRef.current.has(slotId)) {
      return gltfCacheRef.current.get(slotId) ?? null;
    }
    const loader = new GLTFLoader();

    // 1) IndexedDB에 사용자가 업로드하거나 Tripo API로 생성한 모델 확인
    const stored = await getTripoModel(slotId);
    if (stored?.blob) {
      const objUrl = URL.createObjectURL(stored.blob);
      try {
        const gltf = await loader.loadAsync(objUrl);
        URL.revokeObjectURL(objUrl);
        gltfCacheRef.current.set(slotId, gltf.scene);
        return gltf.scene;
      } catch {
        URL.revokeObjectURL(objUrl);
      }
    }

    // 2) public/models/manifest.json에 등록된 정적 Tripo 에셋만 요청 (불필요한 404 콘솔 오류 방지)
    try {
      if (!manifestSlotsRef.current) {
        const mRes = await fetch(`${import.meta.env.BASE_URL}models/manifest.json`);
        if (mRes.ok) {
          const mJson = (await mRes.json()) as { slots?: string[] };
          manifestSlotsRef.current = new Set(mJson.slots || []);
        } else {
          manifestSlotsRef.current = new Set();
        }
      }
      if (manifestSlotsRef.current.has(slotId)) {
        const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${slotId}.glb`);
        gltfCacheRef.current.set(slotId, gltf.scene);
        return gltf.scene;
      }
    } catch {
      manifestSlotsRef.current = new Set();
    }

    gltfCacheRef.current.set(slotId, null);
    return null;
  }

  // Three.js 씬 초기화 (컨텍스트 손실 자동 복구 + ResizeObserver 포함)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initW = Math.max(el.clientWidth || 0, 300);
    const initH = Math.max(el.clientHeight || 0, 300);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbae6fd);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 120);
    camera.position.set(0, 9.5, 10.5);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'default',
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
          preserveDrawingBuffer: true,
        });
      } catch {
        setWebglError(true);
        onWebGLFallback?.();
        return;
      }
    }
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.target.set(0, 0, 0);
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minDistance = 5;
    controls.maxDistance = 20;
    controlsRef.current = controls;

    // 조명
    scene.add(new THREE.AmbientLight(0xffffff, 0.78));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
    sun.position.set(8, 15, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 35;
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    scene.add(sun);

    // 넓은 바다 바닥판
    const oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.1 }),
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = 0.02;
    oceanMesh.receiveShadow = true;
    scene.add(oceanMesh);

    // 10x8 지형 블록 생성 + 클릭 감지 대상 등록
    const pickables: THREE.Object3D[] = [];
    const terrainGroup = new THREE.Group();
    ISLAND_GRID.forEach((row, gy) => {
      row.forEach((terrain, gx) => {
        const [wx, wz] = gridToWorld(gx, gy);
        const cfg = TERRAIN_COLOR_3D[terrain];
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, cfg.h, 0.95),
          new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.78 }),
        );
        tile.position.set(wx, cfg.h / 2, wz);
        tile.receiveShadow = true;
        tile.castShadow = terrain !== 'sea';
        tile.userData = { gx, gy, terrain };
        terrainGroup.add(tile);
        pickables.push(tile);

        // 산지 3봉우리 입체 장식
        if (terrain === 'mountain') {
          const peak = new THREE.Mesh(
            new THREE.ConeGeometry(0.38, 0.55, 6),
            new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.85 }),
          );
          peak.position.set(wx, cfg.h + 0.25, wz);
          peak.castShadow = true;
          peak.userData = { gx, gy, terrain };
          terrainGroup.add(peak);
          pickables.push(peak);
        }
      });
    });
    scene.add(terrainGroup);

    const buildingsGroup = new THREE.Group();
    scene.add(buildingsGroup);
    buildingsGroupRef.current = buildingsGroup;

    const avatarGroup = new THREE.Group();
    scene.add(avatarGroup);
    avatarGroupRef.current = avatarGroup;

    const observatoryGroup = new THREE.Group();
    observatoryGroup.position.set(4.5, 0.32, -2.5);
    scene.add(observatoryGroup);
    observatoryGroupRef.current = observatoryGroup;

    // 3D 검은머리물떼새 (생태 조화 시 표시)
    const bird = new THREE.Group();
    const bBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
    );
    const bBeak = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.2, 6),
      new THREE.MeshStandardMaterial({ color: 0xf97316 }),
    );
    bBeak.rotation.x = Math.PI / 2;
    bBeak.position.set(0, 0, 0.24);
    const wingL = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.04, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xffffff }),
    );
    wingL.position.set(-0.28, 0.04, 0);
    const wingR = wingL.clone();
    wingR.position.set(0.28, 0.04, 0);
    bird.add(bBody, bBeak, wingL, wingR);
    bird.position.set(0, 3.2, 0);
    bird.visible = harmonyStatusRef.current === 'harmony';
    scene.add(bird);
    birdRef.current = bird;

    // 초기 환경 상태 반영
    if (harmonyStatusRef.current === 'warning') {
      scene.background = new THREE.Color(0x94a3b8);
      scene.fog = new THREE.FogExp2(0x94a3b8, 0.065);
    } else if (harmonyStatusRef.current === 'harmony') {
      scene.background = new THREE.Color(0x7dd3fc);
      scene.fog = null;
    }

    // Raycaster 클릭 (드래그 회전과 구분)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (readOnlyRef.current) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const buildingHits = raycaster.intersectObjects(buildingsGroup.children, true);
      if (buildingHits.length > 0) {
        let cur: THREE.Object3D | null = buildingHits[0].object;
        while (cur) {
          if (typeof cur.userData?.gx === 'number' && typeof cur.userData?.gy === 'number') {
            onCellClickRef.current(cur.userData.gx, cur.userData.gy);
            return;
          }
          cur = cur.parent;
        }
      }
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const { gx, gy } = hits[0].object.userData as { gx: number; gy: number };
        onCellClickRef.current(gx, gy);
      }
    };

    // WebGL 컨텍스트 손실 시 브라우저 자동 복구 허용 + 복구 후 강제 리마운트
    let contextLost = false;
    let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (recoveryTimer) clearTimeout(recoveryTimer);
      // 일부 모바일 브라우저는 restored 이벤트를 안 쏘므로 1.2초 후 씬 안전 재초기화
      recoveryTimer = setTimeout(() => {
        if (contextLost) {
          setSceneNonce((n) => n + 1);
        }
      }, 1200);
    };
    const onContextRestored = () => {
      contextLost = false;
      if (recoveryTimer) clearTimeout(recoveryTimer);
      setSceneNonce((n) => n + 1);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 10 || h < 10) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(el);

    // 애니메이션 루프
    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (contextLost) return;
      const t = clock.getElapsedTime();

      buildingsGroup.traverse((obj) => {
        if (obj.userData.spinZ) obj.rotation.z = t * 2.4;
        if (obj.userData.spinY) obj.rotation.y = t * 1.4;
        if (obj.userData.bob) obj.position.y += Math.sin(t * 3) * 0.0008;
      });

      // 내 3D 아바타 산책 애니메이션
      if (avatarGroup) {
        const ax = Math.cos(t * 0.55) * 1.6 - 0.8;
        const az = Math.sin(t * 0.55) * 1.2 + 0.4;
        avatarGroup.position.set(ax, 0.3 + Math.abs(Math.sin(t * 5)) * 0.09, az);
        avatarGroup.rotation.y = -t * 0.55;
      }

      // 검은머리물떼새 선회 비행
      if (bird && bird.visible) {
        bird.position.set(Math.cos(t * 0.8) * 3.4, 3.0 + Math.sin(t * 2) * 0.25, Math.sin(t * 0.8) * 2.4);
        bird.rotation.y = -t * 0.8;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      if (recoveryTimer) clearTimeout(recoveryTimer);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      clearGroupSafely(buildingsGroup);
      clearGroupSafely(avatarGroup);
      clearGroupSafely(observatoryGroup);
      disposeObject3D(terrainGroup);
      disposeObject3D(oceanMesh);
      disposeObject3D(bird);
      controls.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneNonce]);

  // 환경 상태(조화/스모그)에 따른 3D 하늘·안개·철새 업데이트
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (metrics.harmonyStatus === 'warning') {
      scene.background = new THREE.Color(0x94a3b8);
      scene.fog = new THREE.FogExp2(0x94a3b8, 0.065);
    } else if (metrics.harmonyStatus === 'harmony') {
      scene.background = new THREE.Color(0x7dd3fc);
      scene.fog = null;
    } else {
      scene.background = new THREE.Color(0xbae6fd);
      scene.fog = null;
    }
    if (birdRef.current) {
      birdRef.current.visible = metrics.harmonyStatus === 'harmony';
    }
  }, [metrics.harmonyStatus, sceneNonce]);

  // 배치된 타일 + 3D 아바타 + 전망대 동기화 (0ms 즉시 프로시저럴 렌더 → Tripo 커스텀 모델이 있을 때만 비동기 업그레이드)
  useEffect(() => {
    let cancelled = false;
    const bGroup = buildingsGroupRef.current;
    const aGroup = avatarGroupRef.current;
    const oGroup = observatoryGroupRef.current;
    if (!bGroup || !aGroup || !oGroup) return;

    const tilesSnapshot = latestTilesRef.current;

    const buildGroupSync = (tripoMap: Map<string, THREE.Object3D | null>) => {
      const nextBuildings: THREE.Group[] = [];
      const usedTripo: Set<string> = new Set();

      for (const placed of tilesSnapshot) {
        const terrain = ISLAND_GRID[placed.y]?.[placed.x] ?? 'plain';
        const baseY = TERRAIN_COLOR_3D[terrain].h;
        const [wx, wz] = gridToWorld(placed.x, placed.y);
        const tripoScene = tripoMap.get(placed.tileId) ?? null;

        let meshObj: THREE.Group;
        if (tripoScene) {
          usedTripo.add(placed.tileId);
          const heightMul = placed.tileId === 'apartment' ? 1 + (placed.floors - 1) * 0.16 : 1;
          meshObj = normalizeModel(tripoScene, 0.86, heightMul);
        } else {
          meshObj = buildProceduralTile(placed.tileId, placed.floors);
        }
        meshObj.position.set(wx, baseY, wz);
        meshObj.userData.gx = placed.x;
        meshObj.userData.gy = placed.y;
        nextBuildings.push(meshObj);
      }

      const avatarGLTF = tripoMap.get('player_avatar') ?? null;
      const nextAvatar = avatarGLTF
        ? (() => {
            usedTripo.add('player_avatar');
            return normalizeModel(avatarGLTF, 0.85);
          })()
        : buildProceduralAvatar(student.avatarColor);

      const obsGLTF = tripoMap.get('observatory_tower') ?? null;
      const nextObservatory = obsGLTF
        ? (() => {
            usedTripo.add('observatory_tower');
            return normalizeModel(obsGLTF, 2.6);
          })()
        : buildProceduralObservatory();

      clearGroupSafely(bGroup);
      nextBuildings.forEach((m) => bGroup.add(m));

      clearGroupSafely(aGroup);
      aGroup.add(nextAvatar);

      clearGroupSafely(oGroup);
      oGroup.add(nextObservatory);

      setLoadedTripoSlots(Array.from(usedTripo));
    };

    // 1) 네트워크/IndexedDB 대기 없이 캐시된 Tripo 또는 프로시저럴 3D로 즉시 렌더링
    buildGroupSync(gltfCacheRef.current);

    // 2) 미확인 슬롯만 백그라운드 조회 후 실제 Tripo .glb가 발견된 경우에만 교체
    const uniqueSlots = Array.from(
      new Set([...tilesSnapshot.map((t) => t.tileId), 'player_avatar', 'observatory_tower']),
    );
    const uncachedSlots = uniqueSlots.filter((slot) => !gltfCacheRef.current.has(slot));
    if (uncachedSlots.length > 0) {
      (async () => {
        let foundAnyCustom = false;
        for (const slot of uncachedSlots) {
          const loaded = await resolveTripoGLTF(slot);
          if (cancelled) return;
          if (loaded) foundAnyCustom = true;
        }
        if (!cancelled && foundAnyCustom) {
          buildGroupSync(gltfCacheRef.current);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [tilesSignature, student.avatarColor, tripoVersion, sceneNonce]);

  const resetCamera = () => {
    cameraRef.current?.position.set(0, 9.5, 10.5);
    controlsRef.current?.target.set(0, 0, 0);
    controlsRef.current?.update();
  };

  if (webglError) {
    return (
      <div className="p-8 rounded-3xl bg-sky-50 border-2 border-sky-200 text-center space-y-2">
        <div className="text-3xl">🗺️</div>
        <div className="font-extrabold text-sm text-slate-800">이 기기에서는 3D WebGL을 지원하지 않아 2.5D 타일 뷰로 자동 전환했어요!</div>
      </div>
    );
  }

  return (
    <div className="relative rounded-3xl overflow-hidden border-4 border-white shadow-xl bg-sky-200">
      {/* 상단 3D 오버레이 바 */}
      <div className="absolute top-2.5 inset-x-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <span className="px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-extrabold backdrop-blur">
            <span className="sm:hidden">🧊 드래그 회전 · 터치 건설</span>
            <span className="hidden sm:inline">🧊 3D 메타 뷰 · 드래그 회전 · 휠 확대 · 땅 클릭 건설</span>
          </span>
          {loadedTripoSlots.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/90 text-white text-[10px] font-black shadow">
              ✨ Tripo {loadedTripoSlots.length}종
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {!readOnly && (
            <button
              onClick={onOpenTripoStudio}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-[11px] font-extrabold shadow-lg transition"
            >
              <Box className="w-3.5 h-3.5" />
              <span className="sm:hidden">Tripo 3D</span>
              <span className="hidden sm:inline">Tripo 3D 모델 관리</span>
            </button>
          )}
          <button
            onClick={resetCamera}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/90 hover:bg-white text-slate-700 text-[11px] font-extrabold shadow"
            title="카메라 시점 초기화"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">시점 리셋</span>
          </button>
        </div>
      </div>

      {/* Three.js 캔버스 */}
      <div ref={containerRef} className="w-full h-[310px] sm:h-[400px] md:h-[460px] touch-none" />
    </div>
  );
};
