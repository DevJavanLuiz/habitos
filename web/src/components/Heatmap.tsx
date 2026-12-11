import { motion } from "framer-motion";
import { useState } from "react";
import type { HeatDay } from "../api";
import { longDate, parse } from "../lib/date";

function cellColor(d: HeatDay, color: string): string {
  if (d.due === 0) return "color-mix(in srgb, var(--surface-2) 45%, transparent)";
  const ratio = d.done / d.due;
  if (ratio === 0) return "var(--surface-2)";
  return `color-mix(in srgb, ${color} ${Math.round(30 + 70 * ratio)}%, var(--surface-2))`;
}

function defaultDescribe(d: HeatDay): string {
  return d.due === 0 ? "sem hábitos" : `${d.done} de ${d.due} feitos`;
}

interface Props {
  days: HeatDay[];
  color?: string;
  describe?: (d: HeatDay) => string;
}

/** Calendário de calor: colunas = semanas, linhas = dias (domingo no topo). */
export function Heatmap({ days, color = "var(--accent)", describe = defaultDescribe }: Props) {
  const [selected, setSelected] = useState<HeatDay | null>(null);
  const lead = days.length ? parse(days[0].date).getDay() : 0;
  const cells: (HeatDay | null)[] = [...Array<null>(lead).fill(null), ...days];
  const weeks = Math.ceil(cells.length / 7);

  return (
    <div>
      <div
        className="grid gap-[3px]"
        style={{
          gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))`,
          gridTemplateRows: "repeat(7, auto)",
          gridAutoFlow: "column",
        }}
        role="group"
        aria-label="Calendário de hábitos dos últimos meses"
      >
        {cells.map((d, i) =>
          d ? (
            <motion.button
              key={d.date}
              type="button"
              onClick={() => setSelected(d)}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: Math.min(i * 0.004, 0.5), type: "spring", stiffness: 300, damping: 24 }}
              className="aspect-square w-full rounded-[4px]"
              style={{
                background: cellColor(d, color),
                outline: selected?.date === d.date ? "2px solid var(--text)" : undefined,
              }}
              aria-label={`${longDate(d.date)}: ${describe(d)}`}
            />
          ) : (
            <div key={`pad-${i}`} />
          ),
        )}
      </div>
      <p className="mt-3 h-5 text-sm font-semibold text-muted" aria-live="polite">
        {selected ? `${longDate(selected.date)} · ${describe(selected)}` : "Toque em um dia para ver os detalhes"}
      </p>
    </div>
  );
}
