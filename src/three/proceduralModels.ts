import * as THREE from 'three';

function box(w: number, h: number, d: number, color: number, y = 0, x = 0, z = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.08 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cyl(rt: number, rb: number, h: number, color: number, y = 0, x = 0, z = 0, seg = 12) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, seg),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cone(r: number, h: number, color: number, y = 0, x = 0, z = 0, seg = 8) {
  const mesh = new THREE.Mesh(
    new THREE.ConeGeometry(r, h, seg),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

export function buildProceduralTile(tileId: string, floors = 1): THREE.Group {
  const g = new THREE.Group();
  g.name = `proc_${tileId}`;

  if (tileId === 'apartment') {
    const unitH = 0.22;
    const totalH = Math.max(0.35, floors * unitH);
    const body = box(0.72, totalH, 0.72, floors >= 10 ? 0xf59e0b : 0xfbbf24, totalH / 2);
    g.add(body);
    // 옥상 친환경 정원
    g.add(box(0.62, 0.05, 0.62, 0x34d399, totalH + 0.025));
    // 층별 창문 띠
    const visibleBands = Math.min(floors, 12);
    for (let i = 0; i < visibleBands; i++) {
      const wy = ((i + 0.5) / visibleBands) * totalH;
      g.add(box(0.74, 0.05, 0.52, 0xe0f2fe, wy));
      g.add(box(0.52, 0.05, 0.74, 0xe0f2fe, wy));
    }
    return g;
  }

  if (tileId === 'wind_turbine') {
    g.add(cyl(0.03, 0.06, 1.0, 0xf8fafc, 0.5));
    const hub = new THREE.Group();
    hub.position.set(0, 0.98, 0.06);
    hub.userData.spinZ = true;
    for (let i = 0; i < 3; i++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (i * Math.PI * 2) / 3;
      bladeWrap.add(box(0.05, 0.42, 0.02, 0x38bdf8, 0.21));
      hub.add(bladeWrap);
    }
    g.add(hub);
    return g;
  }

  if (tileId === 'rain_garden' || tileId === 'artificial_lake' || tileId === 'river_restore') {
    g.add(cyl(0.38, 0.42, 0.08, 0x38bdf8, 0.04, 0, 0, 16));
    g.add(cyl(0.05, 0.07, 0.3, 0xbae6fd, 0.18));
    g.add(cone(0.18, 0.35, 0x10b981, 0.28, -0.26, -0.2));
    g.add(cone(0.15, 0.3, 0x059669, 0.24, 0.26, 0.2));
    return g;
  }

  if (tileId === 'eco_bridge') {
    g.add(box(0.82, 0.18, 0.38, 0x64748b, 0.09));
    g.add(box(0.84, 0.08, 0.34, 0x22c55e, 0.22));
    g.add(cone(0.12, 0.26, 0x15803d, 0.36, -0.24, 0));
    g.add(cone(0.12, 0.26, 0x15803d, 0.36, 0.24, 0));
    return g;
  }

  if (tileId === 'mudflat_sanctuary') {
    g.add(box(0.76, 0.08, 0.76, 0xa8a29e, 0.04));
    g.add(box(0.6, 0.06, 0.14, 0xb45309, 0.12, 0, 0.22));
    const bird = new THREE.Group();
    bird.position.set(0, 0.24, -0.08);
    bird.userData.bob = true;
    bird.add(box(0.14, 0.12, 0.2, 0x1e293b, 0));
    bird.add(box(0.06, 0.04, 0.12, 0xf97316, 0.02, 0, 0.14));
    g.add(bird);
    return g;
  }

  if (tileId === 'solar_park') {
    for (const sx of [-0.22, 0.22]) {
      const panel = box(0.32, 0.04, 0.55, 0x1d4ed8, 0.24, sx, 0);
      panel.rotation.x = 0.45;
      g.add(panel);
      g.add(cyl(0.03, 0.03, 0.2, 0x94a3b8, 0.1, sx, 0));
    }
    return g;
  }

  if (tileId === 'monorail') {
    g.add(box(0.95, 0.08, 0.18, 0x94a3b8, 0.38));
    g.add(cyl(0.05, 0.06, 0.38, 0xcbd5e1, 0.19, -0.32, 0));
    g.add(cyl(0.05, 0.06, 0.38, 0xcbd5e1, 0.19, 0.32, 0));
    const train = box(0.6, 0.18, 0.22, 0x8b5cf6, 0.52);
    train.userData.bob = true;
    g.add(train);
    return g;
  }

  if (tileId === 'bridge') {
    g.add(box(0.98, 0.1, 0.42, 0x475569, 0.2));
    g.add(box(0.08, 0.72, 0.08, 0xf8fafc, 0.36, -0.28, 0.18));
    g.add(box(0.08, 0.72, 0.08, 0xf8fafc, 0.36, -0.28, -0.18));
    g.add(box(0.08, 0.72, 0.08, 0xf8fafc, 0.36, 0.28, 0.18));
    g.add(box(0.08, 0.72, 0.08, 0xf8fafc, 0.36, 0.28, -0.18));
    return g;
  }

  if (tileId === 'hospital') {
    g.add(box(0.76, 0.65, 0.68, 0xf8fafc, 0.325));
    g.add(box(0.28, 0.08, 0.08, 0xef4444, 0.7, 0, 0));
    g.add(box(0.08, 0.08, 0.28, 0xef4444, 0.7, 0, 0));
    return g;
  }

  if (tileId === 'library' || tileId === 'mall' || tileId === 'theater') {
    const col = tileId === 'library' ? 0x6366f1 : tileId === 'mall' ? 0xec4899 : 0xf97316;
    g.add(box(0.76, 0.52, 0.7, col, 0.26));
    g.add(box(0.82, 0.08, 0.76, 0xf8fafc, 0.56));
    return g;
  }

  if (tileId === 'airport' || tileId === 'port') {
    g.add(box(0.86, 0.06, 0.86, 0x64748b, 0.03));
    g.add(box(0.32, 0.34, 0.26, 0x0ea5e9, 0.2, -0.2, -0.2));
    g.add(box(0.46, 0.1, 0.14, 0xf8fafc, 0.16, 0.15, 0.15));
    return g;
  }

  if (tileId === 'ski_resort') {
    g.add(cone(0.44, 0.72, 0xf1f5f9, 0.36));
    g.add(box(0.26, 0.18, 0.24, 0xb45309, 0.1, 0.24, 0.24));
    return g;
  }

  if (tileId === 'custom_eco_landmark') {
    // M06 학생 친환경 랜드마크 기본 3D 조형물 (Tripo .glb 생성/업로드 시 자동 교체)
    g.add(cyl(0.42, 0.46, 0.12, 0x10b981, 0.06, 0, 0, 16));
    g.add(cyl(0.24, 0.32, 0.42, 0x38bdf8, 0.32, 0, 0, 8));
    const crystal = cone(0.24, 0.42, 0xfacc15, 0.74, 0, 0, 6);
    crystal.userData.spinY = true;
    g.add(crystal);
    return g;
  }

  // rice_field, road, beach_resort 등 기본
  const fallbackColor =
    tileId === 'rice_field' ? 0x84cc16 : tileId === 'road' ? 0x475569 : 0x38bdf8;
  g.add(box(0.78, 0.16, 0.78, fallbackColor, 0.08));
  g.add(box(0.32, 0.24, 0.32, 0xfef08a, 0.28));
  return g;
}

export function buildProceduralAvatar(hexColor: string): THREE.Group {
  const g = new THREE.Group();
  const colorNum = parseInt(hexColor.replace('#', ''), 16) || 0x10b981;
  g.add(cyl(0.14, 0.18, 0.38, colorNum, 0.24));
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 }),
  );
  head.position.set(0, 0.56, 0);
  head.castShadow = true;
  g.add(head);
  g.add(cyl(0.18, 0.18, 0.06, 0x0ea5e9, 0.71));
  return g;
}

export function buildProceduralObservatory(): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.42, 0.55, 0.35, 0x6366f1, 0.175));
  g.add(cyl(0.12, 0.18, 2.2, 0xf8fafc, 1.3));
  g.add(cyl(0.42, 0.36, 0.42, 0x38bdf8, 2.3));
  g.add(cyl(0.03, 0.06, 0.9, 0xf59e0b, 2.9));
  return g;
}
