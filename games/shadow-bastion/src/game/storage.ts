import { getIdleGoldPerMinute } from './constants';
import type { SaveData, UpgradeId } from './types';

const STORAGE_KEY = 'shadow_bastion_save_v1';

const DEFAULT_UPGRADES: Record<UpgradeId, number> = {
  attack: 0,
  health: 0,
  speed: 0,
  crit: 0,
  greed: 0,
  idle_mine: 0,
};

export function getUnlockedMaxStage(bestWave: number): 1 | 2 | 3 {
  if (bestWave >= 10) return 3;
  if (bestWave >= 5) return 2;
  return 1;
}

export function createInitialSave(): SaveData {
  return {
    gold: 120,
    bestWave: 0,
    totalKills: 0,
    totalRuns: 0,
    selectedHero: 'knight',
    selectedStage: 1,
    unlockedHeroes: ['knight'],
    upgrades: { ...DEFAULT_UPGRADES },
    lastIdleClaimAt: Date.now() - 45_000, // Start with a tiny welcoming idle stash
    soundEnabled: true,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const initial = createInitialSave();
    const bestWave = typeof parsed.bestWave === 'number' ? parsed.bestWave : 0;
    const maxStage = getUnlockedMaxStage(bestWave);
    const rawStage = parsed.selectedStage;
    const selectedStage =
      rawStage === 1 || rawStage === 2 || rawStage === 3
        ? (Math.min(rawStage, maxStage) as 1 | 2 | 3)
        : 1;
    return {
      ...initial,
      ...parsed,
      bestWave,
      selectedStage,
      upgrades: {
        ...DEFAULT_UPGRADES,
        ...(parsed.upgrades ?? {}),
      },
      unlockedHeroes:
        Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0
          ? parsed.unlockedHeroes
          : ['knight'],
      lastIdleClaimAt:
        typeof parsed.lastIdleClaimAt === 'number' && parsed.lastIdleClaimAt > 0
          ? parsed.lastIdleClaimAt
          : Date.now(),
    };
  } catch {
    return createInitialSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function resetSaveData(keepSound = true): SaveData {
  const fresh = createInitialSave();
  fresh.soundEnabled = keepSound;
  persistSaveData(fresh);
  return fresh;
}

export function computePendingIdleGold(save: SaveData, now = Date.now()): {
  gold: number;
  elapsedMinutes: number;
  maxMinutes: number;
  ratePerMinute: number;
} {
  const maxMinutes = 480; // Up to 8 hours offline accumulation
  const elapsedMs = Math.max(0, now - save.lastIdleClaimAt);
  const elapsedMinutes = Math.min(maxMinutes, elapsedMs / 60_000);
  const ratePerMinute = getIdleGoldPerMinute(save.upgrades.idle_mine, save.bestWave);
  const gold = Math.floor(elapsedMinutes * ratePerMinute);
  return { gold, elapsedMinutes, maxMinutes, ratePerMinute };
}
