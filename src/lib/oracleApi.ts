import { isSupabaseEnabled } from './supabaseClient';

const DEFAULT_REMOTE_API_BASE = 'https://kfcman.link/423city/api';

export function getOracleApiBase(): string {
  const customEnv = (import.meta.env.VITE_ORACLE_API_BASE || '').trim();
  if (customEnv) {
    return customEnv.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host === 'kfcman.link' || host === 'www.kfcman.link') {
      const baseUrl = import.meta.env.BASE_URL || '/423city/';
      const normalized = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
      return `${normalized}api`;
    }
  }

  return DEFAULT_REMOTE_API_BASE;
}

export function isOracleApiEnabled(): boolean {
  return !isSupabaseEnabled() && typeof window !== 'undefined';
}

export function isCloudSyncEnabled(): boolean {
  return isSupabaseEnabled() || isOracleApiEnabled();
}

export function getCloudSyncLabel(): string {
  if (isSupabaseEnabled()) return 'Supabase 실시간 클라우드 연동';
  return '오라클 클라우드 실시간 서버 연동 (423city.vercel.app 공용)';
}

export async function oracleApiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  try {
    const resp = await fetch(`${getOracleApiBase()}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      ...init,
    });
    const text = await resp.text();
    let json: Record<string, unknown> | undefined;
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : undefined;
    } catch {
      json = undefined;
    }
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: typeof json?.error === 'string' ? json.error : `서버 오류 (${resp.status})`,
      };
    }
    return { ok: true, status: resp.status, data: json as T };
  } catch {
    return { ok: false, status: 0, error: '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.' };
  }
}
