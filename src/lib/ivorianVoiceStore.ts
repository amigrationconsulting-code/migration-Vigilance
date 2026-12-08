import { useCallback, useEffect, useState } from 'react';

export type IvorianVoiceId = 'aya-f' | 'koffi-m' | 'affoue-f' | 'yao-m';

export interface IvorianVoiceProfile {
  id: IvorianVoiceId;
  name: string;
  gender: 'Femme' | 'Homme';
  city: string;
  roleLabel: string;
  avatarUrl: string;
}

export const IVORIAN_VOICES: IvorianVoiceProfile[] = [
  {
    id: 'aya-f',
    name: 'Aya',
    gender: 'Femme',
    city: 'Abidjan',
    roleLabel: 'Voix féminine · Accent ivoirien naturel',
    avatarUrl: '/src/assets/images/voice_aya_portrait_1796654118508.jpg',
  },
  {
    id: 'koffi-m',
    name: 'Koffi',
    gender: 'Homme',
    city: 'Abidjan',
    roleLabel: 'Voix masculine · Accent ivoirien naturel',
    avatarUrl: '/src/assets/images/voice_koffi_portrait_1796654118531.jpg',
  },
  {
    id: 'affoue-f',
    name: 'Affoué',
    gender: 'Femme',
    city: 'Yamoussoukro',
    roleLabel: 'Voix féminine · Narration posée',
    avatarUrl: '/src/assets/images/voice_affoue_portrait_1796654119337.jpg',
  },
  {
    id: 'yao-m',
    name: 'Yao',
    gender: 'Homme',
    city: 'Bouaké',
    roleLabel: 'Voix masculine · Ton expressif',
    avatarUrl: '/src/assets/images/voice_yao_portrait_1796654118145.jpg',
  },
];

const PREFS_STORAGE_KEY = 'mv_ivorian_voice_prefs_v1';
const VOICE_EVENT = 'mv-ivorian-voice-change';
const AUDIO_DB_NAME = 'mv_ivorian_audio_idb_v2';
const AUDIO_STORE_NAME = 'mp3_clips';

interface VoicePrefs {
  voiceId: IvorianVoiceId;
  locked: boolean;
}

const DEFAULT_PREFS: VoicePrefs = {
  voiceId: 'aya-f',
  locked: true,
};

const memoryUrlMap = new Map<string, string>();
const inFlightAudioMap = new Map<string, Promise<string>>();

export function getIvorianVoiceById(id: string): IvorianVoiceProfile {
  return IVORIAN_VOICES.find((v) => v.id === id) ?? IVORIAN_VOICES[0];
}

export function getIvorianVoiceForModule(moduleNumber: number): IvorianVoiceId {
  // Alternates naturally between authentic Ivorian female and male voices across modules
  return moduleNumber % 2 === 1 ? 'aya-f' : 'koffi-m';
}

export function loadIvorianVoicePrefs(): VoicePrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<VoicePrefs>;
    const validId = IVORIAN_VOICES.some((v) => v.id === parsed.voiceId)
      ? (parsed.voiceId as IvorianVoiceId)
      : DEFAULT_PREFS.voiceId;
    return {
      voiceId: validId,
      locked: typeof parsed.locked === 'boolean' ? parsed.locked : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function persistIvorianVoicePrefs(prefs: VoicePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent(VOICE_EVENT, { detail: prefs }));
  } catch {
    // Ignore storage quota issues
  }
}

export function useIvorianVoice() {
  const [prefs, setPrefs] = useState<VoicePrefs>(() => loadIvorianVoicePrefs());

  useEffect(() => {
    const onSync = () => {
      setPrefs(loadIvorianVoicePrefs());
    };
    window.addEventListener(VOICE_EVENT, onSync);
    window.addEventListener('storage', onSync);
    return () => {
      window.removeEventListener(VOICE_EVENT, onSync);
      window.removeEventListener('storage', onSync);
    };
  }, []);

  const setVoiceId = useCallback((voiceId: IvorianVoiceId) => {
    const next: VoicePrefs = { ...loadIvorianVoicePrefs(), voiceId };
    setPrefs(next);
    persistIvorianVoicePrefs(next);
  }, []);

  const toggleLocked = useCallback(() => {
    const current = loadIvorianVoicePrefs();
    const next: VoicePrefs = { ...current, locked: !current.locked };
    setPrefs(next);
    persistIvorianVoicePrefs(next);
  }, []);

  return {
    voiceId: prefs.voiceId,
    voiceLocked: prefs.locked,
    voice: getIvorianVoiceById(prefs.voiceId),
    voices: IVORIAN_VOICES,
    setVoiceId,
    toggleLocked,
  };
}

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(AUDIO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function getCachedBlobUrl(cacheKey: string): Promise<string | null> {
  const mem = memoryUrlMap.get(cacheKey);
  if (mem) return mem;

  const db = await openAudioDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).get(cacheKey);
      req.onsuccess = () => {
        const blob = req.result as Blob | undefined;
        if (blob instanceof Blob && blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          memoryUrlMap.set(cacheKey, objUrl);
          resolve(objUrl);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putCachedBlob(cacheKey: string, blob: Blob): Promise<string> {
  const prev = memoryUrlMap.get(cacheKey);
  if (prev) URL.revokeObjectURL(prev);
  const objUrl = URL.createObjectURL(blob);
  memoryUrlMap.set(cacheKey, objUrl);

  const db = await openAudioDb();
  if (db) {
    try {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).put(blob, cacheKey);
    } catch {
      // Ignore IDB quota failures
    }
  }
  return objUrl;
}

function getModuleCacheKey(moduleNumber: number, voiceId?: IvorianVoiceId): string {
  const effectiveVoice = voiceId ?? getIvorianVoiceForModule(moduleNumber);
  return `mod_${moduleNumber}_${effectiveVoice}_v6_mp3`;
}

export function getCachedSyncModuleAudioUrl(
  moduleNumber: number,
  voiceId?: IvorianVoiceId,
): string | null {
  return memoryUrlMap.get(getModuleCacheKey(moduleNumber, voiceId)) ?? null;
}

export function getModuleAudioStreamUrl(
  moduleNumber: number,
  voiceId?: IvorianVoiceId,
): string {
  const effectiveVoice = voiceId ?? getIvorianVoiceForModule(moduleNumber);
  return `/api/training/module-audio/${moduleNumber}?voiceId=${encodeURIComponent(effectiveVoice)}`;
}

export async function fetchModuleIvorianAudioUrl(
  moduleNumber: number,
  voiceId?: IvorianVoiceId,
): Promise<string> {
  const effectiveVoice = voiceId ?? getIvorianVoiceForModule(moduleNumber);
  const cacheKey = getModuleCacheKey(moduleNumber, effectiveVoice);
  const cachedUrl = await getCachedBlobUrl(cacheKey);
  if (cachedUrl) return cachedUrl;

  const existing = inFlightAudioMap.get(cacheKey);
  if (existing) return existing;

  const job = (async () => {
    const res = await fetch(getModuleAudioStreamUrl(moduleNumber, effectiveVoice));
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || 'Synthèse audio momentanément indisponible.');
    }
    const buf = await res.arrayBuffer();
    const mp3Blob = new Blob([buf], { type: 'audio/mpeg' });
    return putCachedBlob(cacheKey, mp3Blob);
  })();

  inFlightAudioMap.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inFlightAudioMap.delete(cacheKey);
  }
}

export function getModuleAudioDownloadUrl(moduleNumber: number, voiceId?: IvorianVoiceId): string {
  const effectiveVoice = voiceId ?? getIvorianVoiceForModule(moduleNumber);
  return `/api/training/module-audio/${moduleNumber}?voiceId=${encodeURIComponent(effectiveVoice)}&download=1`;
}

export async function synthesizeIvorianTextAudioUrl(
  text: string,
  voiceId: IvorianVoiceId,
): Promise<string> {
  const clean = text.trim().slice(0, 3200);
  const cacheKey = `txt_${voiceId}_${clean.length}_${clean.slice(0, 64)}`;
  const cachedUrl = await getCachedBlobUrl(cacheKey);
  if (cachedUrl) return cachedUrl;

  const res = await fetch('/api/tts/ivorian', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: clean, voiceId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    audioBase64?: string;
    error?: string;
  };
  if (!res.ok || !data.audioBase64) {
    throw new Error(data.error || 'Synthèse audio momentanément indisponible.');
  }

  const bin = atob(data.audioBase64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'audio/wav' });
  return putCachedBlob(cacheKey, blob);
}
