import { AnimatePresence, motion } from "framer-motion";
import { Check, Flame } from "lucide-react";
import type { HabitView } from "../api";

export interface CardFx {
  key: number;
  text: string;
}

interface Props {
  habit: HabitView;
  onToggle?: () => void;
  fx?: CardFx;
}

/** Cartão de hábito: um toque marca/desmarca. O fundo "enche" com a cor do hábito. */
export function HabitCard({ habit, onToggle, fx }: Props) {
  const { done, color, level } = habit;
  const readOnly = !onToggle;
  const fg = done ? "#fff" : "var(--text)";
  const sub = done ? "rgb(255 255 255 / 0.85)" : "var(--muted)";

  return (
    <motion.button
      type="button"
      layout
      disabled={readOnly}
      onClick={onToggle}
      whileTap={readOnly ? undefined : { scale: 0.97 }}
      aria-pressed={done}
      aria-label={`${habit.name}, nível ${level.level}, ${done ? "feito" : "não feito"}`}
      className={`relative w-full min-h-[80px] overflow-hidden rounded-3xl bg-surface text-left shadow-card disabled:cursor-default ${
        habit.scheduled ? "" : "opacity-70"
      }`}
    >
      {/* Preenchimento animado */}
      <motion.div
        aria-hidden
        className="absolute inset-0"
        style={{ background: color, originX: 0 }}
        initial={false}
        animate={{ scaleX: done ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 240, damping: 30 }}
      />

      <div className="relative z-10 flex items-center gap-3 p-3.5" style={{ color: fg }}>
        <div
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
          style={{ background: done ? "rgb(255 255 255 / 0.22)" : `${color}26` }}
        >
          {habit.emoji}
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-bold leading-tight">{habit.name}</div>
          <div className="mt-1 flex items-center gap-2 text-xs font-semibold" style={{ color: sub }}>
            <span className="inline-flex items-center gap-0.5">
              <Flame size={13} strokeWidth={2.5} />
              {habit.streak}
            </span>
            <span>Nv {level.level}</span>
            {!habit.scheduled && <span>· folga</span>}
          </div>
          {/* Mini barra de XP até o próximo nível */}
          <div
            className="mt-1.5 h-1.5 w-full max-w-[160px] overflow-hidden rounded-full"
            style={{ background: done ? "rgb(255 255 255 / 0.28)" : "var(--surface-2)" }}
            role="progressbar"
            aria-valuenow={Math.round(level.progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso para o próximo nível"
          >
            <motion.div
              className="h-full rounded-full"
              style={{ background: done ? "#fff" : color }}
              initial={false}
              animate={{ width: `${Math.round(level.progress * 100)}%` }}
              transition={{ type: "spring", stiffness: 140, damping: 20 }}
            />
          </div>
        </div>

        {/* Botão de check */}
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-full border-2"
          style={{ borderColor: done ? "#fff" : "var(--border)", background: done ? "#fff" : "transparent" }}
        >
          <AnimatePresence>
            {done && (
              <motion.span
                key="check"
                initial={{ scale: 0, rotate: -60 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 18 }}
                style={{ color }}
              >
                <Check size={22} strokeWidth={3.5} />
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Texto flutuante: "+10 XP" ou "Nível 3!" */}
      <AnimatePresence>
        {fx && (
          <motion.span
            key={fx.key}
            initial={{ opacity: 0, y: 8, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: -34, scale: 1 }}
            transition={{ duration: 1.3, times: [0, 0.15, 0.7, 1] }}
            className="pointer-events-none absolute right-16 top-3 z-20 rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold shadow-md"
            style={{ color }}
          >
            {fx.text}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
