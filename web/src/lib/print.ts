// Printing from the browser: pages are rendered here, one band of lines at a
// time (phones limit the canvas size), compressed to URF and sent to the
// device as an IPP Print-Job, which streams them straight to the printer.

import { decodeResponse, printJobOutcome, printJobRequest, printQueuePath, type Sides } from './ipp';
import { paperPixels, place, type Fit, type Orientation, type PaperId, type Rotation } from './layout';
import type { Source } from './source';
import { UrfLineEncoder, urfFileHeader, urfPageHeader } from './urf';

export interface PrintOptions {
  paper: PaperId;
  fit: Fit;
  orientation: Orientation;
  pages: number[]; // 0-based, in print order
  copies: number;
  gray: boolean;
  dpi: 300 | 600;
  sides?: Sides;
}

const BAND_PIXELS = 2_500_000; // per band canvas

export type Progress = (done: number, total: number) => void;

// The URF document. Copies reuse rendered pages; odd duplex copies get a trailing
// blank page so the next copy starts on the front of a fresh sheet. Back sides
// of long-edge duplex jobs are pre-rotated 180 degrees to match DM3 / rotated.
export async function renderJob(src: Source, o: PrintOptions, progress: Progress, signal: AbortSignal): Promise<Blob> {
  const { w: W, h: H } = paperPixels(o.paper, o.dpi);
  const k = o.dpi / 72;
  const sides: Sides = o.sides ?? 'one-sided';
  const urfDuplex: 1 | 2 | 3 = sides === 'two-sided-long-edge' ? 2 : sides === 'two-sided-short-edge' ? 3 : 1;
  const bandBudget = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 ? 1_500_000 : BAND_PIXELS;
  const band = Math.max(16, Math.floor(bandBudget / W));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = band;
  const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false })!;
  const header = urfPageHeader({ width: W, height: H, dpi: o.dpi, gray: o.gray, duplex: urfDuplex });
  const sequence: number[] = [];
  for (let c = 0; c < o.copies; c++) {
    sequence.push(...o.pages);
    if (sides !== 'one-sided' && o.pages.length % 2 === 1 && c < o.copies - 1) sequence.push(-1);
  }
  const pageCache = new Map<string, Blob>();
  const all: BlobPart[] = [urfFileHeader(sequence.length) as BlobPart];
  src.pin?.();
  try {
    let done = 0;
    for (let outIdx = 0; outIdx < sequence.length; outIdx++) {
      const i = sequence[outIdx];
      const rotateBack = sides === 'two-sided-long-edge' && outIdx % 2 === 1;
      const cacheKey = i < 0 ? 'blank' : `${i}:${rotateBack ? 1 : 0}`;
      const cached = pageCache.get(cacheKey);
      if (cached) {
        all.push(cached);
        done++;
        progress(done, sequence.length);
        continue;
      }
      const enc = new UrfLineEncoder(W, o.gray);
      const parts: BlobPart[] = [header as BlobPart];
      if (i < 0) {
        enc.addWhite(H);
      } else {
        const ps = src.pages[i];
        const pl = place(ps.w, ps.h, o.paper, o.fit, o.orientation);
        const drawRot: Rotation = rotateBack ? (((pl.rot + 180) % 360) as Rotation) : pl.rot;
        const drawX = rotateBack ? W - (pl.x + pl.w) * k : pl.x * k;
        const drawY = rotateBack ? H - (pl.y + pl.h) * k : pl.y * k;
        const top = Math.max(0, Math.floor(drawY));
        const bottom = Math.min(H, Math.ceil(drawY + pl.h * k));
        for (let y0 = 0; y0 < H; y0 += band) {
          if (signal.aborted) throw new DOMException('canceled', 'AbortError');
          const rows = Math.min(band, H - y0);
          if (y0 + rows <= top || y0 >= bottom) {
            enc.addWhite(rows);
          } else {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, W, band);
            await src.draw(canvas, i, drawRot, pl.scale * k, drawX, drawY - y0, true);
            enc.addRows(ctx.getImageData(0, 0, W, rows).data, rows);
          }
          for (const c of enc.take()) parts.push(c as BlobPart);
          progress(done + (y0 + rows) / H, sequence.length);
          await new Promise((r) => setTimeout(r)); // keep the page responsive
        }
      }
      for (const c of enc.finish()) parts.push(c as BlobPart);
      const blob = new Blob(parts);
      pageCache.set(cacheKey, blob);
      all.push(blob);
      done++;
    }
  } finally {
    src.unpin?.();
    canvas.width = canvas.height = 1;
  }
  return new Blob(all);
}

// POSTs the job; upload(fraction) follows the transfer, which runs at the
// printer's pace (the server prints while it receives). Resolves when the
// server is done with it.
export function sendJob(
  doc: Blob,
  name: string,
  upload: (fraction: number) => void,
  signal: AbortSignal,
  queue = 0,
  sides: Sides = 'one-sided',
): Promise<ReturnType<typeof printJobOutcome>> {
  return new Promise((resolve, reject) => {
    const canceled = () => new DOMException('canceled', 'AbortError');
    if (signal.aborted) return reject(canceled());
    const xhr = new XMLHttpRequest();
    xhr.open('POST', printQueuePath(queue));
    xhr.setRequestHeader('Content-Type', 'application/ipp');
    xhr.responseType = 'arraybuffer';
    xhr.upload.onprogress = (e) => e.lengthComputable && upload(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status === 403) return reject(new Error('当前设备未获打印权限，请检查设备访问控制。'));
      if (xhr.status === 404) return reject(new Error('所选打印机已移除或断开，请关闭窗口后重新选择。'));
      if (xhr.status !== 200) return reject(new Error(`打印请求失败（HTTP ${xhr.status}）`));
      try {
        resolve(printJobOutcome(decodeResponse(xhr.response)));
      } catch (e) {
        reject(e);
      }
    };
    xhr.onerror = () => reject(new Error('与打印桥的连接已中断'));
    xhr.onabort = () => reject(canceled());
    const abort = () => xhr.abort();
    xhr.onloadend = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, { once: true });
    xhr.send(new Blob([printJobRequest(name, 'image/urf', queue, sides) as BlobPart, doc]));
  });
}
