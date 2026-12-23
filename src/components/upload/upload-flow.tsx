"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { useRouter } from "@/i18n/routing";
import {
  closeVideo, FileError, grabFrame, openVideo, pickShots, readImage, scanShots, seek, sniff, type FileProblem,
} from "@/lib/video/extract-frames";
import { FramePicker, MAX_FRAMES, type PickedFrame, type VideoSource } from "../frames/frame-picker";
import { api, errorCode, type ClientErrorCode } from "../ui/api";
import { Button } from "../ui/button";
import { LoginForm } from "../ui/login-form";
import { Notice } from "../ui/notice";
import { useSession } from "../ui/session";
import { Conditions, readConditions } from "./conditions";

const makeFrame = (blob: Blob, shot: number, timecode_ms: number | null): PickedFrame => ({
  id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob), shot, timecode_ms,
});

export function UploadFlow() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { user, loading } = useSession();

  const [frames, setFrames] = useState<PickedFrame[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [source, setSource] = useState<VideoSource | null>(null);
  const [progress, setProgress] = useState<"reading" | number | null>(null);
  const [problem, setProblem] = useState<FileProblem | null>(null);
  const [error, setError] = useState<ClientErrorCode | "roomPartial" | null>(null);
  const [sending, setSending] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);

  // Blobs and the video stay in memory until the page is left.
  const cleanup = useRef<() => void>(() => {});
  useEffect(() => {
    cleanup.current = () => {
      frames.forEach((f) => URL.revokeObjectURL(f.url));
      if (source) closeVideo(source.video);
    };
  }, [frames, source]);
  useEffect(() => () => cleanup.current(), []);

  function reset() {
    cleanup.current();
    setFrames([]);
    setSelected([]);
    setSource(null);
    setProblem(null);
    setError(null);
  }

  async function open(files: File[]) {
    if (files.length === 0) return;
    reset();
    setProgress("reading");
    let video: HTMLVideoElement | null = null;
    try {
      const kinds = await Promise.all(files.map(sniff));
      if (kinds.includes("video")) {
        if (files.length > 1) throw new FileError("many");
        video = await openVideo(files[0]!);
        const shots = await scanShots(video, setProgress);
        const found: PickedFrame[] = [];
        for (const i of pickShots(shots)) {
          const middle = (shots[i]!.start + shots[i]!.end) / 2;
          await seek(video, middle);
          found.push(makeFrame(await grabFrame(video), i, Math.round(middle * 1000)));
        }
        setSource({ video, shots });
        setFrames(found);
        setSelected(found.length === 1 ? [found[0]!.id] : []);
      } else {
        if (files.length > MAX_FRAMES) throw new FileError("many");
        const found = (await Promise.all(files.map(readImage))).map((blob) => makeFrame(blob, 0, null));
        setFrames(found);
        setSelected(found.map((f) => f.id));
      }
    } catch (e) {
      if (video) closeVideo(video);
      setProblem(e instanceof FileError ? e.code : "image");
    } finally {
      setProgress(null);
    }
  }

  async function submit() {
    setError(null);
    const conditions = readConditions(new FormData(form.current!));
    if (conditions === "roomPartial") return setError("roomPartial");
    setSending(true);
    try {
      const chosen = frames.filter((f) => selected.includes(f.id)).sort((a, b) => (a.timecode_ms ?? 0) - (b.timecode_ms ?? 0));
      const { id, uploads } = await api<{ id: string; uploads: string[] }>("/api/analyses", "POST", {
        ...conditions, language: locale, timecodes: chosen.map((f) => f.timecode_ms),
      });
      await Promise.all(uploads.map((url, i) => api(url, "PUT", chosen[i]!.blob)));
      await api(`/api/analyses/${id}/start`, "POST");
      router.push(`/analysis/${id}`);
    } catch (e) {
      setSending(false);
      const code = errorCode(e);
      if (code === "unauthorized") setNeedLogin(true);
      else setError(code);
    }
  }

  const drop = (event: DragEvent) => {
    event.preventDefault();
    void open([...event.dataTransfer.files]);
  };

  return (
    <>
      {needLogin && (
        <div className="mx-auto max-w-sm py-4">
          <LoginForm reason={t("login.reason")} onDone={() => { setNeedLogin(false); void submit(); }} />
          <Button className="mt-2" onClick={() => setNeedLogin(false)}>{t("common.cancel")}</Button>
        </div>
      )}
      <div hidden={needLogin} className="grid gap-10">
        <h1 className="text-2xl font-semibold">{t("new.title")}</h1>

        <input
          ref={input} type="file" multiple hidden data-testid="file"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,.mov"
          onChange={(e) => {
            void open([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />

        {frames.length === 0 && (
          <section aria-label={t("new.uploadTitle")}>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={drop}
              className="grid min-h-72 place-content-center justify-items-center gap-4 rounded-md border border-dashed border-line bg-panel p-6 text-center"
            >
              {progress === null ? (
                <>
                  <p className="text-lg">{t("new.drop")}</p>
                  <Button kind="primary" onClick={() => input.current?.click()}>{t("new.choose")}</Button>
                  <p className="max-w-prose text-sm text-muted">{t("new.formats")}</p>
                  <p className="max-w-prose text-sm text-muted">{t("new.videoPrivate")}</p>
                </>
              ) : (
                <p role="status">{progress === "reading" ? t("new.reading") : t("new.scanning", { percent: progress })}</p>
              )}
            </div>
            {problem && <div className="mt-4"><Notice tone="error">{t(`file.${problem}`)}</Notice></div>}
          </section>
        )}

        {frames.length > 0 && (
          <>
            <section>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{t("new.framesTitle")}</h2>
                <Button onClick={reset}>{t("new.replace")}</Button>
              </div>
              <FramePicker
                frames={frames}
                selected={selected}
                source={source}
                onSelect={setSelected}
                onAdd={(frame) => {
                  setFrames((list) => [...list, frame]);
                  setSelected((ids) => {
                    const same = ids.filter((id) => frames.find((f) => f.id === id)?.shot === frame.shot);
                    return same.length < MAX_FRAMES ? [...same, frame.id] : same;
                  });
                }}
              />
            </section>
            <Conditions formRef={form} />
            <div className="grid justify-items-start gap-4">
              {error && <Notice tone="error">{error === "roomPartial" ? t("new.roomPartial") : t(`error.${error}`)}</Notice>}
              <Button
                kind="primary"
                disabled={selected.length === 0 || sending || loading}
                onClick={() => (user ? void submit() : setNeedLogin(true))}
              >
                {sending ? t("new.sending") : t("new.submit")}
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
