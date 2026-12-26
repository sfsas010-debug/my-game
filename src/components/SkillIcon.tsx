import {
  Crosshair,
  Flame,
  Heart,
  Magnet,
  Pickaxe,
  Shield,
  Snowflake,
  Sparkles,
  Sword,
  Swords,
  Wand2,
  Wind,
  Zap,
  Coins,
} from 'lucide-react';
import type { SkillId, UpgradeId } from '../game/types';

export function SkillIcon({ id, className = 'w-5 h-5' }: { id: SkillId; className?: string }) {
  switch (id) {
    case 'arcane_bolt':
      return <Wand2 className={className} />;
    case 'fireball':
      return <Flame className={className} />;
    case 'orbit_blades':
      return <Swords className={className} />;
    case 'chain_lightning':
      return <Zap className={className} />;
    case 'frost_nova':
      return <Snowflake className={className} />;
    case 'berserk':
      return <Sword className={className} />;
    case 'haste':
      return <Wind className={className} />;
    case 'crit':
      return <Crosshair className={className} />;
    case 'magnet':
      return <Magnet className={className} />;
    case 'vitality':
      return <Heart className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function UpgradeIcon({ id, className = 'w-5 h-5' }: { id: UpgradeId; className?: string }) {
  switch (id) {
    case 'attack':
      return <Sword className={className} />;
    case 'health':
      return <Shield className={className} />;
    case 'speed':
      return <Wind className={className} />;
    case 'crit':
      return <Crosshair className={className} />;
    case 'greed':
      return <Coins className={className} />;
    case 'idle_mine':
      return <Pickaxe className={className} />;
  }
}
