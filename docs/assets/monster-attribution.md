# Monster Asset Attribution

**Source:** https://skfb.ly/pGvqH  
**Sketchfab URL:** https://sketchfab.com/3d-models/psx-horror-entity-comission-b30db3d3afcc4db89d4acfc063d3e35e  
**Model ID:** b30db3d3afcc4db89d4acfc063d3e35e  
**Author:** McPato  
**Title:** PSX HORROR ENTITY | Comission  
**License:** CC-BY 4.0 (verify on Sketchfab page)  
**Description:** Horror Monster for Games. PS1-style horror creature with elongated limbs, screaming jaw, pale hollow face.

## Download Instructions

1. Go to: https://sketchfab.com/3d-models/psx-horror-entity-comission-b30db3d3afcc4db89d4acfc063d3e35e
2. Log in to Sketchfab (required for downloads)
3. Click the **Download** button
4. Choose **glTF 2.0 (.glb)** format
5. Save to: `frontend/public/assets/models/monster/original/monster.glb`
6. Keep original filename or rename to `monster.glb`

## Processing Notes (PS1 Pipeline)

- Target triangle budget: ~2,500 tris (already low-poly)
- Textures: Already 512×512 PSX-style (verify)
- Material conversion: PBR → Lambert/Phong with baked albedo
- Texture filtering: Nearest neighbor
- Animation clips: Verify rig and animations (idle, walk, chase, attack, recover)
- Collision: Generate capsule/hull for monster body

## Attribution (in-game credits)

```
Monster: "PSX HORROR ENTITY | Comission" by McPato (CC-BY 4.0)
Source: https://sketchfab.com/3d-models/psx-horror-entity-comission-b30db3d3afcc4db89d4acfc063d3e35e
```
