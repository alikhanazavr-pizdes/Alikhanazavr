import { useTranslations } from "next-intl";
import { useId } from "react";

/** Our own drawing that matches the example plan: cool window left, warm lamp behind right. */
export function ExampleFrame() {
  const t = useTranslations("result");
  // The page holds a screen and a print copy; a hidden one must not own the gradients.
  const id = useId();
  return (
    <svg viewBox="0 0 640 360" role="img" aria-label={t("exampleFrame")} className="block w-full">
      <defs>
        <linearGradient id={`${id}face`} x1="0" x2="1"><stop offset="0" stopColor="#c3cdd6" /><stop offset=".45" stopColor="#6e7378" /><stop offset="1" stopColor="#23211f" /></linearGradient>
        <linearGradient id={`${id}coat`} x1="0" x2="1"><stop offset="0" stopColor="#5a6874" /><stop offset=".5" stopColor="#262a2e" /><stop offset="1" stopColor="#121212" /></linearGradient>
        <radialGradient id={`${id}lamp`}><stop offset="0" stopColor="#ffbe6b" stopOpacity=".75" /><stop offset="1" stopColor="#ffbe6b" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}win`} x1="0" x2="1"><stop offset="0" stopColor="#9fb4c6" /><stop offset="1" stopColor="#50616f" /></linearGradient>
      </defs>
      <rect width="640" height="360" fill="#0e0e0f" />
      <path d="M0 40h86v210H0z" fill={`url(#${id}win)`} />
      <path d="M42 40v210M0 142h86" stroke="#0e0e0f" strokeWidth="6" />
      <path d="M86 40 330 130v230H86z" fill="#8fa6b8" opacity=".07" />
      <circle cx="505" cy="170" r="150" fill={`url(#${id}lamp)`} />
      <path d="M478 150h54l14 46h-82z" fill="#ffd79a" />
      <path d="M502 196h6v52h-6z" fill="#5b4630" />
      <path d="M420 248h220v112H420z" fill="#1b1512" />
      <path d="M420 248h220v3H420z" fill="#7a5a34" />
      <path d="M150 360c6-74 50-104 118-112h50c66 8 104 42 112 112z" fill={`url(#${id}coat)`} />
      <path d="M268 196h52v62c-14 18-38 18-52 0z" fill="#4b4d50" />
      <path d="M240 128c0-44 24-68 56-68s54 24 54 68c0 48-24 88-54 88s-56-40-56-88z" fill={`url(#${id}face)`} />
      <path d="M234 134c-6-60 22-92 64-92 44 0 66 34 58 94-6-30-18-46-34-54-30 14-66 16-80 18-4 10-6 20-8 34z" fill="#151413" />
      <path d="M352 82c8 16 10 36 6 58M356 262c34 8 58 30 68 62" stroke="#e39a4c" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M262 136h18M304 136h18" stroke="#17181a" strokeWidth="5" strokeLinecap="round" />
      <path d="M290 140c-4 14-6 22-4 28 6 4 12 4 18 0" stroke="#2f3134" strokeWidth="3" fill="none" />
      <path d="M276 188c12 4 24 4 34 0" stroke="#2f2624" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
