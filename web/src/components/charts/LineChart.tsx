import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";

export interface Point {
  key: string;
  axis: string;
  value: number;
  detail: string;
}

interface Props {
  points: Point[];
  label: string;
  color?: string;
}

/** Linha de série única (ex.: XP acumulado). Toque numa coluna para ver o ponto. */
export function LineChart({ points, label, color = "var(--accent)" }: Props) {
  const reduce = useReducedMotion();
  const [picked, setPicked] = useState<number | null>(null);
  const n = points.length;
  const selected = picked ?? n - 1;
  const max = Math.max(10, ...points.map((p) => p.value));

  // Posições em %, cada ponto no centro da sua coluna (alinha com as áreas de toque).
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const y = (v: number) => 100 - (v / max) * 100;
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(p.value)}`).join(" ");

  return (
    <figure>
      <div className="flex gap-2">
        <div className="flex h-32 flex-col justify-between text-right text-[10px] font-bold leading-none text-muted" aria-hidden>
          <span>{max.toLocaleString("pt-BR")}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-32">
            <div className="absolute inset-x-0 top-0 border-t border-border" aria-hidden />
            <div className="absolute inset-x-0 bottom-0 border-t border-muted/40" aria-hidden />

            {/* A linha "se desenha" revelando da esquerda para a direita */}
            <motion.div
              className="absolute inset-0"
              initial={{ clipPath: reduce ? "inset(-8px 0% -8px 0)" : "inset(-8px 100% -8px 0)" }}
              animate={{ clipPath: "inset(-8px 0% -8px 0)" }}
              transition={{ duration: 0.9, ease: "easeOut" }}
              aria-hidden
            >
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </motion.div>

            {/* Marcador do ponto selecionado, com anel da cor do fundo */}
            {points[selected] && (
              <span
                aria-hidden
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface transition-all"
                style={{ left: `${x(selected)}%`, top: `${y(points[selected].value)}%`, background: color }}
              />
            )}

            <div className="absolute inset-0 flex" role="group" aria-label={label}>
              {points.map((p, i) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPicked(i)}
                  aria-label={p.detail}
                  aria-pressed={i === selected}
                  className="h-full min-w-0 flex-1"
                />
              ))}
            </div>
          </div>
          <div className="mt-1 flex h-4" aria-hidden>
            {points.map((p, i) => (
              <span
                key={p.key}
                className={`flex min-w-0 flex-1 justify-center whitespace-nowrap text-[10px] font-bold ${i === selected ? "text-text" : "text-muted"}`}
              >
                {p.axis}
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-2 min-h-5 text-sm font-semibold text-muted" aria-live="polite">
        {points[selected]?.detail}
      </figcaption>
    </figure>
  );
}
