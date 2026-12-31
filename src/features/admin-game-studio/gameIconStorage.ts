import { useEffect, useState } from 'react';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:3002/api/v1';
const STORAGE_KEY = 'knowmili_custom_game_icons';
const UPDATE_EVENT = 'knowmili:game-icons-updated';

export function readCachedGameIcons(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCachedGameIcons(icons: Record<string, string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(icons));
  } catch {
    // ignore quota errors
  }
  window.dispatchEvent(new Event(UPDATE_EVENT));
}

export async function fetchGameIcons(): Promise<Record<string, string>> {
  try {
    const res = await fetch(`${API_BASE}/admin/game-icons`);
    if (!res.ok) return readCachedGameIcons();
    const data = (await res.json()) as { icons?: Record<string, string> };
    const icons = data?.icons && typeof data.icons === 'object' ? data.icons : {};
    writeCachedGameIcons(icons);
    return icons;
  } catch {
    return readCachedGameIcons();
  }
}

export async function saveCustomGameIcon(gameId: string, iconDataUrl: string): Promise<void> {
  const next = { ...readCachedGameIcons(), [gameId]: iconDataUrl };
  writeCachedGameIcons(next);
  try {
    await fetch(`${API_BASE}/admin/game-icons/${encodeURIComponent(gameId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ iconDataUrl }),
    });
  } catch {
    // keep local cache if offline
  }
}

export async function resetCustomGameIcon(gameId: string): Promise<void> {
  const next = { ...readCachedGameIcons() };
  delete next[gameId];
  writeCachedGameIcons(next);
  try {
    await fetch(`${API_BASE}/admin/game-icons/${encodeURIComponent(gameId)}`, {
      method: 'DELETE',
    });
  } catch {
    // keep local cache if offline
  }
}

export function compressGameIconFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const webp = canvas.toDataURL('image/webp', 0.82);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp);
        } else {
          resolve(canvas.toDataURL('image/png'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function useGameIcons(): Record<string, string> {
  const [icons, setIcons] = useState<Record<string, string>>(() => readCachedGameIcons());

  useEffect(() => {
    void fetchGameIcons().then(setIcons);
    const onUpdate = () => setIcons(readCachedGameIcons());
    window.addEventListener(UPDATE_EVENT, onUpdate);
    return () => window.removeEventListener(UPDATE_EVENT, onUpdate);
  }, []);

  return icons;
}

const COMING_SOON_KEY = 'knowmili_game_coming_soon';
const COMING_SOON_EVENT = 'knowmili:game-coming-soon-updated';

export function readComingSoonGames(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(COMING_SOON_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function toggleGameComingSoon(gameId: string): void {
  const current = readComingSoonGames();
  const nextLocked = !current[gameId];
  const next = { ...current, [gameId]: nextLocked };
  try {
    localStorage.setItem(COMING_SOON_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(COMING_SOON_EVENT));
  void fetch(`${API_BASE}/admin/game-coming-soon/${encodeURIComponent(gameId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locked: nextLocked }),
  }).catch(() => {});
}

export function useComingSoonGames(): Record<string, boolean> {
  const [map, setMap] = useState<Record<string, boolean>>(() => readComingSoonGames());

  useEffect(() => {
    void fetch(`${API_BASE}/admin/game-coming-soon`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { comingSoon?: Record<string, boolean> } | null) => {
        if (data?.comingSoon && typeof data.comingSoon === 'object') {
          try {
            localStorage.setItem(COMING_SOON_KEY, JSON.stringify(data.comingSoon));
          } catch {
            // ignore
          }
          setMap(data.comingSoon);
        }
      })
      .catch(() => {});

    const onUpdate = () => setMap(readComingSoonGames());
    window.addEventListener(COMING_SOON_EVENT, onUpdate);
    return () => window.removeEventListener(COMING_SOON_EVENT, onUpdate);
  }, []);

  return map;
}

const GAME_CODE_KEY = 'knowmili_custom_game_codes';
const GAME_CODE_EVENT = 'knowmili:game-code-updated';

export function readGameCodeOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(GAME_CODE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveGameCodeOverride(gameId: string, code: string): void {
  const next = { ...readGameCodeOverrides(), [gameId]: code };
  try {
    localStorage.setItem(GAME_CODE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(GAME_CODE_EVENT));
}

export function resetGameCodeOverride(gameId: string): void {
  const next = { ...readGameCodeOverrides() };
  delete next[gameId];
  try {
    localStorage.setItem(GAME_CODE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(GAME_CODE_EVENT));
}

export function useGameCodeOverrides(): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>(() => readGameCodeOverrides());
  useEffect(() => {
    const onUpdate = () => setMap(readGameCodeOverrides());
    window.addEventListener(GAME_CODE_EVENT, onUpdate);
    return () => window.removeEventListener(GAME_CODE_EVENT, onUpdate);
  }, []);
  return map;
}

export interface CustomGameItem {
  id: string;
  title: string;
  category: string;
  badgeChar: string;
  countryId?: string;
  courseId?: string;
  subCategoryId?: string;
  code: string;
}

const CUSTOM_GAMES_EVENT = 'knowmili:custom-games-updated';

export async function fetchCustomGames(): Promise<CustomGameItem[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/custom-games`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createCustomGame(
  payload: Omit<CustomGameItem, 'id'>,
): Promise<CustomGameItem | null> {
  const res = await fetch(`${API_BASE}/admin/custom-games`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) return null;
  const created = (await res.json()) as CustomGameItem;
  window.dispatchEvent(new Event(CUSTOM_GAMES_EVENT));
  return created;
}

export async function deleteCustomGame(id: string): Promise<void> {
  await fetch(`${API_BASE}/admin/custom-games/${encodeURIComponent(id)}`, { method: 'DELETE' });
  window.dispatchEvent(new Event(CUSTOM_GAMES_EVENT));
}

export function useCustomGames(): CustomGameItem[] {
  const [games, setGames] = useState<CustomGameItem[]>([]);
  useEffect(() => {
    let mounted = true;
    const load = () => {
      void fetchCustomGames().then((list) => {
        if (mounted) setGames(list);
      });
    };
    load();
    window.addEventListener(CUSTOM_GAMES_EVENT, load);
    return () => {
      mounted = false;
      window.removeEventListener(CUSTOM_GAMES_EVENT, load);
    };
  }, []);
  return games;
}
