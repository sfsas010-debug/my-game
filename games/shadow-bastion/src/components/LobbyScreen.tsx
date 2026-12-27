import { useEffect, useState } from 'react';
import {
  Coins,
  Crown,
  Flame,
  Hammer,
  Lock,
  Pickaxe,
  Play,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HEROES, HERO_LIST, MAX_WAVES, SKILLS, UPGRADE_LIST, getUpgradeCost } from '../game/constants';
import { HERO_SPRITE_URL, spriteBank } from '../game/sprites';
import { computePendingIdleGold } from '../game/storage';
import type { HeroId, SaveData, UpgradeId } from '../game/types';
import { UpgradeIcon } from './SkillIcon';

interface LobbyScreenProps {
  save: SaveData;
  onStartRun: () => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onSelectHero: (id: HeroId) => void;
  onUnlockHero: (id: HeroId) => void;
  onClaimIdleGold: () => void;
  onToggleSound: () => void;
}

export function LobbyScreen({
  save,
  onStartRun,
  onBuyUpgrade,
  onSelectHero,
  onUnlockHero,
  onClaimIdleGold,
  onToggleSound,
}: LobbyScreenProps) {
  const [tab, setTab] = useState<'forge' | 'heroes'>('forge');
  const [now, setNow] = useState(() => Date.now());
  const [claimToast, setClaimToast] = useState<string | null>(null);

  useEffect(() => {
    spriteBank.preloadAll();
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hero = HEROES[save.selectedHero];
  const idleInfo = computePendingIdleGold(save, now);

  const totalAtk = Math.round(hero.baseAttack * (1 + save.upgrades.attack * 0.12));
  const totalHp = hero.baseHp + save.upgrades.health * 25;
  const totalCrit = Math.round((hero.baseCrit + save.upgrades.crit * 0.03) * 100);

  const handleClaim = () => {
    if (idleInfo.gold <= 0) return;
    setClaimToast(`+${idleInfo.gold.toLocaleString()} G 채굴 보상 수령!`);
    onClaimIdleGold();
    window.setTimeout(() => setClaimToast(null), 2200);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-gradient-to-b from-[#13182b] via-[#0b0e19] to-[#07080d] text-slate-100 overflow-hidden">
      {/* Subtle top atmospheric glow */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-64 w-80 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: hero.accentColor }}
      />

      {/* Top Resource Header */}
      <header className="relative z-10 flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1.5">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-black text-amber-200 tabular-nums">
              {save.gold.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-sky-400/25 bg-slate-900/80 px-2.5 py-1.5 text-xs font-bold text-sky-300">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span>최고 W{save.bestWave}/{MAX_WAVES}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label="사운드 켜기/끄기"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-slate-900/80 text-slate-300 hover:text-white active:scale-95 transition"
        >
          {save.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
        </button>
      </header>

      {/* Title & Hero Showcase */}
      <section className="relative z-10 px-4 pt-1 pb-3">
        <div className="text-center mb-3">
          <p className="font-fantasy text-[10px] tracking-[0.28em] text-amber-400/80 uppercase">
            SHADOW BASTION
          </p>
          <h1 className="text-2xl font-black tracking-tight text-white">어둠의 성채</h1>
        </div>

        {/* Hero Pedestal Card */}
        <div className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/95 via-[#13192c] to-slate-950/95 p-3.5 shadow-xl">
          <div className="flex items-center gap-3.5">
            {/* Hero Chibi Portrait */}
            <div
              className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 bg-gradient-to-b from-slate-900 to-slate-950 overflow-visible"
              style={{
                borderColor: `${hero.accentColor}cc`,
                boxShadow: `0 0 26px ${hero.accentColor}40, inset 0 0 18px ${hero.accentColor}20`,
              }}
            >
              <img
                src={HERO_SPRITE_URL[hero.id]}
                alt={hero.name}
                className="h-[88px] w-[88px] max-w-none object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] animate-float-slow pointer-events-none"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black text-white">{hero.name}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  {hero.title}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-1">
                <span>시작 무기:</span>
                <span className="font-bold" style={{ color: hero.accentColor }}>
                  {SKILLS[hero.startSkill].name}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px] font-bold">
                <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-rose-300">공격 {totalAtk}</span>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-300">체력 {totalHp}</span>
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">치명 {totalCrit}%</span>
              </div>
            </div>
          </div>

          {/* Idle Mining Reward Bar */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Pickaxe className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                  <span>성채 자동 채굴</span>
                  <span className="text-[10px] font-normal text-amber-300/75">
                    (+{idleInfo.ratePerMinute} G/분)
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 tabular-nums">
                  보관 중: <strong className="text-amber-300">{idleInfo.gold.toLocaleString()} G</strong>
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={idleInfo.gold <= 0}
              onClick={handleClaim}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-black transition ${
                idleInfo.gold > 0
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95 shadow-md shadow-amber-500/20'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              수령
            </button>
          </div>

          {claimToast && (
            <div className="mt-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-center text-xs font-bold text-emerald-300">
              {claimToast}
            </div>
          )}
        </div>

        {/* Main Play CTA */}
        <button
          type="button"
          onClick={onStartRun}
          className="mt-3 w-full flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 py-3.5 text-base font-black text-slate-950 animate-pulse-glow active:scale-[0.98] transition"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          전투 출격하기
        </button>
      </section>

      {/* Bottom Tabs: Permanent Forge Upgrades & Hero Hall */}
      <section className="relative z-10 flex min-h-0 flex-1 flex-col px-4 pb-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900/90 p-1 border border-white/10 mb-2.5">
          <button
            type="button"
            onClick={() => setTab('forge')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
              tab === 'forge'
                ? 'bg-slate-800 text-amber-300 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            성채 영구 강화
          </button>
          <button
            type="button"
            onClick={() => setTab('heroes')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
              tab === 'heroes'
                ? 'bg-slate-800 text-sky-300 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            영웅 전당 ({save.unlockedHeroes.length}/{HERO_LIST.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pr-0.5">
          {tab === 'forge'
            ? UPGRADE_LIST.map((up) => {
                const lv = save.upgrades[up.id];
                const isMax = lv >= up.maxLevel;
                const cost = getUpgradeCost(up.id, lv);
                const canAfford = !isMax && save.gold >= cost;

                return (
                  <div
                    key={up.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 border border-amber-400/20">
                        <UpgradeIcon id={up.id} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white">{up.name}</span>
                          <span className="text-[10px] font-bold rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                            Lv.{lv}/{up.maxLevel}
                          </span>
                        </div>
                        <div className="text-[11px] text-amber-300/90 font-semibold mt-0.5">
                          {up.effectPerLevelText(lv)}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">{up.description}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(up.id)}
                      className={`shrink-0 rounded-xl px-3 py-2 text-xs font-black tabular-nums transition ${
                        isMax
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 cursor-default'
                          : canAfford
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                            : 'bg-slate-800 text-slate-500 border border-white/5 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? 'MAX' : `${cost.toLocaleString()} G`}
                    </button>
                  </div>
                );
              })
            : HERO_LIST.map((h) => {
                const unlocked = save.unlockedHeroes.includes(h.id);
                const selected = save.selectedHero === h.id;
                const canUnlock = !unlocked && save.gold >= h.unlockCost;

                return (
                  <div
                    key={h.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      selected
                        ? 'border-sky-400/70 bg-sky-950/35'
                        : 'border-white/10 bg-slate-900/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border overflow-hidden"
                          style={{
                            borderColor: `${h.accentColor}77`,
                            backgroundColor: `${h.accentColor}1a`,
                          }}
                        >
                          <img
                            src={HERO_SPRITE_URL[h.id]}
                            alt={h.name}
                            className={`h-14 w-14 object-contain transition ${
                              unlocked ? 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]' : 'opacity-45 grayscale'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-black text-white">{h.name}</span>
                            <span className="text-[10px] text-slate-400">{h.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-1 leading-snug">{h.description}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold text-slate-300">
                            <span className="rounded bg-white/10 px-1.5 py-0.5">HP {h.baseHp}</span>
                            <span className="rounded bg-white/10 px-1.5 py-0.5">공격 {h.baseAttack}</span>
                            <span className="rounded bg-white/10 px-1.5 py-0.5">이속 {h.baseSpeed}</span>
                            <span className="rounded bg-white/10 px-1.5 py-0.5">
                              치명 {Math.round(h.baseCrit * 100)}%
                            </span>
                          </div>
                        </div>
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectHero(h.id)}
                          className={`shrink-0 rounded-xl px-3 py-2 text-xs font-black transition ${
                            selected
                              ? 'bg-sky-400/20 text-sky-300 border border-sky-400/50'
                              : 'bg-slate-800 text-white hover:bg-slate-700 active:scale-95'
                          }`}
                        >
                          {selected ? '출전 중' : '선택'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canUnlock}
                          onClick={() => onUnlockHero(h.id)}
                          className={`shrink-0 flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-black transition ${
                            canUnlock
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Lock className="w-3 h-3" />
                          {h.unlockCost.toLocaleString()} G
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

          {/* Subtle footer summary */}
          <div className="pt-2 pb-1 text-center text-[11px] text-slate-500 flex items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3 h-3 text-rose-400" /> 누적 처치 {save.totalKills.toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1">
              <Shield className="w-3 h-3 text-sky-400" /> 출격 {save.totalRuns}회
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" /> 드래그 / WASD / AUTO 지원
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
