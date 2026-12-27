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

export interface LoadedSprite {
  image: HTMLImageElement;
  flashCanvas: HTMLCanvasElement | null;
  ready: boolean;
}

class SpriteBank {
  private sprites = new Map<SpriteKey, LoadedSprite>();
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
  }

  public get(key: SpriteKey): LoadedSprite | null {
    if (!this.initialized) this.preloadAll();
    const entry = this.sprites.get(key);
    return entry && entry.ready ? entry : null;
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
