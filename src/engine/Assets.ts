/**
 * Decoupled asset loader: everything comes from assets/ (served as the Vite public dir) through
 * assets/manifest.json, so art and voices can be replaced without touching game code.
 */
export interface Manifest {
  images: Record<string, string>;
  voices: string; // path to guion_voces.json (voice script grouped by activity)
  voiceDir: string;
}

export class Assets {
  images = new Map<string, HTMLImageElement>();
  voiceText: Record<string, string> = {};
  manifest!: Manifest;
  failed: string[] = [];

  /** URL relative to the page (works on http:// and file://). */
  url(path: string): string {
    return new URL(path, document.baseURI).toString();
  }

  async loadManifest(): Promise<void> {
    this.manifest = await (await fetch(this.url('manifest.json'))).json();
    // guion_voces.json is grouped by activity: { section: { key: text } }; "_..." entries are metadata.
    const script = (await (await fetch(this.url(this.manifest.voices))).json()) as Record<string, unknown>;
    this.voiceText = {};
    for (const [sec, entries] of Object.entries(script)) {
      if (sec.startsWith('_') || typeof entries !== 'object' || !entries) continue;
      Object.assign(this.voiceText, entries as Record<string, string>);
    }
  }

  async loadImages(onProgress: (k: number) => void): Promise<void> {
    const entries = Object.entries(this.manifest.images);
    let n = 0;
    await Promise.all(
      entries.map(
        ([key, path]) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => {
              this.images.set(key, img);
              onProgress(++n / entries.length);
              resolve();
            };
            img.onerror = () => {
              this.failed.push(path);
              onProgress(++n / entries.length);
              resolve();
            };
            img.src = this.url(path);
          }),
      ),
    );
  }

  img(key: string): HTMLImageElement | undefined {
    return this.images.get(key);
  }

  /** Draw an image (SVG) into a logical rect; silently skips missing art. */
  draw(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, h: number): void {
    const im = this.images.get(key);
    if (im) ctx.drawImage(im, x, y, w, h);
  }
}

export const assets = new Assets();
