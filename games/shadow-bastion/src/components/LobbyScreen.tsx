import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Coins,
  Crown,
  Flame,
  Hammer,
  HelpCircle,
  Lock,
  Pickaxe,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HEROES, HERO_LIST, MAX_WAVES, SKILLS, UPGRADE_LIST, getUpgradeCost } from '../game/constants';
import { HERO_SPRITE_URL, spriteBank } from '../game/sprites';
import { computePendingIdleGold, getUnlockedMaxStage } from '../game/storage';
import type { HeroId, SaveData, UpgradeId } from '../game/types';
import { STAGE_CONFIGS } from '../game/world';
import { UpgradeIcon } from './SkillIcon';

interface LobbyScreenProps {
  save: SaveData;
  onStartRun: (stageOverride?: 1 | 2 | 3) => void;
  onSelectStage: (stage: 1 | 2 | 3) => void;
  onResetSave: () => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onSelectHero: (id: HeroId) => void;
  onUnlockHero: (id: HeroId) => void;
  onClaimIdleGold: () => void;
  onToggleSound: () => void;
}

const STAGE_OPTIONS: Array<{ stage: 1 | 2 | 3; shortName: string; unlockWave: number }> = [
  { stage: 1, shortName: '옛 마을', unlockWave: 0 },
  { stage: 2, shortName: '성채 외성', unlockWave: 5 },
  { stage: 3, shortName: '고룡 성소', unlockWave: 10 },
];

export function LobbyScreen({
  save,
  onStartRun,
  onSelectStage,
  onResetSave,
  onBuyUpgrade,
  onSelectHero,
  onUnlockHero,
  onClaimIdleGold,
  onToggleSound,
}: LobbyScreenProps) {
  const [tab, setTab] = useState<'forge' | 'heroes'>('forge');
  const [now, setNow] = useState(() => Date.now());
  const [claimToast, setClaimToast] = useState<string | null>(null);
  const [showControls, setShowControls] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    spriteBank.preloadAll();
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hero = HEROES[save.selectedHero];
  const idleInfo = computePendingIdleGold(save, now);
  const maxUnlockedStage = getUnlockedMaxStage(save.bestWave);
  const activeStage = Math.min(save.selectedStage, maxUnlockedStage) as 1 | 2 | 3;
  const activeStageConfig = STAGE_CONFIGS[activeStage];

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
      <header className="relative z-10 flex items-center justify-between px-4 pt-3.5 pb-1.5">
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-black text-amber-200 tabular-nums">
              {save.gold.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-sky-400/25 bg-slate-900/80 px-2.5 py-1 text-[11px] font-bold text-sky-300">
            <Crown className="w-3 h-3 text-amber-400" />
            <span>최고 W{save.bestWave}/{MAX_WAVES}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowControls(true)}
            aria-label="조작법 안내"
            title="조작법 안내"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-slate-900/80 text-slate-300 hover:text-amber-300 active:scale-95 transition"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            aria-label="새로 시작하기 (초기화)"
            title="새로 시작하기 (세이브 초기화)"
            className="flex h-8 items-center gap-1 rounded-full border border-rose-400/25 bg-rose-950/40 px-2.5 text-[10px] font-bold text-rose-300 hover:bg-rose-900/50 active:scale-95 transition"
          >
            <RotateCcw className="w-3 h-3" />
            새로 시작
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label="사운드 켜기/끄기"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-slate-900/80 text-slate-300 hover:text-white active:scale-95 transition"
          >
            {save.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
          </button>
        </div>
      </header>

      {/* Title & Hero Showcase */}
      <section className="relative z-10 px-4 pt-0.5 pb-2.5">
        <div className="text-center mb-2">
          <p className="font-fantasy text-[10px] tracking-[0.28em] text-amber-400/80 uppercase">
            SHADOW BASTION
          </p>
          <h1 className="text-xl font-black tracking-tight text-white">어둠의 성채</h1>
        </div>

        {/* Hero Pedestal Card */}
        <div className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/95 via-[#13192c] to-slate-950/95 p-3 shadow-xl">
          <div className="flex items-center gap-3">
            {/* Hero Chibi Portrait */}
            <div
              className="relative flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl border-2 bg-gradient-to-b from-slate-900 to-slate-950 overflow-visible"
              style={{
                borderColor: `${hero.accentColor}cc`,
                boxShadow: `0 0 24px ${hero.accentColor}40, inset 0 0 16px ${hero.accentColor}20`,
              }}
            >
              <img
                src={HERO_SPRITE_URL[hero.id]}
                alt={hero.name}
                className="h-[80px] w-[80px] max-w-none object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] animate-float-slow pointer-events-none"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black text-white">{hero.name}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  {hero.title}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 flex items-center gap-1">
                <span>시작 무기:</span>
                <span className="font-bold" style={{ color: hero.accentColor }}>
                  {SKILLS[hero.startSkill].name}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold">
                <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-rose-300">공격 {totalAtk}</span>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-300">체력 {totalHp}</span>
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">치명 {totalCrit}%</span>
              </div>
            </div>
          </div>

          {/* Idle Mining Reward Bar */}
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-1.5">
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

        {/* Stage Selector (Re-deploy directly to any unlocked Act!) */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {STAGE_OPTIONS.map((opt) => {
            const unlocked = opt.stage <= maxUnlockedStage;
            const selected = activeStage === opt.stage;
            const cfg = STAGE_CONFIGS[opt.stage];
            return (
              <button
                key={opt.stage}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectStage(opt.stage)}
                className={`rounded-xl border px-2 py-1.5 text-center transition ${
                  selected
                    ? 'border-amber-400/80 bg-amber-500/20 text-amber-100 shadow-md shadow-amber-500/15'
                    : unlocked
                      ? 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25'
                      : 'border-white/5 bg-slate-950/60 text-slate-600 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-black">
                  {!unlocked && <Lock className="w-3 h-3 text-slate-600" />}
                  <span>{opt.stage}막 · {opt.shortName}</span>
                </div>
                <div className="text-[9px] font-semibold opacity-80 mt-0.5">
                  {unlocked ? `W${cfg.startWave}~${cfg.endWave}` : `W${opt.unlockWave} 도달 시 해금`}
                </div>
              </button>
            );
          })}
        </div>

        {/* Main Play CTA */}
        <button
          type="button"
          onClick={() => onStartRun(activeStage)}
          className="mt-2.5 w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 py-3 text-base font-black text-slate-950 animate-pulse-glow active:scale-[0.98] transition"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          {activeStage}막 · {activeStageConfig.name} 출격
        </button>

        {/* Always-visible quick controls bar */}
        <div className="mt-1.5 flex items-center justify-center gap-2 text-[10px] text-slate-400">
          <span><strong className="text-slate-200">WASD/드래그</strong> 이동</span>
          <span>·</span>
          <span><strong className="text-sky-300">Shift</strong> 회피</span>
          <span>·</span>
          <span><strong className="text-amber-300">Space</strong> 궁극기</span>
          <span>·</span>
          <span><strong className="text-slate-200">Esc</strong> 일시정지</span>
        </div>
      </section>

      {/* Bottom Tabs: Permanent Forge Upgrades & Hero Hall */}
      <section className="relative z-10 flex min-h-0 flex-1 flex-col px-4 pb-3">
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
              <Sparkles className="w-3 h-3 text-amber-400" /> AUTO / 2x 지원
            </span>
          </div>
        </div>
      </section>

      {/* Controls Guide Modal */}
      {showControls && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm px-5">
          <div className="w-full max-w-xs rounded-3xl border border-amber-400/35 bg-[#121728] p-5 shadow-2xl">
            <h3 className="text-lg font-black text-white text-center">조작법 안내</h3>
            <p className="text-[11px] text-slate-400 text-center mt-0.5">
              공격은 사거리 내 적에게 자동 발사됩니다
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-slate-900/90 border border-white/10 px-3 py-2">
                <span className="text-slate-300">이동</span>
                <span className="font-black text-white">WASD / 방향키 / 드래그</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-900/90 border border-sky-400/25 px-3 py-2">
                <span className="text-slate-300">회피 (무적 대시)</span>
                <span className="font-black text-sky-300">Shift 또는 K</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-900/90 border border-amber-400/25 px-3 py-2">
                <span className="text-slate-300">궁극기 (성광 심판)</span>
                <span className="font-black text-amber-300">Space</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-900/90 border border-white/10 px-3 py-2">
                <span className="text-slate-300">레벨업 스킬 선택</span>
                <span className="font-black text-slate-200">1 / 2 / 3</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-900/90 border border-white/10 px-3 py-2">
                <span className="text-slate-300">일시정지</span>
                <span className="font-black text-slate-200">Esc</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowControls(false)}
              className="mt-4 w-full rounded-2xl bg-amber-400 py-2.5 text-sm font-black text-slate-950 active:scale-95 transition"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* Fresh New Game (Reset Save) Confirmation Modal */}
      {showResetConfirm && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm px-5">
          <div className="w-full max-w-xs rounded-3xl border border-rose-500/40 bg-[#141422] p-5 text-center shadow-2xl">
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white">처음부터 새로 시작할까요?</h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              보유 골드, 성채 영구 강화, 영웅 해금, 최고 웨이브 기록이 모두 초기화됩니다.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="rounded-xl border border-white/15 bg-slate-800 py-2.5 text-xs font-bold text-slate-200 active:scale-95 transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  onResetSave();
                }}
                className="rounded-xl bg-rose-500 py-2.5 text-xs font-black text-white hover:bg-rose-400 active:scale-95 transition"
              >
                초기화 후 새 게임
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
