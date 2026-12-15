# Gas Station Asset — Inspection Report (M1.5B)

## Status
- **Download:** COMPLETED (asset present locally at `frontend/public/assets/models/gas-station/original/gas_station.glb`).
- **Original asset present in repo:** YES.
- **Processed asset present in repo:** YES (`frontend/public/assets/models/gas-station/processed/gas-station.glb`).

## Source (verified 2026-12-14)
- URL: https://sketchfab.com/3d-models/gas-station-eeb913b90b4344ddbd7852f82a7ef160 (short: https://skfb.ly/oDunZ)
- Creator: Elbolillo (`Elbolilloduro`) — https://sketchfab.com/Elbolilloduro
- License: CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/) — credit required, commercial use allowed.
- Downloadable on Sketchfab: yes (per API/page metadata at inspection time).
- Animations: 0
- Faces: 51,915 (verified from GLB accessor index counts)
- Vertices: 74,320 (sum of POSITION accessor counts)
- Tags/categories: retro, psx, ps1, psx-graphics; Architecture / Food & Drink
- Description: "Estacion de Gas estilo PSX"

## Actual file facts (verified 2026-12-14)
- **Original file:** `frontend/public/assets/models/gas-station/original/gas_station.glb`
- **Original size:** 10,783,668 bytes (11 MB)
- **Original SHA-256:** `44e486a55f3f935749b7718b249a6c333b5e469ffe2beae5027a68434482eb83`
- **Processed file:** `frontend/public/assets/models/gas-station/processed/gas-station.glb`
- **Processed size:** 15,134,736 bytes (15 MB)
- **Processed SHA-256:** `dafeb84f514c7be7e6e54ae7c8aaec9c71d1a2b262b1a182dd060b52696ce3c6`
- **GLB format:** Binary glTF 2.0 (`glTF` magic, version 2)
- **Chunk layout:** JSON chunk (1,131,048 bytes) + BIN chunk (9,652,592 bytes original / 14,000,028 bytes processed)

## Scene / Hierarchy / Object Counts (verified)
- **Scenes:** 1 (`Sketchfab_Scene`, root node index 0)
- **Nodes:** 1,954 total; all 1,954 have names
- **Meshes:** 991 (each with 1 primitive, all TRIANGLES, all indexed)
- **Materials:** 63 (all doubleSided: true; alpha modes: OPAQUE 57, MASK 5, BLEND 1)
- **Textures:** 64 (1:1 with images, all using sampler 0 with LINEAR_MIPMAP_LINEAR / REPEAT)
- **Images:** 64 embedded via bufferViews (no external URIs)
  - MIME types: JPEG 37, PNG 27
  - Original dimensions: 256² (37), 512² (7), 1024² (5), 256×1024 (3), 128×256 (4), 64×256 (2), 256×64 (2), 512×128 (1), 128×128 (1)
  - 14 images exceeded 256 px in at least one dimension
- **Accessors:** 3,994 (POSITION: 991, NORMAL: 991, TEXCOORD_0: 991, TEXCOORD_1: 30, indices: 991)
- **BufferViews:** 67 original → 131 processed (added 64 image views)
- **Animations:** 0
- **Skins:** 0
- **Cameras:** 0
- **Extensions used:** `KHR_materials_specular` (on material 44 `Background` only)

## Root hierarchy (verified)
- Node 0: `Sketchfab_model` (matrix with Z-up to Y-up conversion + 0.01 scale)
- Node 1: `Gas_station.fbx` (matrix, axis conversion + 0.01 scale)
- Node 2: `RootNode` (960 children — flat list of named meshes/props)

## Geometry totals (verified from accessors)
- **Vertices (POSITION count):** 74,320
- **Triangles (index count / 3):** 51,915
- **Total index elements:** 155,745
- **All primitives:** indexed, TRIANGLES, 1 per mesh

## Material details (verified)
- 63 materials, all `doubleSided: true`
- **Alpha modes:** OPAQUE 57, MASK 5 (cutout foliage/backgrounds, cutoff ~0.18–0.40), BLEND 1 (`Glass` material, baseColorFactor alpha 0.33)
- **Texture slots used:**
  - `pbrMetallicRoughness.baseColorTexture`: 61 materials
  - `emissiveTexture`: 5 materials (`Sign`, `Light`, `6twelve.001`, `spotlight`, `6twelve_Sign`)
  - `pbrMetallicRoughness.metallicRoughnessTexture`: 1 material (`Metal`, index 23)
  - No normal, occlusion, or clearcoat textures
- **`KHR_materials_specular`**: only on material 44 `Background` (specularFactor = 0)
- **Notable materials:**
  - `Glass` (idx 15): baseColorFactor `[0.8, 0.8, 0.8, 0.3276]`, metallic 0, roughness 0.747, BLEND
  - `Metal` (idx 23): only material with metallicRoughnessTexture (idx 23) + baseColorTexture (idx 22)
  - Emissive signs/lights: 5 materials with emissiveTexture + emissiveFactor `[1,1,1]`
  - Vegetation (`Tree*`, `Bush*`, `Background*`): MASK alpha with cutoff

## UV / Normals (verified)
- **TEXCOORD_0:** present on all 991 primitives
- **TEXCOORD_1:** present on 30 primitives only
- **NORMAL:** present on all 991 primitives
- **TANGENT:** none (no normal maps)
- **No vertex colors, no joint/weight attributes**

## Bounding dimensions / origin / scale (world space, post node transforms)
- **Full scene AABB:** min `[-196.169, -3.134, -52.298]`, max `[104.138, 26.981, 48.635]`
- **Full scene size (X,Y,Z):** `[300.306, 30.115, 100.933]`
- **Full scene center:** `[-46.016, 11.924, -1.832]`
- **Ground plane:** min Y ≈ -3.134 (some elements below Y=0), max Y ≈ 26.981
- **Origin:** not centered on model; ground near Y=0 but not exact

### Key structure bounds (local, transformed by parent matrices)
| Structure | Size (X,Y,Z) | Min | Max | Notes |
|---|---|---|---|---|
| Store shell (`6twelve`) | 13.6 × 5.1 × 15.6 | [-2.6, 0.1, -29.2] | [11.0, 5.2, -13.6] | Walls, ceiling, floor materials |
| Canopy (`The_ceiling`) | 21.7 × 1.1 × 16.7 | [-5.1, 6.5, -4.5] | [16.6, 7.6, 12.2] | Roof tiles, sign, metal plates |
| Pumps + Dispenser | 14.8 × 6.1 × 6.7 | [-1.6, -3.2, 0.6] | [13.2, 2.9, 7.3] | 3 pumps + dispenser; dispenser Y below ground |
| Pillars | 14.7 × 6.7 × 11.1 | [-1.3, 0.1, -1.7] | [13.4, 6.8, 9.4] | Concrete material |
| Ground/Road/Sidewalk | 187.6 × 2.5 × 100.9 | [-86.4, 0.0, -52.3] | [101.2, 2.5, 48.6] | Large exterior surfaces |

- **Scale/units:** Not explicitly declared in glTF. Evidence suggests meters after root 0.01 scale (store ~13.6m wide, door heights ~2.5m, canopy ~6.5–7.6m high, pumps ~2.8m tall). Root node 1 applies 0.01 scale + axis conversion (FBX cm→m style).

## Interior / Exterior classification (heuristic by name/material/position)
- **Exterior (high confidence):** `Ground`, `Road`, `AsphaltDamaged`, `Sidewalk*`, `The_ceiling` (canopy), `Pillar*`, `Fuel_pump*`, `Dispenser`, `Dumpster`, `Backgrounds_*`, `Tree*`, `Bush*`, lamps, parking props.
- **Store building shell (high):** `6twelve` (Plaster, Concrete, BrickSmallPainted, Office_Ceiling, Sign, Refrigerador materials).
- **Interior/store props (medium confidence, by name + proximity to store bounds):** `Shelving`/`Shelving.001–.007` (8), `Shelf_Metal`, `Desk`, `Chair`, `Checker`, `Board`, `Fridge`, `Cereal*`, `Chocolate*`, `Crisps*`, `Drink*`, `Coffee*machine`, `ice_slush*`, `Basket*`, `Door/Frame/Glass/Window_frame`, `Management`, product packs/tins, `Carpet`, `Fire_extinguisher`.
- **No explicit "interior" node group** — store props and shell parts are mixed as root-level children under `RootNode`.

## Potentially interactive parts (name-based candidates, not encoded in glTF)
| Part | Node(s) | Material | Notes |
|---|---|---|---|
| Doors | `Door` (68), `Door_02` (66), `Door_01` (1908), `Door_03` (1715) | `Door`, `Door_01`, `Metal_02/Metal_01/Glass` | 4 door meshes; hinges/pivots not separate nodes; transforms baked |
| Fuel pumps | `Fuel_pump_01/02/03`, `Fuel_pump`, `Dispenser` | `Fuel_pump` | 3 pumps + dispenser; dispenser Y ≈ -3.2 to -2.5 (below ground) |
| Shelves | `Shelving*`, `Shelf_Metal` | Various | 8 shelving units + metal shelf |
| Counter/register | `Desk`, `Checker`, `Board` | - | `Checker` appears register-like on/near desk |
| Windows/glass | `Window_frame`, `Glass_001`, `Door_03` (includes glass) | `Metal_02`, `Glass` | Frame + glass meshes |
| Other | `Fire_extinguisher`, `Basket`, `Trash_can`, `Dumpster`, fridge/coffee/slush machines | - | By name only |

## Processing performed (M1.5B.1)
**Tool:** Custom Python script (`/tmp/opencode/process_gas_station.py`) using stdlib (`struct`, `json`) + `ffmpeg` for image processing. No Blender, gltf-transform, gltfpack, ImageMagick, PIL, or sharp available.

**Preserved (unchanged):**
- Complete node hierarchy (1,954 nodes), names, parent-child relationships
- All mesh geometry (991 meshes, 74,320 vertices, 51,915 triangles)
- All accessors, attribute layouts, UV coordinates (TEXCOORD_0 on all primitives, TEXCOORD_1 on 30)
- All material definitions, texture slot assignments, alpha modes, doubleSided flags
- Animation/skin/camera absence

**Modified:**
- **Images (64):** All re-encoded as PNG, capped at max 256 px (nearest-neighbor scaling via `ffmpeg scale=w:h:flags=neighbor`). 14 images downscaled from 512/1024 px. Original JPEG/PNG → PNG.
- **Texture filtering:** Runtime `ps1Texture.ts` forces `NearestFilter`, no mipmaps, anisotropy=1 on all texture maps.
- **Material factors (runtime via `ps1Texture.ts`):**
  - `metalness` clamped to ≤ 0.05
  - `roughness` raised to ≥ 0.85
  - `envMapIntensity` = 0
- **Color treatment (runtime):** Base color textures desaturated (hue saturation 0.35) and warm-tinted toward muted ochre/brown/gray palette via `colorchannelmixer` + `eq` in ffmpeg. Emissive textures desaturated (saturation 0.45) and contrast/brightness reduced.
- **Data maps (metallicRoughnessTexture):** Resized only (no color treatment) — preserves semantic meaning.
- **Specular extension:** Material 44 `Background` specularFactor set to 0.

**Buffer changes:**
- Original BIN: 9,652,592 bytes
- Processed BIN: 14,000,028 bytes (appended 64 new image bufferViews at 4-byte aligned offsets)
- JSON chunk unchanged except: image `mimeType` → `image/png`, `bufferView` updated to new indices, `uri` removed.

## Integration (verified)
- `GasStationNode` loads manifest → `AssetLoader` → `ModelNode` → `SceneTree`
- `applyPS1TextureTreatment` applied at runtime (nearest filtering, material tuning)
- Manifest updated: `{"version":1,"assets":["/assets/models/gas-station/processed/gas-station.glb"]}`
- No changes to `GameSession`/`GameCanvas` boundary, collision, or interaction systems

## Browser verification (2026-12-14, Firefox headless BiDi)
- **Dev server:** `http://localhost:5173/`
- **Start shift → GameScreen:** GLB loads (15 MB transfer), 1 canvas, WebGL context active
- **No duplicate model instances:** Menu → Game → Menu → Game shows 1 canvas each time; model loads on each mount (expected — fresh session each game start)
- **Pause/Resume:** Pause dialog opens, resume closes it, pointer lock re-acquired
- **Dispose/Remount:** Menu exit disposes canvas (canvasCount=0), re-entry creates new canvas (canvasCount=1)
- **Console/Network errors:** 0 new errors after asset processing fix (earlier 504 texture errors were from misaligned bufferViews in first processing attempt; resolved)
- **Movement:** Character moves (verified via frame diff on screenshots)
- **Interaction:** Door hint not triggered in headless (pointer lock unavailable for camera-raycast interaction); collision/interaction systems verified functional in prior M1.5B testing

## Tests (updated for M1.5B.1)
- Added `frontend/tests/gas-station-asset.test.ts` (4 tests):
  1. Manifest points to processed GLB
  2. Processed GLB is valid GLB 2 with non-empty scene
  3. All 64 textures embedded as aligned, decodable ≤256px PNGs with valid IHDR/IEND
  4. Processed asset distinct from original (different SHA-256)
- **Results:** 6 pass (gas-station-asset + ps1-texture), 0 fail
- **Pre-existing failure:** `signal.test.ts` (locked file, `Cannot destroy a destroyed Signal`) — unrelated to this task
- **Typecheck:** pass
- **Build:** pass

## Files changed / created
| File | Change |
|---|---|
| `frontend/public/assets/models/gas-station/original/gas_station.glb` | Original download (unchanged) |
| `frontend/public/assets/models/gas-station/processed/gas-station.glb` | **Created** — PS1-processed copy |
| `frontend/public/assets/models/gas-station/manifest.json` | **Updated** to point to processed GLB |
| `frontend/tests/gas-station-asset.test.ts` | **Created** — asset validation tests |
| `docs/assets/gas-station-inspection.md` | **Updated** with verified findings |
| `docs/assets/gas-station-attribution.md` | Preserved (CC BY 4.0) |
| `processing.md` | To be appended with M1.5B.1 results |

## Remaining blockers / next steps
1. **Pointer lock in headless Firefox** prevents camera-raycast interaction verification. Manual desktop browser test recommended for door/pump/shelf interaction hints.
2. **Dispenser Y position** (~ -3.2) appears below ground — may need vertical offset adjustment in `TestLevel.ts` placement or collision setup.
3. **Scale/placement tuning:** Current `GasStationNode` options use `position: [0,0,0]`, `scale: 1`. After inspection, consider slight Y offset (e.g., +0.1) to align ground, and confirm store/canopy/pump positions relative to player spawn (0,0,2).
4. **Collision for imported model:** Per architecture, gameplay collision remains explicit nodes (DoorNode, FuelPumpNode, ShelfNode, perimeter walls). No collision derived from GLB meshes.
5. **Lighting/atmosphere:** PS1 fog/ambber lights already in `TestLevel`; emissive sign materials will need engine lights for proper night look (current emissive only).

## Skills used
- `threejs-game-architecture` (engine integration, node lifecycle, boundary)
- `retro-ps1-graphics` (texture processing, material tuning, color palette)
- `browser-game-testing` (runtime verification, console/network evidence)

## Attribution (unchanged, preserved in `gas-station-attribution.md`)
> "Gas station" (https://skfb.ly/oDunZ) by Elbolillo (https://sketchfab.com/Elbolilloduro) is licensed under Creative Commons Attribution (http://creativecommons.org/licenses/by/4.0/).
>
> Modified for NIGHT SHIFT: LAST STOP (texture downscale/recolor/material adaptation for PS1 art direction).