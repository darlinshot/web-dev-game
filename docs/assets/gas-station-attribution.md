# Gas Station Asset — Attribution & License (M1.5B)

## Selected asset (approved by user)
- **Model name:** Gas station
- **Creator:** Elbolillo (`Elbolilloduro`)
- **Sketchfab profile:** https://sketchfab.com/Elbolilloduro
- **Model page:** https://sketchfab.com/3d-models/gas-station-eeb913b90b4344ddbd7852f82a7ef160
- **Short URL (provided):** https://skfb.ly/oDunZ
- **Sketchfab API UID:** `eeb913b90b4344ddbd7852f82a7ef160`

## License
- **License:** CC Attribution (CC BY 4.0)
- **License URL:** http://creativecommons.org/licenses/by/4.0/
- **Requirements (from Sketchfab API):** Author must be credited. Commercial use is allowed.

## Required attribution (use in game credits / docs)
> "Gas station" (https://skfb.ly/oDunZ) by Elbolillo (https://sketchfab.com/Elbolilloduro) is licensed under Creative Commons Attribution (http://creativecommons.org/licenses/by/4.0/).

If the asset is modified (texture/material adaptation for PS1 look), keep the same credit and note modifications, e.g.:
> "Gas station" by Elbolillo, licensed CC BY 4.0, modified for NIGHT SHIFT: LAST STOP (texture downscale/recolor/material adaptation).

## Download status (2026-12-14)
- Sketchfab page/API indicates **downloadable** (`isDownloadable: true`, `downloadCount: 17614` at inspection time).
- Direct download API endpoint (`/v3/models/.../download`) returned: `Authentication credentials were not provided.`
- **No authorized automated download was completed** because Sketchfab download requires authenticated user access and no credentials are available in this environment.
- No Sketchfab access controls were bypassed. No credentials/tokens/cookies were used or stored.

## Manual download instructions (required)
1. Log in to Sketchfab with an account that is allowed to download the model.
2. Open: https://sketchfab.com/3d-models/gas-station-eeb913b90b4344ddbd7852f82a7ef160
3. Use Sketchfab's official Download button and select a format compatible with the existing pipeline (prefer **glTF/GLB**; original/source also acceptable as archive).
4. Place the **original downloaded files unchanged** here:
   - `frontend/public/assets/models/gas-station/original/`
   - Recommended primary file path for loader: `frontend/public/assets/models/gas-station/original/scene.gltf` (or the downloaded GLB filename; keep original structure intact).
5. After download, record exact filename(s), size, and format in `docs/assets/gas-station-inspection.md`.
6. Create processed/adapted copy only under:
   - `frontend/public/assets/models/gas-station/processed/`

## Metadata snapshot (from Sketchfab API/page, 2026-12-14)
- Faces: 51967
- Vertices: 30095
- Animations: 0
- Tags: retro, psx, ps1, psx-graphics
- Categories: Architecture, Food & Drink
- Published: 2023-01-30
- Description: "Estacion de Gas estilo PSX"

## Runtime manifest
- Runtime manifest: `frontend/public/assets/models/gas-station/manifest.json`
- It intentionally lists no assets while the download is blocked.
- After placing a processed GLB/GLTF, add its public URL to `assets`, e.g.:
  `{ "version": 1, "assets": ["/assets/models/gas-station/processed/gas-station.glb"] }`
