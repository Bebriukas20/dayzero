import { useEffect, useMemo, useRef, useState } from "react";
import type { WeightLog } from "../types";
import { formatShortDate, makeId, toDateKey } from "../lib/date";
import { dayIndex, isDateKey } from "../lib/progress";
import {
  ANGLE_LABELS,
  PHOTO_ANGLES,
  compressImageToJpeg,
  deletePhoto,
  isImageFile,
  listPhotos,
  savePhoto,
  type PhotoAngle,
  type ProgressPhoto,
} from "../lib/photoStore";

const kickerCls = "text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]";
const labelCls = "mb-1 block text-[11px] font-medium text-[#555A58]";
const inputCls =
  "w-full rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-[#F5F3EE] px-3 py-2.5 font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:bg-white focus:outline-none";
const smallBtn = "rounded-[8px] px-2.5 py-1.5 text-[12px] font-semibold";

function longDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Weight logged on the date, or the nearest weigh-in within 3 days. */
export function weightNear(weights: WeightLog[], date: string): number | null {
  let best: WeightLog | null = null;
  let bestDist = Infinity;
  for (const w of weights) {
    const dist = Math.abs(dayIndex(w.date) - dayIndex(date));
    if (dist < bestDist || (dist === bestDist && best && w.date < best.date)) {
      best = w;
      bestDist = dist;
    }
  }
  return best && bestDist <= 3 ? best.weightKg : null;
}

function useObjectUrl(blob: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) { setUrl(null); return; }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function ProgressPhotos({ weightLogs }: { weightLogs: WeightLog[] }) {
  const today = toDateKey();
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [angle, setAngle] = useState<PhotoAngle>("front");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  async function refresh() {
    try {
      setPhotos(await listPhotos());
      setLoadError(null);
    } catch {
      setLoadError("Photo storage could not be opened on this device.");
    }
  }
  useEffect(() => { void refresh(); }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setSaved(null);
    if (!isImageFile(file)) { setError("Choose a photo (JPEG, PNG or HEIC)."); return; }
    if (!isDateKey(date)) { setError("Pick a date."); return; }
    setBusy(true);
    setError(null);
    try {
      const blob = await compressImageToJpeg(file);
      await savePhoto({ id: makeId("ph"), date, angle, blob, createdAt: new Date().toISOString() });
      await refresh();
      setSaved(`Saved ${ANGLE_LABELS[angle].toLowerCase()} photo for ${longDate(date)}.`);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Could not save that photo.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function remove(id: string) {
    try {
      await deletePhoto(id);
      setConfirmId(null);
      await refresh();
    } catch {
      setError("Could not delete that photo.");
    }
  }

  return (
    <section className="dz-card p-[15px]" data-testid="photos-section">
      <div className="flex items-center justify-between gap-2">
        <h2 className={kickerCls}>Progress photos</h2>
        {photos.length >= 2 ? (
          <button type="button" data-testid="compare-toggle" onClick={() => setCompare((c) => !c)}
            className={smallBtn + " border border-[rgba(17,20,20,0.12)] text-[#111414]"}>
            {compare ? "Close compare" : "Compare"}
          </button>
        ) : (
          <span className="text-[11px] text-[#8A8F8D]" data-testid="compare-hint">{photos.length === 1 ? "Add one more to compare" : ""}</span>
        )}
      </div>
      <p className="mt-1 text-[12px] text-[#8A8F8D]">Stored privately on this device only. Not included in JSON backups.</p>
      {loadError && <p className="mt-2 text-[12px] text-[#B4341A]">{loadError}</p>}

      {compare && photos.length >= 2 ? (
        <CompareView photos={photos} weightLogs={weightLogs} />
      ) : (
        <>
          <div className="mt-3 grid grid-cols-[1.3fr_1fr] gap-2">
            <div className="min-w-0">
              <label className={labelCls} htmlFor="photo-date">Date</label>
              <input id="photo-date" type="date" data-testid="photo-date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
            <div className="min-w-0">
              <span className={labelCls}>Angle</span>
              <div className="grid grid-cols-3 rounded-[10px] bg-[#E9E6DF] p-[3px]" role="radiogroup" aria-label="Photo angle">
                {PHOTO_ANGLES.map((a) => (
                  <button key={a} type="button" role="radio" aria-checked={angle === a} data-testid={`photo-angle-${a}`} onClick={() => setAngle(a)}
                    className={"rounded-[8px] py-[9px] text-[12px] " + (angle === a ? "bg-white font-semibold text-[#111414] shadow-[0_1px_2px_rgba(17,20,20,0.06)]" : "font-medium text-[#555A58]")}>
                    {ANGLE_LABELS[a]}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" data-testid="photo-input"
            onChange={(e) => void onFile(e.target.files?.[0])} />
          <button type="button" disabled={busy} data-testid="photo-add" onClick={() => fileRef.current?.click()}
            className="mt-3 w-full rounded-[12px] bg-[#111414] py-3 text-[15px] font-semibold text-white active:opacity-90 disabled:opacity-40">
            {busy ? "Saving…" : "Add photo"}
          </button>
          {error && <p className="mt-2 text-[12px] text-[#B4341A]" data-testid="photo-error">{error}</p>}
          {saved && !error && <p className="mt-2 text-[12px] text-[#555A58]" data-testid="photo-saved">{saved}</p>}

          {photos.length === 0 ? (
            <p className="mt-3 text-[13px] text-[#8A8F8D]" data-testid="photos-empty">No photos yet. Same spot, same light, same time of day.</p>
          ) : (
            <ul className="mt-3 grid grid-cols-3 gap-2" data-testid="photo-grid">
              {photos.map((p) => (
                <PhotoThumb key={p.id} photo={p} confirming={confirmId === p.id}
                  onAskDelete={() => setConfirmId(p.id)} onCancel={() => setConfirmId(null)} onDelete={() => void remove(p.id)} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function PhotoThumb({ photo, confirming, onAskDelete, onCancel, onDelete }: {
  photo: ProgressPhoto; confirming: boolean; onAskDelete: () => void; onCancel: () => void; onDelete: () => void;
}) {
  const url = useObjectUrl(photo.blob);
  return (
    <li className="min-w-0" data-testid="photo-thumb" data-date={photo.date} data-angle={photo.angle}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-[10px] bg-[#E9E6DF]">
        {url && <img src={url} alt={`${ANGLE_LABELS[photo.angle]} photo, ${longDate(photo.date)}`} className="h-full w-full object-cover" />}
        <span className="absolute top-1.5 left-1.5 rounded-[6px] bg-[#111414]/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">{ANGLE_LABELS[photo.angle]}</span>
      </div>
      <div className="mt-1 font-mono-num text-[11px] text-[#555A58]">{formatShortDate(photo.date)}</div>
      {confirming ? (
        <div className="flex items-center gap-1">
          <button type="button" onClick={onDelete} data-testid="photo-delete-confirm" className="rounded-[6px] bg-[#B4341A] px-1.5 py-1 text-[11px] font-semibold text-white">Delete</button>
          <button type="button" onClick={onCancel} className="px-1 py-1 text-[11px] font-semibold text-[#555A58]">Cancel</button>
        </div>
      ) : (
        <button type="button" onClick={onAskDelete} data-testid="photo-delete" className="py-0.5 text-[11px] font-semibold text-[#B4341A]">Delete</button>
      )}
    </li>
  );
}

function photoLabel(p: ProgressPhoto): string {
  return `${formatShortDate(p.date)} · ${ANGLE_LABELS[p.angle]}`;
}

function CompareView({ photos, weightLogs }: { photos: ProgressPhoto[]; weightLogs: WeightLog[] }) {
  const oldestFirst = useMemo(() => [...photos].reverse(), [photos]);
  const [filter, setFilter] = useState<PhotoAngle | "all">("all");
  const pool = filter === "all" ? oldestFirst : oldestFirst.filter((p) => p.angle === filter);
  const [leftId, setLeftId] = useState<string>(oldestFirst[0]?.id ?? "");
  const [rightId, setRightId] = useState<string>(oldestFirst[oldestFirst.length - 1]?.id ?? "");
  const left = pool.find((p) => p.id === leftId) ?? pool[0];
  const right = pool.find((p) => p.id === rightId) ?? pool[pool.length - 1];

  return (
    <div className="mt-3" data-testid="compare-view">
      <div className="grid grid-cols-4 rounded-[10px] bg-[#E9E6DF] p-[3px]" role="radiogroup" aria-label="Angle filter">
        {(["all", ...PHOTO_ANGLES] as const).map((a) => (
          <button key={a} type="button" role="radio" aria-checked={filter === a} data-testid={`compare-filter-${a}`} onClick={() => setFilter(a)}
            className={"rounded-[8px] py-1.5 text-[12px] " + (filter === a ? "bg-white font-semibold text-[#111414] shadow-[0_1px_2px_rgba(17,20,20,0.06)]" : "font-medium text-[#555A58]")}>
            {a === "all" ? "All" : ANGLE_LABELS[a]}
          </button>
        ))}
      </div>
      {pool.length === 0 ? (
        <p className="mt-3 text-[13px] text-[#8A8F8D]">No {filter === "all" ? "" : ANGLE_LABELS[filter].toLowerCase() + " "}photos yet.</p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <CompareSide side="left" photo={left} pool={pool} onPick={setLeftId} weightLogs={weightLogs} />
            <CompareSide side="right" photo={right} pool={pool} onPick={setRightId} weightLogs={weightLogs} />
          </div>
          {left && right && (() => {
            const wl = weightNear(weightLogs, left.date);
            const wr = weightNear(weightLogs, right.date);
            if (wl == null || wr == null || left.id === right.id) return null;
            const d = Math.round((wr - wl) * 10) / 10;
            return (
              <p className="mt-2 text-center font-mono-num text-[12px] text-[#555A58]" data-testid="compare-delta">
                Weight change: <span className="font-semibold text-[#111414]">{d > 0 ? "+" : d < 0 ? "−" : ""}{Math.abs(d).toFixed(1)} kg</span>
              </p>
            );
          })()}
        </>
      )}
    </div>
  );
}

function CompareSide({ side, photo, pool, onPick, weightLogs }: {
  side: "left" | "right"; photo: ProgressPhoto | undefined; pool: ProgressPhoto[]; onPick: (id: string) => void; weightLogs: WeightLog[];
}) {
  const url = useObjectUrl(photo?.blob);
  const w = photo ? weightNear(weightLogs, photo.date) : null;
  return (
    <div className="min-w-0" data-testid={`compare-${side}`}>
      <select aria-label={`${side === "left" ? "Left" : "Right"} photo`} data-testid={`compare-${side}-select`} value={photo?.id ?? ""}
        onChange={(e) => onPick(e.target.value)}
        className="w-full rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-[#F5F3EE] px-2 py-2 font-semibold text-[#111414] focus:outline-none">
        {pool.map((p) => <option key={p.id} value={p.id}>{photoLabel(p)}</option>)}
      </select>
      <div className="mt-2 aspect-[3/4] overflow-hidden rounded-[10px] bg-[#E9E6DF]">
        {url && <img src={url} alt="" className="h-full w-full object-cover" data-testid={`compare-${side}-img`} />}
      </div>
      {photo && (
        <div className="mt-1 font-mono-num text-[11px] text-[#555A58]">
          {longDate(photo.date)}{w != null && <> · <span className="font-semibold text-[#111414]">{w.toFixed(1)} kg</span></>}
        </div>
      )}
    </div>
  );
}
