export type HeroId = 'knight' | 'pyromancer' | 'assassin';

export type SkillId =
  | 'arcane_bolt'
  | 'fireball'
  | 'orbit_blades'
  | 'chain_lightning'
  | 'frost_nova'
  | 'berserk'
  | 'haste'
  | 'crit'
  | 'magnet'
  | 'vitality';

export type UpgradeId =
  | 'attack'
  | 'health'
  | 'speed'
  | 'crit'
  | 'greed'
  | 'idle_mine';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface HeroDefinition {
  id: HeroId;
  name: string;
  title: string;
  description: string;
  unlockCost: number;
  startSkill: SkillId;
  accentColor: string;
  secondaryColor: string;
  baseHp: number;
  baseAttack: number;
  baseSpeed: number;
  baseCrit: number;
}

export interface SkillDefinition {
  id: SkillId;
  name: string;
  category: 'weapon' | 'passive';
  maxLevel: number;
  accent: string;
  icon: string;
  getDescription: (nextLevel: number) => string;
}

export interface SkillChoice {
  skillId: SkillId;
  nextLevel: number;
  rarity: Rarity;
  isNew: boolean;
  isAwaken: boolean;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  effectPerLevelText: (level: number) => string;
}

export interface SaveData {
  gold: number;
  bestWave: number;
  totalKills: number;
  totalRuns: number;
  selectedHero: HeroId;
  selectedStage: 1 | 2 | 3;
  unlockedHeroes: HeroId[];
  upgrades: Record<UpgradeId, number>;
  lastIdleClaimAt: number;
  soundEnabled: boolean;
}

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
}

export interface DungeonTransitionState {
  stage: 1 | 2 | 3;
  name: string;
  subtitle: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  exp: number;
  expToNext: number;
  level: number;
  wave: number;
  waveProgress: number; // 0..1
  stage: 1 | 2 | 3;
  stageName: string;
  portalActive: boolean;
  transition: DungeonTransitionState | null;
  kills: number;
  goldEarned: number;
  elapsedSeconds: number;
  ultCharge: number; // 0..100
  dashCooldown: number; // seconds remaining
  dashMaxCooldown: number;
  skills: Partial<Record<SkillId, number>>;
  boss: BossHudState | null;
  bannerText: string | null;
  autoMode: boolean;
  speedMultiplier: 1 | 2;
}

export interface RunResult {
  victory: boolean;
  startStage: 1 | 2 | 3;
  waveReached: number;
  levelReached: number;
  kills: number;
  goldEarned: number;
  durationSeconds: number;
  isNewBestWave: boolean;
}
