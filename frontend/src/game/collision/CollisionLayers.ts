/**
 * Collision layer bitmask definitions.
 *
 * Uses 32-bit integer bitmask for efficient layer filtering.
 * Each layer is a single bit; masks are combined with bitwise OR.
 */

export const CollisionLayer = {
  /** Static world geometry (walls, floor, static props) */
  World: 1 << 0,        // 0x00000001

  /** Player character */
  Player: 1 << 1,       // 0x00000002

  /** Monster / enemy entities */
  Monster: 1 << 2,      // 0x00000004

  /** Interactable objects (doors, switches, pumps, shelves) */
  Interaction: 1 << 3,  // 0x00000008

  /** Projectiles (if/when added) */
  Projectile: 1 << 4,   // 0x00000010

  /** Trigger volumes (detection zones, no collision response) */
  Trigger: 1 << 5,      // 0x00000020

  /** Default layer for colliders that don't specify one */
  Default: 1 << 0,      // World
} as const;

export type CollisionLayer = (typeof CollisionLayer)[keyof typeof CollisionLayer];

/**
 * Predefined collision masks for common queries.
 */
export const CollisionMask = {
  /** Everything that blocks movement */
  Solid: CollisionLayer.World | CollisionLayer.Interaction,

  /** What the player collides with */
  Player: CollisionLayer.World | CollisionLayer.Interaction | CollisionLayer.Monster,

  /** What monsters collide with */
  Monster: CollisionLayer.World | CollisionLayer.Interaction | CollisionLayer.Player,

  /** What projectiles collide with */
  Projectile: CollisionLayer.World | CollisionLayer.Interaction | CollisionLayer.Monster | CollisionLayer.Player,

  /** Raycast for line-of-sight (monster vision, interaction range) */
  LineOfSight: CollisionLayer.World | CollisionLayer.Interaction | CollisionLayer.Player | CollisionLayer.Monster,

  /** Raycast for interaction (only interactable objects) */
  Interaction: CollisionLayer.Interaction,

  /** All layers */
  All: 0xFFFFFFFF,
} as const;

export type CollisionMask = number;

/**
 * Check if a layer is included in a mask.
 */
export function layerInMask(layer: CollisionLayer, mask: CollisionMask): boolean {
  return (layer & mask) !== 0;
}

/**
 * Combine multiple layers into a mask.
 */
export function combineLayers(...layers: CollisionLayer[]): CollisionMask {
  let mask = 0;
  for (const layer of layers) {
    mask |= layer;
  }
  return mask;
}