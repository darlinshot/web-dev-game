# NIGHT SHIFT: LAST STOP — Sketchfab Asset Pipeline Research

**Date:** 2026-12-14  
**Skills Referenced:** `retro-ps1-graphics`, `threejs-game-architecture`  
**Target Milestone:** M1.4A/M1.4B (Asset Pipeline & Art Pass)

---

## Executive Summary

Research identified **40+ viable Sketchfab assets** across all required categories for the gas station survival horror environment. Priority assets use CC-BY or CC0 licenses, fall within PS1-era polygon budgets (300–5,000 tris), and can be downscaled to 256×256–512×512 textures with nearest-neighbor filtering. Key challenge: most assets use PBR workflows; materials must be converted to `MeshLambertMaterial`/`MeshPhongMaterial` with baked albedo only.

---

## Asset Recommendations by Category

### 1. Fuel Pumps (1–2 Variants)

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **Vintage Gas Pump Lowpoly** | [sketchfab.com/fe242aed747c](https://sketchfab.com/3d-models/vintage-gas-pump-lowpoly-fe242aed747c485b8e3fac08e9d89f40) | CC-BY | ~1,500 | 2K PBR | Best aesthetic fit — aged/rusty look; needs texture downscale to 512×512 |
| **Low Poly Gas Pump** | [sketchfab.com/2fcee034de58](https://sketchfab.com/3d-models/low-poly-gas-pump-2fcee034de584b12a2f8ac8d5db298ef) | CC-BY | ~1,000 | 2K PBR | Challenge constraint (≤1K tris); clean silhouette |
| **Gas Pump Game Asset** | [sketchfab.com/95b7028c4427](https://sketchfab.com/3d-models/gas-gump-game-asset-95b7028c442742d8a51bf13cdccb4832) | CC-BY | ~2,000 | 2K + Normal | Triangulated; normal map can be baked to albedo for fake detail |
| **Fuel Pump Simplified** | [sketchfab.com/f36da5ed8f33](https://sketchfab.com/3d-models/fuel-pump-simplified-f36da5ed8f334b5b8d770a011e95f2f1) | CC-BY | ~800 | PBR | Lowest poly; good for distant LOD |

**Recommendation:** Use **Vintage Gas Pump** as hero (forecourt), **Low Poly Gas Pump** as variant (side/alley). Downscale textures to 512×512, convert to Lambert + baked AO.

---

### 2. Convenience Store Building Exterior

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **PSX Groceries Store** | [sketchfab.com/21a3be50255e](https://sketchfab.com/3d-models/psx-groceries-store-21a3be50255e405a918972abd99ba180) | CC-BY | ~3,000 | 512×512 PSX | **Perfect match** — explicit PS1 aesthetic, low-res textures, modular pieces |
| **Low Poly Store Building** | [sketchfab.com/a26a55288239](https://sketchfab.com/3d-models/low-poly-store-building-a26a5528823945a99386a34d92313f6c) | CC | ~2,500 | FBX + textures | Cartoonish but usable; modular walls/roof |
| **Closed Convenience Store** | [sketchfab.com/bbf3ac984cd5](https://sketchfab.com/3d-models/closed-convenience-store-bbf3ac984cd54993b1676eb4305212e6) | CC-BY | ~4,000 | PBR | "Closed" signage fits narrative; needs retexture |
| **Low Poly Store (Modular)** | [sketchfab.com/e451e565c6e7](https://sketchfab.com/3d-models/low-poly-store-e451e565c6e74e3395d6c305e8503405) | CC-BY | ~2,000 | PBR | Modular pieces for custom layout |

**Recommendation:** **PSX Groceries Store** as primary — already PS1-styled, modular, correct palette. Supplement with modular pieces from others for custom forecourt layout.

---

### 3. Crates / Boxes (Multiple Variants)

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **Low Poly Storage Crate Pack** | [sketchfab.com/2aaf04d7e184](https://sketchfab.com/3d-models/low-poly-storage-crate-pack-2aaf04d7e184449c883c452c2e45c47f) | CC-BY | ~300 ea | Atlas | Pack of variants; ideal for InstancedMesh |
| **Low Poly Wooden Crate (CC0)** | [sketchfab.com/6958abcb7b70](https://sketchfab.com/3d-models/low-poly-wooden-crate-6958abcb7b7043b99709f944cc42a6d0) | **CC0** | ~200 | Vertex color | No texture needed; vertex color = free shading |
| **Cardboard Boxes Pack** | [sketchfab.com/11abbfa50503](https://sketchfab.com/3d-models/cardboard-boxes-pack-open-with-folded-flaps-11abbfa505034f7e9a0432ded3de1d6e) | CC-BY | 100× variants | PBR | 100 sizes; overkill but good for clutter piles |
| **Crates (AylasArts)** | [sketchfab.com/390249372b9c](https://sketchfab.com/3d-models/crates-390249372b9c4236a33c09180103d7f8) | CC-BY | ~400 ea | 2048×2048 sheet | Shared texture atlas; good for optimization |

**Recommendation:** Use **CC0 Wooden Crate** (vertex color) + **Storage Crate Pack** (atlas) as core. Instance heavily via `InstancedMesh`. Avoid 2K+ textures — bake to 256×256 atlas.

---

### 4. Trash Cans / Dumpsters

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **Low Poly Dumpster** | [sketchfab.com/093e5b05faa9](https://sketchfab.com/3d-models/low-poly-dumpster-093e5b05faa947729b1be24c013e563b) | CC-BY | 3,160 | 4K PBR set | High tris but detailed; use single instance near store rear |
| **Low Poly Dumpsters (Den1121)** | [sketchfab.com/b9ec48bea354](https://sketchfab.com/3d-models/low-poly-dumpsters-b9ec48bea3544743a72590a979c68a63) | CC-BY | ~1,500 ea | 4K PBR | Multiple variants; downscale aggressively |
| **Low Poly Trash Can (Magicavoxel)** | [sketchfab.com/2cb6ffe4533d](https://sketchfab.com/3d-models/low-poly-trash-can-2cb6ffe4533d4fd6b6a5c456543bfc05) | CC-BY | ~300 | Vertex color | Voxel style; fits PS1 aesthetic perfectly |
| **Trash Can Variants (Lyskilde)** | [sketchfab.com/f61aeec14ff4](https://sketchfab.com/3d-models/trash-can-f61aeec14ff441abb0f6add5485a2e90) | CC-BY | ~500 ea | 1024×1024 | 4 color variants; share geometry, swap vertex color |

**Recommendation:** **Magicavoxel Trash Can** (vertex color, CC-BY) for scattered cans; **single Dumpster** at service alley. Instance cans via `InstancedMesh`.

---

### 5. Road Barriers / Traffic Cones

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **Low Poly Traffic Cone (324 tris)** | [sketchfab.com/95033b549dc3](https://sketchfab.com/3d-models/low-poly-traffic-cone-95033b549dc348ff935a4646afb40939) | CC-BY | 324 | Untextured/vertex | Real-world scale; perfect for InstancedMesh |
| **Traffic Cone (No Textures)** | [sketchfab.com/b8dcccdeb131](https://sketchfab.com/3d-models/free-low-poly-traffic-cone-no-textures-b8dcccdeb13144e5a806dde46b1a8304) | CC-BY | ~200 | Vertex color | Simplest; orange vertex color = done |
| **Traffic Cones + Barrier Pack** | [sketchfab.com/cea9fe7b3614](https://sketchfab.com/models/cea9fe7b361448d4b8cfb1f5ddf1a841/embed) | CC-BY | Cones ~300, Barrier ~800 | PBR | Barrier useful for forecourt perimeter |

**Recommendation:** **No-Textures Cone** (vertex color) × dozens via `InstancedMesh`; **Barrier** for road edge. Both zero texture cost.

---

### 6. Vehicles (Abandoned Cars/Trucks)

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **Lowpoly Abandoned Simple Car** | [sketchfab.com/946f633dca3b](https://sketchfab.com/3d-models/lowpoly-abandoned-simple-car-prop-game-ready-946f633dca3b4008926d7049e538008a) | CC-BY | ~2,500 | 4K PBR | Rusty/abandoned look; hero vehicle for forecourt |
| **Rusty Old Car (Vintage)** | [sketchfab.com/c68b333f50ee](https://sketchfab.com/3d-models/rusty-old-car-3d-model-vintage-vehicle-low-poly-c68b333f50ee4e89bcd54f8429bc5230) | CC-BY | ~3,500 | 2K PBR | Post-apocalyptic vibe; good variety |
| **Lowpoly Car (CC0 Pixel Style)** | [sketchfab.com/05d3cd418d33](https://sketchfab.com/3d-models/lowpoly-car-05d3cd418d334b55b4dc3f92a67bcb8c) | **CC0** | ~1,200 | Pixel art texture | **CC0**, very low poly; good for background filler |
| **Car Wreck Low-Poly** | [sketchfab.com/87cbb2ec7a99](https://sketchfab.com/3d-models/car-wreck-low-poly-87cbb2ec7a994c2a9e7bd7a62f1f7ff3) | CC-BY | ~4,000 | Photoscanned | Damaged; narrative prop for alley/crash site |

**Recommendation:** **Abandoned Simple Car** (hero, forecourt), **CC0 Pixel Car** × 2–3 (background parking), **Car Wreck** (alley narrative beat). Downscale all textures to 512×512.

---

### 7. Fence Sections / Gates

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **Modular Fence Low Poly** | [sketchfab.com/86918aed5a16](https://sketchfab.com/3d-models/modular-fence-low-poly-86918aed5a164a408a5e92c2a5415800) | CC-BY | 603 polys/segment | Shared material | 14 variants; perfect for perimeter |
| **Low Poly Gate** | [sketchfab.com/b1657801b7fa](https://sketchfab.com/3d-models/low-poly-gate-b1657801b7fa4f40a80e0894e56db817) | CC-BY | ~800 | Untextured | Simple swing gate; vertex color |
| **Fence Gate (DreCorp)** | [sketchfab.com/d70adf38377e](https://sketchfab.com/3d-models/fence-gate-d70adf38377e4cf5b32f1a478d62dc85) | CC-BY | ~1,000 | PBR | More detailed; use for main entrance |
| **Brick Fence Low Poly** | [sketchfab.com/b35e41189e70](https://sketchfab.com/3d-models/brick-fence-low-poly-b35e41189e7047819275498bfb218a43) | CC-BY | Modular | Baked texture | Alternative aesthetic; more industrial |

**Recommendation:** **Modular Fence** for entire perimeter (instance segments); **Fence Gate** for main entrance (animated). Both share material → single draw call.

---

### 8. Interior Props (Shelves, Coolers, Counter)

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **Low Poly Store Shelves Pack** | [sketchfab.com/3c5ec0879091](https://sketchfab.com/3d-models/low-poly-store-shelves-and-supermarket-rack-pack-3c5ec087909140c2a9483bb9bb838a25) | CC-BY | ~800 ea | PBR | Includes coolers, counters, racks — full interior kit |
| **Cupboards, Drawers, Coolers** | [sketchfab.com/f78bde3bd8bc](https://sketchfab.com/3d-models/cupboards-drawers-and-coolers-f78bde3bd8bc4d64b7d673c2de6b30f4) | CC-BY | ~600 ea | PBR | **Interactable doors** (hinges separated) — huge for gameplay |
| **Store Refrigerator (Low Poly)** | [sketchfab.com/0f698200e1fc](https://sketchfab.com/3d-models/store-refrigerator-low-poly-prop-cooler-0f698200e1fc41d4b6504929273ce295) | CC-BY | ~1,200 | 2K + Normal | Walk-in cooler prop; normal map bakeable |
| **Lowpoly Shelf (AspectStudios)** | [sketchfab.com/51c8a612d63f](https://sketchfab.com/3d-models/lowpoly-shelf-51c8a612d63f436e98b25e8779c8a910) | CC-BY | ~400 | Simple | Basic shelf unit; good for backroom |

**Recommendation:** **Store Shelves Pack** + **Cupboards/Coolers** (interactable doors = gameplay). Prioritize cooler with openable door for hide mechanic. Bake all to 256×256 atlas.

---

### 9. Monster Creature (Main Antagonist)

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **PSX Horror Creature** | [sketchfab.com/f2cb965d13df](https://sketchfab.com/3d-models/psx-horror-creature-f2cb965d13df49f2a9c78c3358386076) | CC-BY | ~2,500 | 512×512 PSX | **Perfect** — explicit PSX aesthetic, elongated limbs, screaming jaw, pale hollow face |
| **Armless (Low Poly Horror)** | [sketchfab.com/129326567ed5](https://sketchfab.com/3d-models/armless-low-poly-horror-monster-129326567ed549b883f2de57fa9cc946) | CC-BY | ~1,800 | PBR | Distinct silhouette; armless = unique animation challenge |
| **Banshee (Low Poly Horror)** | [sketchfab.com/b8d5768169a7](https://sketchfab.com/3d-models/banshee-low-poly-horror-monster-b8d5768169a74324b90fbdbe7f686644) | CC-BY | ~2,200 | PBR | Flying/hovering type; different behavior potential |
| **Low Poly Grotesque Monster** | [sketchfab.com/58c272fe51c6](https://sketchfab.com/3d-models/low-poly-grotesque-monster-with-horns-58c272fe51c646de9918fccda44c42d7) | CC-BY | ~3,000 | PBR | Horns/claws; more traditional monster design |
| **Horror Monsters Collection (DomineSama)** | [sketchfab.com/DomineSama/collections/horror-monsters-free-dl](https://sketchfab.com/DomineSama/collections/horror-monsters-free-dl-efa55edf97cc48c7922fdb65b94eec49) | CC-BY/CC0 | Various | Mixed | 10+ free models; backup options |

**Recommendation:** **PSX Horror Creature** as **main monster** — already PS1-styled, correct tri budget, terrifying silhouette. Rig/animate in Blender (idle, walk, chase, attack, recover). Backup: Armless for variant behavior.

---

### 10. Strange Customer Characters

| Asset | URL | License | Tris | Texture | Notes |
|-------|-----|---------|------|---------|-------|
| **20 NPC Characters Pack** | [sketchfab.com/be953ba98384](https://sketchfab.com/3d-models/20-npc-characters-pack-lowpoly-be953ba983844586895ef8caf303e3f4) | CC-BY | ~1,200 ea | Atlas | 20 unique (civilians, street people); rigged — ideal for customers |
| **CC0 Low Poly Characters (Rigged+Animated)** | [sketchfab.com/b020b3f36ca6](https://sketchfab.com/3d-models/cc0-low-poly-characters-rigged-animated-b020b3f36ca640f788abc539cfef831f) | **CC0** | ~1,200 ea | Shared | **CC0**, 5 chars, pre-rigged + animated (idle, walk) |
| **Low Poly Human (Phyko)** | [sketchfab.com/ac9d4b28c49c](https://sketchfab.com/3d-models/low-poly-human-ac9d4b28c49c45cb83f64385affe5acd) | CC-BY | ~1,500 | PBR | Single high-quality base; customize per customer |
| **Very Low Poly Human (CC)** | [sketchfab.com/cba9f98216d1](https://sketchfab.com/3d-models/very-low-poly-human-cba9f98216d143afa78c301e064eb922) | CC | ~600 | Vertex color | Ultra-low; good for distant/background NPCs |

**Recommendation:** **20 NPC Pack** for customer variety (rigged, ~1.2K tris each). **CC0 Rigged Pack** as fallback/backup. Customize textures per customer type (trucker, local, wanderer, etc.) via vertex color swaps or 128×128 texture variants.

---

## Collision Strategy

| Asset Type | Collision Approach | Rationale |
|------------|-------------------|-----------|
| **Building exterior** | Custom concave mesh (generated from simplified hull) | Player enters interior; door/window interaction needs precise collision |
| **Fuel pumps** | AABB (axis-aligned bounding box) per pump | Simple cylindrical shape; AABB sufficient for player avoidance |
| **Crates/boxes** | AABB per instance (via `InstancedMesh` + bounding box array) | High instance count; AABB cheap, accurate enough for box shapes |
| **Trash cans** | Capsule or AABB | Vertical cylinder; capsule fits better for rounded cans |
| **Dumpster** | OBB (oriented bounding box) or convex hull | Rectangular but rotated; OBB handles orientation |
| **Vehicles** | Convex hull (simplified, ~50 tris) | Complex concave shape; convex hull for physics, separate "enter vehicle" trigger |
| **Fence segments** | AABB per segment (thin) | Thin geometry; AABB works, or raycast-only for projectile blocking |
| **Gate** | Animated OBB (swing arc) or two states (open/closed AABB) | Animated; sync collision with animation state |
| **Traffic cones/barriers** | AABB or cylinder | Simple primitives; cylinder for cones |
| **Interior shelves/coolers** | AABB per unit | Axis-aligned room layout; AABB perfect |
| **Cooler door** | Separate animated AABB (open/closed) | Interactive; collision toggles with door state |
| **Monster** | Capsule (body) + sphere (head) + raycast attack hitbox | Character controller style; capsule for nav, sphere for head tracking |
| **Customers** | Capsule | Standard NPC collision; capsule slides along walls |

### Collision Implementation Notes

- **Static environment** (building, fences, pumps): Generate collision meshes at build time via `THREE.BufferGeometryUtils.mergeGeometries` + `MeshBVH` (three-mesh-bvh) for fast raycasts.
- **Dynamic/Instanced** (crates, cones, cans): Store AABB data in a `Float32Array` (min/max per instance); custom broadphase in `onFixedUpdate`.
- **Animated** (gate, cooler door, monster, customers): Update collision shape per frame in `onFixedUpdate` from bone matrices or animation state.
- **Player-character**: Capsule cast for movement (prevents tunneling), sphere cast for interaction reach.

---

## Asset Organization & Folder Structure

```
frontend/public/assets/
├── models/
│   ├── environment/
│   │   ├── building/
│   │   │   ├── store-exterior.glb          # PSX Groceries Store
│   │   │   ├── store-exterior-collision.glb # Simplified collision mesh
│   │   │   └── modular-fence/
│   │   │       ├── fence-segment-A.glb
│   │   │       ├── fence-segment-B.glb
│   │   │       ├── gate.glb
│   │   │       └── gate-collision-open/closed.glb
│   │   ├── forecourt/
│   │   │   ├── fuel-pump-vintage.glb
│   │   │   ├── fuel-pump-variant.glb
│   │   │   ├── traffic-cone.glb
│   │   │   ├── barrier.glb
│   │   │   └── abandoned-car.glb
│   │   └── alley/
│   │       ├── dumpster.glb
│   │       ├── car-wreck.glb
│   │       └── crates-pile.glb
│   ├── interior/
│   │   ├── shelves-unit.glb
│   │   ├── cooler.glb
│   │   ├── cooler-door.glb                 # Separate for animation
│   │   ├── counter.glb
│   │   └── rack.glb
│   ├── characters/
│   │   ├── monster/
│   │   │   ├── monster-psx.glb             # PSX Horror Creature (rigged)
│   │   │   ├── monster-psx-idle.anim.glb
│   │   │   ├── monster-psx-walk.anim.glb
│   │   │   ├── monster-psx-chase.anim.glb
│   │   │   ├── monster-psx-attack.anim.glb
│   │   │   └── monster-psx-recover.anim.glb
│   │   └── customers/
│   │       ├── customer-base-rigged.glb    # Shared rig from 20 NPC pack
│   │       ├── customer-trucker.glb        # Texture variant
│   │       ├── customer-local.glb
│   │       ├── customer-wanderer.glb
│   │       └── customer-mystery.glb
│   └── props/
│       ├── crate-wooden.glb                # CC0 vertex color
│       ├── crate-storage.glb               # Atlas UV
│       ├── trash-can.voxel.glb             # Magicavoxel style
│       └── cardboard-box.glb
├── textures/
│   ├── atlases/
│   │   ├── environment-256.png             # Building, fence, pumps, barriers
│   │   ├── interior-256.png                # Shelves, cooler, counter
│   │   ├── props-128.png                   # Crates, boxes, cans
│   │   └── characters-256.png              # Customer variants (vertex color fallback)
│   ├── monster/
│   │   ├── monster-albedo-512.png          # PSX creature baked albedo+AO
│   │   └── monster-emissive-128.png        # Eyes/mouth glow
│   └── noise/
│       └── dither-64.png                   # Ordered dither pattern for post
├── collision/
│   ├── building-collision.glb              # Concave mesh for BVH
│   ├── vehicle-collision.glb               # Convex hulls
│   └── monster-collision-capsule.json      # Capsule params (height, radius)
└── audio/                                  # (Future: M1.5+)
    ├── ambience/
    ├── sfx/
    └── music/
```

### Naming Conventions

| Pattern | Example | Purpose |
|---------|---------|---------|
| `{category}-{variant}.glb` | `fuel-pump-vintage.glb` | Primary model |
| `{category}-{variant}-collision.glb` | `fuel-pump-vintage-collision.glb` | Simplified collision mesh |
| `{category}-{variant}-{lod}.glb` | `crate-wooden-lod1.glb` | LOD (if used) |
| `{atlas-name}-{res}.png` | `environment-256.png` | Texture atlas |
| `{entity}-{state}.anim.glb` | `monster-psx-chase.anim.glb` | Animation clip |

---

## LOD Strategy

**No traditional LOD system** — PS1 aesthetic benefits from consistent low-poly at all distances. Instead:

| Distance | Technique |
|----------|-----------|
| 0–15 m | Full geometry, full texture (256–512) |
| 15–40 m | Full geometry, mipmapped texture (NearestMipmapNearest) |
| 40+ m | Fog swallows (far plane ~60–80); no LOD swap needed |

**InstancedMesh** for repeated props (cones, crates, fence segments, trash cans) — single draw call, frustum culled automatically.

---

## Shared Texture Atlases (Performance)

| Atlas | Resolution | Contents | Filtering |
|-------|------------|----------|-----------|
| `environment-256.png` | 256×256 (4×4 grid = 16 sub-textures × 64×64) | Building walls, roof, fence, pump metal, pump glass, barrier, cone, ground | `NearestFilter`, `NearestMipmapNearestFilter` |
| `interior-256.png` | 256×256 (4×4) | Shelf wood, cooler metal, cooler glass, counter, floor tiles, ceiling, fluorescent, products | Same |
| `props-128.png` | 128×128 (8×8 = 64 sub-textures × 16×16) | Crate wood variants, cardboard, trash can colors, box variants | Same |
| `characters-256.png` | 256×256 (4×4) | Customer skin tones, clothing variants (trucker, local, wanderer, mystery) | Same |
| `monster-albedo-512.png` | 512×512 (single) | Creature full body bake (albedo + AO + cavity) | `NearestFilter` |

**UV Layout:** Each model uses atlas UV region (0–1 per sub-texture). Configure in Blender → export GLB with proper UV2/lightmap UV if needed.

---

## Integration Notes for M1.4A / M1.4B

### M1.4A — Asset Pipeline Setup
1. **Download & Verify**: Pull all recommended GLB files; verify license (CC-BY/CC0), tri count, texture size.
2. **Blender Processing Pipeline**:
   - Import GLB → Apply scale (1.0) → Triangulate → Clean custom split normals
   - **Retexture**: Create atlas materials in Blender; bake albedo+AO to atlas resolution
   - **Vertex Color Fallback**: For ultra-low props (cones, CC0 crates), use vertex paint instead of textures
   - **Collision Export**: Duplicate mesh → Decimate to ~50–200 tris → Export as `-collision.glb`
   - **Animation**: Rig monster (Auto-Rig Pro or manual); export animation clips as separate GLBs or single GLB with AnimationClips
3. **GLTF Pipeline Script** (Node/Bun):
   ```ts
   // scripts/process-assets.ts
   // - Load GLB via three-gltf-loader
   // - Validate tri count < budget
   // - Resize textures via sharp/canvas to target resolution
   // - Convert materials: PBR → Lambert/Phong params (color + map only)
   // - Generate collision mesh via three-mesh-bvh (convex hull)
   // - Write processed GLB + texture atlas to public/assets/
   ```
4. **TypeScript Loader**: Extend `nodes/` with `AssetLoader` node that streams GLBs, applies project materials, registers collision, adds to groups.

### M1.4B — Level Composition (GasStationLevel)
1. **Scene Assembly** in `levels/GasStationLevel.ts`:
   - `buildGasStationLevel(tree: SceneTree)` composes all nodes
   - Use `InstancedMeshNode` for repeated props (cones, crates, fence)
   - Register groups: `interactables`, `collision-static`, `enemies`, `npcs`
   - Place monster spawn, customer paths, hide spots (cooler, crates)
2. **Material System**: Central `MaterialRegistry` (singleton in `core/`) holding atlas materials; nodes request by key.
3. **Collision Integration**:
   - Static: Build `MeshBVH` from `building-collision.glb` + fence + pumps on level load
   - Dynamic: `InstancedAABB` system for crates/cones/cans (updated on placement)
   - Animated: `AnimatedCollider` component on monster, gate, cooler door, customers
4. **Lighting Setup** (retro-ps1-graphics):
   - Sodium lamps at pumps (point, amber, shadow)
   - Interior fluorescent (rect area or emissive planes)
   - Moonlight rim (directional, weak, cold)
   - Fog: `new THREE.Fog(0x0b0908, 8, 34)`

### Performance Budgets (Target)

| Metric | Budget |
|--------|--------|
| Draw calls (opaque) | < 50 |
| Triangles (frame) | < 50,000 |
| Texture memory | < 32 MB |
| GLB total size | < 15 MB |
| Load time (4G) | < 3 s |

---

## License Compliance Checklist

- [ ] All CC-BY assets: Credit in `CREDITS.md` and in-game credits screen
- [ ] CC0 assets: No attribution required (but good practice to credit)
- [ ] Verify no "No Derivatives" (ND) or "Non-Commercial" (NC) licenses
- [ ] Keep local copies of license pages (Sketchfab model pages) in `docs/licenses/`

---

## Next Steps

1. **Download top-priority assets** (PSX Groceries Store, PSX Horror Creature, 20 NPC Pack, Modular Fence, Vintage Pump)
2. **Build Blender processing templates** for atlas baking + collision generation
3. **Implement `AssetLoader` node** + `MaterialRegistry` in `nodes/`
4. **Create `GasStationLevel.ts`** composing the full scene
5. **Integration test**: Load level, verify collision, materials, groups, performance

---

## Skills Actually Read

- ✅ `retro-ps1-graphics` — Visual direction, material policy, texture filtering, fog, lighting, geometry budgets
- ✅ `threejs-game-architecture` — Node lifecycle, SceneTree, groups, InstancedMesh, resource ownership, level composition pattern

---

*Document generated by Horror Agent subagent. For Main Agent review and `processing.md` integration.*