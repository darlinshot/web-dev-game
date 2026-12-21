import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "assets", "models", "gas-station", "manifest.json");
const ORIGINAL_PATH = path.join(ROOT, "public", "assets", "models", "gas-station", "original", "gas_station.glb");

interface Manifest {
  version?: number;
  assets?: unknown;
}

interface GltfBufferView {
  buffer?: number;
  byteOffset?: number;
  byteLength: number;
}

interface GltfImage {
  bufferView?: number;
  mimeType?: string;
  uri?: string;
}

interface GltfDoc {
  buffers?: { byteLength?: number }[];
  bufferViews?: GltfBufferView[];
  images?: GltfImage[];
  meshes?: unknown[];
  nodes?: unknown[];
}

interface Glb {
  data: Buffer;
  gltf: GltfDoc;
  bin: Buffer;
}

function readManifest(): Manifest {
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as Manifest;
}

function publicUrlToPath(url: string): string {
  return path.join(ROOT, "public", url.replace(/^\/+/, ""));
}

function sha256(filePath: string): string {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function processedUrl(): string {
  const manifest = readManifest();
  assert.ok(Array.isArray(manifest.assets));
  const url = manifest.assets.find(
    (item): item is string => typeof item === "string" && item.includes("/processed/"),
  );
  assert.ok(url, "manifest must list a processed asset URL");
  return url;
}

function readGlb(filePath: string): Glb {
  const data = readFileSync(filePath);
  assert.equal(data.toString("ascii", 0, 4), "glTF");
  assert.equal(data.readUInt32LE(4), 2);
  assert.equal(data.readUInt32LE(8), data.length);

  let gltf: GltfDoc | null = null;
  let bin: Buffer | null = null;
  let offset = 12;
  while (offset < data.length) {
    const length = data.readUInt32LE(offset);
    const type = data.toString("ascii", offset + 4, offset + 8);
    offset += 8;
    if (type === "JSON") {
      gltf = JSON.parse(data.toString("utf8", offset, offset + length).replace(/\s+$/, "")) as GltfDoc;
    } else if (type === "BIN\u0000") {
      bin = data.subarray(offset, offset + length);
    }
    offset += length;
  }

  assert.ok(gltf, "GLB must contain a JSON chunk");
  assert.ok(bin, "GLB must contain a BIN chunk");
  return { data, gltf, bin };
}

test("gas station manifest points to an existing processed GLB", () => {
  const processedPath = publicUrlToPath(processedUrl());
  assert.ok(statSync(processedPath).size > 0);
});

test("processed GLB is a valid GLB 2 file with a non-empty scene", () => {
  const { gltf } = readGlb(publicUrlToPath(processedUrl()));
  assert.ok(Array.isArray(gltf.meshes) && gltf.meshes.length > 0);
  assert.ok(Array.isArray(gltf.nodes) && gltf.nodes.length > 0);
  assert.ok(Array.isArray(gltf.images) && gltf.images.length > 0);
});

test("processed GLB embeds every texture as an aligned, decodable <=256px PNG", () => {
  const { gltf, bin } = readGlb(publicUrlToPath(processedUrl()));
  const original = readGlb(ORIGINAL_PATH);
  assert.ok(gltf.images && original.gltf.images);
  assert.equal(gltf.images.length, original.gltf.images.length, "all original images must be retained");
  assert.ok(gltf.bufferViews && gltf.buffers?.[0]);
  const bufferViews: GltfBufferView[] = gltf.bufferViews;

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const pngEnd = Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  assert.ok((gltf.buffers[0].byteLength ?? 0) <= bin.length);

  for (const [index, image] of gltf.images.entries()) {
    assert.equal(image.mimeType, "image/png", `image ${index} must be PNG`);
    assert.equal(typeof image.bufferView, "number", `image ${index} must be embedded`);
    const view: GltfBufferView | undefined = bufferViews[image.bufferView as number];
    assert.ok(view, `image ${index} has a valid bufferView`);
    const start = view.byteOffset ?? 0;
    assert.equal(start % 4, 0, `image ${index} bufferView must be 4-byte aligned`);
    assert.ok(start + view.byteLength <= bin.length, `image ${index} must fit in the BIN chunk`);

    const bytes = bin.subarray(start, start + view.byteLength);
    assert.ok(bytes.subarray(0, 8).equals(pngSignature), `image ${index} has a valid PNG signature`);
    assert.ok(bytes.subarray(-8).equals(pngEnd), `image ${index} has a valid PNG trailer`);
    assert.equal(bytes.readUInt32BE(8), 13, `image ${index} has an IHDR chunk`);
    assert.equal(bytes.toString("ascii", 12, 16), "IHDR");
    assert.ok(bytes.readUInt32BE(16) <= 256, `image ${index} width <= 256`);
    assert.ok(bytes.readUInt32BE(20) <= 256, `image ${index} height <= 256`);
  }
});

test("processed asset is a distinct copy; original asset still exists", () => {
  assert.notEqual(sha256(publicUrlToPath(processedUrl())), sha256(ORIGINAL_PATH));
});
