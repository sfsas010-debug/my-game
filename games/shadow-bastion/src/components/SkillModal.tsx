import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { SKILLS } from '../game/constants';
import type { Rarity, SkillChoice, SkillId } from '../game/types';
import { SkillIcon } from './SkillIcon';

interface SkillModalProps {
  level: number;
  choices: SkillChoice[];
  onSelect: (skillId: SkillId) => void;
}

const RARITY_STYLES: Record<
  Rarity,
  { border: string; badgeBg: string; badgeText: string; label: string; glow: string }
> = {
  common: {
    border: 'border-slate-600/80 hover:border-slate-400',
    badgeBg: 'bg-slate-700/90',
    badgeText: 'text-slate-200',
    label: '일반',
    glow: 'from-slate-800/80 to-slate-900/95',
  },
  rare: {
    border: 'border-sky-500/70 hover:border-sky-300',
    badgeBg: 'bg-sky-500/20 border border-sky-400/50',
    badgeText: 'text-sky-300',
    label: '희귀',
    glow: 'from-sky-950/70 to-slate-950/95',
  },
  epic: {
    border: 'border-purple-500/80 hover:border-purple-300',
    badgeBg: 'bg-purple-500/20 border border-purple-400/50',
    badgeText: 'text-purple-300',
    label: '영웅',
    glow: 'from-purple-950/75 to-slate-950/95',
  },
  legendary: {
    border: 'border-amber-400 hover:border-amber-200',
    badgeBg: 'bg-amber-500/25 border border-amber-300/70',
    badgeText: 'text-amber-300',
    label: '전설 각성',
    glow: 'from-amber-950/80 to-slate-950/95',
  },
};

export function SkillModal({ level, choices, onSelect }: SkillModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1' && choices[0]) onSelect(choices[0].skillId);
      if (e.key === '2' && choices[1]) onSelect(choices[1].skillId);
      if (e.key === '3' && choices[2]) onSelect(choices[2].skillId);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [choices, onSelect]);

  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/75 backdrop-blur-sm px-4 py-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-xs font-bold text-amber-300 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            LEVEL {level} 달성!
          </div>
          <h2 className="text-xl font-black tracking-tight text-white">축복을 선택하세요</h2>
          <p className="text-xs text-slate-400 mt-1">스킬 1종을 골라 전투력을 강화합니다 (숫자키 1~3 지원)</p>
        </div>

        <div className="flex flex-col gap-3">
          {choices.map((choice, idx) => {
            const def = SKILLS[choice.skillId];
            const style = RARITY_STYLES[choice.rarity];
            return (
              <button
                key={choice.skillId}
                type="button"
                onClick={() => onSelect(choice.skillId)}
                className={`group relative w-full rounded-2xl border-2 bg-gradient-to-br ${style.glow} ${style.border} p-3.5 text-left transition-all duration-150 active:scale-[0.98] shadow-xl`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 shadow-inner"
                    style={{ backgroundColor: `${def.accent}22`, color: def.accent }}
                  >
                    <SkillIcon id={choice.skillId} className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-base text-white truncate">{def.name}</span>
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200 shrink-0">
                          {choice.isNew ? 'NEW' : `Lv.${choice.nextLevel}`}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${style.badgeBg} ${style.badgeText}`}
                      >
                        {style.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed mt-1.5">
                      {def.getDescription(choice.nextLevel)}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{def.category === 'weapon' ? '⚔ 액티브 무기' : '✦ 패시브 축복'}</span>
                      <span className="font-mono opacity-70">[{idx + 1}]</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
