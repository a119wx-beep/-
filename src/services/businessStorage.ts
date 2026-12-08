import { createInitialBusinessSeed } from '../data/businessSeed';
import type { BusinessState, PersistenceMode } from '../types/business';

const LOCAL_STORAGE_KEY = 'juthoor_ai_business_state_v1';

function isValidBusinessState(value: unknown): value is BusinessState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<BusinessState>;
  return (
    candidate.schemaVersion === 1 &&
    Array.isArray(candidate.artisans) &&
    Array.isArray(candidate.portfolios) &&
    Array.isArray(candidate.requests)
  );
}

export function loadLocalBusinessState(): BusinessState {
  if (typeof window === 'undefined') {
    return createInitialBusinessSeed();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createInitialBusinessSeed();
    const parsed: unknown = JSON.parse(raw);
    if (isValidBusinessState(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback cleanly to initial seed
  }
  return createInitialBusinessSeed();
}

export function saveLocalBusinessState(state: BusinessState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function loadPersistedBusinessState(): Promise<{
  state: BusinessState;
  mode: PersistenceMode;
}> {
  try {
    const res = await fetch('/api/business/state', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const payload = (await res.json()) as { state?: unknown; persisted?: boolean };
      if (isValidBusinessState(payload.state)) {
        saveLocalBusinessState(payload.state);
        return { state: payload.state, mode: 'server_json' };
      }
      // Server is reachable and ready, initialize it with local or seed state
      const initial = loadLocalBusinessState();
      const saved = await savePersistedBusinessState(initial);
      return { state: initial, mode: saved };
    }
  } catch {
    // Server persistence unreachable; fall back cleanly to localStorage demo mode
  }
  return { state: loadLocalBusinessState(), mode: 'local_demo' };
}

export async function savePersistedBusinessState(
  state: BusinessState,
): Promise<PersistenceMode> {
  saveLocalBusinessState(state);
  try {
    const res = await fetch('/api/business/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state }),
    });
    if (res.ok) {
      return 'server_json';
    }
  } catch {
    // Fallback cleanly to local_demo
  }
  return 'local_demo';
}

export async function resetBusinessDemoState(): Promise<{
  state: BusinessState;
  mode: PersistenceMode;
}> {
  const fresh = createInitialBusinessSeed();
  const mode = await savePersistedBusinessState(fresh);
  return { state: fresh, mode };
}

/**
 * Downscales an uploaded image file cleanly in the browser to JPEG <= 960px wide
 * so reference photos and portfolio uploads stay fast, safe, and lightweight.
 */
export function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowedMime = /^image\/(png|jpeg|jpg|webp)$/i;
    if (!allowedMime.test(file.type)) {
      reject(new Error('يرجى اختيار صورة بصيغة PNG أو JPG أو WebP فقط.'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('حجم الصورة كبير جداً (الحد الأقصى ٨ ميجابايت قبل الضغط).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('تعذّر معالجة ملف الصورة.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('الملف المحدد ليس صورة صالحة.'));
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        resolve(compressed);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
