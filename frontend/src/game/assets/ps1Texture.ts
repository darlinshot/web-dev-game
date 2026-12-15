import * as THREE from "three";

/**
 * Apply PS1-inspired texture treatment to a loaded model in-place.
 *
 * - Forces nearest-neighbor filtering for pixelated texels.
 * - Disables mipmaps/anisotropy to keep the crunchy look.
 * - Preserves color-space decisions made by the loader (sRGB for albedo/emissive).
 *
 * This is intentionally conservative: it does not resize source textures or
 * rewrite materials, so the original asset can remain unchanged on disk.
 */
export function applyPS1TextureTreatment(root: THREE.Object3D): void {
  const seen = new Set<string>();

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;

    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      applyMaterialTextureTreatment(material, seen);
      tuneMaterialForPS1(material);
    }
  });
}

const TEXTURE_KEYS = [
  "map",
  "emissiveMap",
  "alphaMap",
  "specularMap",
] as const;

function applyMaterialTextureTreatment(material: THREE.Material, seen: Set<string>): void {
  const record = material as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const value = record[key];
    if (!(value instanceof THREE.Texture) || seen.has(value.uuid)) continue;
    seen.add(value.uuid);

    value.magFilter = THREE.NearestFilter;
    value.minFilter = THREE.NearestFilter;
    value.generateMipmaps = false;
    value.anisotropy = 1;
    value.needsUpdate = true;
  }
}

function tuneMaterialForPS1(material: THREE.Material): void {
  // Reduce modern glossy response where possible without changing material type.
  // Adjusted caps to prevent completely black rendering in low light while
  // preserving the PS1 matte aesthetic. Original caps (0.85/0.05) caused
  // near-zero light response with the scene's low light intensities.
  const m = material as THREE.MeshStandardMaterial;
  if ("roughness" in m && typeof m.roughness === "number") {
    m.roughness = Math.max(m.roughness, 0.75);
  }
  if ("metalness" in m && typeof m.metalness === "number") {
    m.metalness = Math.min(m.metalness, 0.1);
  }
  if ("envMapIntensity" in m && typeof m.envMapIntensity === "number") {
    m.envMapIntensity = 0;
  }
  material.needsUpdate = true;
}
