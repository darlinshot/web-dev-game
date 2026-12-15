# Vehicle Asset Attribution

**Source:** https://skfb.ly/pCEzP  
**Sketchfab URL:** https://sketchfab.com/3d-models/psxps1-suv-car-e8fd1afbd55a4b89b7a6e043a6b36d8b  
**Model ID:** e8fd1afbd55a4b89b7a6e043a6b36d8b  
**Author:** aaronturnbull700  
**Title:** PSX/PS1 SUV car  
**License:** CC-BY 4.0 (verify on Sketchfab page)  
**Description:** Simple PS1 style SUV model rigged with rigacar addon for Blender.

## Download Instructions

1. Go to: https://sketchfab.com/3d-models/psxps1-suv-car-e8fd1afbd55a4b89b7a6e043a6b36d8b
2. Log in to Sketchfab (required for downloads)
3. Click the **Download** button
4. Choose **glTF 2.0 (.glb)** format
5. Save to: `frontend/public/assets/models/vehicle/original/vehicle.glb`
4. Keep original filename or rename to `vehicle.glb`

## Processing Notes (PS1 Pipeline)

- Target triangle budget: ~2,500 tris (already low-poly)
- Rig: rigacar addon for Blender (vehicle rig with wheel suspension)
- Textures: Check resolution, downscale to 512×512 if needed
- Material conversion: PBR → Lambert/Phong with baked albedo
- Texture filtering: Nearest neighbor
- Placement: Stationary on forecourt (no driving gameplay in M1.6)
- Collision: Generate convex hull for vehicle body

## Attribution (in-game credits)

```
Vehicle: "PSX/PS1 SUV car" by aaronturnbull700 (CC-BY 4.0)
Source: https://sketchfab.com/3d-models/psxps1-suv-car-e8fd1afbd55a4b89b7a6e043a6b36d8b
```
