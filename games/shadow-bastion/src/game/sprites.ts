import type { HeroId } from './types';

export type SpriteKey =
  | 'hero_knight'
  | 'hero_pyromancer'
  | 'hero_assassin'
  | 'enemy_slime'
  | 'enemy_goblin'
  | 'enemy_archer'
  | 'enemy_golem'
  | 'enemy_wraith'
  | 'enemy_boss';

export type HeroSheetKey = 'hero_knight_walk' | 'hero_pyromancer_walk' | 'hero_assassin_walk';

export type PropSpriteKey =
  | 'prop_house_red'
  | 'prop_house_blue'
  | 'prop_house_smithy'
  | 'prop_house_tavern'
  | 'prop_house_barn'
  | 'prop_castle_gate'
  | 'prop_ruin_arch'
  | 'prop_well'
  | 'prop_tree'
  | 'prop_tree_autumn'
  | 'prop_tree_deep'
  | 'prop_tower'
  | 'prop_watchtower'
  | 'prop_wall_intact'
  | 'prop_wall_ruined'
  | 'prop_crates'
  | 'prop_brazier'
  | 'prop_obelisk';

export type GroundTileKey = 'village' | 'castle' | 'sanctum';

export const HERO_SPRITE_URL: Record<HeroId, string> = {
  knight: './sprites/hero_knight.png',
  pyromancer: './sprites/hero_pyromancer.png',
  assassin: './sprites/hero_assassin.png',
};

const SPRITE_URLS: Record<SpriteKey, string> = {
  hero_knight: './sprites/hero_knight.png',
  hero_pyromancer: './sprites/hero_pyromancer.png',
  hero_assassin: './sprites/hero_assassin.png',
  enemy_slime: './sprites/enemy_slime.png',
  enemy_goblin: './sprites/enemy_goblin.png',
  enemy_archer: './sprites/enemy_archer.png',
  enemy_golem: './sprites/enemy_golem.png',
  enemy_wraith: './sprites/enemy_wraith.png',
  enemy_boss: './sprites/enemy_boss.png',
};

const HERO_SHEET_URLS: Record<HeroSheetKey, string> = {
  hero_knight_walk: './sprites/hero_knight_walk.png',
  hero_pyromancer_walk: './sprites/hero_pyromancer_walk.png',
  hero_assassin_walk: './sprites/hero_assassin_walk.png',
};

const PROP_URLS: Record<PropSpriteKey, string> = {
  prop_house_red: './props/prop_house_red.png',
  prop_house_blue: './props/prop_house_blue.png',
  prop_house_smithy: './props/prop_house_smithy.png',
  prop_house_tavern: './props/prop_house_tavern.png',
  prop_house_barn: './props/prop_house_barn.png',
  prop_castle_gate: './props/prop_castle_gate.png',
  prop_ruin_arch: './props/prop_ruin_arch.png',
  prop_well: './props/prop_well.png',
  prop_tree: './props/prop_tree.png',
  prop_tree_autumn: './props/prop_tree_autumn.png',
  prop_tree_deep: './props/prop_tree_deep.png',
  prop_tower: './props/prop_tower.png',
  prop_watchtower: './props/prop_watchtower.png',
  prop_wall_intact: './props/prop_wall_intact.png',
  prop_wall_ruined: './props/prop_wall_ruined.png',
  prop_crates: './props/prop_crates.png',
  prop_brazier: './props/prop_brazier.png',
  prop_obelisk: './props/prop_obelisk.png',
};

const GROUND_TILE_URLS: Record<GroundTileKey, string> = {
  village: './tiles/ground_village.jpg',
  castle: './tiles/ground_castle.jpg',
  sanctum: './tiles/ground_sanctum.jpg',
};

export interface LoadedSprite {
  image: HTMLImageElement;
  flashCanvas: HTMLCanvasElement | null;
  ready: boolean;
}

export interface LoadedSpriteSheet extends LoadedSprite {
  cols: number;
  rows: number;
  frameCount: number;
  cellW: number;
  cellH: number;
}

class SpriteBank {
  private sprites = new Map<SpriteKey, LoadedSprite>();
  private heroSheets = new Map<HeroSheetKey, LoadedSpriteSheet>();
  private props = new Map<PropSpriteKey, LoadedSprite>();
  private groundTiles = new Map<GroundTileKey, { image: HTMLImageElement; ready: boolean }>();
  private initialized = false;

  public preloadAll(): void {
    if (this.initialized) return;
    this.initialized = true;

    (Object.keys(SPRITE_URLS) as SpriteKey[]).forEach((key) => {
      const img = new Image();
      const entry: LoadedSprite = {
        image: img,
        flashCanvas: null,
        ready: false,
      };
      img.onload = () => {
        entry.ready = true;
        entry.flashCanvas = this.createWhiteSilhouette(img);
      };
      img.src = SPRITE_URLS[key];
      this.sprites.set(key, entry);
    });

    (Object.keys(HERO_SHEET_URLS) as HeroSheetKey[]).forEach((key) => {
      const img = new Image();
      const entry: LoadedSpriteSheet = {
        image: img,
        flashCanvas: null,
        ready: false,
        cols: 2,
        rows: 2,
        frameCount: 4,
        cellW: 256,
        cellH: 256,
      };
      img.onload = () => {
        entry.cellW = Math.floor((img.naturalWidth || 512) / entry.cols);
        entry.cellH = Math.floor((img.naturalHeight || 512) / entry.rows);
        entry.ready = true;
        entry.flashCanvas = this.createWhiteSilhouette(img);
      };
      img.src = HERO_SHEET_URLS[key];
      this.heroSheets.set(key, entry);
    });

    (Object.keys(PROP_URLS) as PropSpriteKey[]).forEach((key) => {
      const img = new Image();
      const entry: LoadedSprite = {
        image: img,
        flashCanvas: null,
        ready: false,
      };
      img.onload = () => {
        entry.ready = true;
      };
      img.src = PROP_URLS[key];
      this.props.set(key, entry);
    });

    (Object.keys(GROUND_TILE_URLS) as GroundTileKey[]).forEach((key) => {
      const img = new Image();
      const entry = { image: img, ready: false };
      img.onload = () => {
        entry.ready = true;
      };
      img.src = GROUND_TILE_URLS[key];
      this.groundTiles.set(key, entry);
    });
  }

  public get(key: SpriteKey): LoadedSprite | null {
    if (!this.initialized) this.preloadAll();
    const entry = this.sprites.get(key);
    return entry && entry.ready ? entry : null;
  }

  public getHeroSheet(heroId: HeroId): LoadedSpriteSheet | null {
    if (!this.initialized) this.preloadAll();
    const key = `hero_${heroId}_walk` as HeroSheetKey;
    const entry = this.heroSheets.get(key);
    return entry && entry.ready ? entry : null;
  }

  public getProp(key: PropSpriteKey): HTMLImageElement | null {
    if (!this.initialized) this.preloadAll();
    const entry = this.props.get(key);
    return entry && entry.ready ? entry.image : null;
  }

  public getGroundTile(key: GroundTileKey): HTMLImageElement | null {
    if (!this.initialized) this.preloadAll();
    const entry = this.groundTiles.get(key);
    return entry && entry.ready ? entry.image : null;
  }

  private createWhiteSilhouette(img: HTMLImageElement): HTMLCanvasElement | null {
    try {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      return c;
    } catch {
      return null;
    }
  }
}

export const spriteBank = new SpriteBank();
