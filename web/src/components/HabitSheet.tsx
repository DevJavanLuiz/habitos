import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type HabitView } from "../api";
import { COLORS, EMOJIS, TEMPLATES, type HabitTemplate } from "../lib/constants";
import { WEEKDAYS_SHORT } from "../lib/date";
import { haptic, toast } from "../lib/effects";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  onClose: () => void;
  habit?: HabitView; // se informado, edita; senão cria
}

export function HabitSheet({ open, onClose, habit }: Props) {
  const qc = useQueryClient();
  const editing = !!habit;
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("✅");
  const [color, setColor] = useState(COLORS[0]);
  const [weekdays, setWeekdays] = useState(127);
  const [showCustom, setShowCustom] = useState(false);

  // Reinicia o formulário sempre que o sheet abre.
  useEffect(() => {
    if (!open) return;
    setName(habit?.name ?? "");
    setEmoji(habit?.emoji ?? "✅");
    setColor(habit?.color ?? COLORS[0]);
    setWeekdays(habit?.weekdays ?? 127);
    setShowCustom(false);
  }, [open, habit]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["habits"] });
    qc.invalidateQueries({ queryKey: ["stats"] });
  };

  const create = useMutation({
    mutationFn: api.createHabit,
    onSuccess: (_d, vars) => {
      refresh();
      haptic();
      toast(`${vars.name} criado!`, vars.emoji);
      onClose();
    },
    onError: (e) => toast(e.message, "⚠️"),
  });

  const save = useMutation({
    mutationFn: () => api.updateHabit(habit!.id, { name, emoji, color, weekdays }),
    onSuccess: () => {
      refresh();
      toast("Hábito atualizado", "✏️");
      onClose();
    },
    onError: (e) => toast(e.message, "⚠️"),
  });

  const archive = useMutation({
    mutationFn: () => api.archiveHabit(habit!.id),
    onSuccess: () => {
      refresh();
      toast("Hábito arquivado", "📦");
      onClose();
    },
  });

  const pickTemplate = (t: HabitTemplate) => create.mutate({ name: t.name, emoji: t.emoji, color: t.color });
  const toggleDay = (i: number) => setWeekdays((w) => (w ^ (1 << i)) || w); // nunca deixa zerar
  const canSubmit = name.trim().length > 0 && !create.isPending && !save.isPending;

  const form = (
    <div className="space-y-4">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome do hábito"
        maxLength={60}
        aria-label="Nome do hábito"
        className="h-14 w-full rounded-2xl bg-surface-2 px-4 text-lg font-semibold outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
      />

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Emoji">
        {EMOJIS.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => setEmoji(e)}
            aria-pressed={emoji === e}
            className={`flex size-12 shrink-0 items-center justify-center rounded-2xl text-2xl ${
              emoji === e ? "bg-accent-soft ring-2 ring-accent" : "bg-surface-2"
            }`}
          >
            {e}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3" role="group" aria-label="Cor">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setColor(c)}
            aria-label={`Cor ${c}`}
            aria-pressed={color === c}
            className="size-10 rounded-full"
            style={{
              background: c,
              boxShadow: color === c ? `0 0 0 3px var(--surface), 0 0 0 5px ${c}` : undefined,
            }}
          />
        ))}
      </div>

      <div>
        <p className="mb-2 text-sm font-bold text-muted">Dias da semana</p>
        <div className="flex justify-between gap-1.5" role="group" aria-label="Dias da semana">
          {WEEKDAYS_SHORT.map((l, i) => {
            const on = (weekdays & (1 << i)) !== 0;
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggleDay(i)}
                aria-pressed={on}
                className={`size-11 rounded-full text-sm font-extrabold ${on ? "text-white" : "bg-surface-2 text-muted"}`}
                style={on ? { background: color } : undefined}
              >
                {l}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} title={editing ? "Editar hábito" : "Novo hábito"}>
      {editing ? (
        <div className="space-y-5">
          {form}
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => save.mutate()}
            className="h-14 w-full rounded-2xl bg-accent text-lg font-extrabold text-white disabled:opacity-40"
          >
            Salvar
          </button>
          <button
            type="button"
            onClick={() => archive.mutate()}
            className="h-12 w-full rounded-2xl text-base font-bold text-danger"
          >
            Arquivar hábito
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm font-semibold text-muted">Toque em um modelo para criar na hora</p>
          <div className="grid grid-cols-2 gap-2.5">
            {TEMPLATES.map((t) => (
              <button
                key={t.name}
                type="button"
                disabled={create.isPending}
                onClick={() => pickTemplate(t)}
                className="flex h-16 items-center gap-2.5 rounded-2xl px-3 text-left font-bold active:scale-95 transition-transform"
                style={{ background: `${t.color}22` }}
              >
                <span className="text-2xl">{t.emoji}</span>
                <span className="text-[15px] leading-tight">{t.name}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCustom((s) => !s)}
            aria-expanded={showCustom}
            className="flex h-12 w-full items-center justify-between rounded-2xl bg-surface-2 px-4 font-bold"
          >
            Criar o meu
            <ChevronDown size={20} className={`transition-transform ${showCustom ? "rotate-180" : ""}`} />
          </button>

          {showCustom && (
            <>
              {form}
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => create.mutate({ name: name.trim(), emoji, color, weekdays })}
                className="h-14 w-full rounded-2xl bg-accent text-lg font-extrabold text-white disabled:opacity-40"
              >
                Criar hábito
              </button>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
