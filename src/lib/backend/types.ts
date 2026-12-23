import type { Analysis } from "../ai/analyze";
import type { Language } from "../ai/prompts";
import type { Adapted } from "../lighting/adapt";
import type { AiResult, Equipment, Room } from "../lighting/schema";
import type { TechniqueCard } from "../techniques/cards";

export type User = { id: string; email: string };
export type AnalysisStatus = "queued" | "analyzing" | "checking" | "done" | "failed";
export type StoredResult = Analysis["result"] & { dropped?: Adapted["dropped"] };

export type AnalysisInput = {
  goal: "shoot" | "ai" | "both";
  camera_wb: 3200 | 4300 | 5600;
  room: Room | null;
  equipment: Equipment[] | string | null;
  language: Language;
  timecodes: (number | null)[];
};

export type AnalysisRow = {
  id: string;
  status: AnalysisStatus;
  goal: AnalysisInput["goal"];
  camera_wb: number;
  room: Room | null;
  equipment_snapshot: AnalysisInput["equipment"];
  language: Language;
  ai_raw: AiResult | null;
  result: StoredResult | null;
  error_code: string | null;
  created_at: string;
  started_at: string | null;
};

export type FrameRow = { id: string; storage_path: string; timecode_ms: number | null; expires_at: string };
export type EquipmentRow = Equipment & { id: string };
export type Feedback = { source_id: string; is_correct: boolean };
export type Limits = { daily: number; monthlyTotal: number };

/** Errors the interface knows how to explain. The code doubles as a translation key. */
export type ErrorCode =
  | "unauthorized" | "not_found" | "bad_request" | "daily_limit" | "total_limit"
  | "bad_file" | "frames_missing" | "equipment_limit" | "bad_login" | "user_exists"
  | "too_many_requests" | "server";

export class AppError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = "AppError";
  }
}

/** Everything that needs a signed-in user. An implementation must never return another user's data. */
export interface UserStore {
  readonly user: User;
  getLanguage(): Promise<Language>;
  setLanguage(language: Language): Promise<void>;
  listEquipment(): Promise<EquipmentRow[]>;
  addEquipment(item: Equipment): Promise<EquipmentRow>;
  deleteEquipment(id: string): Promise<void>;

  createAnalysis(input: AnalysisInput, limits: Limits): Promise<string>;
  listAnalyses(): Promise<AnalysisRow[]>;
  getAnalysis(id: string): Promise<AnalysisRow | null>;
  deleteAnalysis(id: string): Promise<void>;
  listFrames(analysisId: string): Promise<FrameRow[]>;
  putFrame(frame: FrameRow, jpeg: Uint8Array): Promise<void>;
  readFrame(frame: FrameRow): Promise<Uint8Array | null>;
  frameUrl(analysisId: string, frame: FrameRow): Promise<string | null>;

  claim(id: string): Promise<boolean>;
  markChecking(id: string): Promise<void>;
  finish(id: string, analysis: Analysis): Promise<void>;
  fail(id: string, code: string, aiCalled: boolean): Promise<void>;
  saveAdapted(id: string, result: StoredResult): Promise<void>;

  listFeedback(analysisId: string): Promise<Feedback[]>;
  saveFeedback(analysisId: string, feedback: Feedback & { comment?: string }): Promise<void>;
  listTechniques(): Promise<TechniqueCard[]>;
  deleteAccount(): Promise<void>;
}
