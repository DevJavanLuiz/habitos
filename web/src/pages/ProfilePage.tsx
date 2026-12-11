import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, LogOut, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type HabitView } from "../api";
import { HabitSheet } from "../components/HabitSheet";
import { AVATARS } from "../lib/constants";
import { toast } from "../lib/effects";
import { useMe, useToday } from "../lib/hooks";

export default function ProfilePage() {
  const { data: me } = useMe();
  const today = useToday();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<HabitView | null>(null);

  useEffect(() => {
    if (me) setName(me.name);
  }, [me]);

  // Inclui hábitos de folga: usa "hoje" só para montar a lista.
  const habits = useQuery({ queryKey: ["habits", today], queryFn: () => api.habits(today, today) });
  const list = habits.data?.habits ?? [];

  const update = useMutation({
    mutationFn: api.updateMe,
    onSuccess: (u) => {
      qc.setQueryData(["me"], u);
      qc.invalidateQueries({ queryKey: ["group"] });
    },
    onError: (e) => toast(e.message, "⚠️"),
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.reorder(ids),
    onSettled: () => qc.invalidateQueries({ queryKey: ["habits"] }),
  });

  const move = (i: number, dir: -1 | 1) => {
    const ids = list.map((h) => h.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    qc.setQueryData(["habits", today], habits.data && { ...habits.data, habits: ids.map((id) => list.find((h) => h.id === id)!) });
    reorder.mutate(ids);
  };

  const logout = async () => {
    await api.logout();
    qc.clear();
    navigate("/auth", { replace: true });
  };

  if (!me) return null;

  return (
    <div className="space-y-5 px-4">
      <h1 className="text-3xl font-black">Perfil</h1>

      <section className="space-y-4 rounded-3xl bg-surface p-4 shadow-card">
        <div className="grid grid-cols-8 gap-2" role="group" aria-label="Avatar">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => update.mutate({ avatarEmoji: a })}
              aria-pressed={me.avatarEmoji === a}
              className={`flex aspect-square items-center justify-center rounded-xl text-xl ${me.avatarEmoji === a ? "bg-accent-soft ring-2 ring-accent" : "bg-surface-2"}`}
            >
              {a}
            </button>
          ))}
        </div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name.trim() !== me.name && update.mutate({ name: name.trim() })}
          maxLength={40}
          aria-label="Seu nome"
          className="h-14 w-full rounded-2xl bg-surface-2 px-4 text-lg font-semibold outline-none focus:ring-2 focus:ring-accent"
        />
        <p className="text-sm font-semibold text-muted">{me.email}</p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">Meus hábitos</h2>
        {list.length === 0 ? (
          <p className="rounded-3xl bg-surface p-5 text-center font-semibold text-muted shadow-card">Nenhum hábito ainda.</p>
        ) : (
          <ul className="space-y-2.5">
            {list.map((h, i) => (
              <li key={h.id} className="flex items-center gap-2 rounded-3xl bg-surface p-3 shadow-card">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-2xl" style={{ background: `${h.color}26` }}>
                  {h.emoji}
                </div>
                <div className="min-w-0 flex-1 truncate font-extrabold">{h.name}</div>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${h.name}`} className="flex size-10 items-center justify-center rounded-full bg-surface-2 text-muted disabled:opacity-30">
                  <ArrowUp size={18} />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Descer ${h.name}`} className="flex size-10 items-center justify-center rounded-full bg-surface-2 text-muted disabled:opacity-30">
                  <ArrowDown size={18} />
                </button>
                <button type="button" onClick={() => setEditing(h)} aria-label={`Editar ${h.name}`} className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Pencil size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button type="button" onClick={logout} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-surface font-extrabold text-danger shadow-card">
        <LogOut size={20} /> Sair
      </button>

      <HabitSheet open={!!editing} onClose={() => setEditing(null)} habit={editing ?? undefined} />
    </div>
  );
}
