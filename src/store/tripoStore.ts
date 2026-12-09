// IndexedDB 기반 Tripo3D 커스텀 .glb 모델 영구 저장소 & 메타데이터 관리

export interface TripoModelEntry {
  slotId: string; // 예: 'apartment', 'wind_turbine', 'player_avatar', 'custom_eco_landmark', 'observatory_tower'
  name: string;
  source: 'upload' | 'tripo_api' | 'url';
  prompt?: string;
  updatedAt: string;
  blob: Blob;
}

export interface TripoModelMeta {
  slotId: string;
  name: string;
  source: 'upload' | 'tripo_api' | 'url';
  prompt?: string;
  updatedAt: string;
  sizeBytes: number;
}

const DB_NAME = '423city_tripo_db_v1';
const STORE_NAME = 'models';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveTripoModel(entry: TripoModelEntry): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  window.dispatchEvent(new CustomEvent('423city_tripo_updated', { detail: { slotId: entry.slotId } }));
}

export async function getTripoModel(slotId: string): Promise<TripoModelEntry | null> {
  try {
    const db = await openDB();
    return await new Promise<TripoModelEntry | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(slotId);
      req.onsuccess = () => resolve((req.result as TripoModelEntry | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listTripoModelMetas(): Promise<Record<string, TripoModelMeta>> {
  try {
    const db = await openDB();
    const entries = await new Promise<TripoModelEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as TripoModelEntry[]) || []);
      req.onerror = () => reject(req.error);
    });
    const map: Record<string, TripoModelMeta> = {};
    for (const e of entries) {
      map[e.slotId] = {
        slotId: e.slotId,
        name: e.name,
        source: e.source,
        prompt: e.prompt,
        updatedAt: e.updatedAt,
        sizeBytes: e.blob.size,
      };
    }
    return map;
  } catch {
    return {};
  }
}

export async function deleteTripoModel(slotId: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(slotId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  window.dispatchEvent(new CustomEvent('423city_tripo_updated', { detail: { slotId } }));
}

export const TRIPO_SLOT_PRESETS: {
  slotId: string;
  label: string;
  emoji: string;
  category: 'building' | 'eco' | 'avatar' | 'landmark';
  recommendedPrompt: string;
}[] = [
  {
    slotId: 'custom_eco_landmark',
    label: '나의 M06 친환경 랜드마크',
    emoji: '✨',
    category: 'eco',
    recommendedPrompt: 'Cute low-poly eco-friendly solar rainwater garden pavilion for kids city builder, isometric game asset, vibrant pastel colors',
  },
  {
    slotId: 'player_avatar',
    label: '내 3D 탐험가 아바타',
    emoji: '🧒',
    category: 'avatar',
    recommendedPrompt: 'Cute stylized 4th grade elementary school explorer kid character wearing green backpack and cap, low poly 3D game avatar, friendly smile',
  },
  {
    slotId: 'observatory_tower',
    label: '행복시 중앙 전망대 (p.134)',
    emoji: '🗼',
    category: 'landmark',
    recommendedPrompt: 'Stylized Korean N-Seoul Tower style city observatory tower with glowing dome, colorful low poly 3D isometric game building',
  },
  {
    slotId: 'apartment',
    label: '공동주택 아파트 (p.125)',
    emoji: '🏢',
    category: 'building',
    recommendedPrompt: 'Cute Korean modern eco apartment building with warm yellow walls and rooftop garden, isometric low poly 3D city game asset',
  },
  {
    slotId: 'wind_turbine',
    label: '평창 풍력 발전기 (p.101)',
    emoji: '🌬️',
    category: 'eco',
    recommendedPrompt: 'Clean white stylized wind turbine generator on green mountain hill, low poly 3D city builder asset',
  },
  {
    slotId: 'rain_garden',
    label: '안동 빗물 순환 정원 (p.113)',
    emoji: '💧',
    category: 'eco',
    recommendedPrompt: 'Cute eco rainwater harvesting park with blue water pond, wooden pavilion and lush trees, low poly 3D isometric game tile',
  },
  {
    slotId: 'mudflat_sanctuary',
    label: '검은머리물떼새 갯벌 쉼터 (p.111)',
    emoji: '🐦',
    category: 'eco',
    recommendedPrompt: 'Cute Korean oystercatcher shorebird sanctuary nest on coastal mudflat with wooden boardwalk, low poly 3D game prop',
  },
  {
    slotId: 'monorail',
    label: '대구 모노레일 역 (p.126)',
    emoji: '🚝',
    category: 'building',
    recommendedPrompt: 'Cute futuristic pastel sky monorail train on elevated track station, low poly 3D city builder asset',
  },
  {
    slotId: 'hospital',
    label: '대형 병원·약국 (p.125)',
    emoji: '🏥',
    category: 'building',
    recommendedPrompt: 'Friendly stylized city hospital building with red cross sign and ambulance bay, low poly 3D isometric game building',
  },
  {
    slotId: 'library',
    label: '시립 도서관·박물관 (p.131)',
    emoji: '🏛️',
    category: 'building',
    recommendedPrompt: 'Cute modern public library and museum building with glass roof and trees, low poly 3D game asset',
  },
  {
    slotId: 'bridge',
    label: '영종대교 연륙 다리 (p.108)',
    emoji: '🌉',
    category: 'building',
    recommendedPrompt: 'Stylized white suspension bridge spanning ocean water, low poly 3D city builder asset',
  },
  {
    slotId: 'ski_resort',
    label: '평창 스키장·케이블카 (p.101)',
    emoji: '🎿',
    category: 'building',
    recommendedPrompt: 'Cute snowy mountain ski slope with tiny cable car and wooden lodge, low poly 3D isometric game tile',
  },
];
