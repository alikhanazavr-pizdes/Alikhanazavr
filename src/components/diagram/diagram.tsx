import { useTranslations } from "next-intl";
import type { StoredResult } from "@/lib/backend/types";
import { layoutDiagram, type DiagramText } from "@/lib/lighting/diagram";

const SIZE = 460;
const FONT = 15;

type Props = {
  result: Pick<StoredResult, "sources" | "grip" | "camera">;
  active?: string | null;
  onPick?: (id: string) => void;
};

export function useDiagramText(): DiagramText {
  const t = useTranslations("plan");
  return {
    subject: t("subject"),
    camera: t("camera"),
    role: {
      key: t("role.key"), fill: t("role.fill"), rim: t("role.rim"),
      background: t("role.background"), practical: t("role.practical"), ambient: t("role.ambient"),
    },
    grip: {
      flag: t("grip.flag"), reflector: t("grip.reflector"), diffusion: t("grip.diffusion"),
      bounce: t("grip.bounce"), curtain: t("grip.curtain"),
    },
  };
}

/** Decorative for screen readers: the lamp list next to it says the same in words. */
export function Diagram({ result, active = null, onPick }: Props) {
  const t = useTranslations("plan");
  const d = layoutDiagram(result, useDiagramText(), { size: SIZE, fontSize: FONT, bottomGap: 26 });
  const cam = d.camera.at;
  const label = (l: { text: string; x: number; y: number }, className: string) => (
    <text x={l.x} y={l.y} textAnchor="middle" className={className}>{l.text}</text>
  );

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className="block w-full" fontSize={FONT} data-testid="diagram">
      {d.lamps.map(({ id, beam, uncertain }) => {
        if (!beam) return null;
        const { from, to } = beam;
        const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
        return (
          <g key={id} className={`text-accent ${active && active !== id ? "opacity-35" : ""}`}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="currentColor" strokeWidth={active === id ? 3 : 2} strokeDasharray={uncertain ? "6 5" : undefined} />
            <path d="M0 0L-10 -5V5z" fill="currentColor" transform={`translate(${to.x} ${to.y}) rotate(${angle})`} />
          </g>
        );
      })}
      {d.grip.map((g, i) => (
        <g key={i}>
          <line
            x1={g.at.x - 13} y1={g.at.y} x2={g.at.x + 13} y2={g.at.y} className="stroke-muted"
            strokeWidth={g.type === "flag" || g.type === "curtain" ? 7 : 3} transform={`rotate(${g.angle} ${g.at.x} ${g.at.y})`}
          />
          {label(g.label, "fill-muted")}
        </g>
      ))}
      <circle cx={d.subject.at.x} cy={d.subject.at.y} r={15} className="fill-ink" />
      {label(d.subject.label, "fill-ink")}
      <path d={`M${cam.x - 13} ${cam.y - 6}h26v18h-26z M${cam.x - 7} ${cam.y - 6}l-4 -9h22l-4 9z`} className="fill-muted" />
      {label(d.camera.label, "fill-muted")}
      {d.lamps.map((l) => (
        <g key={l.id} onClick={() => onPick?.(l.id)} className={onPick ? "cursor-pointer" : undefined} data-lamp={l.id}>
          <circle cx={l.at.x} cy={l.at.y} r={24} fill="transparent" />
          <circle
            cx={l.at.x} cy={l.at.y} r={15} strokeWidth={2} strokeDasharray={l.uncertain ? "4 3" : undefined}
            className={`stroke-accent ${active === l.id ? "fill-accent" : "fill-ground"}`}
          />
          <text x={l.at.x} y={l.at.y + 5} textAnchor="middle" className={`font-bold ${active === l.id ? "fill-on-accent" : "fill-ink"}`}>{l.number}</text>
          {label(l.label, "fill-ink")}
        </g>
      ))}
      <path d={`M10 ${SIZE - 10}v-6h${d.scale}v6`} fill="none" className="stroke-muted" />
      <text x={16 + d.scale} y={SIZE - 8} className="fill-muted">1 {t("metres")}</text>
    </svg>
  );
}
