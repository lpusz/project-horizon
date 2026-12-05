import { Injectable } from '@angular/core';

const THUMBNAIL_TARGET_WIDTH = 420;
const MAX_CACHE_ENTRIES = 100;

type PdfJsModule = typeof import('pdfjs-dist');

// Dynamically loads pdfjs-dist only when a PDF card enters the viewport so the library
// stays out of the initial bundle and never triggers external network requests.
@Injectable({ providedIn: 'root' })
export class PdfThumbnailRenderer {
  private pdfjsPromise: Promise<PdfJsModule> | null = null;
  private readonly cache = new Map<string, string>();

  async renderFirstPage(url: string, signal?: AbortSignal): Promise<string> {
    const cached = this.cache.get(url);
    if (cached) return cached;

    const response = await fetch(url, { credentials: 'same-origin', signal });
    if (!response.ok) {
      throw new Error(`Failed to fetch PDF (${response.status})`);
    }
    const data = new Uint8Array(await response.arrayBuffer());
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const pdfjs = await this.loadPdfJs();
    const loadingTask = pdfjs.getDocument({ data });

    try {
      const pdf = await loadingTask.promise;
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const page = await pdf.getPage(1);
      const baseViewport = page.getViewport({ scale: 1 });
      const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
      const scale = (THUMBNAIL_TARGET_WIDTH * dpr) / Math.max(baseViewport.width, 1);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));

      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Canvas 2D context unavailable');
      }

      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/webp', 0.85);
      this.remember(url, dataUrl);
      return dataUrl;
    } finally {
      await loadingTask.destroy();
    }
  }

  private loadPdfJs(): Promise<PdfJsModule> {
    if (!this.pdfjsPromise) {
      this.pdfjsPromise = import('pdfjs-dist').then((pdfjs) => {
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        return pdfjs;
      });
    }
    return this.pdfjsPromise;
  }

  private remember(url: string, dataUrl: string): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(url, dataUrl);
  }
}
