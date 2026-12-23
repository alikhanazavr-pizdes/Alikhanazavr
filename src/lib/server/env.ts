const number = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : fallback;
};

export const env = () => ({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  jobSecret: process.env.JOB_SECRET ?? "",
  limits: {
    daily: number(process.env.DAILY_ANALYSIS_LIMIT, 5),
    monthlyTotal: number(process.env.MONTHLY_TOTAL_LIMIT, 100),
  },
  onNetlify: Boolean(process.env.NETLIFY || process.env.SITE_ID || process.env.AWS_LAMBDA_FUNCTION_NAME),
});

/** Without Supabase the app runs on an in-memory store, which must never happen on the public site. */
export function isLocal(): boolean {
  const e = env();
  if (e.supabaseUrl) return false;
  if (e.onNetlify) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set");
  return true;
}

/** Draft technique cards are only for development. */
export const showDraftTechniques = () => !env().onNetlify;
