import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Flame, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, type HabitsDay, type ToggleResult } from "../api";
import { HabitCard, type CardFx } from "../components/HabitCard";
import { HabitSheet } from "../components/HabitSheet";
import { ProgressRing } from "../components/ProgressRing";
import { ACHIEVEMENT_INFO } from "../lib/constants";
import { addDays, dayLabel, longDate } from "../lib/date";
import { celebrate, haptic, toast } from "../lib/effects";
import { useToday } from "../lib/hooks";

export default function TodayPage() {
  const today = useToday();
  const [date, setDate] = useState(today);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [fx, setFx] = useState<Record<string, CardFx>>({});
  const fxKey = useRef(0);
  const qc = useQueryClient();

  // Se o app ficou aberto na virada do dia, acompanha o novo "hoje".
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today && date === prevToday.current) setDate(today);
    prevToday.current = today;
  }, [today, date]);

  const key = ["habits", date] as const;
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: key,
    queryFn: () => api.habits(date, today),
  });
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => api.stats(today) });

  const showFx = (id: string, text: string) => {
    const k = ++fxKey.current;
    setFx((f) => ({ ...f, [id]: { key: k, text } }));
    setTimeout(() => setFx((f) => (f[id]?.key === k ? Object.fromEntries(Object.entries(f).filter(([i]) => i !== id)) : f)), 1500);
  };

  const toggle = useMutation({
    mutationFn: (id: string) => api.toggle(id, date, today),
    // Atualização otimista: o cartão reage no mesmo instante do toque.
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<HabitsDay>(key);
      if (prev) {
        const h = prev.habits.find((x) => x.id === id);
        const delta = h ? (h.done ? -1 : 1) : 0;
        qc.setQueryData<HabitsDay>(key, {
          ...prev,
          habits: prev.habits.map((x) => (x.id === id ? { ...x, done: !x.done } : x)),
          summary: { ...prev.summary, done: prev.summary.done + (h?.scheduled ? delta : 0) },
        });
      }
      return { prev };
    },
    onError: (e, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
      toast(e.message, "⚠️");
    },
    onSuccess: (res: ToggleResult, id) => {
      qc.setQueryData<HabitsDay>(key, (cur) =>
        cur ? { ...cur, habits: cur.habits.map((x) => (x.id === id ? res.habit : x)), summary: res.summary } : cur,
      );
      if (res.done) {
        haptic(res.leveledUp ? [20, 40, 20] : 14);
        if (res.leveledUp) {
          showFx(id, `Nível ${res.habit.level.level}! 🎉`);
          celebrate({ color: res.habit.color });
        } else {
          showFx(id, `+${res.xpDelta} XP`);
        }
        if (res.summary.due > 0 && res.summary.done === res.summary.due) {
          setTimeout(() => celebrate({ big: true }), 250);
          toast("Dia completo!", "🎉");
        }
        res.newAchievements.forEach((a, i) => {
          const info = ACHIEVEMENT_INFO[a];
          if (info) setTimeout(() => toast(`Conquista: ${info.title}`, info.emoji), 600 + i * 500);
        });
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["stats"] });
      qc.invalidateQueries({ queryKey: ["group"] });
    },
  });

  const summary = data?.summary ?? { due: 0, done: 0 };
  const pct = summary.due ? summary.done / summary.due : 0;
  const complete = summary.due > 0 && summary.done === summary.due;
  const habits = data?.habits ?? [];
  const canNext = date < today;

  return (
    <div className="px-4">
      {/* Navegação entre dias */}
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setDate(addDays(date, -1))}
          aria-label="Dia anterior"
          className="flex size-11 items-center justify-center rounded-full bg-surface text-muted shadow-card"
        >
          <ChevronLeft size={22} />
        </button>
        <div className="text-center">
          <div className="text-2xl font-black capitalize leading-tight">{dayLabel(date, today)}</div>
          <div className="text-sm font-semibold text-muted">{longDate(date)}</div>
        </div>
        <button
          type="button"
          onClick={() => canNext && setDate(addDays(date, 1))}
          disabled={!canNext}
          aria-label="Próximo dia"
          className="flex size-11 items-center justify-center rounded-full bg-surface text-muted shadow-card disabled:opacity-30"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      {/* Resumo do dia */}
      <div className="mb-5 flex items-center gap-4 rounded-3xl bg-surface p-4 shadow-card">
        <ProgressRing value={pct} size={72} stroke={9} color={complete ? "var(--good)" : "var(--accent)"}>
          <span className="text-base font-black">
            {summary.done}/{summary.due}
          </span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-extrabold leading-tight">
            {summary.due === 0
              ? "Sem hábitos hoje"
              : complete
                ? "Dia completo! 🎉"
                : `Faltam ${summary.due - summary.done}`}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-muted">
            {summary.due === 0 ? "Aproveite o descanso" : "Toque num hábito para marcar"}
          </div>
        </div>
        <div
          className="flex shrink-0 flex-col items-center rounded-2xl bg-accent-soft px-3 py-2"
          aria-label={`Sequência de ${stats.data?.dayStreak ?? 0} dias`}
        >
          <Flame size={22} className="text-accent" strokeWidth={2.6} />
          <span className="text-lg font-black leading-none">{stats.data?.dayStreak ?? 0}</span>
        </div>
      </div>

      {/* Lista (arraste para os lados para mudar de dia) */}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.25}
        onDragEnd={(_, info) => {
          if (info.offset.x > 90) setDate(addDays(date, -1));
          else if (info.offset.x < -90 && canNext) setDate(addDays(date, 1));
        }}
        className="space-y-3"
      >
        {isPending && [0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-3xl bg-surface" />)}

        {isError && (
          <div className="rounded-3xl bg-surface p-6 text-center shadow-card">
            <p className="font-bold">Não foi possível carregar</p>
            <button type="button" onClick={() => refetch()} className="mt-3 h-11 rounded-2xl bg-accent px-6 font-extrabold text-white">
              Tentar de novo
            </button>
          </div>
        )}

        <AnimatePresence initial={false}>
          {habits.map((h, i) => (
            <motion.div
              key={h.id}
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ delay: i * 0.04, type: "spring", stiffness: 300, damping: 26 }}
            >
              <HabitCard habit={h} fx={fx[h.id]} onToggle={() => toggle.mutate(h.id)} />
            </motion.div>
          ))}
        </AnimatePresence>

        {!isPending && !isError && habits.length === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-surface p-8 text-center shadow-card"
          >
            <div className="text-6xl">🌱</div>
            <h2 className="mt-3 text-xl font-black">Crie seu primeiro hábito</h2>
            <p className="mt-1 font-semibold text-muted">Escolha um modelo e comece em 1 toque.</p>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="mt-5 h-14 rounded-2xl bg-accent px-8 text-lg font-extrabold text-white"
            >
              Começar
            </button>
          </motion.div>
        )}
      </motion.div>

      {/* Botão flutuante: novo hábito */}
      <div
        className="pointer-events-none fixed inset-x-0 z-20 mx-auto flex max-w-md justify-end px-4"
        style={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      >
        <motion.button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Novo hábito"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 400, damping: 20, delay: 0.2 }}
          className="pointer-events-auto flex size-14 items-center justify-center rounded-full bg-accent text-white shadow-xl"
        >
          <Plus size={28} strokeWidth={3} />
        </motion.button>
      </div>

      <HabitSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </div>
  );
}
