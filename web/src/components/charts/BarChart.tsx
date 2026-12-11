import { motion } from "framer-motion";
import { useState } from "react";

export interface Bar {
  key: string;
  axis: string; // rótulo curto no eixo (pode ser vazio)
  value: number | null; // 0..100; null = nada programado
  detail: string; // texto mostrado ao tocar
}

interface Props {
  bars: Bar[];
  label: string; // nome do gráfico para leitores de tela
  color?: string;
  initial?: number; // barra selecionada ao abrir (padrão: a última)
}

/** Barras de percentual (série única). A coluna inteira é a área de toque. */
export function BarChart({ bars, label, color = "var(--accent)", initial }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked ?? initial ?? bars.length - 1;

  return (
    <figure>
      <div className="flex gap-2">
        {/* Eixo único, discreto */}
        <div className="flex h-32 flex-col justify-between text-right text-[10px] font-bold leading-none text-muted" aria-hidden>
          <span>100%</span>
          <span>50%</span>
          <span>0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32" aria-hidden>
            <div className="absolute inset-x-0 top-0 border-t border-border" />
            <div className="absolute inset-x-0 top-1/2 border-t border-border" />
            <div className="absolute inset-x-0 bottom-0 border-t border-muted/40" />
          </div>
          <div className="relative flex gap-0.5" role="group" aria-label={label}>
            {bars.map((b, i) => (
              <button
                key={b.key}
                type="button"
                onClick={() => setPicked(i)}
                aria-label={b.detail}
                aria-pressed={i === selected}
                className="flex min-w-0 flex-1 flex-col items-center"
              >
                <span className="flex h-32 w-full items-end justify-center">
                  <motion.span
                    className="block w-full max-w-5 rounded-t-[4px]"
                    style={{ background: color, opacity: i === selected ? 1 : 0.5 }}
                    initial={{ height: 0 }}
                    // 2px mínimos para um 0% ainda aparecer; nada programado = sem barra
                    animate={{ height: b.value === null ? 0 : `max(2px, ${b.value}%)` }}
                    transition={{ delay: i * 0.03, duration: 0.45, ease: "easeOut" }}
                  />
                </span>
                <span className={`mt-1 h-4 whitespace-nowrap text-[10px] font-bold ${i === selected ? "text-text" : "text-muted"}`}>
                  {b.axis}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-2 min-h-5 text-sm font-semibold text-muted" aria-live="polite">
        {bars[selected]?.detail}
      </figcaption>
    </figure>
  );
}
