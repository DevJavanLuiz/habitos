import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Flame, Share2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, type GroupMemberRow, type MemberDetail } from "../api";
import { HabitCard } from "../components/HabitCard";
import { Heatmap } from "../components/Heatmap";
import { Pager, type PagerPage } from "../components/Pager";
import { ProgressRing } from "../components/ProgressRing";
import { Sheet } from "../components/Sheet";
import { haptic, toast } from "../lib/effects";
import { useToday } from "../lib/hooks";

const MEDALS = ["🥇", "🥈", "🥉"];

export async function shareInvite(name: string, code: string) {
  const url = `${location.origin}/join/${code}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Hábitos", text: `Entre no meu grupo "${name}" no Hábitos`, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast("Link copiado!", "📋");
  } catch {
    /* compartilhamento cancelado */
  }
}

export default function GroupPage() {
  const today = useToday();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);

  const groups = useQuery({ queryKey: ["groups"], queryFn: () => api.groups() });
  const groupId = selectedId ?? groups.data?.[0]?.id ?? null;

  const detail = useQuery({
    queryKey: ["group", groupId, today],
    queryFn: () => api.group(groupId!, today),
    enabled: !!groupId,
    refetchInterval: 30_000, // vê o progresso dos amigos quase em tempo real
  });

  const member = useQuery({
    queryKey: ["member", groupId, memberId, today],
    queryFn: () => api.member(groupId!, memberId!, today),
    enabled: !!groupId && !!memberId,
  });

  const done = (id: string) => {
    qc.invalidateQueries({ queryKey: ["groups"] });
    setSelectedId(id);
    setName("");
    setCode("");
    haptic();
  };

  const create = useMutation({
    mutationFn: () => api.createGroup(name),
    onSuccess: (g) => {
      done(g.id);
      toast("Grupo criado! Convide seus amigos", "🎉");
    },
    onError: (e) => toast(e.message, "⚠️"),
  });
  const join = useMutation({
    mutationFn: () => api.joinGroup(code),
    onSuccess: (g) => {
      done(g.id);
      toast("Você entrou no grupo!", "👋");
    },
    onError: (e) => toast(e.message, "⚠️"),
  });
  const leave = useMutation({
    mutationFn: () => api.leaveGroup(groupId!),
    onSuccess: () => {
      setSelectedId(null);
      setConfirmLeave(false);
      qc.invalidateQueries({ queryKey: ["groups"] });
      toast("Você saiu do grupo", "👋");
    },
  });

  const submitCreate = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) create.mutate();
  };
  const submitJoin = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length === 6) join.mutate();
  };

  if (groups.isPending) return <div className="px-4"><div className="h-48 animate-pulse rounded-3xl bg-surface" /></div>;

  // Sem grupo: criar ou entrar com código.
  if (!groups.data?.length || !groupId) {
    return (
      <div className="space-y-4 px-4">
        <h1 className="text-3xl font-black">Grupo</h1>
        <div className="rounded-3xl bg-surface p-6 text-center shadow-card">
          <div className="text-5xl">👥</div>
          <p className="mt-2 font-semibold text-muted">Veja o progresso dos amigos e deixe que vejam o seu.</p>
        </div>

        <form onSubmit={submitCreate} className="space-y-3 rounded-3xl bg-surface p-4 shadow-card">
          <h2 className="font-extrabold">Criar um grupo</h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do grupo"
            maxLength={40}
            aria-label="Nome do grupo"
            className="h-14 w-full rounded-2xl bg-surface-2 px-4 text-lg font-semibold outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
          />
          <button type="submit" disabled={!name.trim() || create.isPending} className="h-14 w-full rounded-2xl bg-accent text-lg font-extrabold text-white disabled:opacity-40">
            Criar grupo
          </button>
        </form>

        <form onSubmit={submitJoin} className="space-y-3 rounded-3xl bg-surface p-4 shadow-card">
          <h2 className="font-extrabold">Tenho um código</h2>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            placeholder="ABC123"
            autoCapitalize="characters"
            autoComplete="off"
            aria-label="Código do convite"
            className="h-14 w-full rounded-2xl bg-surface-2 px-4 text-center text-2xl font-black tracking-[0.3em] outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
          />
          <button type="submit" disabled={code.length !== 6 || join.isPending} className="h-14 w-full rounded-2xl bg-surface-2 text-lg font-extrabold disabled:opacity-40">
            Entrar no grupo
          </button>
        </form>
      </div>
    );
  }

  const g = detail.data;

  return (
    <div className="space-y-4 px-4">
      <h1 className="text-3xl font-black">Grupo</h1>

      {groups.data.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Seus grupos">
          {groups.data.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={x.id === groupId}
              onClick={() => setSelectedId(x.id)}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-extrabold ${x.id === groupId ? "bg-accent text-white" : "bg-surface text-muted"}`}
            >
              {x.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-3xl bg-surface p-4 shadow-card">
        <div className="min-w-0">
          <div className="truncate text-xl font-black">{g?.name ?? groups.data.find((x) => x.id === groupId)?.name}</div>
          <div className="text-sm font-semibold text-muted">
            Código <span className="font-black tracking-widest text-text">{g?.inviteCode ?? "······"}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => g && shareInvite(g.name, g.inviteCode)}
          className="flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-accent px-4 font-extrabold text-white"
        >
          <Share2 size={18} /> Convidar
        </button>
      </div>

      <section>
        <h2 className="mb-1 text-lg font-extrabold">Ranking por XP</h2>
        <p className="mb-3 text-xs font-semibold text-muted">Soma do XP de todos os hábitos de cada pessoa</p>
        {detail.isPending ? (
          <div className="h-40 animate-pulse rounded-3xl bg-surface" />
        ) : (
          <ul className="space-y-2.5">
            {g?.members.map((m, i) => (
              <MemberRow key={m.id} m={m} rank={i} onOpen={() => setMemberId(m.id)} />
            ))}
          </ul>
        )}
      </section>

      <button
        type="button"
        onClick={() => (confirmLeave ? leave.mutate() : (setConfirmLeave(true), setTimeout(() => setConfirmLeave(false), 3500)))}
        className="h-12 w-full rounded-2xl text-sm font-bold text-danger"
      >
        {confirmLeave ? "Toque de novo para confirmar" : "Sair do grupo"}
      </button>

      <Sheet open={!!memberId} onClose={() => setMemberId(null)} title={member.data ? `${member.data.user.avatarEmoji} ${member.data.user.name}` : "Carregando…"}>
        {member.isPending ? (
          <div className="h-40 animate-pulse rounded-3xl bg-surface-2" />
        ) : member.data ? (
          <Pager key={memberId} pages={memberPages(member.data)} />
        ) : (
          <p className="font-bold">Não foi possível carregar.</p>
        )}
      </Sheet>
    </div>
  );
}

const HABITS_PER_PAGE = 3;

/** Páginas da visão do membro: 1) resumo + calendário; 2…N) hábitos, de 3 em 3. */
function memberPages(d: MemberDetail): PagerPage[] {
  const pages: PagerPage[] = [
    {
      label: "Resumo",
      node: (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { l: "XP total", v: d.xp.toLocaleString("pt-BR") },
              { l: "Sequência", v: `🔥 ${d.dayStreak}` },
              { l: "Semana", v: `${d.weekPct}%` },
              { l: "Mês", v: `${d.monthPct}%` },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl bg-surface-2 px-1 py-3">
                <div className="text-lg font-black">{s.v}</div>
                <div className="text-xs font-bold text-muted">{s.l}</div>
              </div>
            ))}
          </div>
          <Heatmap days={d.heatmap} />
          {d.habits.length === 0 && <p className="text-center font-semibold text-muted">Ainda sem hábitos.</p>}
        </div>
      ),
    },
  ];

  const total = Math.ceil(d.habits.length / HABITS_PER_PAGE);
  for (let i = 0; i < total; i++) {
    const slice = d.habits.slice(i * HABITS_PER_PAGE, (i + 1) * HABITS_PER_PAGE);
    pages.push({
      label: total > 1 ? `Hábitos ${i + 1}/${total}` : "Hábitos",
      node: (
        <div className="space-y-2.5 p-0.5">
          {slice.map((h) => (
            <HabitCard key={h.id} habit={h} />
          ))}
        </div>
      ),
    });
  }
  return pages;
}

function MemberRow({ m, rank, onOpen }: { m: GroupMemberRow; rank: number; onOpen: () => void }) {
  const pct = m.today.due ? m.today.done / m.today.due : 0;
  return (
    <motion.li layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 26 }}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ver hábitos de ${m.name}`}
        className="flex w-full items-center gap-3 rounded-3xl bg-surface p-3.5 text-left shadow-card active:scale-[0.98] transition-transform"
      >
        <div className="w-7 shrink-0 text-center text-xl font-black text-muted">
          {m.xp > 0 ? (MEDALS[rank] ?? rank + 1) : rank + 1}
        </div>
        <ProgressRing value={pct} size={52} stroke={6} color={pct === 1 && m.today.due > 0 ? "var(--good)" : "var(--accent)"}>
          <span className="text-xl">{m.avatarEmoji}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <div className="truncate font-extrabold">
            {m.name} {m.isMe && <span className="text-xs font-bold text-accent">(você)</span>}
          </div>
          <div className="text-xs font-semibold text-muted">
            Hoje {m.today.done}/{m.today.due}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-lg font-black">
            {m.xp.toLocaleString("pt-BR")}
            <span className="ml-0.5 text-xs font-extrabold text-muted">XP</span>
          </div>
          <div className="flex items-center justify-end gap-0.5 text-xs font-bold text-muted">
            <Flame size={12} strokeWidth={2.6} /> {m.dayStreak}
          </div>
        </div>
      </button>
    </motion.li>
  );
}
