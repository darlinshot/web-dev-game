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
  /** Collision layer bitmask. Defaults to World layer. */
  layer: number;
}

export interface CollisionPoint {
  x: number;
  z: number;
}

export interface CollisionDelta {
  x: number;
  z: number;
}

/**
 * Result of a raycast query.
 */
export interface RaycastResult {
  /** Whether the ray hit something. */
  hit: boolean;
  /** Distance from ray origin to hit point. */
  distance: number;
  /** Hit point in world space (XZ). */
  point: { x: number; z: number };
  /** Normal of the hit surface (pointing away from the box). */
  normal: { x: number; z: number };
  /** Handle of the hit box. */
  handle: number | null;
  /** Layer of the hit box. */
  layer: number;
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
  addBox(centerX: number, centerZ: number, sizeX: number, sizeZ: number, layer?: number): number {
    const halfX = Math.abs(sizeX) / 2;
    const halfZ = Math.abs(sizeZ) / 2;
    const box: CollisionBox = {
      minX: centerX - halfX,
      maxX: centerX + halfX,
      minZ: centerZ - halfZ,
      maxZ: centerZ + halfZ,
      layer: layer ?? 1, // Default to World layer (bit 0)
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

  /**
   * Update an existing box's bounds and/or layer.
   * Used for moving obstacles (e.g., doors opening/closing).
   * Returns true if the handle was found and updated.
   */
  updateBox(handle: number, centerX?: number, centerZ?: number, sizeX?: number, sizeZ?: number, layer?: number): boolean {
    const box = this._handleToBox.get(handle);
    if (!box) return false;

    if (centerX !== undefined || sizeX !== undefined) {
      const halfX = Math.abs(sizeX ?? (box.maxX - box.minX)) / 2;
      const cx = centerX ?? (box.minX + box.maxX) / 2;
      box.minX = cx - halfX;
      box.maxX = cx + halfX;
    }

    if (centerZ !== undefined || sizeZ !== undefined) {
      const halfZ = Math.abs(sizeZ ?? (box.maxZ - box.minZ)) / 2;
      const cz = centerZ ?? (box.minZ + box.maxZ) / 2;
      box.minZ = cz - halfZ;
      box.maxZ = cz + halfZ;
    }

    if (layer !== undefined) {
      box.layer = layer;
    }

    return true;
  }

  /** Number of registered obstacles (useful for tests/diagnostics). */
  get size(): number {
    return this.boxes.length;
  }

  /**
   * Cast a ray against all boxes in the collision world.
   * Returns the closest hit within maxDistance that matches the layerMask.
   *
   * @param origin - Ray origin in world space (XZ)
   * @param direction - Ray direction in world space (XZ), does not need to be normalized
   * @param maxDistance - Maximum ray distance
   * @param layerMask - Layer bitmask for filtering hits (default: all layers)
   * @returns RaycastResult with hit info, or a miss result
   */
  raycast(origin: CollisionPoint, direction: CollisionPoint, maxDistance: number, layerMask: number = 0xFFFFFFFF): RaycastResult {
    // Handle zero direction
    const dirLen = Math.hypot(direction.x, direction.z);
    if (dirLen === 0) {
      return { hit: false, distance: 0, point: { x: origin.x, z: origin.z }, normal: { x: 0, z: 0 }, handle: null, layer: 0 };
    }

    // Normalize direction
    const dirX = direction.x / dirLen;
    const dirZ = direction.z / dirLen;

    let closestDistance = maxDistance;
    let closestResult: RaycastResult | null = null;

    for (const box of this.boxes) {
      // Layer filtering
      if ((box.layer & layerMask) === 0) continue;

      // Ray-AABB intersection (slab method)
      // Parametric: origin + t * dir, find t where ray enters/exits box
      let tMin = -Infinity;
      let tMax = Infinity;

      // X slab
      if (Math.abs(dirX) < 1e-10) {
        // Ray parallel to X slab
        if (origin.x < box.minX || origin.x > box.maxX) continue;
      } else {
        const invDirX = 1 / dirX;
        let t1 = (box.minX - origin.x) * invDirX;
        let t2 = (box.maxX - origin.x) * invDirX;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }

      // Z slab
      if (Math.abs(dirZ) < 1e-10) {
        if (origin.z < box.minZ || origin.z > box.maxZ) continue;
      } else {
        const invDirZ = 1 / dirZ;
        let t1 = (box.minZ - origin.z) * invDirZ;
        let t2 = (box.maxZ - origin.z) * invDirZ;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }

      // Check if intersection is within maxDistance and in front of ray
      if (tMax < 0 || tMin > maxDistance) continue;

      // Determine hit distance and whether ray starts inside box
      const startsInside = tMin < 0;
      const hitDistance = startsInside ? 0 : tMin;
      if (hitDistance < closestDistance) {
        closestDistance = hitDistance;

        // Calculate hit point and normal
        const hitX = origin.x + dirX * hitDistance;
        const hitZ = origin.z + dirZ * hitDistance;

        // Determine which face was hit for the normal
        let normalX = 0, normalZ = 0;
        if (startsInside) {
          // Ray starts inside box: normal points toward exit face (tMax side)
          // Determine which slab gives tMax (exit face)
          if (tMax === tMin) {
            // Degenerate case, use direction
            normalX = dirX > 0 ? 1 : dirX < 0 ? -1 : 0;
            normalZ = dirZ > 0 ? 1 : dirZ < 0 ? -1 : 0;
          } else {
            // Check which slab gave tMax
            const tMaxX = Math.abs(dirX) > 1e-10 ? Math.max((box.minX - origin.x) / dirX, (box.maxX - origin.x) / dirX) : -Infinity;
            const tMaxZ = Math.abs(dirZ) > 1e-10 ? Math.max((box.minZ - origin.z) / dirZ, (box.maxZ - origin.z) / dirZ) : -Infinity;
            if (tMaxX >= tMaxZ) {
              normalX = dirX > 0 ? 1 : -1;
              normalZ = 0;
            } else {
              normalX = 0;
              normalZ = dirZ > 0 ? 1 : -1;
            }
          }
        } else {
          // Ray starts outside: normal points toward entry face (tMin side)
          const eps = 1e-4;
          if (Math.abs(hitX - box.minX) < eps) normalX = -1;
          else if (Math.abs(hitX - box.maxX) < eps) normalX = 1;
          else if (Math.abs(hitZ - box.minZ) < eps) normalZ = -1;
          else if (Math.abs(hitZ - box.maxZ) < eps) normalZ = 1;
        }

        closestResult = {
          hit: true,
          distance: hitDistance,
          point: { x: hitX, z: hitZ },
          normal: { x: normalX, z: normalZ },
          handle: this.findHandleByBox(box),
          layer: box.layer,
        };
      }
    }

    return closestResult ?? { hit: false, distance: 0, point: { x: origin.x, z: origin.z }, normal: { x: 0, z: 0 }, handle: null, layer: 0 };
  }

  /**
   * Find the handle for a given box (reverse lookup).
   * O(n) but only called on hit.
   */
  private findHandleByBox(box: CollisionBox): number | null {
    for (const [handle, b] of this._handleToBox.entries()) {
      if (b === box) return handle;
    }
    return null;
  }

  /**
   * Move `position` by `delta`, pushing the circle out of any obstacle it
   * overlaps. Mutates `position` in place.
   *
   * Long moves are split into substeps no larger than the radius so a fast
   * character cannot tunnel through a thin wall on a slow frame.
   *
   * @param layerMask - Optional layer mask to filter which boxes to collide with (default: all layers)
   */
  resolve(position: CollisionPoint, radius: number, delta: CollisionDelta, layerMask: number = 0xFFFFFFFF): void {
    const largestMove = Math.max(Math.abs(delta.x), Math.abs(delta.z));
    const maxStep = Math.max(radius, 0.0001);
    const steps = Math.max(1, Math.ceil(largestMove / maxStep));
    const stepX = delta.x / steps;
    const stepZ = delta.z / steps;

    const resolveX = stepX !== 0;
    const resolveZ = stepZ !== 0;

    // If no movement at all, resolve both axes to push out of any overlap
    const resolveAll = stepX === 0 && stepZ === 0;

    for (let i = 0; i < steps; i += 1) {
      position.x += stepX;
      if (resolveX || resolveAll) {
        this.resolveAxisX(position, radius, stepX, stepZ, layerMask);
      }

      position.z += stepZ;
      if (resolveZ || resolveAll) {
        this.resolveAxisZ(position, radius, stepZ, stepX, layerMask);
      }
    }
  }

  private resolveAxisX(position: CollisionPoint, radius: number, moveX: number, _moveZ: number, layerMask: number): void {
    for (const box of this.boxes) {
      // Layer filtering
      if ((box.layer & layerMask) === 0) continue;

      // Standard circle-AABB overlap test (strict: touching is not overlapping)
      // Player's Z-projection must overlap box's Z range
      if (position.z + radius <= box.minZ || position.z - radius >= box.maxZ) continue;
      // Player's X-projection must overlap box's X range
      if (position.x + radius <= box.minX || position.x - radius >= box.maxX) continue;

      // Overlap detected - push out along X based on movement direction
      if (moveX > 0) {
        position.x = box.minX - radius;
      } else if (moveX < 0) {
        position.x = box.maxX + radius;
      } else {
        // No X movement (push out): push to nearest X face
        const distToMinX = position.x - (box.minX - radius);
        const distToMaxX = (box.maxX + radius) - position.x;
        position.x += distToMinX < distToMaxX ? -distToMinX : distToMaxX;
      }
    }
  }

  private resolveAxisZ(position: CollisionPoint, radius: number, moveZ: number, _moveX: number, layerMask: number): void {
    for (const box of this.boxes) {
      // Layer filtering
      if ((box.layer & layerMask) === 0) continue;

      // Standard circle-AABB overlap test (strict: touching is not overlapping)
      // Player's X-projection must overlap box's X range
      if (position.x + radius <= box.minX || position.x - radius >= box.maxX) continue;
      // Player's Z-projection must overlap box's Z range
      if (position.z + radius <= box.minZ || position.z - radius >= box.maxZ) continue;

      // Overlap detected - push out along Z based on movement direction
      if (moveZ > 0) {
        position.z = box.minZ - radius;
      } else if (moveZ < 0) {
        position.z = box.maxZ + radius;
      } else {
        // No Z movement (push out): push to nearest Z face
        const distToMinZ = position.z - (box.minZ - radius);
        const distToMaxZ = (box.maxZ + radius) - position.z;
        position.z += distToMinZ < distToMaxZ ? -distToMinZ : distToMaxZ;
      }
    }
  }
}