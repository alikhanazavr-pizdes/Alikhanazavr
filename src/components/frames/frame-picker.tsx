"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { grabFrame, seek, shotAt, type Shot } from "@/lib/video/extract-frames";
import { Button } from "../ui/button";

export type PickedFrame = { id: string; blob: Blob; url: string; shot: number; timecode_ms: number | null };
export type VideoSource = { video: HTMLVideoElement; shots: Shot[] };
export const MAX_FRAMES = 3;

type Props = {
  frames: PickedFrame[];
  selected: string[];
  source: VideoSource | null;
  onSelect: (ids: string[]) => void;
  onAdd: (frame: PickedFrame) => void;
};

export function FramePicker({ frames, selected, source, onSelect, onAdd }: Props) {
  const t = useTranslations("new");
  const [note, setNote] = useState<"otherShot" | "max" | null>(null);

  function toggle(frame: PickedFrame) {
    setNote(null);
    if (selected.includes(frame.id)) return onSelect(selected.filter((id) => id !== frame.id));
    const sameShot = selected.filter((id) => frames.find((f) => f.id === id)?.shot === frame.shot);
    if (sameShot.length < selected.length) setNote("otherShot");
    if (sameShot.length >= MAX_FRAMES) return setNote("max");
    onSelect([...sameShot, frame.id]);
  }

  return (
    <div>
      <p className="mb-4 text-muted">{t("framesHint")}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {frames.map((f, i) => {
          const isOn = selected.includes(f.id);
          const time = ((f.timecode_ms ?? 0) / 1000).toFixed(1);
          return (
            <li key={f.id}>
              <button
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(f)}
                className={`relative block w-full overflow-hidden rounded-md border-2 bg-ground ${isOn ? "border-accent" : "border-line hover:border-muted"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob, nothing to optimise */}
                <img
                  src={f.url}
                  alt={source ? t("frameAlt", { number: f.shot + 1, time }) : t("photoAlt", { number: i + 1 })}
                  className="aspect-video w-full object-contain"
                />
                {isOn && (
                  <span aria-hidden className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-accent text-sm font-bold text-on-accent">✓</span>
                )}
                {source && <span className="block px-2 py-1 text-left text-sm text-muted">{t("shot", { number: f.shot + 1 })}, {t("seconds", { time })}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {note && <p role="status" className="mt-3 text-accent">{t(note)}</p>}
      {source && <Scrubber source={source} onAdd={(frame) => { onAdd(frame); setNote(null); }} />}
    </div>
  );
}

function Scrubber({ source: { video, shots }, onAdd }: { source: VideoSource; onAdd: (frame: PickedFrame) => void }) {
  const t = useTranslations("new");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [time, setTime] = useState(0);
  const [busy, setBusy] = useState(false);
  const wanted = useRef(0);
  const running = useRef<Promise<void> | null>(null);

  /** Only the newest position matters while the slider moves. */
  function show(next: number): Promise<void> {
    wanted.current = next;
    running.current ??= (async () => {
      let shown = -1;
      while (shown !== wanted.current) {
        shown = wanted.current;
        await seek(video, shown).catch(() => {});
        const c = canvas.current;
        c?.getContext("2d")?.drawImage(video, 0, 0, c.width, c.height);
      }
    })().finally(() => (running.current = null));
    return running.current;
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- first picture only
  useEffect(() => void show(0), [video]);

  return (
    <div className="mt-6 grid gap-3 rounded-md border border-line bg-panel p-4 sm:max-w-lg">
      <canvas ref={canvas} aria-hidden width={640} height={Math.round((640 * video.videoHeight) / video.videoWidth)} className="w-full rounded-sm" />
      <label className="grid gap-2">
        {t("slider")}: {t("seconds", { time: time.toFixed(1) })}
        <input
          type="range" min={0} max={video.duration} step={0.1} value={time} className="h-11 w-full accent-accent"
          onChange={(e) => {
            const next = Number(e.target.value);
            setTime(next);
            void show(next);
          }}
        />
      </label>
      <Button
        className="justify-self-start"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await show(time);
          const blob = await grabFrame(video);
          onAdd({ id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob), shot: shotAt(shots, time), timecode_ms: Math.round(time * 1000) });
          setBusy(false);
        }}
      >
        {t("addFrame")}
      </Button>
    </div>
  );
}
