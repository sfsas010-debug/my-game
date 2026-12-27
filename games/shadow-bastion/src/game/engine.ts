import { soundEngine } from './audio';
import { ALL_SKILL_IDS, BOSS_NAMES, HEROES, MAX_WAVES, SKILLS } from './constants';
import { spriteBank, type SpriteKey } from './sprites';
import type { HudSnapshot, Rarity, RunResult, SaveData, SkillChoice, SkillId } from './types';

type EnemyKind = 'slime' | 'goblin' | 'archer' | 'golem' | 'wraith' | 'boss';

interface Enemy {
  id: number;
  kind: EnemyKind;
  name?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  expValue: number;
  goldValue: number;
  hitFlash: number;
  slowTimer: number;
  attackCooldown: number;
  slamTimer: number;
  slamTelegraph: { x: number; y: number; radius: number; timer: number; maxTimer: number } | null;
  phaseOffset: number;
  color: string;
  accent: string;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  fromEnemy: boolean;
  kind: 'arcane' | 'fireball' | 'enemy_arrow' | 'boss_orb';
  pierce: number;
  hitIds: Set<number>;
  explosionRadius: number;
  life: number;
  color: string;
}

interface Pickup {
  x: number;
  y: number;
  kind: 'exp' | 'gold' | 'heal' | 'magnet' | 'smite';
  value: number;
  magnetized: boolean;
  bobOffset: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLevelUpChoices: (choices: SkillChoice[]) => void;
  onRunFinished: (result: RunResult) => void;
}

const ARENA_RADIUS = 960;
const WAVE_DURATION = 22; // seconds per wave

export class SurvivalGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private save: SaveData;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private running = false;
  private paused = false;
  private finished = false;
  private waitingForSkill = false;

  private width = 420;
  private height = 740;
  private dpr = 1;

  // Player state
  private px = 0;
  private py = 0;
  private pFacing = 0;
  private pFlipX = false;
  private pWalkTime = 0;
  private hp = 130;
  private maxHp = 130;
  private invulnTimer = 0;
  private exp = 0;
  private expToNext = 28;
  private level = 1;
  private skills: Partial<Record<SkillId, number>> = {};

  // Input & Controls
  private inputX = 0;
  private inputY = 0;
  private autoMode = false;
  private speedMultiplier: 1 | 2 = 1;
  private ultCharge = 0;

  // Wave & progression
  private wave = 1;
  private waveTimer = 0;
  private elapsedSeconds = 0;
  private spawnTimer = 0;
  private kills = 0;
  private goldEarned = 0;
  private bossSpawnedForWave = new Set<number>();

  // Weapon timers
  private arcaneTimer = 0;
  private fireballTimer = 0;
  private lightningTimer = 0;
  private frostTimer = 0;
  private orbitAngle = 0;
  private orbitHitMap = new Map<number, number>();

  // Entities
  private nextEnemyId = 1;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private lightningBolts: LightningBolt[] = [];
  private shockwaves: ShockwaveRing[] = [];

  // Visual juice
  private shakeTime = 0;
  private shakeIntensity = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private hudSyncTimer = 0;
  private animTime = 0;

  // Pillars inside arena for dark fantasy atmosphere
  private pillars: Array<{ x: number; y: number; radius: number }> = [];

  constructor(canvas: HTMLCanvasElement, save: SaveData, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = ctx;
    this.save = save;
    this.callbacks = callbacks;

    this.initRun();
  }

  private initRun(): void {
    spriteBank.preloadAll();
    const hero = HEROES[this.save.selectedHero];
    const hpBonus = this.save.upgrades.health * 25;
    this.maxHp = hero.baseHp + hpBonus;
    this.hp = this.maxHp;
    this.px = 0;
    this.py = 0;
    this.exp = 0;
    this.expToNext = 26;
    this.level = 1;
    this.wave = 1;
    this.waveTimer = 0;
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.goldEarned = 0;
    this.ultCharge = 35;
    this.skills = { [hero.startSkill]: 1 };
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];
    this.lightningBolts = [];
    this.shockwaves = [];
    this.bossSpawnedForWave.clear();
    this.finished = false;
    this.waitingForSkill = false;
    this.paused = false;

    // Decorative bastion brazier pillars arranged in an outer ring
    this.pillars = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      this.pillars.push({
        x: Math.cos(a) * 440,
        y: Math.sin(a) * 440,
        radius: 20,
      });
    }

    this.showBanner('WAVE 1 — 어둠의 군단이 깨어납니다', 2.6);
    // Spawn initial welcome pack so action starts immediately!
    for (let i = 0; i < 6; i++) {
      this.spawnEnemy('slime');
    }
    this.emitHud();
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(360, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      if (!this.paused && !this.waitingForSkill && !this.finished) {
        const scaledDt = rawDt * this.speedMultiplier;
        // Sub-step if 2x speed for collision accuracy
        const steps = this.speedMultiplier === 2 ? 2 : 1;
        const stepDt = scaledDt / steps;
        for (let s = 0; s < steps; s++) {
          this.update(stepDt);
        }
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setInputVector(x: number, y: number): void {
    const len = Math.hypot(x, y);
    if (len > 1) {
      this.inputX = x / len;
      this.inputY = y / len;
    } else {
      this.inputX = x;
      this.inputY = y;
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public toggleAutoMode(): void {
    this.autoMode = !this.autoMode;
    this.emitHud();
  }

  public toggleSpeed(): void {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.emitHud();
  }

  public triggerUltimate(): void {
    if (this.ultCharge < 100 || this.paused || this.waitingForSkill || this.finished) return;
    this.ultCharge = 0;
    soundEngine.playUltimate();
    this.addShake(0.45, 11);
    this.shockwaves.push({
      x: this.px,
      y: this.py,
      radius: 24,
      maxRadius: 340,
      life: 0.55,
      maxLife: 0.55,
      color: '#fbbf24',
      lineWidth: 9,
    });
    this.shockwaves.push({
      x: this.px,
      y: this.py,
      radius: 10,
      maxRadius: 270,
      life: 0.45,
      maxLife: 0.45,
      color: '#38bdf8',
      lineWidth: 5,
    });

    const ultDamage = this.getAttackPower() * 5.2;
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.px;
      const dy = enemy.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= 350) {
        this.damageEnemy(enemy, ultDamage, true, '#fde047');
        const push = enemy.kind === 'boss' ? 45 : 150;
        if (dist > 1) {
          enemy.x += (dx / dist) * push;
          enemy.y += (dy / dist) * push;
        }
      }
    }

    // Clear enemy projectiles nearby
    this.projectiles = this.projectiles.filter((p) => !p.fromEnemy || Math.hypot(p.x - this.px, p.y - this.py) > 360);
    // Heal 15% HP
    const heal = Math.round(this.maxHp * 0.15);
    this.hp = Math.min(this.maxHp, this.hp + heal);
    this.spawnFloatingText(this.px, this.py - 28, `성광 심판! +${heal}`, '#fde047', 1.25);

    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const spd = 120 + Math.random() * 240;
      this.particles.push({
        x: this.px,
        y: this.py,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 4,
        life: 0.55,
        maxLife: 0.55,
        color: i % 2 === 0 ? '#fde047' : '#38bdf8',
      });
    }
    this.emitHud();
  }

  public applySkillChoice(skillId: SkillId): void {
    const current = this.skills[skillId] ?? 0;
    const def = SKILLS[skillId];
    const next = Math.min(def.maxLevel, current + 1);
    this.skills[skillId] = next;

    if (skillId === 'vitality') {
      const bonus = Math.round(this.maxHp * 0.25);
      this.maxHp += bonus;
      const heal = Math.round(this.maxHp * 0.35);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.spawnFloatingText(this.px, this.py - 26, `+${heal} HP`, '#4ade80', 1.15);
    }

    soundEngine.playClick();
    this.waitingForSkill = false;
    this.emitHud();
  }

  private getAttackPower(): number {
    const hero = HEROES[this.save.selectedHero];
    const permMult = 1 + this.save.upgrades.attack * 0.12;
    const berserkMult = 1 + (this.skills.berserk ?? 0) * 0.22;
    const levelMult = 1 + (this.level - 1) * 0.05;
    return hero.baseAttack * permMult * berserkMult * levelMult;
  }

  private getAttackSpeedMult(): number {
    return 1 + this.save.upgrades.speed * 0.06 + (this.skills.haste ?? 0) * 0.16;
  }

  private getMoveSpeed(): number {
    const hero = HEROES[this.save.selectedHero];
    return hero.baseSpeed * (1 + this.save.upgrades.speed * 0.03 + (this.skills.haste ?? 0) * 0.07);
  }

  private getCritChance(): number {
    const hero = HEROES[this.save.selectedHero];
    return Math.min(0.85, hero.baseCrit + this.save.upgrades.crit * 0.03 + (this.skills.crit ?? 0) * 0.09);
  }

  private getCritMultiplier(): number {
    return 1.75 + (this.skills.crit ?? 0) * 0.25;
  }

  private getPickupRadius(): number {
    return 86 * (1 + (this.skills.magnet ?? 0) * 0.42);
  }

  private getExpMultiplier(): number {
    return 1 + (this.skills.magnet ?? 0) * 0.14;
  }

  private getGoldMultiplier(): number {
    return 1 + this.save.upgrades.greed * 0.15;
  }

  private rollDamage(base: number): { amount: number; isCrit: boolean } {
    const isCrit = Math.random() < this.getCritChance();
    const variance = 0.92 + Math.random() * 0.16;
    const amount = Math.round(base * variance * (isCrit ? this.getCritMultiplier() : 1));
    return { amount: Math.max(1, amount), isCrit };
  }

  private showBanner(text: string, duration = 2.4): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private addShake(duration: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private update(dt: number): void {
    this.animTime += dt;
    this.elapsedSeconds += dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // 1. Player movement (manual input overrides auto-pilot)
    let moveX = this.inputX;
    let moveY = this.inputY;
    if (Math.hypot(moveX, moveY) < 0.05 && this.autoMode) {
      const ai = this.computeAutoMoveVector();
      moveX = ai.x;
      moveY = ai.y;
      if (this.ultCharge >= 100 && this.enemies.length >= 6) {
        this.triggerUltimate();
      }
    }

    const moveSpeed = this.getMoveSpeed();
    if (Math.hypot(moveX, moveY) > 0.02) {
      this.px += moveX * moveSpeed * dt;
      this.py += moveY * moveSpeed * dt;
      this.pFacing = Math.atan2(moveY, moveX);
      if (Math.abs(moveX) > 0.08) {
        this.pFlipX = moveX < 0;
      }
      this.pWalkTime += dt * 11;
    } else {
      this.pWalkTime = 0;
    }

    // Clamp inside bastion arena circle
    const distFromCenter = Math.hypot(this.px, this.py);
    const maxPlayerDist = ARENA_RADIUS - 28;
    if (distFromCenter > maxPlayerDist) {
      this.px = (this.px / distFromCenter) * maxPlayerDist;
      this.py = (this.py / distFromCenter) * maxPlayerDist;
    }

    // Push player softly around decorative pillars
    for (const pillar of this.pillars) {
      const dx = this.px - pillar.x;
      const dy = this.py - pillar.y;
      const d = Math.hypot(dx, dy);
      const minD = pillar.radius + 18;
      if (d < minD && d > 0.01) {
        this.px = pillar.x + (dx / d) * minD;
        this.py = pillar.y + (dy / d) * minD;
      }
    }

    // 2. Wave progression & enemy spawning
    this.updateWaveAndSpawning(dt);

    // 3. Auto-attack weapons
    this.updateWeapons(dt);

    // 4. Update projectiles
    this.updateProjectiles(dt);

    // 5. Update enemies
    this.updateEnemies(dt);

    // 6. Update pickups
    this.updatePickups(dt);

    // 7. Update visual effects
    this.updateEffects(dt);

    // 8. Periodic HUD sync
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.09) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private computeAutoMoveVector(): { x: number; y: number } {
    let fx = 0;
    let fy = 0;

    // Repel from nearby enemies
    for (const enemy of this.enemies) {
      const dx = this.px - enemy.x;
      const dy = this.py - enemy.y;
      const dist = Math.hypot(dx, dy);
      const dangerDist = enemy.kind === 'boss' ? 210 : 145;
      if (dist < dangerDist && dist > 0.1) {
        const weight = ((dangerDist - dist) / dangerDist) * (enemy.kind === 'boss' ? 2.6 : 1.5);
        fx += (dx / dist) * weight;
        fy += (dy / dist) * weight;
      }
      if (enemy.slamTelegraph) {
        const sdx = this.px - enemy.slamTelegraph.x;
        const sdy = this.py - enemy.slamTelegraph.y;
        const sd = Math.hypot(sdx, sdy);
        if (sd < enemy.slamTelegraph.radius + 40 && sd > 0.1) {
          fx += (sdx / sd) * 3.5;
          fy += (sdy / sd) * 3.5;
        }
      }
    }

    // Dodge enemy projectiles
    for (const p of this.projectiles) {
      if (!p.fromEnemy) continue;
      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 110 && dist > 0.1) {
        fx += (dx / dist) * 2.2;
        fy += (dy / dist) * 2.2;
      }
    }

    // Attract gently to nearest pickup if safe
    let bestPickup: Pickup | null = null;
    let bestDist = 340;
    for (const pk of this.pickups) {
      const d = Math.hypot(pk.x - this.px, pk.y - this.py);
      const priorityBias = pk.kind === 'heal' || pk.kind === 'magnet' || pk.kind === 'smite' ? 0.55 : 1;
      if (d * priorityBias < bestDist) {
        bestDist = d * priorityBias;
        bestPickup = pk;
      }
    }
    if (bestPickup) {
      const dx = bestPickup.x - this.px;
      const dy = bestPickup.y - this.py;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        fx += (dx / d) * 0.9;
        fy += (dy / d) * 0.9;
      }
    }

    // Pull gently toward center if near outer wall
    const centerDist = Math.hypot(this.px, this.py);
    if (centerDist > ARENA_RADIUS * 0.65) {
      fx -= (this.px / centerDist) * 1.4;
      fy -= (this.py / centerDist) * 1.4;
    }

    const mag = Math.hypot(fx, fy);
    if (mag < 0.08) return { x: 0, y: 0 };
    return { x: fx / mag, y: fy / mag };
  }

  private updateWaveAndSpawning(dt: number): void {
    const activeBoss = this.enemies.find((e) => e.kind === 'boss');
    const isBossWave = this.wave % 3 === 0;

    if (isBossWave && !this.bossSpawnedForWave.has(this.wave) && this.waveTimer >= 4) {
      this.bossSpawnedForWave.add(this.wave);
      this.spawnBoss(this.wave);
    }

    // Advance wave timer unless waiting to slay final boss on wave 15
    if (!(this.wave === MAX_WAVES && activeBoss)) {
      this.waveTimer += dt;
    }

    if (this.waveTimer >= WAVE_DURATION && !(isBossWave && activeBoss)) {
      if (this.wave >= MAX_WAVES) {
        if (!activeBoss) {
          this.finishRun(true);
          return;
        }
      } else {
        this.wave += 1;
        this.waveTimer = 0;
        const bonusGold = Math.round((12 + this.wave * 5) * this.getGoldMultiplier());
        this.goldEarned += bonusGold;
        this.showBanner(`WAVE ${this.wave} 시작! (+${bonusGold} G)`, 2.2);
        soundEngine.playPickup('gold');
      }
    }

    // Continuous monster spawning scaled by wave
    this.spawnTimer -= dt;
    const maxEnemies = Math.min(68, 16 + this.wave * 4);
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(0.24, 1.05 - this.wave * 0.055);
      this.spawnTimer = interval;
      const batch = this.wave >= 7 ? 3 : this.wave >= 3 ? 2 : 1;
      for (let i = 0; i < batch; i++) {
        this.spawnEnemy(this.pickEnemyKindForWave(this.wave));
      }
    }
  }

  private pickEnemyKindForWave(wave: number): EnemyKind {
    const r = Math.random();
    if (wave <= 1) return r < 0.8 ? 'slime' : 'goblin';
    if (wave === 2) return r < 0.5 ? 'slime' : r < 0.82 ? 'goblin' : 'archer';
    if (wave <= 4) {
      if (r < 0.35) return 'slime';
      if (r < 0.65) return 'goblin';
      if (r < 0.86) return 'archer';
      return 'golem';
    }
    if (r < 0.24) return 'slime';
    if (r < 0.48) return 'goblin';
    if (r < 0.68) return 'archer';
    if (r < 0.84) return 'golem';
    return 'wraith';
  }

  private spawnEnemy(kind: EnemyKind): void {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = Math.max(this.width, this.height) * 0.58 + 55;
    let sx = this.px + Math.cos(angle) * spawnDist;
    let sy = this.py + Math.sin(angle) * spawnDist;
    const dCenter = Math.hypot(sx, sy);
    if (dCenter > ARENA_RADIUS - 30) {
      sx = (sx / dCenter) * (ARENA_RADIUS - 30);
      sy = (sy / dCenter) * (ARENA_RADIUS - 30);
    }

    const scale = 1 + (this.wave - 1) * 0.24;
    let radius = 15;
    let hp = 32 * scale;
    let speed = 74 + this.wave * 2;
    let damage = 9 + this.wave * 1.4;
    let expValue = 7;
    let goldValue = 2;
    let color = '#8b5cf6';
    let accent = '#c4b5fd';

    if (kind === 'goblin') {
      radius = 13;
      hp = 24 * scale;
      speed = 114 + this.wave * 2.4;
      damage = 11 + this.wave * 1.5;
      expValue = 9;
      goldValue = 3;
      color = '#ef4444';
      accent = '#fca5a5';
    } else if (kind === 'archer') {
      radius = 14;
      hp = 30 * scale;
      speed = 76 + this.wave * 1.5;
      damage = 12 + this.wave * 1.6;
      expValue = 12;
      goldValue = 4;
      color = '#94a3b8';
      accent = '#f97316';
    } else if (kind === 'golem') {
      radius = 23;
      hp = 115 * scale;
      speed = 50 + this.wave * 1.2;
      damage = 18 + this.wave * 2.1;
      expValue = 24;
      goldValue = 8;
      color = '#475569';
      accent = '#f59e0b';
    } else if (kind === 'wraith') {
      radius = 15;
      hp = 48 * scale;
      speed = 122 + this.wave * 2.6;
      damage = 15 + this.wave * 1.9;
      expValue = 16;
      goldValue = 6;
      color = '#06b6d4';
      accent = '#67e8f9';
    }

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius,
      hp,
      maxHp: hp,
      speed,
      damage,
      expValue,
      goldValue,
      hitFlash: 0,
      slowTimer: 0,
      attackCooldown: 1.4 + Math.random(),
      slamTimer: 0,
      slamTelegraph: null,
      phaseOffset: Math.random() * Math.PI * 2,
      color,
      accent,
    });
  }

  private spawnBoss(wave: number): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 280;
    let sx = this.px + Math.cos(angle) * dist;
    let sy = this.py + Math.sin(angle) * dist;
    const dCenter = Math.hypot(sx, sy);
    if (dCenter > ARENA_RADIUS - 60) {
      sx = (sx / dCenter) * (ARENA_RADIUS - 60);
      sy = (sy / dCenter) * (ARENA_RADIUS - 60);
    }

    const name = BOSS_NAMES[wave] ?? `심연의 군주 Mk.${wave}`;
    const hp = 680 * Math.pow(1.36, wave / 3);
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: 'boss',
      name,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius: 38,
      hp,
      maxHp: hp,
      speed: 74 + wave * 1.8,
      damage: 24 + wave * 2.5,
      expValue: 130,
      goldValue: 45 + wave * 12,
      hitFlash: 0,
      slowTimer: 0,
      attackCooldown: 2.6,
      slamTimer: 4.5,
      slamTelegraph: null,
      phaseOffset: 0,
      color: '#be123c',
      accent: '#fbbf24',
    });

    soundEngine.playBossWarning();
    this.addShake(0.4, 8);
    this.showBanner(`⚠ 보스 출현: ${name}`, 3.0);
  }

  private findNearestEnemies(count: number, maxRange: number): Enemy[] {
    const scored = this.enemies
      .map((e) => ({ e, d: Math.hypot(e.x - this.px, e.y - this.py) }))
      .filter((item) => item.d <= maxRange)
      .sort((a, b) => a.d - b.d);
    return scored.slice(0, count).map((item) => item.e);
  }

  private updateWeapons(dt: number): void {
    const atk = this.getAttackPower();
    const atkSpd = this.getAttackSpeedMult();

    // 1. Arcane Bolt
    const arcaneLv = this.skills.arcane_bolt ?? 0;
    if (arcaneLv > 0) {
      this.arcaneTimer -= dt;
      if (this.arcaneTimer <= 0) {
        const targets = this.findNearestEnemies(1, 460);
        if (targets.length > 0) {
          const target = targets[0];
          const baseAngle = Math.atan2(target.y - this.py, target.x - this.px);
          const count = arcaneLv === 5 ? 5 : arcaneLv;
          const spread = count > 1 ? 0.14 : 0;
          const dmgBase = atk * (1 + (arcaneLv - 1) * 0.24 + (arcaneLv === 5 ? 0.35 : 0));

          for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * spread;
            const angle = baseAngle + offset;
            const rolled = this.rollDamage(dmgBase);
            const speed = 500;
            this.projectiles.push({
              x: this.px + Math.cos(angle) * 14,
              y: this.py + Math.sin(angle) * 14,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              radius: arcaneLv === 5 ? 7 : 5.5,
              damage: rolled.amount,
              isCrit: rolled.isCrit,
              fromEnemy: false,
              kind: 'arcane',
              pierce: arcaneLv >= 5 ? 3 : arcaneLv >= 3 ? 2 : 1,
              hitIds: new Set(),
              explosionRadius: 0,
              life: 1.35,
              color: arcaneLv === 5 ? '#fde047' : '#38bdf8',
            });
          }
          soundEngine.playShoot();
          this.arcaneTimer = Math.max(0.18, 0.56 / atkSpd);
        }
      }
    }

    // 2. Meteor Fireball
    const fireLv = this.skills.fireball ?? 0;
    if (fireLv > 0) {
      this.fireballTimer -= dt;
      if (this.fireballTimer <= 0) {
        const count = fireLv === 5 ? 2 : 1;
        const targets = this.findNearestEnemies(count, 480);
        if (targets.length > 0) {
          const dmgBase = atk * (1.75 + (fireLv - 1) * 0.42);
          const radius = 64 * (1 + (fireLv - 1) * 0.18);
          for (const target of targets) {
            const angle = Math.atan2(target.y - this.py, target.x - this.px);
            const rolled = this.rollDamage(dmgBase);
            const speed = 340;
            this.projectiles.push({
              x: this.px,
              y: this.py,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              radius: fireLv === 5 ? 11 : 9,
              damage: rolled.amount,
              isCrit: rolled.isCrit,
              fromEnemy: false,
              kind: 'fireball',
              pierce: 1,
              hitIds: new Set(),
              explosionRadius: radius,
              life: 1.7,
              color: '#fb923c',
            });
          }
          soundEngine.playShoot();
          this.fireballTimer = Math.max(0.55, (1.55 - fireLv * 0.12) / atkSpd);
        }
      }
    }

    // 3. Orbiting Blades
    const orbitLv = this.skills.orbit_blades ?? 0;
    if (orbitLv > 0) {
      const bladeCount = orbitLv === 5 ? 6 : orbitLv + 1;
      const orbitRadius = orbitLv === 5 ? 92 : 76 + orbitLv * 3;
      const rotSpeed = (2.6 + orbitLv * 0.42) * Math.min(1.6, atkSpd);
      this.orbitAngle += rotSpeed * dt;

      // Decay per-enemy cooldowns
      for (const [eid, cd] of this.orbitHitMap.entries()) {
        if (cd - dt <= 0) this.orbitHitMap.delete(eid);
        else this.orbitHitMap.set(eid, cd - dt);
      }

      const bladeDmg = atk * (0.85 + (orbitLv - 1) * 0.25);
      for (let i = 0; i < bladeCount; i++) {
        const a = this.orbitAngle + (i / bladeCount) * Math.PI * 2;
        const bx = this.px + Math.cos(a) * orbitRadius;
        const by = this.py + Math.sin(a) * orbitRadius;
        for (const enemy of this.enemies) {
          if (this.orbitHitMap.has(enemy.id)) continue;
          const d = Math.hypot(enemy.x - bx, enemy.y - by);
          if (d < enemy.radius + 16) {
            const rolled = this.rollDamage(bladeDmg);
            this.damageEnemy(enemy, rolled.amount, rolled.isCrit);
            this.orbitHitMap.set(enemy.id, 0.26);
            // Gentle knockback
            const kx = enemy.x - this.px;
            const ky = enemy.y - this.py;
            const kd = Math.hypot(kx, ky) || 1;
            const push = enemy.kind === 'boss' ? 4 : orbitLv === 5 ? 24 : 14;
            enemy.x += (kx / kd) * push;
            enemy.y += (ky / kd) * push;
          }
        }
      }
    }

    // 4. Chain Lightning
    const zapLv = this.skills.chain_lightning ?? 0;
    if (zapLv > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        const first = this.findNearestEnemies(1, 420)[0];
        if (first) {
          const bounces = zapLv === 5 ? 8 : 2 + zapLv;
          const visited = new Set<number>();
          const points: Array<{ x: number; y: number }> = [{ x: this.px, y: this.py }];
          let current: Enemy | null = first;
          const dmgBase = atk * (1.2 + (zapLv - 1) * 0.3);

          for (let step = 0; step < bounces && current; step++) {
            visited.add(current.id);
            points.push({ x: current.x, y: current.y });
            const rolled = this.rollDamage(dmgBase);
            this.damageEnemy(current, rolled.amount, rolled.isCrit, '#e879f9');

            // Find next nearest unvisited enemy
            let nextEnemy: Enemy | null = null;
            let bestD = 210;
            for (const cand of this.enemies) {
              if (visited.has(cand.id) || cand.hp <= 0) continue;
              const d = Math.hypot(cand.x - current.x, cand.y - current.y);
              if (d < bestD) {
                bestD = d;
                nextEnemy = cand;
              }
            }
            current = nextEnemy;
          }

          this.lightningBolts.push({
            points,
            life: 0.24,
            maxLife: 0.24,
            color: zapLv === 5 ? '#67e8f9' : '#c084fc',
          });
          soundEngine.playLightning();
          this.lightningTimer = Math.max(0.55, (1.7 - zapLv * 0.14) / atkSpd);
        }
      }
    }

    // 5. Frost Nova
    const frostLv = this.skills.frost_nova ?? 0;
    if (frostLv > 0) {
      this.frostTimer -= dt;
      if (this.frostTimer <= 0) {
        const maxRadius = 125 * (1 + (frostLv - 1) * 0.2);
        const dmgBase = atk * (1.05 + (frostLv - 1) * 0.28);
        const slowDuration = 2.0 + frostLv * 0.45;
        let hitAny = false;
        for (const enemy of this.enemies) {
          if (Math.hypot(enemy.x - this.px, enemy.y - this.py) <= maxRadius + enemy.radius) {
            const rolled = this.rollDamage(dmgBase);
            this.damageEnemy(enemy, rolled.amount, rolled.isCrit, '#67e8f9');
            enemy.slowTimer = Math.max(enemy.slowTimer, slowDuration);
            hitAny = true;
          }
        }
        if (hitAny || this.enemies.length > 0) {
          this.shockwaves.push({
            x: this.px,
            y: this.py,
            radius: 16,
            maxRadius,
            life: 0.42,
            maxLife: 0.42,
            color: '#67e8f9',
            lineWidth: frostLv === 5 ? 6 : 4,
          });
          if (frostLv === 5) {
            this.shockwaves.push({
              x: this.px,
              y: this.py,
              radius: 6,
              maxRadius: maxRadius * 0.72,
              life: 0.34,
              maxLife: 0.34,
              color: '#e0f2fe',
              lineWidth: 3,
            });
          }
          soundEngine.playFrost();
          this.frostTimer = Math.max(1.25, (3.2 - frostLv * 0.25) / Math.min(1.5, atkSpd));
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const alive: Projectile[] = [];
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) continue;

      if (p.fromEnemy) {
        if (Math.hypot(p.x - this.px, p.y - this.py) < p.radius + 14) {
          this.hurtPlayer(p.damage);
          continue;
        }
        alive.push(p);
        continue;
      }

      let consumed = false;
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || p.hitIds.has(enemy.id)) continue;
        if (Math.hypot(enemy.x - p.x, enemy.y - p.y) < enemy.radius + p.radius) {
          p.hitIds.add(enemy.id);
          if (p.kind === 'fireball') {
            this.explodeFireball(p.x, p.y, p.explosionRadius, p.damage, p.isCrit);
            consumed = true;
            break;
          } else {
            this.damageEnemy(enemy, p.damage, p.isCrit);
            p.pierce -= 1;
            if (p.pierce <= 0) {
              consumed = true;
              break;
            }
          }
        }
      }

      if (!consumed) alive.push(p);
    }
    this.projectiles = alive;
  }

  private explodeFireball(x: number, y: number, radius: number, damage: number, isCrit: boolean): void {
    soundEngine.playExplosion();
    this.addShake(0.16, 4.5);
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: radius,
      life: 0.32,
      maxLife: 0.32,
      color: '#fb923c',
      lineWidth: 5,
    });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3.5,
        life: 0.38,
        maxLife: 0.38,
        color: i % 2 === 0 ? '#fb923c' : '#fde047',
      });
    }
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      if (Math.hypot(enemy.x - x, enemy.y - y) <= radius + enemy.radius) {
        this.damageEnemy(enemy, damage, isCrit, '#fb923c');
      }
    }
  }

  private damageEnemy(enemy: Enemy, amount: number, isCrit: boolean, customColor?: string): void {
    enemy.hp -= amount;
    enemy.hitFlash = 0.11;
    soundEngine.playHit(isCrit);

    const color = isCrit ? '#fde047' : customColor ?? '#f8fafc';
    this.spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 16,
      enemy.y - enemy.radius - 4,
      isCrit ? `${amount}!` : `${amount}`,
      color,
      isCrit ? 1.2 : 0.92,
    );

    for (let i = 0; i < (isCrit ? 6 : 3); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 90;
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isCrit ? 3.2 : 2.2,
        life: 0.25,
        maxLife: 0.25,
        color: isCrit ? '#fde047' : enemy.accent,
      });
    }

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy);
    }
  }

  private onEnemyKilled(enemy: Enemy): void {
    this.kills += 1;
    this.ultCharge = Math.min(100, this.ultCharge + (enemy.kind === 'boss' ? 40 : 2.8));

    // Death burst particles
    const burst = enemy.kind === 'boss' ? 32 : 9;
    for (let i = 0; i < burst; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * (enemy.kind === 'boss' ? 230 : 120);
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: enemy.kind === 'boss' ? 5 : 3,
        life: enemy.kind === 'boss' ? 0.65 : 0.35,
        maxLife: enemy.kind === 'boss' ? 0.65 : 0.35,
        color: i % 2 === 0 ? enemy.color : enemy.accent,
      });
    }

    // Drop EXP gem
    this.pickups.push({
      x: enemy.x,
      y: enemy.y,
      kind: 'exp',
      value: enemy.expValue,
      magnetized: false,
      bobOffset: Math.random() * Math.PI * 2,
    });

    // Drop Gold coin
    if (enemy.kind === 'boss' || Math.random() < 0.45) {
      const coinCount = enemy.kind === 'boss' ? 6 : 1;
      for (let i = 0; i < coinCount; i++) {
        this.pickups.push({
          x: enemy.x + (Math.random() - 0.5) * 32,
          y: enemy.y + (Math.random() - 0.5) * 32,
          kind: 'gold',
          value: Math.max(1, Math.round((enemy.goldValue / coinCount) * this.getGoldMultiplier())),
          magnetized: false,
          bobOffset: Math.random() * Math.PI * 2,
        });
      }
    }

    // Special pickups
    if (enemy.kind === 'boss') {
      this.addShake(0.45, 10);
      this.showBanner(`보스 격파! 대량 보물 획득!`, 2.4);
      this.pickups.push({
        x: enemy.x + 18,
        y: enemy.y,
        kind: 'magnet',
        value: 1,
        magnetized: false,
        bobOffset: 0,
      });
      this.pickups.push({
        x: enemy.x - 18,
        y: enemy.y,
        kind: 'heal',
        value: 1,
        magnetized: false,
        bobOffset: 1,
      });
    } else {
      const roll = Math.random();
      if (roll < 0.018) {
        this.pickups.push({ x: enemy.x, y: enemy.y, kind: 'heal', value: 1, magnetized: false, bobOffset: 0 });
      } else if (roll < 0.028) {
        this.pickups.push({ x: enemy.x, y: enemy.y, kind: 'magnet', value: 1, magnetized: false, bobOffset: 0 });
      } else if (roll < 0.034) {
        this.pickups.push({ x: enemy.x, y: enemy.y, kind: 'smite', value: 1, magnetized: false, bobOffset: 0 });
      }
    }
  }

  private updateEnemies(dt: number): void {
    // Remove dead
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const slowFactor = e.slowTimer > 0 ? 0.5 : 1;

      // Movement logic
      if (e.kind === 'archer' && dist < 210 && dist > 120) {
        // Archer pauses to shoot
        e.vx *= 0.85;
        e.vy *= 0.85;
      } else {
        e.vx = (dx / dist) * e.speed * slowFactor;
        e.vy = (dy / dist) * e.speed * slowFactor;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      // Soft separation between enemies
      for (let j = i + 1; j < this.enemies.length; j++) {
        const o = this.enemies[j];
        const sx = e.x - o.x;
        const sy = e.y - o.y;
        const sd = Math.hypot(sx, sy);
        const minD = e.radius + o.radius;
        if (sd < minD && sd > 0.01) {
          const push = (minD - sd) * 0.35;
          const nx = sx / sd;
          const ny = sy / sd;
          e.x += nx * push;
          e.y += ny * push;
          o.x -= nx * push;
          o.y -= ny * push;
        }
      }

      // Archer ranged attack
      if (e.kind === 'archer') {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0 && dist < 340) {
          e.attackCooldown = 2.4;
          const speed = 225;
          this.projectiles.push({
            x: e.x,
            y: e.y,
            vx: (dx / dist) * speed,
            vy: (dy / dist) * speed,
            radius: 5,
            damage: e.damage,
            isCrit: false,
            fromEnemy: true,
            kind: 'enemy_arrow',
            pierce: 1,
            hitIds: new Set(),
            explosionRadius: 0,
            life: 2.2,
            color: '#fb923c',
          });
        }
      }

      // Boss special attacks: radial orb volley + telegraph AoE slam
      if (e.kind === 'boss') {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 3.2;
          const orbs = 8;
          const base = Math.atan2(dy, dx);
          for (let k = 0; k < orbs; k++) {
            const a = base + (k / orbs) * Math.PI * 2;
            this.projectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * 185,
              vy: Math.sin(a) * 185,
              radius: 7,
              damage: e.damage * 0.8,
              isCrit: false,
              fromEnemy: true,
              kind: 'boss_orb',
              pierce: 1,
              hitIds: new Set(),
              explosionRadius: 0,
              life: 3.1,
              color: '#f43f5e',
            });
          }
        }

        if (e.slamTelegraph) {
          e.slamTelegraph.timer -= dt;
          if (e.slamTelegraph.timer <= 0) {
            const slam = e.slamTelegraph;
            e.slamTelegraph = null;
            this.addShake(0.25, 7);
            soundEngine.playExplosion();
            this.shockwaves.push({
              x: slam.x,
              y: slam.y,
              radius: 15,
              maxRadius: slam.radius,
              life: 0.35,
              maxLife: 0.35,
              color: '#f43f5e',
              lineWidth: 6,
            });
            if (Math.hypot(this.px - slam.x, this.py - slam.y) <= slam.radius + 12) {
              this.hurtPlayer(e.damage * 1.25);
            }
          }
        } else {
          e.slamTimer -= dt;
          if (e.slamTimer <= 0 && dist < 320) {
            e.slamTimer = 5.0;
            e.slamTelegraph = {
              x: this.px,
              y: this.py,
              radius: 78,
              timer: 1.15,
              maxTimer: 1.15,
            };
          }
        }
      }

      // Melee contact damage
      if (dist < e.radius + 15) {
        this.hurtPlayer(e.damage);
      }
    }
  }

  private hurtPlayer(amount: number): void {
    if (this.invulnTimer > 0 || this.finished) return;
    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.48;
    soundEngine.playPlayerHurt();
    this.addShake(0.2, 6.5);
    this.spawnFloatingText(this.px, this.py - 24, `-${dmg}`, '#f43f5e', 1.12);

    if (this.hp <= 0) {
      this.finishRun(false);
    }
  }

  private updatePickups(dt: number): void {
    const magnetRange = this.getPickupRadius();
    const remaining: Pickup[] = [];

    for (const pk of this.pickups) {
      const dx = this.px - pk.x;
      const dy = this.py - pk.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetRange) {
        pk.magnetized = true;
      }

      if (pk.magnetized && dist > 1) {
        const pullSpeed = 460;
        pk.x += (dx / dist) * pullSpeed * dt;
        pk.y += (dy / dist) * pullSpeed * dt;
      }

      if (dist < 22) {
        if (pk.kind === 'exp') {
          this.gainExp(Math.round(pk.value * this.getExpMultiplier()));
          soundEngine.playPickup('gem');
        } else if (pk.kind === 'gold') {
          this.goldEarned += pk.value;
          soundEngine.playPickup('gold');
          this.spawnFloatingText(this.px, this.py - 20, `+${pk.value}G`, '#fbbf24', 0.88);
        } else if (pk.kind === 'heal') {
          const heal = Math.round(this.maxHp * 0.28);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          soundEngine.playPickup('special');
          this.spawnFloatingText(this.px, this.py - 26, `+${heal} HP`, '#4ade80', 1.15);
        } else if (pk.kind === 'magnet') {
          for (const other of this.pickups) {
            if (other.kind === 'exp' || other.kind === 'gold') other.magnetized = true;
          }
          soundEngine.playPickup('special');
          this.spawnFloatingText(this.px, this.py - 28, '영혼 자석 발동!', '#818cf8', 1.15);
          this.shockwaves.push({
            x: this.px,
            y: this.py,
            radius: 16,
            maxRadius: 220,
            life: 0.4,
            maxLife: 0.4,
            color: '#818cf8',
            lineWidth: 4,
          });
        } else if (pk.kind === 'smite') {
          soundEngine.playUltimate();
          this.addShake(0.3, 8);
          this.spawnFloatingText(this.px, this.py - 28, '천벌의 두루마리!', '#fde047', 1.18);
          const smiteDmg = this.getAttackPower() * 3.8;
          for (const e of this.enemies) {
            if (Math.hypot(e.x - this.px, e.y - this.py) < 420) {
              this.damageEnemy(e, smiteDmg, true, '#fde047');
            }
          }
          this.shockwaves.push({
            x: this.px,
            y: this.py,
            radius: 20,
            maxRadius: 360,
            life: 0.45,
            maxLife: 0.45,
            color: '#fde047',
            lineWidth: 6,
          });
        }
        continue;
      }

      remaining.push(pk);
    }

    this.pickups = remaining;
  }

  private gainExp(amount: number): void {
    this.exp += amount;
    if (this.exp >= this.expToNext && !this.waitingForSkill) {
      this.exp -= this.expToNext;
      this.level += 1;
      this.expToNext = Math.round(24 + this.level * 14 + Math.pow(this.level, 1.35) * 4);
      soundEngine.playLevelUp();

      const choices = this.generateSkillChoices();
      if (choices.length > 0) {
        this.waitingForSkill = true;
        this.emitHud();
        this.callbacks.onLevelUpChoices(choices);
      } else {
        // Maxed out all skills: award bonus heal + gold
        const bonus = Math.round(35 * this.getGoldMultiplier());
        this.goldEarned += bonus;
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.25));
        this.spawnFloatingText(this.px, this.py - 26, `만렙 보상 +${bonus}G`, '#fde047', 1.15);
      }
    }
  }

  private generateSkillChoices(): SkillChoice[] {
    const eligible = ALL_SKILL_IDS.filter((id) => (this.skills[id] ?? 0) < SKILLS[id].maxLevel);
    if (eligible.length === 0) return [];

    // Shuffle eligible pool
    const pool = [...eligible];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    return pool.slice(0, 3).map((skillId) => {
      const curr = this.skills[skillId] ?? 0;
      const nextLevel = curr + 1;
      const isAwaken = SKILLS[skillId].category === 'weapon' && nextLevel === SKILLS[skillId].maxLevel;
      let rarity: Rarity = 'common';
      if (isAwaken) rarity = 'legendary';
      else if (SKILLS[skillId].category === 'weapon' && curr === 0) rarity = 'epic';
      else if (nextLevel >= 3) rarity = 'rare';
      else rarity = Math.random() < 0.35 ? 'rare' : 'common';

      return {
        skillId,
        nextLevel,
        rarity,
        isNew: curr === 0,
        isAwaken,
      };
    });
  }

  private updateEffects(dt: number): void {
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      return p.life > 0;
    });

    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.y += ft.vy * dt;
      ft.life -= dt;
      return ft.life > 0;
    });

    this.lightningBolts = this.lightningBolts.filter((b) => {
      b.life -= dt;
      return b.life > 0;
    });

    this.shockwaves = this.shockwaves.filter((s) => {
      s.life -= dt;
      const progress = 1 - Math.max(0, s.life) / s.maxLife;
      s.radius = s.maxRadius * progress;
      return s.life > 0;
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    if (this.floatingTexts.length > 48) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private finishRun(victory: boolean): void {
    if (this.finished) return;
    this.finished = true;
    const victoryBonus = victory ? Math.round(250 * this.getGoldMultiplier()) : 0;
    this.goldEarned += victoryBonus;
    this.emitHud();
    this.callbacks.onRunFinished({
      victory,
      waveReached: this.wave,
      levelReached: this.level,
      kills: this.kills,
      goldEarned: this.goldEarned,
      durationSeconds: Math.floor(this.elapsedSeconds),
      isNewBestWave: this.wave > this.save.bestWave,
    });
  }

  private emitHud(): void {
    const activeBoss = this.enemies.find((e) => e.kind === 'boss') ?? null;
    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: Math.ceil(this.maxHp),
      exp: this.exp,
      expToNext: this.expToNext,
      level: this.level,
      wave: this.wave,
      waveProgress: Math.min(1, this.waveTimer / WAVE_DURATION),
      kills: this.kills,
      goldEarned: this.goldEarned,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      ultCharge: Math.floor(this.ultCharge),
      skills: { ...this.skills },
      boss: activeBoss
        ? {
            name: activeBoss.name ?? '심연의 보스',
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: Math.ceil(activeBoss.maxHp),
          }
        : null,
      bannerText: this.bannerText,
      autoMode: this.autoMode,
      speedMultiplier: this.speedMultiplier,
    });
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.fillStyle = '#090b13';
    ctx.fillRect(0, 0, w, h);

    // Camera centered on player with shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }

    const camX = w / 2 - this.px + shakeX;
    const camY = h / 2 - this.py + shakeY;

    ctx.translate(camX, camY);

    this.drawArenaFloor(ctx, w, h);
    this.drawPillars(ctx);
    this.drawPickups(ctx);
    this.drawBossTelegraphs(ctx);
    this.drawShockwaves(ctx);
    this.drawEnemies(ctx);
    this.drawHero(ctx);
    this.drawOrbitBlades(ctx);
    this.drawProjectiles(ctx);
    this.drawLightning(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // Subtle dark vignette around screen edges
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,12,0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  private drawArenaFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const tile = 68;
    const startX = Math.floor((this.px - w / 2) / tile) * tile - tile;
    const endX = this.px + w / 2 + tile;
    const startY = Math.floor((this.py - h / 2) / tile) * tile - tile;
    const endY = this.py + h / 2 + tile;

    // Dark stone grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    for (let x = startX; x <= endX; x += tile) {
      for (let y = startY; y <= endY; y += tile) {
        const hash = Math.abs((x * 13 + y * 37) % 19);
        ctx.fillStyle = hash < 3 ? '#111626' : hash < 9 ? '#0d111e' : '#0b0e18';
        ctx.fillRect(x, y, tile - 1, tile - 1);
        ctx.strokeRect(x, y, tile, tile);
      }
    }

    // Center bastion magic circle
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 160, this.animTime * 0.2, this.animTime * 0.2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Arena outer barrier wall
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS - 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawPillars(ctx: CanvasRenderingContext2D): void {
    for (const p of this.pillars) {
      // Torch glow
      const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 68);
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.26)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 68, 0, Math.PI * 2);
      ctx.fill();

      // Stone base
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flickering flame core
      const flicker = 6 + Math.sin(this.animTime * 11 + p.x) * 1.8;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, flicker * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D): void {
    for (const pk of this.pickups) {
      const bob = Math.sin(this.animTime * 5 + pk.bobOffset) * 2.5;
      const y = pk.y + bob;

      if (pk.kind === 'exp') {
        ctx.fillStyle = pk.value >= 20 ? '#c084fc' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(pk.x, y - 6.5);
        ctx.lineTo(pk.x + 5, y);
        ctx.lineTo(pk.x, y + 6.5);
        ctx.lineTo(pk.x - 5, y);
        ctx.closePath();
        ctx.fill();
      } else if (pk.kind === 'gold') {
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pk.x, y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pk.kind === 'heal') {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(pk.x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(pk.x - 5, y - 1.8, 10, 3.6);
        ctx.fillRect(pk.x - 1.8, y - 5, 3.6, 10);
      } else if (pk.kind === 'magnet') {
        ctx.fillStyle = '#6366f1';
        ctx.strokeStyle = '#e0e7ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pk.x, y, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('M', pk.x, y + 0.5);
      } else if (pk.kind === 'smite') {
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pk.x, y, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e1b4b';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', pk.x, y + 0.5);
      }
    }
  }

  private drawBossTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (!e.slamTelegraph) continue;
      const t = e.slamTelegraph;
      const pct = 1 - t.timer / t.maxTimer;
      ctx.save();
      ctx.fillStyle = `rgba(244, 63, 94, ${0.14 + pct * 0.24})`;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner expanding fill indicator
      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius * pct, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D): void {
    // Y-sort enemies so lower characters naturally overlap higher ones in 3/4 view
    const sorted = [...this.enemies].sort((a, b) => a.y - b.y);

    for (const e of sorted) {
      const isFlash = e.hitFlash > 0;
      const isSlowed = e.slowTimer > 0;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.46)';
      ctx.beginPath();
      ctx.ellipse(
        e.x,
        e.y + e.radius * 0.85,
        e.radius * (e.kind === 'boss' ? 1.05 : 0.95),
        e.radius * 0.38,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Boss pulsing crimson aura
      if (e.kind === 'boss') {
        const pulse = 1.6 + Math.sin(this.animTime * 4) * 0.12;
        const aura = ctx.createRadialGradient(e.x, e.y, e.radius * 0.4, e.x, e.y, e.radius * pulse);
        aura.addColorStop(0, 'rgba(244, 63, 94, 0.42)');
        aura.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Frost slowed indicator ring
      if (isSlowed) {
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.radius * 0.72, e.radius * 1.15, e.radius * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const spriteKey = `enemy_${e.kind}` as SpriteKey;
      const sprite = spriteBank.get(spriteKey);

      ctx.save();
      // Character-specific animation feel
      let bobY = 0;
      let scaleX = 1;
      let scaleY = 1;
      let tilt = 0;

      if (e.kind === 'slime') {
        const s = Math.sin(this.animTime * 7.5 + e.phaseOffset);
        scaleX = 1 + s * 0.09;
        scaleY = 1 - s * 0.09;
        bobY = -Math.max(0, -s) * 4;
      } else if (e.kind === 'wraith') {
        bobY = Math.sin(this.animTime * 4.5 + e.phaseOffset) * 5 - 3;
      } else if (e.kind === 'boss') {
        const breath = Math.sin(this.animTime * 3.8);
        scaleX = 1 + breath * 0.03;
        scaleY = 1 - breath * 0.025;
        bobY = breath * 3;
      } else {
        const step = Math.sin(this.animTime * 10 + e.phaseOffset);
        bobY = -Math.abs(step) * 3.5;
        tilt = step * 0.06;
      }

      // Face toward player (original sprites face right except boss dragon faces left)
      const playerIsLeft = this.px < e.x;
      const flipX = e.kind === 'boss' ? !playerIsLeft : playerIsLeft;

      ctx.translate(e.x, e.y + bobY);
      if (tilt !== 0) ctx.rotate(tilt);
      ctx.scale(flipX ? -scaleX : scaleX, scaleY);

      if (sprite) {
        const drawSize =
          e.kind === 'boss'
            ? 136
            : e.kind === 'golem'
              ? 78
              : e.kind === 'archer' || e.kind === 'wraith'
                ? 60
                : e.kind === 'goblin'
                  ? 54
                  : 48;
        const half = drawSize / 2;
        ctx.drawImage(sprite.image, -half, -half - drawSize * 0.06, drawSize, drawSize);

        if (isFlash && sprite.flashCanvas) {
          ctx.globalAlpha = 0.78;
          ctx.drawImage(sprite.flashCanvas, -half, -half - drawSize * 0.06, drawSize, drawSize);
          ctx.globalAlpha = 1;
        }
      } else {
        // Fallback silhouette while image loads
        ctx.fillStyle = isFlash ? '#ffffff' : isSlowed ? '#38bdf8' : e.color;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Mini HP bar for damaged non-boss enemies
      if (e.kind !== 'boss' && e.hp < e.maxHp) {
        const bw = Math.max(28, e.radius * 1.9);
        const bx = e.x - bw / 2;
        const by = e.y - e.radius - 18;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }
  }

  private drawHero(ctx: CanvasRenderingContext2D): void {
    const hero = HEROES[this.save.selectedHero];
    const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0;

    // Subtle magnet pickup indicator ring
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(this.px, this.py, this.getPickupRadius(), 0, Math.PI * 2);
    ctx.stroke();

    // Hero glowing ground aura
    const glow = ctx.createRadialGradient(this.px, this.py, 4, this.px, this.py, 46);
    glow.addColorStop(0, `${hero.accentColor}44`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(this.px, this.py, 46, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 21, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const spriteKey = `hero_${this.save.selectedHero}` as SpriteKey;
    const sprite = spriteBank.get(spriteKey);

    ctx.save();
    const isMoving = this.pWalkTime > 0;
    const bobY = isMoving
      ? -Math.abs(Math.sin(this.pWalkTime)) * 4.5
      : Math.sin(this.animTime * 3.6) * 1.6;
    const tilt = isMoving ? Math.sin(this.pWalkTime) * 0.065 : 0;
    const breathScale = isMoving ? 1 : 1 + Math.sin(this.animTime * 3.6) * 0.025;

    ctx.translate(this.px, this.py + bobY - 4);
    if (tilt !== 0) ctx.rotate(tilt);
    ctx.scale(this.pFlipX ? -1 : 1, breathScale);

    if (sprite) {
      const drawSize = 68;
      const half = drawSize / 2;
      ctx.drawImage(sprite.image, -half, -half, drawSize, drawSize);
      if (blink && sprite.flashCanvas) {
        ctx.globalAlpha = 0.72;
        ctx.drawImage(sprite.flashCanvas, -half, -half, drawSize, drawSize);
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.fillStyle = blink ? '#f43f5e' : '#1e293b';
      ctx.strokeStyle = hero.accentColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Compact HP bar below hero
    const bw = 46;
    const bx = this.px - bw / 2;
    const by = this.py + 28;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(bx, by, bw, 5);
    const hpPct = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = hpPct > 0.35 ? '#22c55e' : '#ef4444';
    ctx.fillRect(bx, by, bw * hpPct, 5);
  }

  private drawOrbitBlades(ctx: CanvasRenderingContext2D): void {
    const orbitLv = this.skills.orbit_blades ?? 0;
    if (orbitLv <= 0) return;

    const bladeCount = orbitLv === 5 ? 6 : orbitLv + 1;
    const orbitRadius = orbitLv === 5 ? 92 : 76 + orbitLv * 3;

    // Faint orbit ring
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.px, this.py, orbitRadius, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < bladeCount; i++) {
      const a = this.orbitAngle + (i / bladeCount) * Math.PI * 2;
      const bx = this.px + Math.cos(a) * orbitRadius;
      const by = this.py + Math.sin(a) * orbitRadius;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = orbitLv === 5 ? '#fef08a' : '#fbbf24';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(5, 3);
      ctx.lineTo(0, 9);
      ctx.lineTo(-5, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.projectiles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.kind === 'fireball' ? 14 : 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawLightning(ctx: CanvasRenderingContext2D): void {
    for (const bolt of this.lightningBolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = bolt.color;
      ctx.shadowColor = bolt.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      bolt.points.forEach((pt, idx) => {
        if (idx === 0) {
          ctx.moveTo(pt.x, pt.y);
        } else {
          const prev = bolt.points[idx - 1];
          const midX = (prev.x + pt.x) / 2 + (Math.random() - 0.5) * 20;
          const midY = (prev.y + pt.y) / 2 + (Math.random() - 0.5) * 20;
          ctx.lineTo(midX, midY);
          ctx.lineTo(pt.x, pt.y);
        }
      });
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D): void {
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(13 * ft.scale)}px "Noto Sans KR", sans-serif`;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
