/**
 * Static, axis-aligned collision on the XZ plane.
 *
 * The player is treated as a circle of `radius`. Movement is resolved one axis
 * at a time, which gives natural wall-sliding without a physics engine. This is
 * intentionally small: M1.1 needs basic walls/obstacles, not a full physics
 * world.
 */
export interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CollisionPoint {
  x: number;
  z: number;
}

export interface CollisionDelta {
  x: number;
  z: number;
}

export class CollisionWorld {
  private readonly boxes: CollisionBox[] = [];
  private readonly _handleToBox = new Map<number, CollisionBox>();
  private _nextHandle = 1;

  /**
   * Register a static box from its XZ center and XZ size. Y is ignored because
   * M1.1 needs basic walls/crates spanning the player's height.
   * Returns a unique numeric handle that can be used with removeBox().
   */
  addBox(centerX: number, centerZ: number, sizeX: number, sizeZ: number): number {
    const halfX = Math.abs(sizeX) / 2;
    const halfZ = Math.abs(sizeZ) / 2;
    const box: CollisionBox = {
      minX: centerX - halfX,
      maxX: centerX + halfX,
      minZ: centerZ - halfZ,
      maxZ: centerZ + halfZ,
    };
    const handle = this._nextHandle++;
    this.boxes.push(box);
    this._handleToBox.set(handle, box);
    return handle;
  }

  /** Remove the collider registered by the given handle. */
  removeBox(handle: number): boolean {
    const box = this._handleToBox.get(handle);
    if (!box) return false;
    const index = this.boxes.indexOf(box);
    if (index === -1) return false;
    this.boxes.splice(index, 1);
    this._handleToBox.delete(handle);
    return true;
  }

  /** Number of registered obstacles (useful for tests/diagnostics). */
  get size(): number {
    return this.boxes.length;
  }

  /**
   * Move `position` by `delta`, pushing the circle out of any obstacle it
   * overlaps. Mutates `position` in place.
   *
   * Long moves are split into substeps no larger than the radius so a fast
   * character cannot tunnel through a thin wall on a slow frame.
   */
  resolve(position: CollisionPoint, radius: number, delta: CollisionDelta): void {
    const largestMove = Math.max(Math.abs(delta.x), Math.abs(delta.z));
    const maxStep = Math.max(radius, 0.0001);
    const steps = Math.max(1, Math.ceil(largestMove / maxStep));
    const stepX = delta.x / steps;
    const stepZ = delta.z / steps;

    for (let i = 0; i < steps; i += 1) {
      position.x += stepX;
      this.resolveAxisX(position, radius, stepX);

      position.z += stepZ;
      this.resolveAxisZ(position, radius, stepZ);
    }
  }

  private resolveAxisX(position: CollisionPoint, radius: number, moveX: number): void {
    for (const box of this.boxes) {
      if (position.z <= box.minZ - radius || position.z >= box.maxZ + radius) continue;
      if (position.x <= box.minX - radius || position.x >= box.maxX + radius) continue;

      if (moveX > 0) {
        position.x = box.minX - radius;
      } else if (moveX < 0) {
        position.x = box.maxX + radius;
      } else {
        // Started inside the expanded box with no X movement: push to the
        // nearest side so the player cannot remain stuck.
        const pushLeft = position.x - (box.minX - radius);
        const pushRight = box.maxX + radius - position.x;
        position.x += pushLeft < pushRight ? -pushLeft : pushRight;
      }
    }
  }

  private resolveAxisZ(position: CollisionPoint, radius: number, moveZ: number): void {
    for (const box of this.boxes) {
      if (position.x <= box.minX - radius || position.x >= box.maxX + radius) continue;
      if (position.z <= box.minZ - radius || position.z >= box.maxZ + radius) continue;

      if (moveZ > 0) {
        position.z = box.minZ - radius;
      } else if (moveZ < 0) {
        position.z = box.maxZ + radius;
      } else {
        const pushBack = position.z - (box.minZ - radius);
        const pushForward = box.maxZ + radius - position.z;
        position.z += pushBack < pushForward ? -pushBack : pushForward;
      }
    }
  }
}