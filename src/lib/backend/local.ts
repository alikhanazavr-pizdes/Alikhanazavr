import { randomUUID } from "node:crypto";
import { TECHNIQUE_CARDS } from "../techniques/cards";
import { AppError, type AnalysisRow, type EquipmentRow, type Feedback, type FrameRow, type User, type UserStore } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

type LocalUser = {
  user: User;
  language: "kk" | "ru";
  equipment: EquipmentRow[];
  analyses: Map<string, { row: AnalysisRow; frames: FrameRow[]; feedback: Feedback[] }>;
  used: Map<string, number>;
};
type Memory = { users: Map<string, LocalUser>; files: Map<string, Uint8Array>; monthly: Map<string, number> };

/** Survives hot reload; lost on restart. Development and tests only. */
const globals = globalThis as { __kinoLocal?: Memory };
const memory: Memory = (globals.__kinoLocal ??= { users: new Map(), files: new Map(), monthly: new Map() });

export function localSignIn(email: string): string {
  const existing = [...memory.users.values()].find((u) => u.user.email === email);
  if (existing) return existing.user.id;
  const id = randomUUID();
  memory.users.set(id, { user: { id, email }, language: "kk", equipment: [], analyses: new Map(), used: new Map() });
  return id;
}

export function localStore(userId: string | undefined): UserStore | null {
  const me = userId ? memory.users.get(userId) : undefined;
  if (!me) return null;
  const find = (id: string) => {
    const item = me.analyses.get(id);
    if (!item) throw new AppError("not_found");
    return item;
  };
  const today = () => new Date().toISOString().slice(0, 10);

  return {
    user: me.user,
    getLanguage: async () => me.language,
    setLanguage: async (language) => void (me.language = language),
    listEquipment: async () => me.equipment,
    async addEquipment(item) {
      const row = { ...item, id: randomUUID() };
      me.equipment.push(row);
      return row;
    },
    deleteEquipment: async (id) => void (me.equipment = me.equipment.filter((e) => e.id !== id)),

    async createAnalysis(input, limits) {
      const used = me.used.get(today()) ?? 0;
      const month = today().slice(0, 7);
      const total = memory.monthly.get(month) ?? 0;
      if (used >= limits.daily) throw new AppError("daily_limit");
      if (total >= limits.monthlyTotal) throw new AppError("total_limit");
      me.used.set(today(), used + 1);
      memory.monthly.set(month, total + 1);
      const id = randomUUID();
      me.analyses.set(id, {
        row: {
          id, status: "queued", goal: input.goal, camera_wb: input.camera_wb, room: input.room,
          equipment_snapshot: input.equipment, language: input.language, ai_raw: null, result: null,
          error_code: null, created_at: new Date().toISOString(), started_at: null,
        },
        frames: input.timecodes.map((timecode_ms) => {
          const frameId = randomUUID();
          return {
            id: frameId, storage_path: `${me.user.id}/${id}/${frameId}.jpg`, timecode_ms,
            expires_at: new Date(Date.now() + DAY_MS).toISOString(),
          };
        }),
        feedback: [],
      });
      return id;
    },
    listAnalyses: async () =>
      [...me.analyses.values()].map((a) => a.row).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    getAnalysis: async (id) => me.analyses.get(id)?.row ?? null,
    async deleteAnalysis(id) {
      for (const f of me.analyses.get(id)?.frames ?? []) memory.files.delete(f.storage_path);
      me.analyses.delete(id);
    },
    listFrames: async (id) => me.analyses.get(id)?.frames ?? [],
    putFrame: async (frame, jpeg) => void memory.files.set(frame.storage_path, jpeg),
    readFrame: async (frame) => memory.files.get(frame.storage_path) ?? null,
    frameUrl: async (analysisId, frame) =>
      memory.files.has(frame.storage_path) ? `/api/analyses/${analysisId}/frames/${frame.id}` : null,

    async claim(id) {
      const { row } = find(id);
      if (row.status !== "queued") return false;
      Object.assign(row, { status: "analyzing", started_at: new Date().toISOString() });
      return true;
    },
    markChecking: async (id) => void (find(id).row.status = "checking"),
    finish: async (id, { ai_raw, result }) => void Object.assign(find(id).row, { status: "done", ai_raw, result }),
    async fail(id, code) {
      const { row } = find(id);
      if (row.status === "done" || row.status === "failed") return;
      Object.assign(row, { status: "failed", error_code: code });
      me.used.set(today(), Math.max(0, (me.used.get(today()) ?? 0) - 1));
    },
    saveAdapted: async (id, result) => void (find(id).row.result = result),

    listFeedback: async (id) => find(id).feedback,
    async saveFeedback(id, { source_id, is_correct }) {
      const item = find(id);
      item.feedback = [...item.feedback.filter((f) => f.source_id !== source_id), { source_id, is_correct }];
    },
    listTechniques: async () => [...TECHNIQUE_CARDS],
    async deleteAccount() {
      for (const a of me.analyses.values()) for (const f of a.frames) memory.files.delete(f.storage_path);
      memory.users.delete(me.user.id);
    },
  };
}
