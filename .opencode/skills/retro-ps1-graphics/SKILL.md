---
name: retro-ps1-graphics
description: "Apply NIGHT SHIFT's PS1-inspired survival-horror look in Three.js: low-poly geometry, flat/faceted shading, crunchy low-resolution textures, tight fog, amber practical lights, deep shadows, muted palette, and cheap dithered post. Use for art direction, materials, lighting, textures, render scale, or visual review; not for PBR/AAA upgrades, React UI layout, or engine rewrites."
---

# Retro PS1 Graphics

## When to use

Load this skill when the task involves:

- the game's visual direction, art pass, or screenshot review;
- low-poly modeling budgets, flat shading, or silhouette readability;
- texture resolution, filtering, palette, or dithering;
- fog, lighting, shadows, camera distance, or render scale;
- replacing greybox materials or the temporary bright test sky;
- deciding whether a visual effect fits the project.

Do not use it for PBR/AAA rendering, photorealism, HDRI/IBL workflows, React UI
styling, or engine lifecycle work.

## Target look (project canon)

> Late-1990s PS1 survival horror: low-poly, pixelated, dark, oppressive, and
> slightly unstable. A remote gas station under amber sodium lights, deep
> shadows, fog swallowing the road, and textures that look small and worn.

Mandatory visual markers:

- **Low-poly geometry** with visible facets; silhouette over detail.
- **Pixelated textures**, usually 64–256 px, nearest-neighbor filtered.
- **Dark atmosphere** with large unlit areas and a tight far plane.
- **Amber practical lighting** as the main warm source; sickly green/rust
  accents only where motivated.
- **Deep shadows** and heavy contrast; do not lift the blacks.
- **Fog** that hides distance and frames the station.
- **Muted palette**: brown, ochre, dirty yellow, gray, near-black, rust.
- **Jagged rendering**: no modern AA/TAA blur, no glossy highlights, no
  cinematic depth of field.

## Hard avoids

- `MeshStandardMaterial`/`MeshPhysicalMaterial` PBR workflows, metalness/
  roughness maps, clearcoat, environment maps.
- HDRI/IBL, screen-space reflections, bloom, SSAO, motion blur, depth of field.
- Bright cartoon low-poly, saturated blues/purples, clean white lighting.
- High-poly hero assets, 2K/4K textures, dense foliage, modern AAA density.
- Smooth-shaded organic models unless the design explicitly needs one.
- Post-processing stacks that fight the low-resolution look.

## Practical examples

The current renderer is created in `SceneTree`; visual changes must not
duplicate it or move rendering out of the engine.

### Materials

Prefer, in order:

1. `MeshLambertMaterial` for most world surfaces.
2. `MeshPhongMaterial` for a restrained specular glint on metal/glass.
3. `MeshBasicMaterial` only for unlit signs, emissive windows, or debug.
4. `ShaderMaterial` only for a deliberate PS1 effect (vertex snapping, affine
   warping, dithering), not for general surfaces.

```ts
const wall = new THREE.MeshLambertMaterial({
  color: 0x6b5a3e,
  map: wallTexture,
  flatShading: true,
});
```

Use `flatShading: true` where facets should read. Keep hard edges; do not smooth
normals just because a mesh looks "jagged" at close range.

### Textures

```ts
const texture = new THREE.TextureLoader().load("/textures/wall-128.png");
texture.colorSpace = THREE.SRGBColorSpace;
texture.magFilter = THREE.NearestFilter;
texture.minFilter = THREE.NearestFilter; // or NearestMipmapNearestFilter
texture.generateMipmaps = false;
texture.anisotropy = 1;
```

- Author at 64–256 px; repeat at an intentional world scale.
- No normal/roughness/metalness/AO maps for the base look.
- Use a small palette and bake wear/stains into the texture.
- Avoid shimmering by choosing repeat scale and filtering deliberately; do not
  fix it with high resolution or anisotropy.
- If mipmaps are needed for distant surfaces, use nearest-mipmap variants and
  accept the crunch.

### Lighting

- Low ambient (roughly `0.05–0.2`), enough to keep silhouettes readable.
- One warm key per area: sodium amber (`0xd89b4a`, `0xffb35c`) point/spot.
- Cold moonlight only as a weak rim/fill, never a clean blue wash.
- Deep shadows; keep shadow maps modest (512–1024) and fitted to the play area.
- Use `THREE.PCFShadowMap` (the current project setting); avoid soft modern
  shadow stacks.
- No environment map, no light probes, no physically correct sky.

```ts
const lamp = new LightNode("ForecourtLamp", {
  kind: "point",
  color: 0xffb35c,
  intensity: 18,
  distance: 12,
  decay: 2,
  castShadow: true,
  shadowMapSize: 512,
});
```

Tune intensities against the actual scene; Three.js light units are not a
universal preset.

### Fog and background

```ts
scene.fog = new THREE.Fog(0x0b0908, 8, 34);
scene.background = new THREE.Color(0x050607);
```

- Fog color should match the night sky/horizon, not a bright gray.
- Pull the far plane in (roughly 60–100 for a station interior/forecourt).
- Use fog to hide the edge of the playable space, not to wash out gameplay.

### Render scale and jaggedness

- The PS1 look benefits from a lower internal resolution upscaled with
  nearest-neighbor.
- Do not simply raise DPR; cap it and consider rendering at a fraction of the
  container size when the art pass explicitly calls for it.
- `antialias: true` is acceptable for readability in a browser, but do not add
  FXAA/TAA/SMAA on top; keep edges crisp rather than soft.
- If adding a render-scale option, keep it inside `SceneTree` and preserve
  resize/disposal behavior.

### Geometry budgets

- Build with boxes, planes, cylinders, and simple extrusions; bevel sparingly.
- Reuse geometry/material instances; use `InstancedMesh` for repeated props
  (bollards, cans, fence posts, shelves).
- Keep hero props readable at gameplay distance, not showcase distance.
- Prefer baked vertex color or a small texture over many materials.
- Merge static compatible meshes only when picking/shadows are preserved.

### Post

Default: **no post stack**. If a deliberate effect is required, prefer one
cheap pass or CSS overlay:

- ordered dithering / color quantization;
- subtle scanlines or vignette (CSS is enough for UI-adjacent atmosphere);
- slight vertex jitter/snapping in a custom material.

Do not add bloom to make amber lights "glow"; use emissive/basic surfaces and
light falloff instead.

## Art-direction workflow

1. Capture the current view at the real gameplay camera and target viewport.
2. Identify the three biggest mismatches: palette, lighting, texture/filtering.
3. Fix materials and textures before adding geometry detail.
4. Fix fog/background/far plane before adding post effects.
5. Fix light placement and shadow budget before raising resolution.
6. Re-capture the same view; compare, do not judge from memory.
7. Only then add geometry/props, and keep the silhouette test.

## Practical review checklist

- Does the scene read as dark first, with amber pools of light?
- Are distant objects swallowed by fog rather than fading to gray?
- Are facets visible on curved/angled surfaces?
- Do textures look small, worn, and slightly crunchy?
- Is the palette brown/ochre/gray/black with rust/green accents?
- Are shadows deep without crushing all detail?
- Is the center of the playfield readable during play?
- Did any PBR/gloss/AAA element sneak in?
- Does it still run within the project's frame budget?

## Project-specific adaptation

- The current `TestLevel` is a **greybox**: bright blue sky, green ground, cyan
  character, `MeshStandardMaterial` primitives. Treat it as temporary; do not
  mistake it for the target look.
- When tasked with the art pass, update the level and node defaults together:
  sky/fog, light colors/intensities, material types, texture settings.
- Keep the existing restrained red UI accent (`--accent`) for warnings and
  interactive emphasis; amber is the world's light, red is the interface's
  danger signal.
- Do not change renderer architecture, React screens, or gameplay scope in the
  same pass.
- The engine must still build and dispose cleanly after any material/texture
  change.

## Validation requirements

- Visual: capture active play at the real camera; confirm the markers above.
- Technical: `bun run typecheck`, `bun run test`, `bun run build`.
- Runtime: one canvas, no console/shader errors, resize works, dispose works.
- Performance: compare renderer calls/triangles/textures before and after; do
  not trade the PS1 look for an unbounded post stack.
- Regression: ensure the HUD remains readable over the darker scene.

## Source attribution

Technical grounding condensed from these MIT-licensed repositories:

- `Joey-1123/opencode-v2-skills` — `threejs-webgl/references/materials_guide.md`,
  `references/optimization_checklist.md`, `references/api_reference.md`.
  Copyright (c) 2026 Joey-1123.
- `breakerh/threejs-react-skill` — `references/rendering.md`.
  Copyright (c) 2026 breakerh.
- `agioracle/web-game-development-skills` —
  `references/webgl-debugging-and-performance.md`.
  Copyright (c) 2026 Agi.

The PS1-specific art direction, palette, material policy, and NIGHT SHIFT
adaptation are project-authored. Full MIT text and notices: `NOTICE.md` in this
directory.
