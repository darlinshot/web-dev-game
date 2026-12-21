import * as THREE from "three";
import { Node3D } from "../core/Node3D.ts";
import { AssetLoader, disposeGLTFResources } from "../assets/AssetLoader.ts";
import { ModelNode } from "./ModelNode.ts";
import { applyPS1TextureTreatment } from "../assets/ps1Texture.ts";

export interface GasStationNodeOptions {
  /**
   * Candidate URLs in priority order. If omitted, URLs are read from the
   * manifest at `manifestUrl`. First successful load wins.
   */
  candidateUrls?: string[];
  /** Manifest URL listing available asset files. */
  manifestUrl?: string;
  /** Apply PS1 nearest-filter/material treatment after load. Default: true. */
  applyPs1Treatment?: boolean;
  /** Uniform scale applied to the loaded model. Default: 1. */
  scale?: number;
  /** Position offset for the loaded model. */
  position?: [number, number, number];
  /** Yaw rotation in radians. */
  rotationY?: number;
  /** Called after a model is successfully attached. */
  onLoaded?: (info: { url: string; objectCount: number; box: THREE.Box3 }) => void;
  /** Called when no candidate could be loaded. */
  onMissing?: (errors: string[]) => void;
}

interface GasStationManifest {
  version?: number;
  assets?: string[];
}

const DEFAULT_MANIFEST_URL = "/assets/models/gas-station/manifest.json";

/**
 * Loads the approved gas station GLTF/GLB when the manifest lists one and
 * attaches it as a ModelNode child. Missing assets are non-fatal: the level
 * keeps its greybox.
 *
 * Resource ownership:
 * - AssetLoader is owned/disposed by this node.
 * - Loaded model resources are owned/disposed by the ModelNode.
 */
export class GasStationNode extends Node3D {
  private readonly candidateUrls: string[] | null;
  private readonly manifestUrl: string;
  private readonly applyPs1Treatment: boolean;
  private readonly modelScale: number;
  private readonly modelPosition: [number, number, number];
  private readonly modelRotationY: number;
  private readonly onLoaded?: (info: { url: string; objectCount: number; box: THREE.Box3 }) => void;
  private readonly onMissing?: (errors: string[]) => void;
  private loader: AssetLoader | null = null;
  private loadToken = 0;
  private manifestController: AbortController | null = null;

  constructor(name = "GasStation", options: GasStationNodeOptions = {}) {
    super(name, new THREE.Group());
    this.candidateUrls = options.candidateUrls ?? null;
    this.manifestUrl = options.manifestUrl ?? DEFAULT_MANIFEST_URL;
    this.applyPs1Treatment = options.applyPs1Treatment ?? true;
    this.modelScale = options.scale ?? 1;
    this.modelPosition = options.position ?? [0, 0, 0];
    this.modelRotationY = options.rotationY ?? 0;
    this.onLoaded = options.onLoaded;
    this.onMissing = options.onMissing;
  }

  protected override onEnter(): void {
    super.onEnter();
    this.manifestController = new AbortController();
    void this._loadFirstAvailable();
  }

  protected override onDispose(): void {
    this.loadToken++;
    this.manifestController?.abort();
    this.manifestController = null;
    this.loader?.dispose();
    this.loader = null;
    super.onDispose();
  }

  private async _loadFirstAvailable(): Promise<void> {
    // A repeated enter must not stack duplicate visual models.
    if (this.getChild("GasStationModel", ModelNode)) return;

    const token = ++this.loadToken;
    const tracker = this.tree?.resourceTracker ?? null;
    this.loader?.dispose();
    this.loader = new AssetLoader(tracker, { computeBounds: true });

    const candidates = this.candidateUrls ?? (await this._readManifest());
    if (token !== this.loadToken || this.isDestroyed) return;

    if (candidates.length === 0) {
      console.info("[GasStationNode] No gas station asset listed; using existing greybox.");
      this.onMissing?.([]);
      return;
    }

    const errors: string[] = [];
    for (const url of candidates) {
      if (token !== this.loadToken || this.isDestroyed) return;
      try {
        const result = await this.loader.load(url);
        // AssetLoader disposes loads it cancels while pending. Once resolved,
        // the pending entry is gone, so a stale result must be freed here.
        if (token !== this.loadToken || this.isDestroyed) {
          disposeGLTFResources(result.gltf, tracker);
          return;
        }

        if (this.applyPs1Treatment) {
          applyPS1TextureTreatment(result.scene);
        }

        const model = new ModelNode("GasStationModel", result, {
          ownsResources: true,
          castShadow: true,
          receiveShadow: true,
          resourceTracker: tracker ?? undefined,
        });
        model.scale.setScalar(this.modelScale);
        model.position.set(this.modelPosition[0], this.modelPosition[1], this.modelPosition[2]);
        model.rotation.y = this.modelRotationY;
        this.addChild(model);

        const box = model.getBoundingBox();
        let objectCount = 0;
        model.modelRoot.traverse(() => {
          objectCount++;
        });
        console.info(`[GasStationNode] Loaded asset: ${url} (objects=${objectCount})`);
        this.onLoaded?.({ url, objectCount, box });
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${url}: ${message}`);
      }
    }

    if (token !== this.loadToken || this.isDestroyed) return;
    console.warn("[GasStationNode] Gas station asset not loaded. Using existing greybox.", errors);
    this.onMissing?.(errors);
  }

  private async _readManifest(): Promise<string[]> {
    try {
      const signal = this.manifestController?.signal;
      const response = await fetch(this.manifestUrl, signal ? { signal } : undefined);
      if (!response.ok) return [];
      const data = (await response.json()) as GasStationManifest;
      return Array.isArray(data.assets) ? data.assets.filter((item): item is string => typeof item === "string") : [];
    } catch {
      return [];
    }
  }
}
