import type { SupabaseClient } from "@supabase/supabase-js";
import type { TechniqueCard } from "../techniques/cards";
import { AppError, type AnalysisRow, type EquipmentRow, type Feedback, type FrameRow, type User, type UserStore } from "./types";

const BUCKET = "frames";
const SIGNED_URL_SECONDS = 600;
const ANALYSIS_COLUMNS =
  "id,status,goal,camera_wb,room,equipment_snapshot,language,ai_raw,result,error_code,created_at,started_at";
const LIST_COLUMNS = ANALYSIS_COLUMNS.replace("ai_raw,", "");

const KNOWN = ["daily_limit", "total_limit", "equipment_limit"] as const;

function check<T>({ data, error }: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (error) {
    const known = KNOWN.find((k) => error.message.includes(k));
    // The message can hold user text, so only the code is logged.
    if (!known) console.error("supabase error", error.code ?? "unknown");
    throw new AppError(known ?? "server");
  }
  return data as NonNullable<T>;
}

/** `client` must carry the user's own session: row level security does the filtering. */
export function supabaseStore(client: SupabaseClient, user: User, jobSecret: string): UserStore {
  const rpc = async (name: string, args: Record<string, unknown> = {}) =>
    check(await client.rpc(name, { p_secret: jobSecret, ...args }));
  const files = client.storage.from(BUCKET);

  const removeFiles = async (paths: string[]) => {
    if (paths.length) check(await files.remove(paths));
  };

  return {
    user,
    async getLanguage() {
      return check(await client.from("profiles").select("language").eq("id", user.id).single()).language;
    },
    async setLanguage(language) {
      check(await client.from("profiles").update({ language }).eq("id", user.id));
    },
    async listEquipment() {
      const columns = "id,name,source_type,power_w,cct_min,cct_max,lux_1m,quantity,modifiers";
      return check(await client.from("equipment").select(columns).order("created_at")) as EquipmentRow[];
    },
    async addEquipment(item) {
      return check(await client.from("equipment").insert(item).select().single()) as EquipmentRow;
    },
    async deleteEquipment(id) {
      check(await client.from("equipment").delete().eq("id", id));
    },

    async createAnalysis(input, limits) {
      return (await rpc("create_analysis", {
        p_daily_limit: limits.daily, p_monthly_total: limits.monthlyTotal, p_goal: input.goal,
        p_camera_wb: input.camera_wb, p_room: input.room, p_equipment: input.equipment,
        p_language: input.language, p_timecodes: input.timecodes,
      })) as string;
    },
    async listAnalyses() {
      const rows = check(
        await client.from("analyses").select(LIST_COLUMNS).order("created_at", { ascending: false }).limit(100),
      );
      return (rows as unknown as AnalysisRow[]).map((r) => ({ ...r, ai_raw: null }));
    },
    async getAnalysis(id) {
      return check(await client.from("analyses").select(ANALYSIS_COLUMNS).eq("id", id).maybeSingle()) as AnalysisRow | null;
    },
    async deleteAnalysis(id) {
      const frames = check(await client.from("frames").select("storage_path").eq("analysis_id", id));
      await removeFiles(frames.map((f) => f.storage_path));
      check(await client.from("analyses").delete().eq("id", id));
    },
    async listFrames(id) {
      return check(
        await client.from("frames").select("id,storage_path,timecode_ms,expires_at").eq("analysis_id", id)
          .order("timecode_ms", { nullsFirst: true }).order("id"),
      ) as FrameRow[];
    },
    async putFrame(frame, jpeg) {
      check(await files.upload(frame.storage_path, jpeg, { contentType: "image/jpeg" }));
    },
    async readFrame(frame) {
      const { data } = await files.download(frame.storage_path);
      return data ? new Uint8Array(await data.arrayBuffer()) : null;
    },
    async frameUrl(_analysisId, frame) {
      if (new Date(frame.expires_at) <= new Date()) return null;
      const { data } = await files.createSignedUrl(frame.storage_path, SIGNED_URL_SECONDS);
      return data?.signedUrl ?? null;
    },

    claim: async (id) => (await rpc("claim_analysis", { p_id: id })) as unknown as boolean,
    markChecking: async (id) => void (await rpc("mark_checking", { p_id: id })),
    async finish(id, a) {
      await rpc("finish_analysis", {
        p_id: id, p_ai_raw: a.ai_raw, p_result: a.result, p_model: a.model,
        p_input_tokens: a.input_tokens, p_output_tokens: a.output_tokens, p_cost_usd: a.cost_usd,
      });
    },
    fail: async (id, code, aiCalled) =>
      void (await rpc("fail_analysis", { p_id: id, p_error: code, p_ai_called: aiCalled })),
    saveAdapted: async (id, result) => void (await rpc("save_adapted", { p_id: id, p_result: result })),

    async listFeedback(id) {
      return check(await client.from("feedback").select("source_id,is_correct").eq("analysis_id", id)) as Feedback[];
    },
    async saveFeedback(id, feedback) {
      // Not an upsert: that would need the right to rewrite analysis_id, which users do not have.
      const { source_id, ...answer } = feedback;
      const updated = check(
        await client.from("feedback").update(answer).eq("analysis_id", id).eq("source_id", source_id).select("id"),
      );
      if (updated.length === 0) check(await client.from("feedback").insert({ analysis_id: id, ...feedback }));
    },
    async listTechniques() {
      return check(await client.from("techniques").select("*")) as TechniqueCard[];
    },
    async deleteAccount() {
      // Frames live for 24 hours and the daily limit is small, so one page covers them all.
      // Anything missed is removed by the hourly cleanup, because its row is gone.
      const rows = check(await client.from("frames").select("storage_path").limit(1000));
      await removeFiles(rows.map((r) => r.storage_path));
      await rpc("delete_account");
    },
  };
}
