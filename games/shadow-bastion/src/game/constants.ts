import type { HeroDefinition, HeroId, SkillDefinition, SkillId, UpgradeDefinition, UpgradeId } from './types';

export const MAX_WAVES = 15;

export const HEROES: Record<HeroId, HeroDefinition> = {
  knight: {
    id: 'knight',
    name: '아케인 나이트',
    title: '성채의 수호기사',
    description: '균형 잡힌 체력과 유도 비전 화살로 안정적인 웨이브 돌파에 특화된 기사입니다.',
    unlockCost: 0,
    startSkill: 'arcane_bolt',
    accentColor: '#38bdf8',
    secondaryColor: '#f59e0b',
    baseHp: 130,
    baseAttack: 20,
    baseSpeed: 185,
    baseCrit: 0.1,
  },
  pyromancer: {
    id: 'pyromancer',
    name: '화염 대마도사',
    title: '잿빛 불꽃의 현자',
    description: '폭발하는 화염구로 몰려드는 적 무리를 단숨에 태워버리는 광역 화력형 마법사입니다.',
    unlockCost: 650,
    startSkill: 'fireball',
    accentColor: '#fb923c',
    secondaryColor: '#ef4444',
    baseHp: 105,
    baseAttack: 26,
    baseSpeed: 180,
    baseCrit: 0.14,
  },
  assassin: {
    id: 'assassin',
    name: '폭풍 암살자',
    title: '번개 그림자',
    description: '빠른 기동력과 높은 치명타, 연쇄 번개로 적진을 휩쓰는 고속 전투형 영웅입니다.',
    unlockCost: 1400,
    startSkill: 'chain_lightning',
    accentColor: '#c084fc',
    secondaryColor: '#67e8f9',
    baseHp: 112,
    baseAttack: 23,
    baseSpeed: 215,
    baseCrit: 0.22,
  },
};

export const HERO_LIST: HeroDefinition[] = [HEROES.knight, HEROES.pyromancer, HEROES.assassin];

export const SKILLS: Record<SkillId, SkillDefinition> = {
  arcane_bolt: {
    id: 'arcane_bolt',
    name: '비전 화살',
    category: 'weapon',
    maxLevel: 5,
    accent: '#38bdf8',
    icon: 'wand',
    getDescription: (lv) => {
      if (lv === 1) return '가장 가까운 적에게 유도 마법탄을 자동 발사합니다.';
      if (lv === 5) return '★ 각성: 성광 난사 — 5발 관통 화살 + 피해량 대폭 상승!';
      return `동시 발사 수 +1, 관통력 및 피해량이 상승합니다. (Lv.${lv})`;
    },
  },
  fireball: {
    id: 'fireball',
    name: '운석 화염구',
    category: 'weapon',
    maxLevel: 5,
    accent: '#fb923c',
    icon: 'flame',
    getDescription: (lv) => {
      if (lv === 1) return '적중 시 폭발하여 주변 적에게 광역 화염 피해를 줍니다.';
      if (lv === 5) return '★ 각성: 인페르노 — 거대 폭발 2연발 + 화염 충격파!';
      return `폭발 반경 +18%, 화염 피해량과 발사 속도가 상승합니다. (Lv.${lv})`;
    },
  },
  orbit_blades: {
    id: 'orbit_blades',
    name: '수호 검기',
    category: 'weapon',
    maxLevel: 5,
    accent: '#fbbf24',
    icon: 'swords',
    getDescription: (lv) => {
      if (lv === 1) return '영웅 주위를 회전하는 2개의 빛의 검이 접근하는 적을 베어냅니다.';
      if (lv === 5) return '★ 각성: 성검 폭풍 — 6개의 고속 회전 검 + 강력한 넉백!';
      return `회전 검 +1개 추가, 회전 속도와 베기 피해가 증가합니다. (Lv.${lv})`;
    },
  },
  chain_lightning: {
    id: 'chain_lightning',
    name: '연쇄 번개',
    category: 'weapon',
    maxLevel: 5,
    accent: '#c084fc',
    icon: 'zap',
    getDescription: (lv) => {
      if (lv === 1) return '적에서 적으로 3회 튕기는 번개를 떨어뜨립니다.';
      if (lv === 5) return '★ 각성: 뇌신의 심판 — 8연쇄 초고압 번개 + 짧은 재사용 대기!';
      return `연쇄 대상 +1, 번개 피해량과 시전 속도가 증가합니다. (Lv.${lv})`;
    },
  },
  frost_nova: {
    id: 'frost_nova',
    name: '서리 파동',
    category: 'weapon',
    maxLevel: 5,
    accent: '#67e8f9',
    icon: 'snowflake',
    getDescription: (lv) => {
      if (lv === 1) return '주기적으로 빙결 충격파를 방출해 주변 적을 둔화시킵니다.';
      if (lv === 5) return '★ 각성: 절대 영도 — 광역 빙결 2중 파동 + 65% 둔화!';
      return `파동 범위 +20%, 빙결 피해 및 둔화 지속시간이 증가합니다. (Lv.${lv})`;
    },
  },
  berserk: {
    id: 'berserk',
    name: '광전사의 피',
    category: 'passive',
    maxLevel: 5,
    accent: '#f43f5e',
    icon: 'sword',
    getDescription: (lv) => `모든 무기 공격력이 +22% 증가합니다. (누적 +${lv * 22}%)`,
  },
  haste: {
    id: 'haste',
    name: '신속의 바람',
    category: 'passive',
    maxLevel: 5,
    accent: '#34d399',
    icon: 'wind',
    getDescription: (lv) => `공격 속도 +16%, 이동 속도 +7% 증가합니다. (Lv.${lv})`,
  },
  crit: {
    id: 'crit',
    name: '치명타의 눈',
    category: 'passive',
    maxLevel: 5,
    accent: '#facc15',
    icon: 'crosshair',
    getDescription: (lv) => `치명타 확률 +9%, 치명타 피해 +25% 증가합니다. (Lv.${lv})`,
  },
  magnet: {
    id: 'magnet',
    name: '영혼 자석',
    category: 'passive',
    maxLevel: 5,
    accent: '#818cf8',
    icon: 'magnet',
    getDescription: (lv) => `보석/골드 흡수 범위 +42%, 경험치 획득량 +14% 증가합니다. (Lv.${lv})`,
  },
  vitality: {
    id: 'vitality',
    name: '성채의 가호',
    category: 'passive',
    maxLevel: 5,
    accent: '#4ade80',
    icon: 'heart',
    getDescription: (lv) => `최대 체력 +25% 증가 및 즉시 체력 35%를 회복합니다. (Lv.${lv})`,
  },
};

export const ALL_SKILL_IDS = Object.keys(SKILLS) as SkillId[];

export const UPGRADES: Record<UpgradeId, UpgradeDefinition> = {
  attack: {
    id: 'attack',
    name: '무기 연마',
    description: '모든 영웅의 기본 공격력을 영구 강화합니다.',
    maxLevel: 20,
    baseCost: 50,
    costMultiplier: 1.42,
    effectPerLevelText: (lv) => `공격력 +${lv * 12}%`,
  },
  health: {
    id: 'health',
    name: '강철 성갑',
    description: '최대 체력과 생존력을 영구적으로 높입니다.',
    maxLevel: 20,
    baseCost: 45,
    costMultiplier: 1.4,
    effectPerLevelText: (lv) => `최대 HP +${lv * 25}`,
  },
  speed: {
    id: 'speed',
    name: '신속 훈련',
    description: '공격 속도와 이동 속도를 함께 향상시킵니다.',
    maxLevel: 15,
    baseCost: 70,
    costMultiplier: 1.48,
    effectPerLevelText: (lv) => `공속 +${lv * 6}% · 이속 +${lv * 3}%`,
  },
  crit: {
    id: 'crit',
    name: '치명타 수련',
    description: '강력한 치명타가 터질 확률을 영구 강화합니다.',
    maxLevel: 15,
    baseCost: 85,
    costMultiplier: 1.5,
    effectPerLevelText: (lv) => `치명타 확률 +${lv * 3}%`,
  },
  greed: {
    id: 'greed',
    name: '황금 탐욕',
    description: '전투 중 몬스터 처치 및 보스 골드 획득량이 늘어납니다.',
    maxLevel: 15,
    baseCost: 80,
    costMultiplier: 1.48,
    effectPerLevelText: (lv) => `전투 골드 +${lv * 15}%`,
  },
  idle_mine: {
    id: 'idle_mine',
    name: '성채 자동 채굴',
    description: '게임을 쉬는 동안에도 성채 광산에서 골드가 자동 생산됩니다.',
    maxLevel: 20,
    baseCost: 60,
    costMultiplier: 1.45,
    effectPerLevelText: (lv) => `분당 +${24 + lv * 18} G 자동 생산`,
  },
};

export const UPGRADE_LIST: UpgradeDefinition[] = [
  UPGRADES.attack,
  UPGRADES.health,
  UPGRADES.speed,
  UPGRADES.crit,
  UPGRADES.greed,
  UPGRADES.idle_mine,
];

export const BOSS_NAMES: Record<number, string> = {
  3: '심연의 거대 슬라임 군주',
  5: '해골 대장군 모르드레드',
  8: '공허의 사신 녹티스',
  10: '흑요석 파괴자 발록',
  13: '지옥불 심판관 카론',
  15: '붉은 달의 고룡 아바돈',
};

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADES[id];
  return Math.round(def.baseCost * Math.pow(def.costMultiplier, currentLevel));
}

export function getIdleGoldPerMinute(idleMineLevel: number, bestWave: number): number {
  const waveBonus = Math.max(0, bestWave) * 4;
  return 24 + idleMineLevel * 18 + waveBonus;
}
