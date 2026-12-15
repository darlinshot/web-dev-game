import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { applyPS1TextureTreatment } from "../src/game/assets/ps1Texture.ts";

function makeTexture(colorSpace: THREE.ColorSpace): THREE.Texture {
  const texture = new THREE.Texture();
  texture.colorSpace = colorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  return texture;
}

test("applyPS1TextureTreatment forces nearest filtering and preserves color space", () => {
  const albedo = makeTexture(THREE.SRGBColorSpace);
  const normal = makeTexture(THREE.LinearSRGBColorSpace);
  const material = new THREE.MeshStandardMaterial({
    map: albedo,
    normalMap: normal,
    roughness: 0.2,
    metalness: 0.8,
    envMapIntensity: 2,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  const scene = new THREE.Group();
  scene.add(mesh);

  applyPS1TextureTreatment(scene);

  assert.equal(albedo.magFilter, THREE.NearestFilter);
  assert.equal(albedo.minFilter, THREE.NearestFilter);
  assert.equal(albedo.generateMipmaps, false);
  assert.equal(albedo.anisotropy, 1);
  assert.equal(albedo.colorSpace, THREE.SRGBColorSpace);

  assert.equal(normal.magFilter, THREE.LinearFilter);
  assert.equal(normal.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(normal.generateMipmaps, true);
  assert.equal(normal.anisotropy, 8);
  assert.equal(normal.colorSpace, THREE.LinearSRGBColorSpace);

  assert.equal(material.roughness, 0.85);
  assert.equal(material.metalness, 0.05);
  assert.equal(material.envMapIntensity, 0);
});

test("applyPS1TextureTreatment is safe for materials without maps", () => {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  const scene = new THREE.Group();
  scene.add(mesh);

  applyPS1TextureTreatment(scene);
  assert.equal((mesh.material as THREE.MeshBasicMaterial).color.getHex(), 0xffffff);
});
