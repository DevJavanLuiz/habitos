import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { celebrate, toast } from "../lib/effects";
import { useMe } from "../lib/hooks";

/** Link de convite: /join/CODIGO. Com sessão ativa, entrar no grupo leva 1 toque. */
export default function JoinPage() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useMe();
  const preview = useQuery({ queryKey: ["invite", code], queryFn: () => api.invitePreview(code), retry: false });

  const join = useMutation({
    mutationFn: () => api.joinGroup(code),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["groups"] });
      celebrate();
      toast("Você entrou no grupo!", "👋");
      navigate("/grupo", { replace: true });
    },
    onError: (e) => toast(e.message, "⚠️"),
  });

  const authLink = `/auth?next=${encodeURIComponent(`/join/${code}`)}`;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[32px] bg-surface p-8 text-center shadow-card"
      >
        {preview.isPending ? (
          <div className="h-32 animate-pulse rounded-2xl bg-surface-2" />
        ) : preview.isError ? (
          <>
            <div className="text-5xl">😕</div>
            <h1 className="mt-3 text-2xl font-black">Convite inválido</h1>
            <p className="mt-1 font-semibold text-muted">Peça um novo link a quem te convidou.</p>
            <Link to="/" className="mt-6 inline-flex h-12 items-center rounded-2xl bg-surface-2 px-6 font-extrabold">
              Ir para o início
            </Link>
          </>
        ) : (
          <>
            <div className="text-5xl">👥</div>
            <p className="mt-3 font-bold text-muted">Você foi convidado para</p>
            <h1 className="text-3xl font-black">{preview.data.name}</h1>
            <p className="mt-1 font-semibold text-muted">
              {preview.data.members} {preview.data.members === 1 ? "membro" : "membros"}
            </p>

            {me.isPending ? null : me.data ? (
              <button
                type="button"
                onClick={() => join.mutate()}
                disabled={join.isPending}
                className="mt-6 h-14 w-full rounded-2xl bg-accent text-lg font-extrabold text-white shadow-card disabled:opacity-60"
              >
                Entrar no grupo
              </button>
            ) : (
              <Link to={authLink} className="mt-6 flex h-14 w-full items-center justify-center rounded-2xl bg-accent text-lg font-extrabold text-white shadow-card">
                Entrar ou criar conta
              </Link>
            )}
          </>
        )}
      </motion.div>
    </main>
  );
}
