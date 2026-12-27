import { spriteBank, type PropSpriteKey } from './sprites';

export type DungeonTheme = 'village' | 'castle' | 'sanctum';

export interface StageConfig {
  stage: 1 | 2 | 3;
  theme: DungeonTheme;
  name: string;
  subtitle: string;
  startWave: number;
  endWave: number;
  worldHalfW: number;
  worldHalfH: number;
  portalX: number;
  portalY: number;
  bgColor: string;
  tileColors: [string, string, string];
  roadColor: string;
  accentGlow: string;
}

export type StructureKind =
  | 'house'
  | 'castle_wall'
  | 'tower'
  | 'castle_gate'
  | 'ruin_arch'
  | 'well'
  | 'tree'
  | 'brazier'
  | 'crates'
  | 'obelisk';

export interface WorldStructure {
  id: number;
  kind: StructureKind;
  x: number;
  y: number;
  w: number; // collision width (or diameter if circular)
  h: number; // collision height
  circular: boolean;
  roofColor?: string;
  variant?: number;
}

export interface DungeonWorld {
  config: StageConfig;
  structures: WorldStructure[];
}

export const STAGE_CONFIGS: Record<1 | 2 | 3, StageConfig> = {
  1: {
    stage: 1,
    theme: 'village',
    name: '황혼의 옛 마을',
    subtitle: '어둠이 내려앉은 고대 변방 마을을 수호하라',
    startWave: 1,
    endWave: 5,
    worldHalfW: 1380,
    worldHalfH: 1380,
    portalX: 0,
    portalY: -980,
    bgColor: '#0e1312',
    tileColors: ['#161e1a', '#131a17', '#19221d'],
    roadColor: '#25262b',
    accentGlow: '#f59e0b',
  },
  2: {
    stage: 2,
    theme: 'castle',
    name: '어둠의 성채 외성',
    subtitle: '무너진 성곽과 망루 너머, 기사단의 마지막 방어선',
    startWave: 6,
    endWave: 10,
    worldHalfW: 1440,
    worldHalfH: 1440,
    portalX: 0,
    portalY: -1040,
    bgColor: '#0c0f18',
    tileColors: ['#151a28', '#111623', '#191f30'],
    roadColor: '#272c3d',
    accentGlow: '#38bdf8',
  },
  3: {
    stage: 3,
    theme: 'sanctum',
    name: '심연의 고룡 성소',
    subtitle: '붉은 달 아래 잠든 고룡의 대성당',
    startWave: 11,
    endWave: 15,
    worldHalfW: 1420,
    worldHalfH: 1420,
    portalX: 0,
    portalY: -1020,
    bgColor: '#120a10',
    tileColors: ['#1c1118', '#160d13', '#22141d'],
    roadColor: '#2e1a22',
    accentGlow: '#f43f5e',
  },
};

export function createDungeonWorld(stage: 1 | 2 | 3): DungeonWorld {
  const config = STAGE_CONFIGS[stage];
  const structures: WorldStructure[] = [];
  let id = 1;

  const add = (
    kind: StructureKind,
    x: number,
    y: number,
    w: number,
    h: number,
    circular = false,
    roofColor?: string,
    variant = 0,
  ) => {
    structures.push({ id: id++, kind, x, y, w, h, circular, roofColor, variant });
  };

  if (stage === 1) {
    // === STAGE 1: MEDIEVAL OLD VILLAGE ===
    // Village plaza landmark: Stone Well slightly off-center so player spawns cleanly at (0,0)
    add('well', 0, -190, 68, 68, true);

    // Northern Castle Gatehouse, Watchtowers & Painterly Rampart Walls leading to Stage 2
    add('tower', -210, -1080, 120, 120, true, undefined, 0);
    add('tower', 210, -1080, 120, 120, true, undefined, 1);
    add('tower', -870, -1085, 116, 116, true, undefined, 2);
    add('tower', 870, -1085, 116, 116, true, undefined, 3);
    add('castle_wall', -560, -1090, 560, 74, false, undefined, 0);
    add('castle_wall', 560, -1090, 560, 74, false, undefined, 1);
    add('castle_gate', 0, -1100, 260, 60, false);

    // Medieval Timber-Framed Cottages framing the village lanes & squares
    const houses: Array<[number, number, number, number, string]> = [
      [-470, -470, 195, 130, '#7c2d12'],
      [480, -470, 200, 132, '#1e3a5f'],
      [-510, 390, 205, 135, '#7f1d1d'],
      [500, 380, 190, 128, '#4c1d95'],
      [-920, -180, 185, 126, '#7c2d12'],
      [930, -160, 195, 132, '#1e3a5f'],
      [-890, 690, 200, 132, '#78350f'],
      [880, 720, 195, 130, '#7f1d1d'],
      [-260, 790, 185, 124, '#3b2f2f'],
      [310, 810, 185, 124, '#1e3a5f'],
      [-920, -760, 190, 128, '#7f1d1d'],
      [920, -750, 190, 128, '#78350f'],
    ];
    houses.forEach(([x, y, w, h, roof], idx) => add('house', x, y, w, h, false, roof, idx));

    // Market crates & barrels near cottages
    const crates: Array<[number, number]> = [
      [-310, -390],
      [320, -390],
      [-340, 310],
      [350, 310],
      [-740, -100],
      [750, -90],
    ];
    crates.forEach(([x, y], idx) => add('crates', x, y, 52, 42, false, undefined, idx));

    // Village street braziers / lanterns along roads
    const braziers: Array<[number, number]> = [
      [-150, -320],
      [150, -320],
      [-150, 240],
      [150, 240],
      [-260, -110],
      [260, -110],
      [-160, -820],
      [160, -820],
      [-680, 160],
      [680, 160],
    ];
    braziers.forEach(([x, y]) => add('brazier', x, y, 32, 32, true));

    // Gnarled ancient village oak trees along outskirts & courtyards
    const trees: Array<[number, number]> = [
      [-730, -470],
      [740, -470],
      [-750, 420],
      [740, 430],
      [-1150, -460],
      [1150, -460],
      [-1140, 220],
      [1160, 200],
      [-590, 960],
      [620, 950],
      [0, 1020],
      [-360, -760],
      [370, -760],
      [-1160, 920],
      [1160, 910],
    ];
    trees.forEach(([x, y], idx) => add('tree', x, y, 76, 76, true, undefined, idx));

    // Scenic mossy stone ruin arches framing the old village lanes
    const ruins: Array<[number, number]> = [
      [-260, -560],
      [260, -560],
      [-270, 520],
      [270, 520],
    ];
    ruins.forEach(([x, y], idx) => add('ruin_arch', x, y, 92, 62, false, undefined, idx));
  } else if (stage === 2) {
    // === STAGE 2: SHADOW CASTLE COURTYARD ===
    // Grand northern inner castle gate leading to Stage 3
    add('tower', -230, -1150, 134, 134, true);
    add('tower', 230, -1150, 134, 134, true);
    add('castle_wall', -600, -1160, 600, 82, false);
    add('castle_wall', 600, -1160, 600, 82, false);
    add('castle_gate', 0, -1170, 280, 64, false);

    // Inner courtyard bastion towers & broken rampart walls creating tactical lanes
    const towers: Array<[number, number]> = [
      [-430, -420],
      [430, -420],
      [-430, 420],
      [430, 420],
      [-940, -680],
      [940, -680],
      [-940, 680],
      [940, 680],
      [0, 880],
    ];
    towers.forEach(([x, y]) => add('tower', x, y, 108, 108, true));

    // Castle rampart wall segments (wide gaps for kiting & dashing through)
    const walls: Array<[number, number, number, number]> = [
      [-800, -200, 220, 62],
      [800, -200, 220, 62],
      [-800, 260, 220, 62],
      [800, 260, 220, 62],
      [-280, 740, 210, 58],
      [280, 740, 210, 58],
      [-580, -780, 210, 58],
      [580, -780, 210, 58],
    ];
    walls.forEach(([x, y, w, h]) => add('castle_wall', x, y, w, h, false));

    // Blue-flamed castle braziers
    const braziers: Array<[number, number]> = [
      [-180, -220],
      [180, -220],
      [-180, 220],
      [180, 220],
      [-180, -860],
      [180, -860],
      [-650, 30],
      [650, 30],
    ];
    braziers.forEach(([x, y]) => add('brazier', x, y, 34, 34, true, '#38bdf8'));

    // Barracks / Supply crates
    add('crates', -290, -350, 56, 44, false);
    add('crates', 290, 350, 56, 44, false);
  } else {
    // === STAGE 3: ABYSSAL DRAGON SANCTUM ===
    // Grand cathedral altar pillars & crimson rune obelisks
    add('tower', -240, -1120, 140, 140, true);
    add('tower', 240, -1120, 140, 140, true);
    add('castle_wall', -620, -1130, 620, 84, false);
    add('castle_wall', 620, -1130, 620, 84, false);
    add('castle_gate', 0, -1140, 290, 66, false);

    // Cathedral colonnade pillars
    const obelisks: Array<[number, number]> = [
      [-360, -580],
      [360, -580],
      [-360, -190],
      [360, -190],
      [-360, 220],
      [360, 220],
      [-360, 620],
      [360, 620],
      [-840, -420],
      [840, -420],
      [-840, 120],
      [840, 120],
      [-840, 640],
      [840, 640],
    ];
    obelisks.forEach(([x, y], idx) => add('obelisk', x, y, 74, 74, true, undefined, idx));

    // Crimson sanctum braziers
    const braziers: Array<[number, number]> = [
      [-210, -380],
      [210, -380],
      [-210, 380],
      [210, 380],
      [-210, -860],
      [210, -860],
    ];
    braziers.forEach(([x, y]) => add('brazier', x, y, 36, 36, true, '#f43f5e'));
  }

  return { config, structures };
}

/**
 * Push a circle entity smoothly outside all solid structures and world boundary walls.
 */
export function resolveWorldCollision(
  world: DungeonWorld,
  x: number,
  y: number,
  entityRadius: number,
): { x: number; y: number } {
  const { worldHalfW, worldHalfH } = world.config;
  const margin = entityRadius + 24;
  let nx = Math.max(-worldHalfW + margin, Math.min(worldHalfW - margin, x));
  let ny = Math.max(-worldHalfH + margin, Math.min(worldHalfH - margin, y));

  for (const s of world.structures) {
    if (s.circular) {
      const sr = s.w * 0.5;
      const dx = nx - s.x;
      const dy = ny - s.y;
      const dist = Math.hypot(dx, dy);
      const minDist = sr + entityRadius;
      if (dist < minDist) {
        if (dist > 0.001) {
          nx = s.x + (dx / dist) * minDist;
          ny = s.y + (dy / dist) * minDist;
        } else {
          ny = s.y + minDist;
        }
      }
    } else {
      const halfW = s.w * 0.5;
      const halfH = s.h * 0.5;
      const closestX = Math.max(s.x - halfW, Math.min(s.x + halfW, nx));
      const closestY = Math.max(s.y - halfH, Math.min(s.y + halfH, ny));
      const dx = nx - closestX;
      const dy = ny - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < entityRadius * entityRadius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          const push = entityRadius - dist;
          nx += (dx / dist) * push;
          ny += (dy / dist) * push;
        } else {
          // Center inside rect — push out along shallowest axis
          const penLeft = Math.abs(nx - (s.x - halfW));
          const penRight = Math.abs(s.x + halfW - nx);
          const penTop = Math.abs(ny - (s.y - halfH));
          const penBottom = Math.abs(s.y + halfH - ny);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) nx = s.x - halfW - entityRadius;
          else if (minPen === penRight) nx = s.x + halfW + entityRadius;
          else if (minPen === penTop) ny = s.y - halfH - entityRadius;
          else ny = s.y + halfH + entityRadius;
        }
      }
    }
  }

  return { x: nx, y: ny };
}

export function drawDungeonGround(
  ctx: CanvasRenderingContext2D,
  world: DungeonWorld,
  camCenterX: number,
  camCenterY: number,
  viewW: number,
  viewH: number,
  animTime: number,
): void {
  const { config } = world;
  const tile = 76;
  const startX = Math.floor((camCenterX - viewW / 2) / tile) * tile - tile;
  const endX = camCenterX + viewW / 2 + tile;
  const startY = Math.floor((camCenterY - viewH / 2) / tile) * tile - tile;
  const endY = camCenterY + viewH / 2 + tile;

  const groundImg = spriteBank.getGroundTile(config.theme);
  if (groundImg) {
    // Tile seamless hand-painted ground texture across the visible arena bounds
    const texSize = 360;
    const minX = Math.max(-config.worldHalfW, Math.floor((camCenterX - viewW / 2) / texSize) * texSize - texSize);
    const maxX = Math.min(config.worldHalfW, camCenterX + viewW / 2 + texSize);
    const minY = Math.max(-config.worldHalfH, Math.floor((camCenterY - viewH / 2) / texSize) * texSize - texSize);
    const maxY = Math.min(config.worldHalfH, camCenterY + viewH / 2 + texSize);

    ctx.save();
    ctx.beginPath();
    ctx.rect(-config.worldHalfW, -config.worldHalfH, config.worldHalfW * 2, config.worldHalfH * 2);
    ctx.clip();
    for (let x = minX; x < maxX; x += texSize) {
      for (let y = minY; y < maxY; y += texSize) {
        ctx.drawImage(groundImg, x, y, texSize + 1, texSize + 1);
      }
    }
    // Moody twilight dark-fantasy wash so heroes, enemies, and spell effects pop crisply
    ctx.fillStyle =
      config.theme === 'village'
        ? 'rgba(9, 14, 15, 0.44)'
        : config.theme === 'castle'
          ? 'rgba(8, 12, 22, 0.42)'
          : 'rgba(14, 7, 13, 0.34)';
    ctx.fillRect(-config.worldHalfW, -config.worldHalfH, config.worldHalfW * 2, config.worldHalfH * 2);
    ctx.restore();
  } else {
    // Procedural fallback while texture finishes loading
    for (let x = startX; x <= endX; x += tile) {
      for (let y = startY; y <= endY; y += tile) {
        if (
          x + tile < -config.worldHalfW ||
          x > config.worldHalfW ||
          y + tile < -config.worldHalfH ||
          y > config.worldHalfH
        ) {
          continue;
        }
        const hash = Math.abs((x * 17 + y * 31) % 17);
        ctx.fillStyle = hash < 4 ? config.tileColors[0] : hash < 11 ? config.tileColors[1] : config.tileColors[2];
        ctx.fillRect(x, y, tile, tile);

        if (config.theme === 'village') {
          if (hash === 2 || hash === 9) {
            ctx.fillStyle = 'rgba(74, 222, 128, 0.08)';
            ctx.fillRect(x + 16, y + 22, 6, 3);
            ctx.fillRect(x + 20, y + 18, 4, 4);
          }
        } else {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, tile, tile);
        }
      }
    }
  }

  // Cobblestone Crossroads & Central Plaza (semi-transparent stone overlay blending over textured ground)
  ctx.save();
  ctx.fillStyle = groundImg
    ? config.theme === 'sanctum'
      ? 'rgba(40, 18, 28, 0.56)'
      : config.theme === 'castle'
        ? 'rgba(30, 38, 56, 0.48)'
        : 'rgba(36, 34, 34, 0.52)'
    : config.roadColor;
  // North-South grand avenue (from south up to castle gate/portal)
  ctx.fillRect(-92, -config.worldHalfH + 140, 184, config.worldHalfH * 2 - 220);
  // East-West village/courtyard road
  ctx.fillRect(-config.worldHalfW + 140, -82, config.worldHalfW * 2 - 280, 164);

  // Central Plaza circle
  ctx.beginPath();
  ctx.arc(0, 0, 220, 0, Math.PI * 2);
  ctx.fill();

  // Cobblestone road border trim
  ctx.strokeStyle =
    config.theme === 'sanctum'
      ? 'rgba(244, 63, 94, 0.25)'
      : config.theme === 'castle'
        ? 'rgba(148, 163, 184, 0.22)'
        : 'rgba(180, 155, 115, 0.2)';
  ctx.lineWidth = 4;
  ctx.strokeRect(-92, -config.worldHalfH + 140, 184, config.worldHalfH * 2 - 220);
  ctx.strokeRect(-config.worldHalfW + 140, -82, config.worldHalfW * 2 - 280, 164);

  // Cobblestone paving stone pattern along roads (only visible area)
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  const stoneStep = 44;
  for (let sy = Math.max(-config.worldHalfH + 160, startY); sy < Math.min(config.worldHalfH - 100, endY); sy += stoneStep) {
    ctx.fillRect(-74, sy, 32, 16);
    ctx.fillRect(-28, sy + 18, 36, 16);
    ctx.fillRect(24, sy + 4, 34, 16);
  }
  for (let sx = Math.max(-config.worldHalfW + 160, startX); sx < Math.min(config.worldHalfW - 160, endX); sx += stoneStep) {
    ctx.fillRect(sx, -64, 24, 16);
    ctx.fillRect(sx + 14, -22, 24, 16);
    ctx.fillRect(sx + 4, 26, 26, 16);
  }

  // Plaza arcane emblem / crest
  ctx.strokeStyle = `${config.accentGlow}2e`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 164, animTime * 0.16, animTime * 0.16 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer fortress perimeter wall border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 24;
  ctx.strokeRect(
    -config.worldHalfW + 12,
    -config.worldHalfH + 12,
    config.worldHalfW * 2 - 24,
    config.worldHalfH * 2 - 24,
  );
  ctx.strokeStyle = `${config.accentGlow}55`;
  ctx.lineWidth = 3;
  ctx.strokeRect(
    -config.worldHalfW + 24,
    -config.worldHalfH + 24,
    config.worldHalfW * 2 - 48,
    config.worldHalfH * 2 - 48,
  );
  ctx.restore();
}

export function drawDungeonStructures(
  ctx: CanvasRenderingContext2D,
  world: DungeonWorld,
  camCenterX: number,
  camCenterY: number,
  viewW: number,
  viewH: number,
  animTime: number,
): void {
  const cullMargin = 320;
  const visible = world.structures
    .filter(
      (s) =>
        Math.abs(s.x - camCenterX) < viewW / 2 + s.w / 2 + cullMargin &&
        Math.abs(s.y - camCenterY) < viewH / 2 + s.h / 2 + cullMargin,
    )
    .sort((a, b) => a.y - b.y);

  for (const s of visible) {
    switch (s.kind) {
      case 'house':
        drawMedievalHouse(ctx, s, animTime);
        break;
      case 'castle_wall':
        drawCastleWall(ctx, s, world.config.theme);
        break;
      case 'tower':
        drawWatchTower(ctx, s, world.config.theme, animTime);
        break;
      case 'castle_gate':
        drawCastleGate(ctx, s, world.config.theme);
        break;
      case 'ruin_arch':
        drawRuinArch(ctx, s);
        break;
      case 'well':
        drawVillageWell(ctx, s);
        break;
      case 'tree':
        drawFantasyTree(ctx, s, animTime);
        break;
      case 'brazier':
        drawBrazier(ctx, s, animTime);
        break;
      case 'crates':
        drawCrates(ctx, s);
        break;
      case 'obelisk':
        drawObelisk(ctx, s, animTime);
        break;
    }
  }
}

function drawGroundedProp(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  footY: number,
  drawW: number,
  drawH: number,
  flipX = false,
  swayRad = 0,
): void {
  ctx.save();
  ctx.translate(cx, footY);
  if (swayRad !== 0) ctx.rotate(swayRad);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
  ctx.restore();
}

const VILLAGE_HOUSE_PROPS: PropSpriteKey[] = [
  'prop_house_smithy',
  'prop_house_tavern',
  'prop_house_barn',
  'prop_house_red',
  'prop_house_blue',
];

const VILLAGE_TREE_PROPS: PropSpriteKey[] = [
  'prop_tree',
  'prop_tree_autumn',
  'prop_tree_deep',
];

function drawMedievalHouse(ctx: CanvasRenderingContext2D, s: WorldStructure, animTime: number): void {
  const variant = s.variant ?? 0;
  const propKey = VILLAGE_HOUSE_PROPS[variant % VILLAGE_HOUSE_PROPS.length];
  const img = spriteBank.getProp(propKey);

  if (img) {
    const drawW = Math.max(s.w * 1.42, 260);
    const drawH = drawW;
    const footY = s.y + s.h * 0.56;

    // Grounded ambient shadow under cottage footprint
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + s.h * 0.28, s.w * 0.58, s.h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm window / forge hearth glow
    const isSmithy = propKey === 'prop_house_smithy';
    const flicker = (isSmithy ? 0.28 : 0.2) + Math.sin(animTime * 4.5 + s.id) * 0.05;
    const hearth = ctx.createRadialGradient(s.x, s.y + 8, 10, s.x, s.y + 8, s.w * 0.76);
    hearth.addColorStop(0, isSmithy ? `rgba(251, 146, 60, ${flicker})` : `rgba(251, 191, 36, ${flicker})`);
    hearth.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = hearth;
    ctx.beginPath();
    ctx.arc(s.x, s.y + 8, s.w * 0.76, 0, Math.PI * 2);
    ctx.fill();

    const flipX = Math.floor(variant / VILLAGE_HOUSE_PROPS.length) % 2 === 1;
    drawGroundedProp(ctx, img, s.x, footY, drawW, drawH, flipX);

    // Gentle chimney smoke puffs rising above cottages & smithy (skip thatched barn)
    if (propKey !== 'prop_house_barn') {
      const chX = s.x + (flipX ? 28 : -28);
      const chY = footY - drawH * 0.76;
      for (let p = 0; p < 3; p++) {
        const phase = (animTime * 0.45 + s.id * 0.37 + p * 0.33) % 1;
        const sx = chX + Math.sin(phase * 4 + s.id) * 10 + phase * 16;
        const sy = chY - phase * 42;
        ctx.fillStyle = `rgba(203, 213, 225, ${(1 - phase) * 0.22})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 5 + phase * 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  // Procedural fallback while sprite loads
  const x = s.x - s.w / 2;
  const y = s.y - s.h / 2;
  const roofH = s.h * 0.68;

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x + 10, y + 14, s.w + 4, s.h + 4);

  ctx.fillStyle = '#3c3631';
  ctx.fillRect(x, y + s.h * 0.42, s.w, s.h * 0.58);
  ctx.strokeStyle = '#1f1a17';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y + s.h * 0.42, s.w, s.h * 0.58);

  const roofColor = s.roofColor ?? '#7c2d12';
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + roofH);
  ctx.lineTo(x + 14, y - 16);
  ctx.lineTo(x + s.w - 14, y - 16);
  ctx.lineTo(x + s.w + 10, y + roofH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawCastleWall(ctx: CanvasRenderingContext2D, s: WorldStructure, theme: DungeonTheme): void {
  if (theme === 'village') {
    const intact = spriteBank.getProp('prop_wall_intact');
    const ruined = spriteBank.getProp('prop_wall_ruined');
    if (intact && ruined) {
      const segCount = Math.max(1, Math.round(s.w / 195));
      const segStep = s.w / segCount;
      const drawSize = Math.max(215, segStep * 1.24);
      const footY = s.y + s.h * 0.85;
      const flipX = s.x < 0;

      // Grounded rampart drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + s.h * 0.42, s.w * 0.52, s.h * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < segCount; i++) {
        const segX = s.x - s.w / 2 + segStep * (i + 0.5);
        const useRuined = (i + (s.variant ?? 0)) % 2 === 1;
        const img = useRuined ? ruined : intact;
        drawGroundedProp(ctx, img, segX, footY, drawSize, drawSize, flipX);

        // Subtle warm wall-torch glow on intact segments
        if (!useRuined) {
          const glow = ctx.createRadialGradient(segX, s.y - 12, 4, segX, s.y - 12, 64);
          glow.addColorStop(0, 'rgba(251, 160, 48, 0.28)');
          glow.addColorStop(1, 'rgba(251, 160, 48, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(segX, s.y - 12, 64, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }
  }

  const x = s.x - s.w / 2;
  const y = s.y - s.h / 2;

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x + 8, y + 10, s.w, s.h);

  // Main masonry wall
  ctx.fillStyle = theme === 'sanctum' ? '#2c1e2a' : theme === 'village' ? '#4a4e49' : '#2d3748';
  ctx.fillRect(x, y, s.w, s.h);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, s.w, s.h);

  // Upper battlement parapet & merlons
  ctx.fillStyle = theme === 'sanctum' ? '#3f293b' : theme === 'village' ? '#63685f' : '#475569';
  ctx.fillRect(x, y - 10, s.w, 20);
  const merlonStep = 34;
  for (let mx = x + 6; mx < x + s.w - 18; mx += merlonStep) {
    ctx.fillStyle = theme === 'sanctum' ? '#52344c' : theme === 'village' ? '#7a8074' : '#64748b';
    ctx.fillRect(mx, y - 18, 20, 14);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, y - 18, 20, 14);
  }
}

function drawWatchTower(
  ctx: CanvasRenderingContext2D,
  s: WorldStructure,
  theme: DungeonTheme,
  animTime: number,
): void {
  const img =
    theme === 'village'
      ? spriteBank.getProp('prop_watchtower') ?? spriteBank.getProp('prop_tower')
      : spriteBank.getProp('prop_tower');
  const r = s.w / 2;

  if (img) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(s.x + 4, s.y + r * 0.65, r * 1.12, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawSize = s.w * 2.02;
    const flipX = (s.variant ?? 0) % 2 === 1;
    drawGroundedProp(ctx, img, s.x, s.y + r * 0.92, drawSize, drawSize, flipX);
    return;
  }

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(s.x + 10, s.y + 14, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme === 'sanctum' ? '#2f1d2c' : '#334155';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const wave = Math.sin(animTime * 5 + s.x) * 4;
  ctx.fillStyle = theme === 'sanctum' ? '#e11d48' : theme === 'castle' ? '#2563eb' : '#d97706';
  ctx.beginPath();
  ctx.moveTo(s.x + 1, s.y - 40);
  ctx.lineTo(s.x + 26, s.y - 34 + wave);
  ctx.lineTo(s.x + 20, s.y - 24 + wave * 0.6);
  ctx.lineTo(s.x + 1, s.y - 22);
  ctx.closePath();
  ctx.fill();
}

function drawCastleGate(ctx: CanvasRenderingContext2D, s: WorldStructure, theme: DungeonTheme): void {
  const img = spriteBank.getProp('prop_castle_gate');
  if (img) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + s.h * 0.45, s.w * 0.68, s.h * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawW = s.w * 1.45;
    const drawH = drawW;
    drawGroundedProp(ctx, img, s.x, s.y + s.h * 0.88, drawW, drawH);
    return;
  }

  const x = s.x - s.w / 2;
  const y = s.y - s.h / 2;
  ctx.fillStyle = theme === 'sanctum' ? '#251320' : '#1e293b';
  ctx.fillRect(x, y - 22, s.w, s.h + 22);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y - 22, s.w, s.h + 22);
}

function drawRuinArch(ctx: CanvasRenderingContext2D, s: WorldStructure): void {
  const img = spriteBank.getProp('prop_ruin_arch');
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + s.h * 0.32, s.w * 0.68, s.h * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  if (img) {
    const drawSize = 164;
    const flipX = (s.variant ?? 0) % 2 === 1;
    drawGroundedProp(ctx, img, s.x, s.y + s.h * 0.68, drawSize, drawSize, flipX);
    return;
  }

  ctx.fillStyle = '#57534e';
  ctx.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
}

function drawVillageWell(ctx: CanvasRenderingContext2D, s: WorldStructure): void {
  const img = spriteBank.getProp('prop_well');
  const r = s.w / 2;

  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath();
  ctx.ellipse(s.x + 4, s.y + r * 0.62, r * 1.15, r * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  if (img) {
    const drawSize = s.w * 2.05;
    drawGroundedProp(ctx, img, s.x, s.y + r * 0.92, drawSize, drawSize);
    return;
  }

  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawFantasyTree(ctx: CanvasRenderingContext2D, s: WorldStructure, animTime: number): void {
  const variant = s.variant ?? 0;
  const treeKey = VILLAGE_TREE_PROPS[variant % VILLAGE_TREE_PROPS.length];
  const img = spriteBank.getProp(treeKey) ?? spriteBank.getProp('prop_tree');
  const r = s.w / 2;

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(s.x + 6, s.y + r * 0.46, r * 1.35, r * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  if (img) {
    // Gentle breeze sway anchored at tree roots
    const swayRad = Math.sin(animTime * 1.7 + s.id * 1.3) * 0.022;
    const scaleVar = 1 + (variant % 3) * 0.1;
    const drawSize = s.w * 2.35 * scaleVar;
    const flipX = variant % 2 === 1;
    drawGroundedProp(ctx, img, s.x, s.y + r * 0.68, drawSize, drawSize, flipX, swayRad);
    return;
  }

  const sway = Math.sin(animTime * 2 + s.id) * 2.5;
  ctx.fillStyle = '#3f2718';
  ctx.fillRect(s.x - 9, s.y - 4, 18, 22);
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.arc(s.x + sway, s.y - 20, r * 0.74, 0, Math.PI * 2);
  ctx.fill();
}

function drawBrazier(ctx: CanvasRenderingContext2D, s: WorldStructure, animTime: number): void {
  const img = spriteBank.getProp('prop_brazier');
  const flameColor = s.roofColor ?? '#fb923c';

  // Warm ambient ground light halo
  const glow = ctx.createRadialGradient(s.x, s.y - 8, 4, s.x, s.y - 8, 92);
  glow.addColorStop(0, `${flameColor}52`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 8, 92, 0, Math.PI * 2);
  ctx.fill();

  if (img) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(s.x + 2, s.y + s.w * 0.42, s.w * 0.68, s.w * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawSize = s.w * 2.65;
    const footY = s.y + s.w * 0.56;
    drawGroundedProp(ctx, img, s.x, footY, drawSize, drawSize);

    // Live animated fire flame flickering in the iron bowl
    const flameY = footY - drawSize * 0.64;
    const flicker = 7 + Math.sin(animTime * 13 + s.x) * 2.2;
    ctx.fillStyle = flameColor;
    ctx.beginPath();
    ctx.arc(s.x, flameY, flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(s.x, flameY - 1, flicker * 0.48, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.w / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const flicker = 6.5 + Math.sin(animTime * 12 + s.x) * 2;
  ctx.fillStyle = flameColor;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 2, flicker, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrates(ctx: CanvasRenderingContext2D, s: WorldStructure): void {
  const img = spriteBank.getProp('prop_crates');
  if (img) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + s.h * 0.34, s.w * 0.72, s.h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawSize = Math.max(s.w, s.h) * 1.95;
    const flipX = (s.variant ?? 0) % 2 === 1;
    drawGroundedProp(ctx, img, s.x, s.y + s.h * 0.66, drawSize, drawSize, flipX);
    return;
  }

  const x = s.x - s.w / 2;
  const y = s.y - s.h / 2;
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#291a10';
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, s.w * 0.56, s.h);
  ctx.strokeRect(x, y, s.w * 0.56, s.h);
}

function drawObelisk(ctx: CanvasRenderingContext2D, s: WorldStructure, animTime: number): void {
  const img = spriteBank.getProp('prop_obelisk');
  const r = s.w / 2;
  const pulse = 0.5 + Math.sin(animTime * 3.5 + s.id) * 0.25;

  const glow = ctx.createRadialGradient(s.x, s.y - 12, 6, s.x, s.y - 12, r * 2.3);
  glow.addColorStop(0, `rgba(244, 63, 94, ${pulse * 0.38})`);
  glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 12, r * 2.3, 0, Math.PI * 2);
  ctx.fill();

  if (img) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(s.x + 3, s.y + r * 0.55, r * 1.05, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawSize = s.w * 2.15;
    drawGroundedProp(ctx, img, s.x, s.y + r * 0.85, drawSize, drawSize);
    return;
  }

  ctx.fillStyle = '#1f1624';
  ctx.strokeStyle = '#4c1d3d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = s.x + Math.cos(a) * r;
    const py = s.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
