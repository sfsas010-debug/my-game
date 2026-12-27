import { Coins, Crown, RotateCcw, Shield, Skull, Trophy } from 'lucide-react';
import type { RunResult } from '../game/types';

interface ResultModalProps {
  result: RunResult;
  onRetry: (stage: 1 | 2 | 3) => void;
  onReturnLobby: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}분 ${s.toString().padStart(2, '0')}초`;
}

export function ResultModal({ result, onRetry, onReturnLobby }: ResultModalProps) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-md px-5">
      <div className="w-full max-w-sm rounded-3xl border border-amber-500/35 bg-gradient-to-b from-[#151a2e] to-[#0b0e19] p-6 shadow-2xl">
        <div className="text-center">
          <div
            className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border ${
              result.victory
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                : 'border-rose-500/60 bg-rose-500/15 text-rose-400'
            }`}
          >
            {result.victory ? <Crown className="w-9 h-9" /> : <Skull className="w-9 h-9" />}
          </div>

          {result.isNewBestWave && (
            <div className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/50 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 mb-2">
              <Trophy className="w-3 h-3" />
              최고 웨이브 기록 경신!
            </div>
          )}

          <h2 className="text-2xl font-black text-white">
            {result.victory ? '어둠의 성채 수호 성공!' : '성채 방어 종료'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {result.victory
              ? '붉은 달의 고룡을 쓰러뜨리고 성채를 지켜냈습니다.'
              : '획득한 골드로 대장간에서 영구 강화를 진행해 보세요.'}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center">
            <div className="text-[11px] text-slate-400">도달 웨이브</div>
            <div className="text-lg font-black text-sky-300 mt-0.5">WAVE {result.waveReached}</div>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center">
            <div className="text-[11px] text-slate-400">처치한 적</div>
            <div className="text-lg font-black text-rose-300 mt-0.5">{result.kills.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center">
            <div className="text-[11px] text-slate-400">생존 시간</div>
            <div className="text-base font-bold text-slate-200 mt-0.5">
              {formatDuration(result.durationSeconds)}
            </div>
          </div>
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 text-center">
            <div className="text-[11px] text-amber-200/80 flex items-center justify-center gap-1">
              <Coins className="w-3 h-3" /> 획득 골드
            </div>
            <div className="text-lg font-black text-amber-300 mt-0.5">
              +{result.goldEarned.toLocaleString()} G
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onRetry(result.startStage)}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 font-black text-slate-950 shadow-lg shadow-amber-500/25 active:scale-[0.98] transition"
          >
            <RotateCcw className="w-4 h-4" />
            {result.startStage}막 다시 출정
          </button>
          {result.startStage > 1 && (
            <button
              type="button"
              onClick={() => onRetry(1)}
              className="w-full flex items-center justify-center gap-2 rounded-2xl border border-sky-500/35 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 active:scale-[0.98] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              1막부터 새로 출정
            </button>
          )}
          <button
            type="button"
            onClick={onReturnLobby}
            className="w-full flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/80 py-3 font-bold text-slate-200 hover:bg-slate-800 active:scale-[0.98] transition"
          >
            <Shield className="w-4 h-4" />
            성채로 귀환 (강화하기)
          </button>
        </div>
      </div>
    </div>
  );
}
