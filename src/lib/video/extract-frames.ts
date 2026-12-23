/** Everything here runs in the browser: the video itself never leaves the device. */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 60;
export const MAX_SHOTS = 8;
export const MAX_SIDE = 1600;

const SAMPLE_STEP_S = 0.5;
const SAMPLE_W = 64;
const SAMPLE_H = 36;
/** Histogram distance (0..1) above which a new shot starts. */
export const SHOT_THRESHOLD = 0.35;
const BINS = 8;
const LOAD_TIMEOUT_MS = 20_000;

export type FileProblem = "type" | "imageSize" | "videoSize" | "videoLength" | "image" | "codec" | "many";
export class FileError extends Error {
  constructor(readonly code: FileProblem) {
    super(code);
  }
}

export type Shot = { start: number; end: number };

/** The kind comes from the first bytes, so a renamed file is not accepted. */
export async function sniff(file: Blob): Promise<"image" | "video"> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = String.fromCharCode(...b);
  if (b[0] === 0xff && b[1] === 0xd8) return "image";
  if (text.startsWith("\x89PNG") || (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP")) return "image";
  if (["ftyp", "moov", "mdat", "wide", "free"].includes(text.slice(4, 8))) return "video";
  throw new FileError("type");
}

/** Normalised RGB histogram of RGBA pixels: 8 bins per channel. */
export function histogram(rgba: Uint8ClampedArray): Float64Array {
  const h = new Float64Array(BINS * 3);
  const weight = 1 / ((rgba.length / 4) * 3);
  for (let i = 0; i < rgba.length; i += 4) {
    for (let c = 0; c < 3; c++) h[c * BINS + (rgba[i + c]! >> 5)]! += weight;
  }
  return h;
}

/** 0 for equal histograms, 1 for no overlap. */
export function distance(a: Float64Array, b: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i]! - b[i]!);
  return sum / 2;
}

export function findShots(samples: readonly { time: number; histogram: Float64Array }[], duration: number): Shot[] {
  const shots: Shot[] = [];
  let start = 0;
  for (let i = 1; i < samples.length; i++) {
    if (distance(samples[i - 1]!.histogram, samples[i]!.histogram) > SHOT_THRESHOLD) {
      shots.push({ start, end: samples[i]!.time });
      start = samples[i]!.time;
    }
  }
  shots.push({ start, end: duration });
  return shots;
}

/** The longest shots win when there are more than eight; the order stays the same. */
export function pickShots(shots: readonly Shot[]): number[] {
  return shots
    .map((s, i) => ({ i, length: s.end - s.start }))
    .sort((a, b) => b.length - a.length)
    .slice(0, MAX_SHOTS)
    .map((s) => s.i)
    .sort((a, b) => a - b);
}

export function shotAt(shots: readonly Shot[], time: number): number {
  const i = shots.findIndex((s) => time < s.end);
  return i === -1 ? shots.length - 1 : i;
}

function once(target: HTMLVideoElement, event: string, problem: FileProblem): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = (error?: FileError) => {
      clearTimeout(timer);
      target.removeEventListener(event, ok);
      target.removeEventListener("error", fail);
      if (error) reject(error);
      else resolve();
    };
    const ok = () => done();
    const fail = () => done(new FileError(problem));
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS);
    target.addEventListener(event, ok);
    target.addEventListener("error", fail);
  });
}

export async function openVideo(file: Blob): Promise<HTMLVideoElement> {
  if (file.size > MAX_VIDEO_BYTES) throw new FileError("videoSize");
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const ready = once(video, "loadeddata", "codec");
  video.src = URL.createObjectURL(file);
  // Safari does not load data for a detached video until it is asked to.
  video.load();
  try {
    await ready;
    if (!video.videoWidth) throw new FileError("codec");
    if (!(video.duration <= MAX_VIDEO_SECONDS + 0.5)) throw new FileError("videoLength");
  } catch (error) {
    closeVideo(video);
    throw error;
  }
  return video;
}

export function closeVideo(video: HTMLVideoElement): void {
  URL.revokeObjectURL(video.src);
  video.removeAttribute("src");
}

export async function seek(video: HTMLVideoElement, time: number): Promise<void> {
  const target = Math.min(Math.max(0, time), Math.max(0, video.duration - 0.05));
  if (Math.abs(video.currentTime - target) < 0.001) return;
  const done = once(video, "seeked", "codec");
  video.currentTime = target;
  await done;
}

function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: width === SAMPLE_W });
  if (!context) throw new FileError("image");
  // Transparent PNG areas would otherwise turn into random colours in a JPEG.
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function toJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const k = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = draw(source, Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k)));
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new FileError("image"))), "image/jpeg", 0.9),
  );
}

export const grabFrame = (video: HTMLVideoElement) => toJpeg(video, video.videoWidth, video.videoHeight);

export async function readImage(file: Blob): Promise<Blob> {
  if (file.size > MAX_IMAGE_BYTES) throw new FileError("imageSize");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new FileError("image");
  });
  try {
    return await toJpeg(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

export async function scanShots(video: HTMLVideoElement, onProgress: (percent: number) => void): Promise<Shot[]> {
  const samples: { time: number; histogram: Float64Array }[] = [];
  for (let time = 0; time < video.duration; time += SAMPLE_STEP_S) {
    await seek(video, time);
    const pixels = draw(video, SAMPLE_W, SAMPLE_H).getContext("2d")!.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
    samples.push({ time, histogram: histogram(pixels.data) });
    onProgress(Math.round((time / video.duration) * 100));
  }
  return findShots(samples, video.duration);
}
