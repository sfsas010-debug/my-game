import { useCallback, useEffect, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { LobbyScreen } from './components/LobbyScreen';
import { soundEngine } from './game/audio';
import { HEROES, UPGRADES, getUpgradeCost } from './game/constants';
import {
  computePendingIdleGold,
  getUnlockedMaxStage,
  loadSaveData,
  persistSaveData,
  resetSaveData,
} from './game/storage';
import type { HeroId, RunResult, SaveData, UpgradeId } from './game/types';

export default function App() {
  const [save, setSave] = useState<SaveData>(() => {
    const loaded = loadSaveData();
    soundEngine.setEnabled(loaded.soundEnabled);
    return loaded;
  });
  const [screen, setScreen] = useState<'lobby' | 'battle'>('lobby');
  const [activeStage, setActiveStage] = useState<1 | 2 | 3>(() => save.selectedStage);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    persistSaveData(save);
    soundEngine.setEnabled(save.soundEnabled);
  }, [save]);

  const handleSelectStage = useCallback((stage: 1 | 2 | 3) => {
    soundEngine.playClick();
    setSave((prev) => {
      if (stage > getUnlockedMaxStage(prev.bestWave)) return prev;
      return { ...prev, selectedStage: stage };
    });
  }, []);

  const handleStartRun = useCallback((stageOverride?: 1 | 2 | 3) => {
    soundEngine.playClick();
    setActiveStage(stageOverride ?? save.selectedStage);
    setRunKey((k) => k + 1);
    setScreen('battle');
  }, [save.selectedStage]);

  const handleResetSave = useCallback(() => {
    soundEngine.playClick();
    const fresh = resetSaveData(save.soundEnabled);
    setSave(fresh);
    setActiveStage(1);
    setScreen('lobby');
  }, [save.soundEnabled]);

  const handleRunFinished = useCallback((result: RunResult) => {
    setSave((prev) => {
      const nextBestWave = Math.max(prev.bestWave, result.waveReached);
      const prevMax = getUnlockedMaxStage(prev.bestWave);
      const nextMax = getUnlockedMaxStage(nextBestWave);
      return {
        ...prev,
        gold: prev.gold + result.goldEarned,
        bestWave: nextBestWave,
        // Automatically select a newly unlocked stage so the player can re-deploy right away
        selectedStage: nextMax > prevMax ? nextMax : prev.selectedStage,
        totalKills: prev.totalKills + result.kills,
        totalRuns: prev.totalRuns + 1,
      };
    });
  }, []);

  const handleBuyUpgrade = useCallback((id: UpgradeId) => {
    setSave((prev) => {
      const curr = prev.upgrades[id];
      if (curr >= UPGRADES[id].maxLevel) return prev;
      const cost = getUpgradeCost(id, curr);
      if (prev.gold < cost) return prev;
      soundEngine.playPickup('gold');
      return {
        ...prev,
        gold: prev.gold - cost,
        upgrades: {
          ...prev.upgrades,
          [id]: curr + 1,
        },
      };
    });
  }, []);

  const handleSelectHero = useCallback((id: HeroId) => {
    soundEngine.playClick();
    setSave((prev) => {
      if (!prev.unlockedHeroes.includes(id)) return prev;
      return { ...prev, selectedHero: id };
    });
  }, []);

  const handleUnlockHero = useCallback((id: HeroId) => {
    setSave((prev) => {
      if (prev.unlockedHeroes.includes(id)) return prev;
      const cost = HEROES[id].unlockCost;
      if (prev.gold < cost) return prev;
      soundEngine.playLevelUp();
      return {
        ...prev,
        gold: prev.gold - cost,
        selectedHero: id,
        unlockedHeroes: [...prev.unlockedHeroes, id],
      };
    });
  }, []);

  const handleClaimIdleGold = useCallback(() => {
    setSave((prev) => {
      const pending = computePendingIdleGold(prev, Date.now());
      if (pending.gold <= 0) return prev;
      soundEngine.playPickup('gold');
      return {
        ...prev,
        gold: prev.gold + pending.gold,
        lastIdleClaimAt: Date.now(),
      };
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  return (
    <main className="flex h-[100dvh] w-full items-center justify-center bg-[#04050a]">
      {/* Mobile-portrait shell centered on desktop, edge-to-edge on phones */}
      <div className="relative h-full w-full sm:h-[min(94dvh,860px)] sm:max-w-[440px] sm:rounded-[28px] sm:border sm:border-white/10 sm:shadow-[0_0_80px_rgba(56,189,248,0.12)] overflow-hidden bg-[#090b13]">
        {screen === 'lobby' ? (
          <LobbyScreen
            save={save}
            onStartRun={handleStartRun}
            onSelectStage={handleSelectStage}
            onResetSave={handleResetSave}
            onBuyUpgrade={handleBuyUpgrade}
            onSelectHero={handleSelectHero}
            onUnlockHero={handleUnlockHero}
            onClaimIdleGold={handleClaimIdleGold}
            onToggleSound={handleToggleSound}
          />
        ) : (
          <GameCanvas
            key={runKey}
            save={save}
            startStage={activeStage}
            onRunFinished={handleRunFinished}
            onExitToLobby={() => {
              soundEngine.playClick();
              setScreen('lobby');
            }}
            onRetry={(stage) => handleStartRun(stage)}
            onToggleSound={handleToggleSound}
          />
        )}
      </div>
    </main>
  );
}
