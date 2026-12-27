import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Coins,
  Compass,
  FastForward,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { MAX_WAVES, SKILLS } from '../game/constants';
import { SurvivalGameEngine } from '../game/engine';
import type { HudSnapshot, RunResult, SaveData, SkillChoice, SkillId } from '../game/types';
import { STAGE_CONFIGS } from '../game/world';
import { ResultModal } from './ResultModal';
import { SkillIcon } from './SkillIcon';
import { SkillModal } from './SkillModal';

interface GameCanvasProps {
  save: SaveData;
  startStage: 1 | 2 | 3;
  onRunFinished: (result: RunResult) => void;
  onExitToLobby: () => void;
  onRetry: (stage: 1 | 2 | 3) => void;
  onToggleSound: () => void;
}

interface JoystickVisual {
  active: boolean;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
}

export function GameCanvas({
  save,
  startStage,
  onRunFinished,
  onExitToLobby,
  onRetry,
  onToggleSound,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SurvivalGameEngine | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const pointerIdRef = useRef<number | null>(null);
  const joystickOriginRef = useRef<{ x: number; y: number } | null>(null);

  const initialStageCfg = STAGE_CONFIGS[startStage];
  const [hud, setHud] = useState<HudSnapshot>({
    hp: 130,
    maxHp: 130,
    exp: 0,
    expToNext: 26,
    level: 1,
    wave: initialStageCfg.startWave,
    waveProgress: 0,
    stage: startStage,
    stageName: initialStageCfg.name,
    portalActive: false,
    transition: null,
    kills: 0,
    goldEarned: 0,
    elapsedSeconds: 0,
    ultCharge: 35,
    dashCooldown: 0,
    dashMaxCooldown: 3.0,
    skills: {},
    boss: null,
    bannerText: null,
    autoMode: false,
    speedMultiplier: 1,
  });

  const [skillChoices, setSkillChoices] = useState<SkillChoice[] | null>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [joystick, setJoystick] = useState<JoystickVisual>({
    active: false,
    originX: 0,
    originY: 0,
    currX: 0,
    currY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new SurvivalGameEngine(
      canvas,
      save,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onLevelUpChoices: (choices) => setSkillChoices(choices),
        onRunFinished: (runResult) => {
          setResult(runResult);
          onRunFinished(runResult);
        },
      },
      startStage,
    );
    engineRef.current = engine;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      engine.resize(rect.width, rect.height);
    };
    updateSize();
    engine.start();

    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    return () => {
      ro.disconnect();
      engine.stop();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard controls (WASD/Arrows + Shift for Dash + Space for Ult + Esc for Pause)
  useEffect(() => {
    const syncKeyboardVector = () => {
      const keys = keysRef.current;
      let kx = 0;
      let ky = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) kx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) kx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) ky -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) ky += 1;
      engineRef.current?.setInputVector(kx, ky);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.triggerUltimate();
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') {
        e.preventDefault();
        engineRef.current?.triggerDash();
        return;
      }
      if (e.code === 'Escape' && !skillChoices && !result) {
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
        return;
      }
      keysRef.current.add(e.code);
      syncKeyboardVector();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      syncKeyboardVector();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [skillChoices, result]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || skillChoices || result) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerIdRef.current = e.pointerId;
    joystickOriginRef.current = { x, y };
    e.currentTarget.setPointerCapture(e.pointerId);
    setJoystick({ active: true, originX: x, originY: y, currX: x, currY: y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== e.pointerId || !joystickOriginRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dx = x - joystickOriginRef.current.x;
    const dy = y - joystickOriginRef.current.y;
    const maxR = 48;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const cx = joystickOriginRef.current.x + Math.cos(angle) * clamped;
    const cy = joystickOriginRef.current.y + Math.sin(angle) * clamped;

    setJoystick({
      active: true,
      originX: joystickOriginRef.current.x,
      originY: joystickOriginRef.current.y,
      currX: cx,
      currY: cy,
    });

    if (dist > 6) {
      engineRef.current?.setInputVector(dx / maxR, dy / maxR);
    } else {
      engineRef.current?.setInputVector(0, 0);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    joystickOriginRef.current = null;
    setJoystick((prev) => ({ ...prev, active: false }));
    engineRef.current?.setInputVector(0, 0);
  };

  const handleSelectSkill = (skillId: SkillId) => {
    setSkillChoices(null);
    engineRef.current?.applySkillChoice(skillId);
  };

  const togglePause = () => {
    if (skillChoices || result) return;
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  };

  const expPct = Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100);
  const hpPct = Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100);
  const ultReady = hud.ultCharge >= 100;
  const dashReady = hud.dashCooldown <= 0.05;
  const equippedSkillIds = Object.keys(hud.skills) as SkillId[];

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#090b13] select-none">
      {/* Main 60fps Game Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="block h-full w-full touch-none cursor-crosshair"
      />

      {/* Virtual Joystick Overlay */}
      {joystick.active && (
        <div className="pointer-events-none absolute inset-0 z-10">
          <div
            className="absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/25 bg-white/5"
            style={{ left: joystick.originX, top: joystick.originY }}
          />
          <div
            className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-sky-300/80 bg-sky-400/45 shadow-lg shadow-sky-500/30"
            style={{ left: joystick.currX, top: joystick.currY }}
          />
        </div>
      )}

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col">
        {/* EXP Progress Strip */}
        <div className="h-2 w-full bg-slate-950/90 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-sky-400 via-indigo-400 to-purple-400 transition-all duration-150"
            style={{ width: `${expPct}%` }}
          />
        </div>

        <div className="flex items-start justify-between gap-2 px-3 pt-2.5">
          {/* Left: Level, Resources, HP, Dungeon Stage */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="rounded-lg bg-sky-500/20 border border-sky-400/50 px-2 py-0.5 text-xs font-black text-sky-200">
                LV.{hud.level}
              </span>
              <span className="rounded-lg bg-slate-900/85 border border-white/10 px-2 py-0.5 text-xs font-bold text-amber-300 flex items-center gap-1 tabular-nums">
                <Coins className="w-3 h-3" />
                {hud.goldEarned}
              </span>
              <span className="rounded-lg bg-slate-900/85 border border-white/10 px-2 py-0.5 text-xs font-bold text-rose-300 flex items-center gap-1 tabular-nums">
                <Skull className="w-3 h-3" />
                {hud.kills}
              </span>
            </div>

            <div className="w-36 rounded-full bg-slate-950/85 border border-white/10 p-0.5">
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className={`h-full transition-all duration-150 ${
                    hpPct > 35
                      ? 'bg-gradient-to-r from-emerald-500 to-green-400'
                      : 'bg-gradient-to-r from-rose-600 to-red-400'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white drop-shadow">
                  {hud.hp} / {hud.maxHp}
                </span>
              </div>
            </div>

            {/* Stage / Dungeon Name Pill */}
            <div className="inline-flex items-center gap-1 self-start rounded-lg border border-amber-400/25 bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-amber-200/95">
              <Compass className="w-3 h-3 text-amber-400" />
              <span>
                {hud.stage}막 · {hud.stageName}
              </span>
            </div>
          </div>

          {/* Right: Wave Counter & Pause */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <div className="rounded-xl bg-slate-900/85 border border-white/10 px-2.5 py-1 text-right">
              <div className="text-[11px] font-black text-white">
                WAVE {hud.wave}
                <span className="text-slate-400 font-semibold">/{MAX_WAVES}</span>
              </div>
              <div className="mt-0.5 h-1 w-16 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${Math.round(hud.waveProgress * 100)}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={togglePause}
              aria-label="일시정지"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-slate-900/85 text-slate-200 hover:text-white active:scale-95 transition"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Boss Health Bar */}
        {hud.boss && (
          <div className="mx-3 mt-2 rounded-xl border border-rose-500/50 bg-slate-950/90 px-3 py-1.5 shadow-lg shadow-rose-950/50 backdrop-blur-sm">
            <div className="flex items-center justify-between text-[11px] font-black text-rose-300 mb-1">
              <span className="truncate pr-2">☠ {hud.boss.name}</span>
              <span className="tabular-nums shrink-0">
                {hud.boss.hp.toLocaleString()} / {hud.boss.maxHp.toLocaleString()}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-all duration-100"
                style={{ width: `${Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Portal Open Prompt */}
        {hud.portalActive && (
          <div className="ml-3 mr-24 mt-2 self-start rounded-full border border-purple-400/70 bg-purple-950/90 px-3.5 py-1 text-[11px] font-black text-amber-200 shadow-lg shadow-purple-900/50 animate-pulse">
            ✦ 북쪽 성문의 차원 포털로 이동하세요! ✦
          </div>
        )}

        {/* Wave / Event Announcement Banner */}
        {hud.bannerText && !hud.portalActive && (
          <div className="ml-3 mr-24 mt-2 self-start rounded-full border border-amber-400/40 bg-slate-950/80 px-3 py-1 text-[11px] font-black text-amber-200 shadow-md backdrop-blur-sm">
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* Bottom Controls Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 pb-4 pt-2 flex items-end justify-between gap-2">
        {/* Left: Equipped Skills + AUTO / 2x */}
        <div className="flex flex-col gap-1.5 max-w-[54%]">
          <div className="flex flex-wrap gap-1">
            {equippedSkillIds.map((sid) => {
              const def = SKILLS[sid];
              const lv = hud.skills[sid] ?? 1;
              return (
                <div
                  key={sid}
                  title={`${def.name} Lv.${lv}`}
                  className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-950/85"
                  style={{ color: def.accent }}
                >
                  <SkillIcon id={sid} className="w-4 h-4" />
                  <span className="absolute -bottom-1 -right-1 rounded bg-slate-900 px-1 text-[9px] font-black text-white border border-white/15">
                    {lv}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleAutoMode()}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-black transition active:scale-95 ${
                hud.autoMode
                  ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-200'
                  : 'border-white/15 bg-slate-950/80 text-slate-300'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              AUTO {hud.autoMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleSpeed()}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-black transition active:scale-95 ${
                hud.speedMultiplier === 2
                  ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
                  : 'border-white/15 bg-slate-950/80 text-slate-300'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              {hud.speedMultiplier}x
            </button>
          </div>
        </div>

        {/* Right: Dash (Dodge) + Ultimate Action Cluster */}
        <div className="pointer-events-auto flex items-end gap-2.5">
          {/* Dash / Dodge Button */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerDash()}
            disabled={!dashReady}
            aria-label="회피 대시 (Shift)"
            title="회피 대시 (Shift / K)"
            className={`relative flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 transition ${
              dashReady
                ? 'border-sky-300 bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/35 active:scale-90'
                : 'border-slate-700 bg-slate-950/85 text-slate-400'
            }`}
          >
            <span className="absolute -top-2 rounded bg-slate-950/95 px-1.5 py-0.5 text-[8px] font-black tracking-wider text-sky-300 border border-sky-400/40">
              SHIFT
            </span>
            <Wind className="w-4 h-4" />
            <span className="text-[10px] font-black leading-tight mt-0.5 tabular-nums">
              {dashReady ? '회피' : `${hud.dashCooldown.toFixed(1)}s`}
            </span>
          </button>

          {/* Ultimate Active Button */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerUltimate()}
            disabled={!ultReady}
            aria-label="궁극기 성광 심판 (Space)"
            title="궁극기 (Space)"
            className={`relative flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 transition ${
              ultReady
                ? 'border-amber-300 bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 animate-pulse-glow active:scale-90'
                : 'border-slate-700 bg-slate-950/85 text-slate-400'
            }`}
          >
            <span className="absolute -top-2 rounded bg-slate-950/95 px-1.5 py-0.5 text-[8px] font-black tracking-wider text-amber-300 border border-amber-400/40">
              SPACE
            </span>
            <Sparkles className="w-5 h-5" />
            <span className="text-[10px] font-black leading-tight mt-0.5">
              {ultReady ? '심판!' : `${hud.ultCharge}%`}
            </span>
          </button>
        </div>
      </div>

      {/* Cinematic Next-Dungeon Transition Overlay */}
      {hud.transition && (
        <div className="absolute inset-0 z-35 flex flex-col items-center justify-center bg-black/85 backdrop-blur-md px-6 text-center">
          <div className="w-full max-w-xs rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900/95 to-black/95 px-6 py-7 shadow-2xl">
            <p className="font-fantasy text-xs tracking-[0.32em] text-amber-400 uppercase">
              STAGE {hud.transition.stage} ENTERING
            </p>
            <h2 className="mt-2 text-2xl font-black text-white">{hud.transition.name}</h2>
            <div className="mx-auto my-3 h-0.5 w-20 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
            <p className="text-xs text-slate-300 leading-relaxed">{hud.transition.subtitle}</p>
          </div>
        </div>
      )}

      {/* Level-up Skill Selection Modal */}
      {skillChoices && (
        <SkillModal level={hud.level} choices={skillChoices} onSelect={handleSelectSkill} />
      )}

      {/* Pause Modal */}
      {paused && !skillChoices && !result && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-sm px-6">
          <div className="w-full max-w-xs rounded-3xl border border-white/15 bg-[#121728] p-5 text-center shadow-2xl">
            <h3 className="text-xl font-black text-white">일시정지</h3>
            <div className="mt-3 space-y-1.5 rounded-2xl border border-white/10 bg-slate-950/70 p-2.5 text-[11px] text-left">
              <div className="flex justify-between">
                <span className="text-slate-400">이동</span>
                <span className="font-bold text-slate-200">WASD / 방향키 / 드래그</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">회피 대시</span>
                <span className="font-bold text-sky-300">Shift / K</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">궁극기</span>
                <span className="font-bold text-amber-300">Space</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">스킬 선택</span>
                <span className="font-bold text-slate-200">1 · 2 · 3</span>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={togglePause}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 active:scale-95 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                전투 계속하기
              </button>
              <button
                type="button"
                onClick={() => onRetry(startStage)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border border-sky-400/35 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-200 active:scale-95 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {startStage}막 다시 출정
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-slate-800/80 py-2.5 text-xs font-bold text-slate-200"
              >
                {save.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                효과음 {save.soundEnabled ? '켜짐' : '꺼짐'}
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/15 py-2.5 text-xs font-bold text-rose-300"
              >
                <LogOut className="w-4 h-4" />
                성채로 철수하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Run Result Modal */}
      {result && (
        <ResultModal result={result} onRetry={onRetry} onReturnLobby={onExitToLobby} />
      )}
    </div>
  );
}
