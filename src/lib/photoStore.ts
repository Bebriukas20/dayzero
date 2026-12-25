export type PhotoAngle = "front" | "side" | "back";

export interface ProgressPhoto {
  id: string;
  date: string; // YYYY-MM-DD
  angle: PhotoAngle;
  blob: Blob;
  createdAt: string;
}

export const PHOTO_DB = "dayzero_photos_v1";
export const PHOTO_STORE = "photos";
export const PHOTO_MAX_EDGE = 900;
export const PHOTO_QUALITY = 0.82;
export const PHOTO_ANGLES: PhotoAngle[] = ["front", "side", "back"];

export const ANGLE_LABELS: Record<PhotoAngle, string> = { front: "Front", side: "Side", back: "Back" };

export function isPhotoAngle(v: unknown): v is PhotoAngle {
  return v === "front" || v === "side" || v === "back";
}

/** Size that fits within maxEdge on the longest side, never upscaling. */
export function fitWithin(width: number, height: number, maxEdge = PHOTO_MAX_EDGE): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width: Math.round(width), height: Math.round(height) };
  const scale = maxEdge / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function isImageFile(file: { type?: string; name?: string } | null | undefined): boolean {
  if (!file) return false;
  if (file.type && file.type.startsWith("image/")) return true;
  return Boolean(file.name && /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name));
}

/** Newest first: by date desc, then createdAt desc. */
export function sortPhotosNewestFirst<T extends { date: string; createdAt: string }>(photos: T[]): T[] {
  return [...photos].sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1));
}

/** Resize and compress an image file to a JPEG blob (max edge ~900px, quality ~0.82). */
export async function compressImageToJpeg(file: Blob, maxEdge = PHOTO_MAX_EDGE, quality = PHOTO_QUALITY): Promise<Blob> {
  const bitmap = await loadImage(file);
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxEdge);
  if (!width || !height) throw new Error("Could not read that image.");
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process that image.");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap.source, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("Could not compress that image.");
  return blob;
}

async function loadImage(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall back to <img> (e.g. HEIC not supported by createImageBitmap) */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that image."));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Photo storage is not available in this browser."));
      return;
    }
    const req = indexedDB.open(PHOTO_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open photo storage."));
    req.onblocked = () => reject(new Error("Photo storage is blocked."));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(PHOTO_STORE, mode);
        const req = run(t.objectStore(PHOTO_STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("Photo storage failed."));
        t.oncomplete = () => db.close();
      })
  );
}

export async function listPhotos(): Promise<ProgressPhoto[]> {
  const all = await tx<ProgressPhoto[]>("readonly", (s) => s.getAll() as IDBRequest<ProgressPhoto[]>);
  return sortPhotosNewestFirst(all.filter((p) => p && typeof p.id === "string" && p.blob instanceof Blob));
}

export async function savePhoto(photo: ProgressPhoto): Promise<void> {
  await tx("readwrite", (s) => s.put(photo));
}

export async function deletePhoto(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id));
}
