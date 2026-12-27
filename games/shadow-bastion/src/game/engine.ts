import { soundEngine } from './audio';
import { ALL_SKILL_IDS, BOSS_NAMES, HEROES, MAX_WAVES, SKILLS } from './constants';
import { spriteBank, type SpriteKey } from './sprites';
import type {
  DungeonTransitionState,
  HudSnapshot,
  Rarity,
  RunResult,
  SaveData,
  SkillChoice,
  SkillId,
} from './types';
import {
  createDungeonWorld,
  drawDungeonGround,
  drawDungeonStructures,
  resolveWorldCollision,
  type DungeonWorld,
} from './world';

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
  chargeRatio: number; // 0..1 bow draw / boss breath charge
  slamTimer: number;
  slamTelegraph: { x: number; y: number; radius: number; timer: number; maxTimer: number } | null;
  phaseOffset: number;
  stepDustTimer: number;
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
  trail?: Array<{ x: number; y: number }>;
  age?: number;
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
  shape?: 'dot' | 'spark' | 'star';
}

interface Afterimage {
  x: number;
  y: number;
  flipX: boolean;
  spriteKey: SpriteKey;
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

const WAVE_DURATION = 20; // seconds per wave
const BOSS_WAVES = new Set([3, 5, 8, 10, 13, 15]);
const STAGE_GATE_WAVES = new Set([5, 10]);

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

  // World & Dungeon Stage
  private startStage: 1 | 2 | 3 = 1;
  private stage: 1 | 2 | 3 = 1;
  private world: DungeonWorld = createDungeonWorld(1);
  private portalActive = false;
  private transitionTimer = 0;
  private transitionInfo: DungeonTransitionState | null = null;

  // Player state
  private px = 0;
  private py = 0;
  private pFacing = 0;
  private pFlipX = false;
  private pWalkTime = 0;
  private pLean = 0;
  private pStepDustTimer = 0;
  private pAttackAnim = 0;
  private pAttackAngle = 0;
  private hp = 130;
  private maxHp = 130;
  private invulnTimer = 0;
  private exp = 0;
  private expToNext = 26;
  private level = 1;
  private skills: Partial<Record<SkillId, number>> = {};

  // Dash / Dodge state
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private dashGhostTimer = 0;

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
  private afterimages: Afterimage[] = [];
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

  constructor(
    canvas: HTMLCanvasElement,
    save: SaveData,
    callbacks: EngineCallbacks,
    startStage: 1 | 2 | 3 = 1,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = ctx;
    this.save = save;
    this.callbacks = callbacks;
    this.startStage = startStage;

    this.initRun();
  }

  private initRun(): void {
    spriteBank.preloadAll();
    const hero = HEROES[this.save.selectedHero];
    const hpBonus = this.save.upgrades.health * 25;

    this.stage = this.startStage;
    this.world = createDungeonWorld(this.stage);
    this.portalActive = false;
    this.transitionTimer = 0;
    this.transitionInfo = null;

    if (this.stage === 3) {
      this.level = 7;
      this.expToNext = 78;
      this.skills = {
        [hero.startSkill]: 3,
        orbit_blades: 2,
        vitality: 2,
        haste: 1,
      };
      this.maxHp = Math.round((hero.baseHp + hpBonus) * 1.5);
    } else if (this.stage === 2) {
      this.level = 4;
      this.expToNext = 48;
      this.skills = {
        [hero.startSkill]: 2,
        berserk: 1,
        vitality: 1,
      };
      this.maxHp = Math.round((hero.baseHp + hpBonus) * 1.25);
    } else {
      this.level = 1;
      this.expToNext = 26;
      this.skills = { [hero.startSkill]: 1 };
      this.maxHp = hero.baseHp + hpBonus;
    }
    this.hp = this.maxHp;

    this.px = 0;
    this.py = 30;
    this.pFacing = 0;
    this.pFlipX = false;
    this.pWalkTime = 0;
    this.pLean = 0;
    this.pAttackAnim = 0;

    this.dashTimer = 0;
    this.dashCooldown = 0;

    this.exp = 0;
    this.wave = this.world.config.startWave;
    this.waveTimer = 0;
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.goldEarned = 0;
    this.ultCharge = this.stage === 1 ? 35 : 65;

    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.afterimages = [];
    this.floatingTexts = [];
    this.lightningBolts = [];
    this.shockwaves = [];
    this.bossSpawnedForWave.clear();
    this.finished = false;
    this.waitingForSkill = false;
    this.paused = false;

    this.showBanner(`${this.stage}막 · ${this.world.config.name} — WAVE ${this.wave}`, 2.8);
    const openingKinds: EnemyKind[] =
      this.stage === 3
        ? ['wraith', 'golem', 'archer', 'goblin', 'wraith', 'archer']
        : this.stage === 2
          ? ['goblin', 'archer', 'slime', 'golem', 'goblin', 'archer']
          : ['slime', 'slime', 'slime', 'slime', 'slime', 'slime'];
    for (const kind of openingKinds) {
      this.spawnEnemy(kind);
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
        if (this.transitionTimer > 0) {
          this.animTime += rawDt;
          this.transitionTimer -= rawDt;
          if (this.transitionTimer <= 0) {
            this.transitionTimer = 0;
            this.transitionInfo = null;
            this.emitHud();
          }
        } else {
          const scaledDt = rawDt * this.speedMultiplier;
          const steps = this.speedMultiplier === 2 ? 2 : 1;
          const stepDt = scaledDt / steps;
          for (let s = 0; s < steps; s++) {
            this.update(stepDt);
          }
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

  private getDashMaxCooldown(): number {
    return Math.max(1.75, 3.0 - (this.skills.haste ?? 0) * 0.22 - this.save.upgrades.speed * 0.04);
  }

  public triggerDash(): void {
    if (
      this.dashCooldown > 0 ||
      this.dashTimer > 0 ||
      this.paused ||
      this.waitingForSkill ||
      this.finished ||
      this.transitionTimer > 0
    ) {
      return;
    }

    let dx = this.inputX;
    let dy = this.inputY;
    if (Math.hypot(dx, dy) < 0.08) {
      dx = Math.cos(this.pFacing);
      dy = Math.sin(this.pFacing);
    }
    const len = Math.hypot(dx, dy) || 1;
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;
    if (Math.abs(this.dashDirX) > 0.08) {
      this.pFlipX = this.dashDirX < 0;
    }

    this.dashTimer = 0.22;
    this.dashGhostTimer = 0;
    this.dashCooldown = this.getDashMaxCooldown();
    this.invulnTimer = Math.max(this.invulnTimer, 0.36);

    soundEngine.playDash();
    const hero = HEROES[this.save.selectedHero];
    this.shockwaves.push({
      x: this.px,
      y: this.py + 10,
      radius: 8,
      maxRadius: 42,
      life: 0.24,
      maxLife: 0.24,
      color: hero.accentColor,
      lineWidth: 3.5,
    });
    for (let i = 0; i < 10; i++) {
      const a = Math.atan2(-this.dashDirY, -this.dashDirX) + (Math.random() - 0.5) * 1.1;
      const spd = 65 + Math.random() * 110;
      this.particles.push({
        x: this.px,
        y: this.py + 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3,
        life: 0.32,
        maxLife: 0.32,
        color: i % 2 === 0 ? '#cbd5e1' : hero.accentColor,
      });
    }
    this.spawnFloatingText(this.px, this.py - 28, '회피!', hero.accentColor, 0.95);
    this.emitHud();
  }

  public triggerUltimate(): void {
    if (
      this.ultCharge < 100 ||
      this.paused ||
      this.waitingForSkill ||
      this.finished ||
      this.transitionTimer > 0
    ) {
      return;
    }
    this.ultCharge = 0;
    this.pAttackAnim = 0.35;
    soundEngine.playUltimate();
    this.addShake(0.45, 11);
    this.shockwaves.push({
      x: this.px,
      y: this.py,
      radius: 24,
      maxRadius: 360,
      life: 0.55,
      maxLife: 0.55,
      color: '#fbbf24',
      lineWidth: 9,
    });
    this.shockwaves.push({
      x: this.px,
      y: this.py,
      radius: 10,
      maxRadius: 280,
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
      if (dist <= 360) {
        this.damageEnemy(enemy, ultDamage, true, '#fde047');
        const push = enemy.kind === 'boss' ? 45 : 150;
        if (dist > 1) {
          const pushed = resolveWorldCollision(
            this.world,
            enemy.x + (dx / dist) * push,
            enemy.y + (dy / dist) * push,
            enemy.radius,
          );
          enemy.x = pushed.x;
          enemy.y = pushed.y;
        }
      }
    }

    this.projectiles = this.projectiles.filter(
      (p) => !p.fromEnemy || Math.hypot(p.x - this.px, p.y - this.py) > 370,
    );
    const heal = Math.round(this.maxHp * 0.15);
    this.hp = Math.min(this.maxHp, this.hp + heal);
    this.spawnFloatingText(this.px, this.py - 32, `성광 심판! +${heal}`, '#fde047', 1.25);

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
      this.spawnFloatingText(this.px, this.py - 28, `+${heal} HP`, '#4ade80', 1.15);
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
    return 90 * (1 + (this.skills.magnet ?? 0) * 0.42);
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

  private showBanner(text: string, duration = 2.5): void {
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
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.pAttackAnim > 0) this.pAttackAnim = Math.max(0, this.pAttackAnim - dt);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // 1. Player movement & Dash
    let moveX = this.inputX;
    let moveY = this.inputY;
    if (Math.hypot(moveX, moveY) < 0.05 && this.autoMode) {
      const ai = this.computeAutoMoveVector();
      moveX = ai.x;
      moveY = ai.y;
      if (this.ultCharge >= 100 && this.enemies.length >= 6) {
        this.triggerUltimate();
      }
      if (ai.shouldDash && this.dashCooldown <= 0) {
        this.pFacing = Math.atan2(moveY, moveX);
        this.triggerDash();
      }
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const dashSpeed = 620;
      const nextPos = resolveWorldCollision(
        this.world,
        this.px + this.dashDirX * dashSpeed * dt,
        this.py + this.dashDirY * dashSpeed * dt,
        18,
      );
      this.px = nextPos.x;
      this.py = nextPos.y;
      this.pLean = this.dashDirX * 0.24;

      this.dashGhostTimer -= dt;
      if (this.dashGhostTimer <= 0) {
        this.dashGhostTimer = 0.042;
        this.afterimages.push({
          x: this.px,
          y: this.py,
          flipX: this.pFlipX,
          spriteKey: `hero_${this.save.selectedHero}` as SpriteKey,
          life: 0.26,
          maxLife: 0.26,
          color: HEROES[this.save.selectedHero].accentColor,
        });
      }
    } else {
      const moveSpeed = this.getMoveSpeed();
      if (Math.hypot(moveX, moveY) > 0.02) {
        const nextPos = resolveWorldCollision(
          this.world,
          this.px + moveX * moveSpeed * dt,
          this.py + moveY * moveSpeed * dt,
          18,
        );
        this.px = nextPos.x;
        this.py = nextPos.y;
        this.pFacing = Math.atan2(moveY, moveX);
        if (Math.abs(moveX) > 0.08) {
          this.pFlipX = moveX < 0;
        }
        this.pWalkTime += dt * 13;
        this.pLean += (moveX * 0.11 - this.pLean) * Math.min(1, dt * 12);

        // Footstep dust puffs synced to walking stride
        this.pStepDustTimer -= dt;
        if (this.pStepDustTimer <= 0) {
          this.pStepDustTimer = 0.22;
          this.particles.push({
            x: this.px + (Math.random() - 0.5) * 12,
            y: this.py + 20,
            vx: -moveX * 22 + (Math.random() - 0.5) * 16,
            vy: -moveY * 14 - 8,
            size: 2.5 + Math.random() * 2,
            life: 0.28,
            maxLife: 0.28,
            color: 'rgba(203, 213, 225, 0.55)',
          });
        }
      } else {
        this.pWalkTime = 0;
        this.pLean *= Math.max(0, 1 - dt * 10);
      }
    }

    // 2. Check Dungeon Portal entry
    if (this.portalActive) {
      const distToPortal = Math.hypot(
        this.px - this.world.config.portalX,
        this.py - this.world.config.portalY,
      );
      if (distToPortal < 58) {
        this.enterNextDungeon();
        return;
      }
    }

    // 3. Wave progression & enemy spawning
    this.updateWaveAndSpawning(dt);

    // 4. Auto-attack weapons
    this.updateWeapons(dt);

    // 5. Update projectiles
    this.updateProjectiles(dt);

    // 6. Update enemies
    this.updateEnemies(dt);

    // 7. Update pickups
    this.updatePickups(dt);

    // 8. Update visual effects
    this.updateEffects(dt);

    // 9. Periodic HUD sync
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private enterNextDungeon(): void {
    const nextStage = Math.min(3, this.stage + 1) as 1 | 2 | 3;
    this.stage = nextStage;
    this.world = createDungeonWorld(nextStage);
    this.portalActive = false;

    this.wave = this.world.config.startWave;
    this.waveTimer = 0;
    this.px = 0;
    this.py = 260;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.afterimages = [];
    this.shockwaves = [];

    // Heal 35% HP on entering a new dungeon
    const heal = Math.round(this.maxHp * 0.35);
    this.hp = Math.min(this.maxHp, this.hp + heal);

    soundEngine.playPortalWarp();
    this.transitionTimer = 2.0;
    this.transitionInfo = {
      stage: nextStage,
      name: this.world.config.name,
      subtitle: `${this.world.config.subtitle} (체력 +${heal} 회복)`,
    };
    this.showBanner(`${nextStage}막 · ${this.world.config.name} 진입!`, 2.8);

    // Spawn initial vanguard in new dungeon
    for (let i = 0; i < 6; i++) {
      this.spawnEnemy(this.pickEnemyKindForWave(this.wave));
    }
    this.emitHud();
  }

  private computeAutoMoveVector(): { x: number; y: number; shouldDash: boolean } {
    let fx = 0;
    let fy = 0;
    let shouldDash = false;

    // If dungeon portal is open and no pickups right beside us, head straight to the portal!
    if (this.portalActive) {
      const pdx = this.world.config.portalX - this.px;
      const pdy = this.world.config.portalY - this.py;
      const pdist = Math.hypot(pdx, pdy) || 1;
      fx += (pdx / pdist) * 2.4;
      fy += (pdy / pdist) * 2.4;
      if (pdist > 280) shouldDash = true;
    }

    // Repel from nearby enemies
    let closeEnemies = 0;
    for (const enemy of this.enemies) {
      const dx = this.px - enemy.x;
      const dy = this.py - enemy.y;
      const dist = Math.hypot(dx, dy);
      const dangerDist = enemy.kind === 'boss' ? 230 : 155;
      if (dist < 78) closeEnemies++;
      if (dist < dangerDist && dist > 0.1) {
        const weight = ((dangerDist - dist) / dangerDist) * (enemy.kind === 'boss' ? 2.8 : 1.6);
        fx += (dx / dist) * weight;
        fy += (dy / dist) * weight;
      }
      if (enemy.slamTelegraph) {
        const sdx = this.px - enemy.slamTelegraph.x;
        const sdy = this.py - enemy.slamTelegraph.y;
        const sd = Math.hypot(sdx, sdy);
        if (sd < enemy.slamTelegraph.radius + 45 && sd > 0.1) {
          fx += (sdx / sd) * 4.0;
          fy += (sdy / sd) * 4.0;
          shouldDash = true;
        }
      }
    }
    if (closeEnemies >= 3) shouldDash = true;

    // Dodge enemy projectiles
    for (const p of this.projectiles) {
      if (!p.fromEnemy) continue;
      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 115 && dist > 0.1) {
        fx += (dx / dist) * 2.4;
        fy += (dy / dist) * 2.4;
      }
    }

    // Gently steer around nearby buildings
    for (const s of this.world.structures) {
      const dx = this.px - s.x;
      const dy = this.py - s.y;
      const dist = Math.hypot(dx, dy);
      const avoidR = Math.max(s.w, s.h) * 0.55 + 48;
      if (dist < avoidR && dist > 0.1) {
        fx += (dx / dist) * 1.4;
        fy += (dy / dist) * 1.4;
      }
    }

    // Attract to nearby pickups
    if (!this.portalActive) {
      let bestPickup: Pickup | null = null;
      let bestDist = 360;
      for (const pk of this.pickups) {
        const d = Math.hypot(pk.x - this.px, pk.y - this.py);
        const bias = pk.kind === 'heal' || pk.kind === 'magnet' || pk.kind === 'smite' ? 0.55 : 1;
        if (d * bias < bestDist) {
          bestDist = d * bias;
          bestPickup = pk;
        }
      }
      if (bestPickup) {
        const dx = bestPickup.x - this.px;
        const dy = bestPickup.y - this.py;
        const d = Math.hypot(dx, dy);
        if (d > 8) {
          fx += (dx / d) * 0.95;
          fy += (dy / d) * 0.95;
        }
      }

      // Gently stay near central village/courtyard roads
      if (Math.hypot(this.px, this.py) > this.world.config.worldHalfW * 0.68) {
        const d = Math.hypot(this.px, this.py) || 1;
        fx -= (this.px / d) * 1.3;
        fy -= (this.py / d) * 1.3;
      }
    }

    const mag = Math.hypot(fx, fy);
    if (mag < 0.08) return { x: 0, y: 0, shouldDash: false };
    return { x: fx / mag, y: fy / mag, shouldDash };
  }

  private updateWaveAndSpawning(dt: number): void {
    // Pause wave advancement & spawns while waiting for player to walk through the open dungeon portal
    if (this.portalActive) return;

    const activeBoss = this.enemies.find((e) => e.kind === 'boss');
    const isBossWave = BOSS_WAVES.has(this.wave);

    if (isBossWave && !this.bossSpawnedForWave.has(this.wave) && this.waveTimer >= 3.5) {
      this.bossSpawnedForWave.add(this.wave);
      this.spawnBoss(this.wave);
    }

    // Advance wave timer unless waiting to slay gate/final boss
    if (!((STAGE_GATE_WAVES.has(this.wave) || this.wave === MAX_WAVES) && activeBoss)) {
      this.waveTimer += dt;
    }

    // Stage Gate Boss slain -> Open Dungeon Portal!
    if (STAGE_GATE_WAVES.has(this.wave) && this.bossSpawnedForWave.has(this.wave) && !activeBoss) {
      this.openDungeonPortal();
      return;
    }

    // Final Boss slain -> Victory!
    if (this.wave >= MAX_WAVES && this.bossSpawnedForWave.has(this.wave) && !activeBoss) {
      this.finishRun(true);
      return;
    }

    if (this.waveTimer >= WAVE_DURATION && !(isBossWave && activeBoss)) {
      if (!STAGE_GATE_WAVES.has(this.wave) && this.wave < MAX_WAVES) {
        this.wave += 1;
        this.waveTimer = 0;
        const bonusGold = Math.round((12 + this.wave * 5) * this.getGoldMultiplier());
        this.goldEarned += bonusGold;
        this.showBanner(`WAVE ${this.wave} 시작! (+${bonusGold} G)`, 2.2);
        soundEngine.playPickup('gold');
      }
    }

    // Continuous monster spawning
    this.spawnTimer -= dt;
    const maxEnemies = Math.min(68, 16 + this.wave * 4);
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(0.24, 1.02 - this.wave * 0.052);
      this.spawnTimer = interval;
      const batch = this.wave >= 7 ? 3 : this.wave >= 3 ? 2 : 1;
      for (let i = 0; i < batch; i++) {
        this.spawnEnemy(this.pickEnemyKindForWave(this.wave));
      }
    }
  }

  private openDungeonPortal(): void {
    this.portalActive = true;
    const bonusGold = Math.round((60 + this.wave * 15) * this.getGoldMultiplier());
    this.goldEarned += bonusGold;

    // Disperse remaining minions cleanly into particles & magnetize all drops
    for (const e of this.enemies) {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * 90,
          vy: Math.sin(a) * 90,
          size: 3.5,
          life: 0.45,
          maxLife: 0.45,
          color: '#c084fc',
        });
      }
    }
    this.enemies = [];
    this.projectiles = [];
    for (const pk of this.pickups) {
      pk.magnetized = true;
    }

    soundEngine.playPortalWarp();
    this.addShake(0.35, 7);
    const nextStageName = this.stage === 1 ? '2막 · 어둠의 성채 외성' : '3막 · 심연의 고룡 성소';
    this.showBanner(`✦ 북쪽 성문에 [${nextStageName}] 포털 개방!`, 5.5);
    this.emitHud();
  }

  private pickEnemyKindForWave(wave: number): EnemyKind {
    const r = Math.random();
    if (wave <= 1) return r < 0.72 ? 'slime' : 'goblin';
    if (wave === 2) return r < 0.45 ? 'slime' : r < 0.8 ? 'goblin' : 'archer';
    if (wave <= 5) {
      if (r < 0.3) return 'slime';
      if (r < 0.6) return 'goblin';
      if (r < 0.84) return 'archer';
      return 'golem';
    }
    if (r < 0.2) return 'slime';
    if (r < 0.44) return 'goblin';
    if (r < 0.66) return 'archer';
    if (r < 0.84) return 'golem';
    return 'wraith';
  }

  private spawnEnemy(kind: EnemyKind): void {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = Math.max(this.width, this.height) * 0.56 + 65;
    const resolved = resolveWorldCollision(
      this.world,
      this.px + Math.cos(angle) * spawnDist,
      this.py + Math.sin(angle) * spawnDist,
      24,
    );

    const scale = 1 + (this.wave - 1) * 0.22;
    let radius = 15;
    let hp = 32 * scale;
    let speed = 74 + this.wave * 2;
    let damage = 9 + this.wave * 1.3;
    let expValue = 7;
    let goldValue = 2;
    let color = '#8b5cf6';
    let accent = '#c4b5fd';

    if (kind === 'goblin') {
      radius = 14;
      hp = 24 * scale;
      speed = 114 + this.wave * 2.4;
      damage = 11 + this.wave * 1.4;
      expValue = 9;
      goldValue = 3;
      color = '#ef4444';
      accent = '#fca5a5';
    } else if (kind === 'archer') {
      radius = 15;
      hp = 30 * scale;
      speed = 76 + this.wave * 1.5;
      damage = 12 + this.wave * 1.5;
      expValue = 12;
      goldValue = 4;
      color = '#94a3b8';
      accent = '#f97316';
    } else if (kind === 'golem') {
      radius = 23;
      hp = 110 * scale;
      speed = 50 + this.wave * 1.2;
      damage = 18 + this.wave * 2.0;
      expValue = 24;
      goldValue = 8;
      color = '#475569';
      accent = '#f59e0b';
    } else if (kind === 'wraith') {
      radius = 16;
      hp = 48 * scale;
      speed = 120 + this.wave * 2.4;
      damage = 15 + this.wave * 1.8;
      expValue = 16;
      goldValue = 6;
      color = '#06b6d4';
      accent = '#67e8f9';
    }

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x: resolved.x,
      y: resolved.y,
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
      attackCooldown: 1.5 + Math.random(),
      chargeRatio: 0,
      slamTimer: 0,
      slamTelegraph: null,
      phaseOffset: Math.random() * Math.PI * 2,
      stepDustTimer: Math.random() * 0.3,
      color,
      accent,
    });
  }

  private spawnBoss(wave: number): void {
    const angle = Math.random() * Math.PI * 2;
    const resolved = resolveWorldCollision(
      this.world,
      this.px + Math.cos(angle) * 290,
      this.py + Math.sin(angle) * 290,
      40,
    );

    const isGateBoss = STAGE_GATE_WAVES.has(wave) || wave === MAX_WAVES;
    const name = BOSS_NAMES[wave] ?? `심연의 군주 Mk.${wave}`;
    const hp = (isGateBoss ? 780 : 520) * Math.pow(1.26, wave / 3);
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: 'boss',
      name,
      x: resolved.x,
      y: resolved.y,
      vx: 0,
      vy: 0,
      radius: 38,
      hp,
      maxHp: hp,
      speed: 74 + wave * 1.6,
      damage: 22 + wave * 2.2,
      expValue: 135,
      goldValue: 50 + wave * 12,
      hitFlash: 0,
      slowTimer: 0,
      attackCooldown: 2.8,
      chargeRatio: 0,
      slamTimer: 4.5,
      slamTelegraph: null,
      phaseOffset: 0,
      stepDustTimer: 0,
      color: '#be123c',
      accent: '#fbbf24',
    });

    soundEngine.playBossWarning();
    this.addShake(0.4, 8);
    this.showBanner(
      isGateBoss ? `⚠ 관문 보스 출현: ${name}` : `⚠ 엘리트 보스 출현: ${name}`,
      3.0,
    );
  }

  private findNearestEnemies(count: number, maxRange: number): Enemy[] {
    const scored = this.enemies
      .map((e) => ({ e, d: Math.hypot(e.x - this.px, e.y - this.py) }))
      .filter((item) => item.d <= maxRange)
      .sort((a, b) => a.d - b.d);
    return scored.slice(0, count).map((item) => item.e);
  }

  private triggerHeroAttackMotion(targetAngle: number): void {
    this.pAttackAnim = 0.22;
    this.pAttackAngle = targetAngle;
    // Briefly turn sprite toward target if not actively steering opposite
    if (Math.hypot(this.inputX, this.inputY) < 0.1) {
      this.pFlipX = Math.cos(targetAngle) < 0;
    }
  }

  private updateWeapons(dt: number): void {
    const atk = this.getAttackPower();
    const atkSpd = this.getAttackSpeedMult();

    // 1. Arcane Bolt
    const arcaneLv = this.skills.arcane_bolt ?? 0;
    if (arcaneLv > 0) {
      this.arcaneTimer -= dt;
      if (this.arcaneTimer <= 0) {
        const targets = this.findNearestEnemies(1, 470);
        if (targets.length > 0) {
          const target = targets[0];
          const baseAngle = Math.atan2(target.y - this.py, target.x - this.px);
          this.triggerHeroAttackMotion(baseAngle);
          const count = arcaneLv === 5 ? 5 : arcaneLv;
          const spread = count > 1 ? 0.14 : 0;
          const dmgBase = atk * (1 + (arcaneLv - 1) * 0.24 + (arcaneLv === 5 ? 0.35 : 0));

          for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * spread;
            const angle = baseAngle + offset;
            const rolled = this.rollDamage(dmgBase);
            const speed = 510;
            this.projectiles.push({
              x: this.px + Math.cos(angle) * 18,
              y: this.py + Math.sin(angle) * 18,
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
        const targets = this.findNearestEnemies(count, 490);
        if (targets.length > 0) {
          const dmgBase = atk * (1.75 + (fireLv - 1) * 0.42);
          const radius = 64 * (1 + (fireLv - 1) * 0.18);
          for (const target of targets) {
            const angle = Math.atan2(target.y - this.py, target.x - this.px);
            this.triggerHeroAttackMotion(angle);
            const rolled = this.rollDamage(dmgBase);
            const speed = 350;
            this.projectiles.push({
              x: this.px + Math.cos(angle) * 16,
              y: this.py + Math.sin(angle) * 16,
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
      const orbitRadius = orbitLv === 5 ? 94 : 78 + orbitLv * 3;
      const rotSpeed = (2.6 + orbitLv * 0.42) * Math.min(1.6, atkSpd);
      this.orbitAngle += rotSpeed * dt;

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
            const kx = enemy.x - this.px;
            const ky = enemy.y - this.py;
            const kd = Math.hypot(kx, ky) || 1;
            const push = enemy.kind === 'boss' ? 4 : orbitLv === 5 ? 24 : 14;
            const pushed = resolveWorldCollision(
              this.world,
              enemy.x + (kx / kd) * push,
              enemy.y + (ky / kd) * push,
              enemy.radius,
            );
            enemy.x = pushed.x;
            enemy.y = pushed.y;
          }
        }
      }
    }

    // 4. Chain Lightning
    const zapLv = this.skills.chain_lightning ?? 0;
    if (zapLv > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        const first = this.findNearestEnemies(1, 430)[0];
        if (first) {
          this.triggerHeroAttackMotion(Math.atan2(first.y - this.py, first.x - this.px));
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

            let nextEnemy: Enemy | null = null;
            let bestD = 215;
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
        const maxRadius = 128 * (1 + (frostLv - 1) * 0.2);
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

  private hitsSolidBuilding(x: number, y: number, r: number): boolean {
    for (const s of this.world.structures) {
      if (s.kind === 'brazier' || s.kind === 'crates') continue; // Projectiles fly over low braziers/crates
      if (s.circular) {
        if (Math.hypot(x - s.x, y - s.y) < s.w * 0.45 + r) return true;
      } else {
        if (
          x > s.x - s.w * 0.5 - r &&
          x < s.x + s.w * 0.5 + r &&
          y > s.y - s.h * 0.5 - r &&
          y < s.y + s.h * 0.5 + r
        ) {
          return true;
        }
      }
    }
    return false;
  }

  private updateProjectiles(dt: number): void {
    const alive: Projectile[] = [];
    for (const p of this.projectiles) {
      if (!p.trail) p.trail = [];
      p.trail.push({ x: p.x, y: p.y });
      const maxTrail = p.kind === 'fireball' ? 9 : p.kind === 'arcane' ? 8 : 6;
      if (p.trail.length > maxTrail) p.trail.shift();

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.age = (p.age ?? 0) + dt;
      if (p.life <= 0) continue;

      // Ambient magic sparks & embers shedding off spells in flight
      if (!p.fromEnemy && p.kind === 'fireball' && Math.random() < 0.72) {
        const a = Math.atan2(-p.vy, -p.vx) + (Math.random() - 0.5) * 1.1;
        const spd = 28 + Math.random() * 68;
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 7,
          y: p.y + (Math.random() - 0.5) * 7,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2.2 + Math.random() * 2.6,
          life: 0.28,
          maxLife: 0.28,
          color: Math.random() < 0.45 ? '#fef08a' : '#fb923c',
          shape: 'spark',
        });
      } else if (!p.fromEnemy && p.kind === 'arcane' && Math.random() < 0.42) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 6,
          y: p.y + (Math.random() - 0.5) * 6,
          vx: -p.vx * 0.1 + (Math.random() - 0.5) * 35,
          vy: -p.vy * 0.1 + (Math.random() - 0.5) * 35,
          size: 1.8 + Math.random() * 2,
          life: 0.2,
          maxLife: 0.2,
          color: p.color === '#fde047' ? '#fef08a' : '#7dd3fc',
          shape: 'star',
        });
      } else if (p.kind === 'boss_orb' && Math.random() < 0.4) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 6,
          y: p.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 32,
          vy: (Math.random() - 0.5) * 32,
          size: 2.2,
          life: 0.22,
          maxLife: 0.22,
          color: '#fb7185',
          shape: 'dot',
        });
      }

      // Projectiles collide with medieval houses & castle walls
      if (this.hitsSolidBuilding(p.x, p.y, p.radius)) {
        if (!p.fromEnemy && p.kind === 'fireball') {
          this.explodeFireball(p.x, p.y, p.explosionRadius, p.damage, p.isCrit);
        } else {
          for (let k = 0; k < 6; k++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 55 + Math.random() * 85;
            this.particles.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              size: 2.4,
              life: 0.22,
              maxLife: 0.22,
              color: p.color,
              shape: 'spark',
            });
          }
        }
        continue;
      }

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
            // Crisp directional arcane slash spark burst on hit
            for (let k = 0; k < 6; k++) {
              const a = Math.atan2(p.vy, p.vx) + (Math.random() - 0.5) * 1.8;
              const spd = 80 + Math.random() * 120;
              this.particles.push({
                x: p.x,
                y: p.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                size: 2.5 + Math.random() * 2,
                life: 0.22,
                maxLife: 0.22,
                color: k % 2 === 0 ? '#ffffff' : p.color,
                shape: k === 0 ? 'star' : 'spark',
              });
            }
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
    this.addShake(0.18, 5.2);
    // Double concentric fire blast shockwaves (outer crimson wave + inner golden nova)
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: radius * 1.06,
      life: 0.36,
      maxLife: 0.36,
      color: '#ef4444',
      lineWidth: 6,
    });
    this.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius: radius * 0.72,
      life: 0.24,
      maxLife: 0.24,
      color: '#fde047',
      lineWidth: 4.5,
    });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 70 + Math.random() * 195;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 4.2,
        life: 0.34 + Math.random() * 0.16,
        maxLife: 0.5,
        color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fb923c' : '#ef4444',
        shape: i % 4 === 0 ? 'star' : 'spark',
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

    // Impact starburst flash (bigger golden nova on Crit!)
    const burstCount = isCrit ? 8 : 3;
    for (let i = 0; i < burstCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (isCrit ? 90 : 55) + Math.random() * 90;
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isCrit ? 3.4 : 2.2,
        life: isCrit ? 0.26 : 0.18,
        maxLife: isCrit ? 0.26 : 0.18,
        color: isCrit ? (i % 2 === 0 ? '#fef08a' : '#f59e0b') : customColor ?? '#e0f2fe',
        shape: i === 0 ? 'star' : 'spark',
      });
    }
    if (isCrit) {
      this.shockwaves.push({
        x: enemy.x,
        y: enemy.y,
        radius: 6,
        maxRadius: 34,
        life: 0.18,
        maxLife: 0.18,
        color: '#fde047',
        lineWidth: 2.5,
      });
    }

    const color = isCrit ? '#fde047' : customColor ?? '#f8fafc';
    this.spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 16,
      enemy.y - enemy.radius - 12,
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

    this.pickups.push({
      x: enemy.x,
      y: enemy.y,
      kind: 'exp',
      value: enemy.expValue,
      magnetized: false,
      bobOffset: Math.random() * Math.PI * 2,
    });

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

    if (enemy.kind === 'boss') {
      this.addShake(0.45, 10);
      if (!STAGE_GATE_WAVES.has(this.wave)) {
        this.showBanner(`보스 격파! 대량 보물 획득!`, 2.4);
      }
      this.pickups.push({ x: enemy.x + 18, y: enemy.y, kind: 'magnet', value: 1, magnetized: false, bobOffset: 0 });
      this.pickups.push({ x: enemy.x - 18, y: enemy.y, kind: 'heal', value: 1, magnetized: false, bobOffset: 1 });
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
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const slowFactor = e.slowTimer > 0 ? 0.5 : 1;

      if (e.kind === 'archer' && dist < 230 && dist > 125) {
        e.vx *= 0.85;
        e.vy *= 0.85;
      } else {
        e.vx = (dx / dist) * e.speed * slowFactor;
        e.vy = (dy / dist) * e.speed * slowFactor;
      }

      // Resolve world building collision for ground enemies (wraith & dragon glide freely over low walls)
      const nextX = e.x + e.vx * dt;
      const nextY = e.y + e.vy * dt;
      if (e.kind === 'wraith') {
        e.x = Math.max(-this.world.config.worldHalfW + 36, Math.min(this.world.config.worldHalfW - 36, nextX));
        e.y = Math.max(-this.world.config.worldHalfH + 36, Math.min(this.world.config.worldHalfH - 36, nextY));
      } else {
        const res = resolveWorldCollision(this.world, nextX, nextY, e.radius);
        e.x = res.x;
        e.y = res.y;
      }

      // Footstep dust / wraith spirit trail
      e.stepDustTimer -= dt;
      if (e.stepDustTimer <= 0 && Math.hypot(e.vx, e.vy) > 25) {
        if (e.kind === 'golem' || e.kind === 'goblin') {
          e.stepDustTimer = e.kind === 'golem' ? 0.36 : 0.28;
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * 14,
            y: e.y + e.radius * 0.8,
            vx: (Math.random() - 0.5) * 18,
            vy: -10,
            size: e.kind === 'golem' ? 4 : 2.2,
            life: 0.28,
            maxLife: 0.28,
            color: 'rgba(148, 163, 184, 0.45)',
          });
        } else if (e.kind === 'wraith') {
          e.stepDustTimer = 0.14;
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * 12,
            y: e.y + 8,
            vx: -e.vx * 0.15,
            vy: -12,
            size: 3.2,
            life: 0.32,
            maxLife: 0.32,
            color: 'rgba(103, 232, 249, 0.5)',
          });
        } else {
          e.stepDustTimer = 0.5;
        }
      }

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

      // Archer bow charge + arrow fire
      if (e.kind === 'archer') {
        e.attackCooldown -= dt;
        e.chargeRatio = e.attackCooldown < 0.65 && dist < 350 ? Math.min(1, (0.65 - e.attackCooldown) / 0.65) : 0;
        if (e.attackCooldown <= 0 && dist < 350) {
          e.attackCooldown = 2.4;
          e.chargeRatio = 0;
          const speed = 230;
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
        e.chargeRatio = e.attackCooldown < 0.7 ? Math.min(1, (0.7 - e.attackCooldown) / 0.7) : 0;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 3.2;
          e.chargeRatio = 0;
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
          if (e.slamTimer <= 0 && dist < 340) {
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
    this.spawnFloatingText(this.px, this.py - 28, `-${dmg}`, '#f43f5e', 1.12);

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
        const pullSpeed = 480;
        pk.x += (dx / dist) * pullSpeed * dt;
        pk.y += (dy / dist) * pullSpeed * dt;
      }

      if (dist < 24) {
        if (pk.kind === 'exp') {
          this.gainExp(Math.round(pk.value * this.getExpMultiplier()));
          soundEngine.playPickup('gem');
        } else if (pk.kind === 'gold') {
          this.goldEarned += pk.value;
          soundEngine.playPickup('gold');
          this.spawnFloatingText(this.px, this.py - 24, `+${pk.value}G`, '#fbbf24', 0.88);
        } else if (pk.kind === 'heal') {
          const heal = Math.round(this.maxHp * 0.28);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          soundEngine.playPickup('special');
          this.spawnFloatingText(this.px, this.py - 30, `+${heal} HP`, '#4ade80', 1.15);
        } else if (pk.kind === 'magnet') {
          for (const other of this.pickups) {
            if (other.kind === 'exp' || other.kind === 'gold') other.magnetized = true;
          }
          soundEngine.playPickup('special');
          this.spawnFloatingText(this.px, this.py - 32, '영혼 자석 발동!', '#818cf8', 1.15);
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
          this.spawnFloatingText(this.px, this.py - 32, '천벌의 두루마리!', '#fde047', 1.18);
          const smiteDmg = this.getAttackPower() * 3.8;
          for (const e of this.enemies) {
            if (Math.hypot(e.x - this.px, e.y - this.py) < 440) {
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
        const bonus = Math.round(35 * this.getGoldMultiplier());
        this.goldEarned += bonus;
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.25));
        this.spawnFloatingText(this.px, this.py - 28, `만렙 보상 +${bonus}G`, '#fde047', 1.15);
      }
    }
  }

  private generateSkillChoices(): SkillChoice[] {
    const eligible = ALL_SKILL_IDS.filter((id) => (this.skills[id] ?? 0) < SKILLS[id].maxLevel);
    if (eligible.length === 0) return [];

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

    this.afterimages = this.afterimages.filter((a) => {
      a.life -= dt;
      return a.life > 0;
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
      startStage: this.startStage,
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
      stage: this.stage,
      stageName: this.world.config.name,
      portalActive: this.portalActive,
      transition: this.transitionInfo,
      kills: this.kills,
      goldEarned: this.goldEarned,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      ultCharge: Math.floor(this.ultCharge),
      dashCooldown: Number(this.dashCooldown.toFixed(2)),
      dashMaxCooldown: this.getDashMaxCooldown(),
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
    ctx.fillStyle = this.world.config.bgColor;
    ctx.fillRect(0, 0, w, h);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }

    const camX = w / 2 - this.px + shakeX;
    const camY = h / 2 - this.py + shakeY;

    ctx.translate(camX, camY);

    drawDungeonGround(ctx, this.world, this.px, this.py, w, h, this.animTime);
    this.drawDungeonPortal(ctx);
    drawDungeonStructures(ctx, this.world, this.px, this.py, w, h, this.animTime);
    this.drawPickups(ctx);
    this.drawBossTelegraphs(ctx);
    this.drawShockwaves(ctx);
    this.drawAfterimages(ctx);
    this.drawEnemies(ctx);
    this.drawHero(ctx);
    this.drawPortalGuideArrow(ctx);
    this.drawOrbitBlades(ctx);
    this.drawProjectiles(ctx);
    this.drawLightning(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // Dark fantasy vignette
    const vig = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.36,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.74,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,12,0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Compact Circular Mini-Map Radar (top-right below Wave pill)
    this.drawMiniMap(ctx, w);
  }

  private drawDungeonPortal(ctx: CanvasRenderingContext2D): void {
    const { portalX, portalY } = this.world.config;
    if (!this.portalActive) {
      // Dormant stone rune pad in front of the northern castle gate
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(portalX, portalY, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Active swirling dimensional portal!
    ctx.save();
    ctx.translate(portalX, portalY);

    const pulse = 1 + Math.sin(this.animTime * 6) * 0.08;
    const outerGlow = ctx.createRadialGradient(0, 0, 12, 0, 0, 96 * pulse);
    outerGlow.addColorStop(0, 'rgba(192, 132, 252, 0.78)');
    outerGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.42)');
    outerGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 96 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating rune rings
    ctx.rotate(this.animTime * 2.2);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-this.animTime * 4.5);
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Core vortex
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Floating Korean label above portal
    ctx.save();
    ctx.font = '900 13px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3.5;
    const label = '✦ 다음 던전 포털 ✦';
    const bob = Math.sin(this.animTime * 5) * 4;
    ctx.strokeText(label, portalX, portalY - 68 + bob);
    ctx.fillStyle = '#fde047';
    ctx.fillText(label, portalX, portalY - 68 + bob);
    ctx.restore();
  }

  private drawPortalGuideArrow(ctx: CanvasRenderingContext2D): void {
    if (!this.portalActive) return;
    const dx = this.world.config.portalX - this.px;
    const dy = this.world.config.portalY - this.py;
    const dist = Math.hypot(dx, dy);
    if (dist < 130) return;

    const angle = Math.atan2(dy, dx);
    const orbit = 64;
    const ax = this.px + Math.cos(angle) * orbit;
    const ay = this.py + Math.sin(angle) * orbit;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const meters = Math.max(1, Math.round(dist / 36));
    ctx.save();
    ctx.font = '800 11px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 3;
    const tx = this.px + Math.cos(angle) * (orbit + 22);
    const ty = this.py + Math.sin(angle) * (orbit + 22);
    ctx.strokeText(`포털 ${meters}m`, tx, ty);
    ctx.fillStyle = '#fde047';
    ctx.fillText(`포털 ${meters}m`, tx, ty);
    ctx.restore();
  }

  private drawMiniMap(ctx: CanvasRenderingContext2D, viewW: number): void {
    const hasBoss = this.enemies.some((e) => e.kind === 'boss');
    const r = 38;
    const cx = viewW - r - 12;
    const cy = (hasBoss ? 158 : 66) + r;
    const scale = (r - 4) / this.world.config.worldHalfW;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 11, 20, 0.78)';
    ctx.fill();
    ctx.clip();

    // Roads on minimap
    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(cx - 3, cy - r, 6, r * 2);
    ctx.fillRect(cx - r, cy - 3, r * 2, 6);

    // Buildings & Towers on minimap
    for (const s of this.world.structures) {
      if (s.kind === 'brazier' || s.kind === 'crates') continue;
      const mx = cx + s.x * scale;
      const my = cy + s.y * scale;
      ctx.fillStyle =
        s.kind === 'tree'
          ? 'rgba(34, 197, 94, 0.45)'
          : s.kind === 'house'
            ? 'rgba(217, 119, 6, 0.58)'
            : 'rgba(148, 163, 184, 0.6)';
      const mw = Math.max(2.5, s.w * scale);
      const mh = Math.max(2.5, s.h * scale);
      ctx.fillRect(mx - mw / 2, my - mh / 2, mw, mh);
    }

    // Enemies on minimap
    for (const e of this.enemies) {
      const mx = cx + e.x * scale;
      const my = cy + e.y * scale;
      ctx.fillStyle = e.kind === 'boss' ? '#fde047' : '#fb7185';
      ctx.beginPath();
      ctx.arc(mx, my, e.kind === 'boss' ? 3.5 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active portal beacon on minimap
    if (this.portalActive) {
      const px = cx + this.world.config.portalX * scale;
      const py = cy + this.world.config.portalY * scale;
      const pr = 4 + Math.sin(this.animTime * 8) * 1.5;
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hero dot on minimap
    const hx = cx + this.px * scale;
    const hy = cy + this.py * scale;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    // Minimap crisp circular rim
    ctx.save();
    ctx.strokeStyle = this.portalActive ? 'rgba(250, 204, 21, 0.75)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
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

      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius * pct, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawAfterimages(ctx: CanvasRenderingContext2D): void {
    const heroSheet = spriteBank.getHeroSheet(this.save.selectedHero);
    for (const a of this.afterimages) {
      const alpha = (a.life / a.maxLife) * 0.45;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(a.x, a.y - 6);
      ctx.scale(a.flipX ? -1 : 1, 1);
      if (heroSheet) {
        const sx = heroSheet.cellW; // Frame 1 (dynamic stride pose)
        const sy = 0;
        const src = heroSheet.flashCanvas ?? heroSheet.image;
        ctx.drawImage(src, sx, sy, heroSheet.cellW, heroSheet.cellH, -37, -37, 74, 74);
      } else {
        const sprite = spriteBank.get(a.spriteKey);
        if (sprite) {
          ctx.drawImage(sprite.flashCanvas ?? sprite.image, -34, -34, 68, 68);
        }
      }
      ctx.restore();
    }
  }

  private drawAnimatedFeet(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    phase: number,
    strideX: number,
    liftY: number,
    footRadius: number,
    color: string,
  ): void {
    const leftLift = Math.max(0, Math.sin(phase)) * liftY;
    const rightLift = Math.max(0, -Math.sin(phase)) * liftY;
    const leftOffsetX = Math.cos(phase) * strideX;
    const rightOffsetX = -Math.cos(phase) * strideX;

    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.ellipse(x - footRadius * 1.15 + leftOffsetX, y - leftLift, footRadius * 1.15, footRadius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(x + footRadius * 1.15 + rightOffsetX, y - rightLift, footRadius * 1.15, footRadius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawEnemies(ctx: CanvasRenderingContext2D): void {
    const sorted = [...this.enemies].sort((a, b) => a.y - b.y);

    for (const e of sorted) {
      const isFlash = e.hitFlash > 0;
      const isSlowed = e.slowTimer > 0;
      const speedMag = Math.hypot(e.vx, e.vy);
      const isWalking = speedMag > 16;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.46)';
      ctx.beginPath();
      ctx.ellipse(
        e.x,
        e.y + e.radius * 0.88,
        e.radius * (e.kind === 'boss' ? 1.08 : 0.96),
        e.radius * 0.38,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Boss pulsing crimson aura + wingbeat gust rings
      if (e.kind === 'boss') {
        const pulse = 1.6 + Math.sin(this.animTime * 4) * 0.14;
        const aura = ctx.createRadialGradient(e.x, e.y, e.radius * 0.4, e.x, e.y, e.radius * pulse);
        aura.addColorStop(0, 'rgba(244, 63, 94, 0.42)');
        aura.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated stepping feet under walking bipedal monsters
      if (isWalking && (e.kind === 'goblin' || e.kind === 'archer' || e.kind === 'golem')) {
        const strideFreq = e.kind === 'goblin' ? 14 : e.kind === 'golem' ? 7.5 : 10;
        const footColor = e.kind === 'golem' ? '#334155' : e.kind === 'goblin' ? '#991b1b' : '#cbd5e1';
        this.drawAnimatedFeet(
          ctx,
          e.x,
          e.y + e.radius * 0.82,
          this.animTime * strideFreq + e.phaseOffset,
          e.kind === 'golem' ? 6 : 5,
          e.kind === 'golem' ? 4 : 5,
          e.kind === 'golem' ? 6 : 3.8,
          footColor,
        );
      }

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
      let bobY = 0;
      let scaleX = 1;
      let scaleY = 1;
      let tilt = 0;

      if (e.kind === 'slime') {
        const s = Math.sin(this.animTime * 8 + e.phaseOffset);
        scaleX = 1 + s * 0.13;
        scaleY = 1 - s * 0.12;
        bobY = -Math.max(0, -s) * 8;
      } else if (e.kind === 'wraith') {
        bobY = Math.sin(this.animTime * 4.8 + e.phaseOffset) * 6 - 4;
        tilt = Math.sin(this.animTime * 3 + e.phaseOffset) * 0.08;
      } else if (e.kind === 'boss') {
        const wingBeat = Math.sin(this.animTime * 5.2);
        scaleX = 1 + wingBeat * 0.045;
        scaleY = 1 - wingBeat * 0.035;
        bobY = wingBeat * 5 - (e.slamTelegraph ? 6 : 0);
      } else {
        const freq = e.kind === 'goblin' ? 14 : e.kind === 'golem' ? 7.5 : 10;
        const step = Math.sin(this.animTime * freq + e.phaseOffset);
        bobY = isWalking ? -Math.abs(step) * (e.kind === 'goblin' ? 6 : 4) : Math.sin(this.animTime * 4 + e.phaseOffset) * 1.2;
        tilt = isWalking ? step * (e.kind === 'golem' ? 0.09 : 0.11) : 0;
        // Archer pulls back slightly while charging bow
        if (e.kind === 'archer' && e.chargeRatio > 0) {
          tilt = -e.chargeRatio * 0.12;
          scaleX = 1 - e.chargeRatio * 0.06;
        }
      }

      const playerIsLeft = this.px < e.x;
      const flipX = e.kind === 'boss' ? !playerIsLeft : playerIsLeft;

      ctx.translate(e.x, e.y + bobY);
      if (tilt !== 0) ctx.rotate(tilt);
      ctx.scale(flipX ? -scaleX : scaleX, scaleY);

      if (sprite) {
        const drawSize =
          e.kind === 'boss'
            ? 140
            : e.kind === 'golem'
              ? 80
              : e.kind === 'archer' || e.kind === 'wraith'
                ? 62
                : e.kind === 'goblin'
                  ? 55
                  : 48;
        const half = drawSize / 2;
        ctx.drawImage(sprite.image, -half, -half - drawSize * 0.08, drawSize, drawSize);

        if (isFlash && sprite.flashCanvas) {
          ctx.globalAlpha = 0.78;
          ctx.drawImage(sprite.flashCanvas, -half, -half - drawSize * 0.08, drawSize, drawSize);
          ctx.globalAlpha = 1;
        }
      } else {
        ctx.fillStyle = isFlash ? '#ffffff' : isSlowed ? '#38bdf8' : e.color;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Archer bow-draw fiery glint / Boss fire breath charge glint
      if (e.chargeRatio > 0.05) {
        const dir = Math.atan2(this.py - e.y, this.px - e.x);
        const gx = e.x + Math.cos(dir) * (e.radius * 0.85);
        const gy = e.y + Math.sin(dir) * (e.radius * 0.85) - 4;
        ctx.save();
        ctx.fillStyle = e.kind === 'boss' ? '#f43f5e' : '#fb923c';
        ctx.globalAlpha = 0.55 + e.chargeRatio * 0.45;
        ctx.beginPath();
        ctx.arc(gx, gy, 3 + e.chargeRatio * (e.kind === 'boss' ? 11 : 6), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (e.kind !== 'boss' && e.hp < e.maxHp) {
        const bw = Math.max(28, e.radius * 1.9);
        const bx = e.x - bw / 2;
        const by = e.y - e.radius - 20;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }
  }

  private drawHero(ctx: CanvasRenderingContext2D): void {
    const hero = HEROES[this.save.selectedHero];
    const blink = this.invulnTimer > 0 && this.dashTimer <= 0 && Math.floor(this.invulnTimer * 18) % 2 === 0;
    const isMoving = this.pWalkTime > 0 && this.dashTimer <= 0;
    const heroSheet = spriteBank.getHeroSheet(this.save.selectedHero);

    // Subtle magnet pickup ring
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(this.px, this.py, this.getPickupRadius(), 0, Math.PI * 2);
    ctx.stroke();

    // Hero glow aura
    const glow = ctx.createRadialGradient(this.px, this.py, 4, this.px, this.py, 48);
    glow.addColorStop(0, `${hero.accentColor}48`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(this.px, this.py, 48, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 22, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fallback procedural stepping feet only when animated sprite sheet isn't loaded yet
    if (isMoving && !heroSheet) {
      const bootColor =
        this.save.selectedHero === 'knight'
          ? '#334155'
          : this.save.selectedHero === 'pyromancer'
            ? '#7f1d1d'
            : '#312e81';
      this.drawAnimatedFeet(ctx, this.px, this.py + 20, this.pWalkTime, 6.5, 5.5, 4.4, bootColor);
    }

    const spriteKey = `hero_${this.save.selectedHero}` as SpriteKey;
    const sprite = spriteBank.get(spriteKey);

    ctx.save();
    const strideSin = Math.sin(this.pWalkTime);
    const bobY =
      this.dashTimer > 0
        ? -6
        : isMoving
          ? -Math.abs(strideSin) * (heroSheet ? 3.2 : 6.5)
          : Math.sin(this.animTime * 3.8) * 1.8;

    // Attack lunge offset toward target
    const atkPct = this.pAttackAnim / 0.22;
    const lungeX = atkPct > 0 ? Math.cos(this.pAttackAngle) * Math.sin(atkPct * Math.PI) * 6.5 : 0;
    const lungeY = atkPct > 0 ? Math.sin(this.pAttackAngle) * Math.sin(atkPct * Math.PI) * 6.5 : 0;

    const walkTilt = isMoving ? strideSin * (heroSheet ? 0.04 : 0.085) : 0;
    const totalTilt = this.pLean + walkTilt;
    const stretchX = this.dashTimer > 0 ? 1.14 : isMoving ? 1 - Math.abs(strideSin) * 0.025 : 1;
    const stretchY =
      this.dashTimer > 0
        ? 0.9
        : isMoving
          ? 1 + Math.abs(strideSin) * 0.03
          : 1 + Math.sin(this.animTime * 3.8) * 0.025;

    ctx.translate(this.px + lungeX, this.py + bobY + lungeY - 6);
    if (totalTilt !== 0) ctx.rotate(totalTilt);
    ctx.scale(this.pFlipX ? -stretchX : stretchX, stretchY);

    if (heroSheet) {
      const frameIdx =
        this.dashTimer > 0
          ? 1
          : isMoving
            ? Math.floor(this.pWalkTime * 0.72) % heroSheet.frameCount
            : 0;
      const col = frameIdx % heroSheet.cols;
      const row = Math.floor(frameIdx / heroSheet.cols);
      const sx = col * heroSheet.cellW;
      const sy = row * heroSheet.cellH;
      const drawSize = 76;
      const half = drawSize / 2;
      ctx.drawImage(
        heroSheet.image,
        sx,
        sy,
        heroSheet.cellW,
        heroSheet.cellH,
        -half,
        -half,
        drawSize,
        drawSize,
      );
      if (blink && heroSheet.flashCanvas) {
        ctx.globalAlpha = 0.72;
        ctx.drawImage(
          heroSheet.flashCanvas,
          sx,
          sy,
          heroSheet.cellW,
          heroSheet.cellH,
          -half,
          -half,
          drawSize,
          drawSize,
        );
        ctx.globalAlpha = 1;
      }
    } else if (sprite) {
      const drawSize = 70;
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

    // Weapon swing / Spellcast hand arc motion on attack!
    if (this.pAttackAnim > 0) {
      const progress = 1 - this.pAttackAnim / 0.22;
      const alpha = Math.sin(progress * Math.PI) * 0.92;
      ctx.save();
      ctx.translate(this.px, this.py - 2);
      ctx.rotate(this.pAttackAngle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;

      if (this.save.selectedHero === 'knight') {
        // Lush sweeping cyan-gold crescent sword wave
        const sweepStart = -1.15 + progress * 0.55;
        const sweepEnd = 1.05 + progress * 0.55;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 11 * (1 - progress * 0.35);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(8, 0, 34, sweepStart, sweepEnd);
        ctx.stroke();

        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(8, 0, 32, sweepStart + 0.12, sweepEnd - 0.08);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(8, 0, 31, sweepStart + 0.22, sweepEnd - 0.15);
        ctx.stroke();
      } else if (this.save.selectedHero === 'pyromancer') {
        // Spinning blazing arcane rune seal in front of staff
        const r = 10 + progress * 16;
        ctx.translate(24, 0);
        ctx.rotate(progress * 2.4);
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a + Math.PI * 0.75) * r, Math.sin(a + Math.PI * 0.75) * r);
        }
        ctx.stroke();
      } else {
        // Assassin twin luminous violet-cyan lightning fang X-slash
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(10, -18);
        ctx.lineTo(42, 18);
        ctx.moveTo(10, 18);
        ctx.lineTo(42, -18);
        ctx.stroke();

        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(12, -16);
        ctx.lineTo(40, 16);
        ctx.moveTo(12, 16);
        ctx.lineTo(40, -16);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Compact HP bar below hero
    const bw = 46;
    const bx = this.px - bw / 2;
    const by = this.py + 29;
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
    const orbitRadius = orbitLv === 5 ? 94 : 78 + orbitLv * 3;
    const isAwakened = orbitLv === 5;

    ctx.save();
    ctx.strokeStyle = isAwakened ? 'rgba(254, 240, 138, 0.22)' : 'rgba(251, 191, 36, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.px, this.py, orbitRadius, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < bladeCount; i++) {
      const a = this.orbitAngle + (i / bladeCount) * Math.PI * 2;
      const bx = this.px + Math.cos(a) * orbitRadius;
      const by = this.py + Math.sin(a) * orbitRadius;

      // Glowing motion-blur crescent arc trailing behind each blade
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = isAwakened ? 'rgba(254, 240, 138, 0.52)' : 'rgba(251, 191, 36, 0.42)';
      ctx.lineWidth = isAwakened ? 7 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(this.px, this.py, orbitRadius, a - 0.48, a);
      ctx.stroke();
      ctx.restore();

      // Detailed glowing spectral broadsword
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a + Math.PI / 2);
      ctx.shadowColor = isAwakened ? '#fde047' : '#f59e0b';
      ctx.shadowBlur = 12;
      // Blade body
      ctx.fillStyle = isAwakened ? '#fef9c3' : '#fde047';
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(4.5, -2);
      ctx.lineTo(2.5, 6);
      ctx.lineTo(-2.5, 6);
      ctx.lineTo(-4.5, -2);
      ctx.closePath();
      ctx.fill();
      // White hot inner fuller
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(1.8, 3);
      ctx.lineTo(-1.8, 3);
      ctx.closePath();
      ctx.fill();
      // Golden crossguard & pommel
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-6, 5, 12, 2.6);
      ctx.fillRect(-1.5, 7, 3, 5);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.projectiles) {
      const angle = Math.atan2(p.vy, p.vx);
      const trail = p.trail;

      // 1. Luminous tapered ribbon trail behind projectile
      if (trail && trail.length >= 2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const t = i / trail.length;
          const prev = trail[i - 1];
          const curr = trail[i];
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = t * (p.kind === 'fireball' ? 0.58 : 0.45);
          ctx.lineWidth = Math.max(1.5, p.radius * (p.kind === 'fireball' ? 1.85 : 1.35) * t);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);

      if (p.kind === 'arcane') {
        // Glowing Runic Crescent Wave / Energy Spear (not a round bullet!)
        const isAwakened = p.color === '#fde047';
        ctx.globalCompositeOperation = 'lighter';

        // Outer soft aura halo
        const aura = ctx.createRadialGradient(2, 0, 2, 0, 0, p.radius * 3.1);
        aura.addColorStop(0, isAwakened ? 'rgba(254, 240, 138, 0.72)' : 'rgba(56, 189, 248, 0.68)');
        aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 3.1, 0, Math.PI * 2);
        ctx.fill();

        // Swept energy crescent blade head
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.radius * 2.5, 0);
        ctx.quadraticCurveTo(p.radius * 0.4, -p.radius * 1.65, -p.radius * 1.4, -p.radius * 1.45);
        ctx.quadraticCurveTo(-p.radius * 0.1, 0, -p.radius * 1.4, p.radius * 1.45);
        ctx.quadraticCurveTo(p.radius * 0.4, p.radius * 1.65, p.radius * 2.5, 0);
        ctx.closePath();
        ctx.fill();

        // Razor-white luminous core lance
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(p.radius * 2.1, 0);
        ctx.lineTo(-p.radius * 0.6, -p.radius * 0.55);
        ctx.lineTo(-p.radius * 1.3, 0);
        ctx.lineTo(-p.radius * 0.6, p.radius * 0.55);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'fireball') {
        // Blazing Meteor Comet with flickering fiery corona & tail tongues
        ctx.globalCompositeOperation = 'lighter';
        const flicker = 1 + Math.sin((p.age ?? 0) * 32) * 0.14;
        const r = p.radius * flicker;

        // Wide fiery heat glow
        const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.8);
        halo.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
        halo.addColorStop(0.42, 'rgba(251, 146, 60, 0.68)');
        halo.addColorStop(0.75, 'rgba(239, 68, 68, 0.32)');
        halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Swept crimson-orange flame comet tail
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(r * 1.15, 0);
        ctx.quadraticCurveTo(-r * 0.6, -r * 1.25, -r * 2.9, -r * 0.35);
        ctx.lineTo(-r * 2.1, 0);
        ctx.lineTo(-r * 2.9, r * 0.35);
        ctx.quadraticCurveTo(-r * 0.6, r * 1.25, r * 1.15, 0);
        ctx.closePath();
        ctx.fill();

        // Inner bright orange flame body
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(r * 1.05, 0);
        ctx.quadraticCurveTo(-r * 0.3, -r * 0.95, -r * 1.9, 0);
        ctx.quadraticCurveTo(-r * 0.3, r * 0.95, r * 1.05, 0);
        ctx.closePath();
        ctx.fill();

        // Incandescent white-gold magma core
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(r * 0.15, 0, r * 0.56, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'enemy_arrow') {
        // Flaming Skeleton Archer Arrow (wooden shaft + feathers + ember arrowhead)
        ctx.strokeStyle = '#d6b48c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();

        // Feathered fletching
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(-15, -4);
        ctx.moveTo(-8, 0);
        ctx.lineTo(-12, -3.5);
        ctx.moveTo(-11, 0);
        ctx.lineTo(-15, 4);
        ctx.moveTo(-8, 0);
        ctx.lineTo(-12, 3.5);
        ctx.stroke();

        // Glowing flame arrowhead
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(4, -4.5);
        ctx.lineTo(6, 0);
        ctx.lineTo(4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(8, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Swirling Crimson Boss Abyssal Orb
        ctx.globalCompositeOperation = 'lighter';
        const spin = (p.age ?? 0) * 8;
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 2.4);
        glow.addColorStop(0, 'rgba(254, 205, 211, 0.95)');
        glow.addColorStop(0.45, 'rgba(244, 63, 94, 0.78)');
        glow.addColorStop(1, 'rgba(136, 19, 55, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.15, spin, spin + Math.PI * 1.25);
        ctx.stroke();

        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawLightning(ctx: CanvasRenderingContext2D): void {
    for (const bolt of this.lightningBolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Build jagged high-energy lightning path once per frame
      const jagged: Array<{ x: number; y: number }> = [];
      bolt.points.forEach((pt, idx) => {
        if (idx === 0) {
          jagged.push(pt);
        } else {
          const prev = bolt.points[idx - 1];
          const mid1X = prev.x + (pt.x - prev.x) * 0.35 + (Math.random() - 0.5) * 22;
          const mid1Y = prev.y + (pt.y - prev.y) * 0.35 + (Math.random() - 0.5) * 22;
          const mid2X = prev.x + (pt.x - prev.x) * 0.7 + (Math.random() - 0.5) * 22;
          const mid2Y = prev.y + (pt.y - prev.y) * 0.7 + (Math.random() - 0.5) * 22;
          jagged.push({ x: mid1X, y: mid1Y }, { x: mid2X, y: mid2Y }, pt);
        }
      });

      // Outer violet/cyan electric glow aura
      ctx.strokeStyle = bolt.color;
      ctx.shadowColor = bolt.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      jagged.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // White-hot inner lightning filament
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Bright electric spark node at each struck enemy
      for (let i = 1; i < bolt.points.length; i++) {
        const pt = bolt.points[i];
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6 * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D): void {
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;

      // Soft translucent radial energy fill inside expanding shockwave
      const grad = ctx.createRadialGradient(s.x, s.y, s.radius * 0.55, s.x, s.y, s.radius);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, s.color);
      ctx.fillStyle = grad;
      ctx.globalAlpha = alpha * 0.24;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();

      // Crisp outer wave ring
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth * (0.6 + alpha * 0.6);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.shape === 'spark') {
        // Directional luminous speed streak
        ctx.globalCompositeOperation = 'lighter';
        const angle = Math.atan2(p.vy, p.vx);
        const len = Math.max(5, Math.hypot(p.vx, p.vy) * 0.065) * (0.45 + alpha * 0.55);
        ctx.translate(p.x, p.y);
        ctx.rotate(angle);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, p.size * 0.72);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(len * 0.4, 0);
        ctx.stroke();
      } else if (p.shape === 'star') {
        // Crisp 4-point arcane/crit starburst flare
        ctx.globalCompositeOperation = 'lighter';
        const r = p.size * (1.4 + (1 - alpha) * 1.1);
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.6);
        ctx.lineTo(r * 0.38, -r * 0.38);
        ctx.lineTo(r * 1.6, 0);
        ctx.lineTo(r * 0.38, r * 0.38);
        ctx.lineTo(0, r * 1.6);
        ctx.lineTo(-r * 0.38, r * 0.38);
        ctx.lineTo(-r * 1.6, 0);
        ctx.lineTo(-r * 0.38, -r * 0.38);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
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
