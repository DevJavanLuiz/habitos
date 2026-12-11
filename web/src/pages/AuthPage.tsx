import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";

const inputCls =
  "h-14 w-full rounded-2xl bg-surface-2 px-4 text-lg font-semibold outline-none placeholder:text-muted focus:ring-2 focus:ring-accent";

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  // Só aceita destinos internos (evita redirecionamento para sites externos).
  const rawNext = params.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const auth = useMutation({
    mutationFn: () =>
      mode === "register" ? api.register({ name, email, password }) : api.login({ email, password }),
    onSuccess: (user) => {
      qc.setQueryData(["me"], user);
      qc.invalidateQueries();
      navigate(next, { replace: true });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    auth.mutate();
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 22 }}
      >
        <motion.div
          className="mb-4 text-6xl"
          animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: 1.4, delay: 0.3 }}
          aria-hidden
        >
          🔥
        </motion.div>
        <h1 className="text-4xl font-black tracking-tight">Hábitos</h1>
        <p className="mt-1 text-lg font-semibold text-muted">Pequenos passos, todo dia. Junto com quem importa.</p>

        <div className="relative mt-8 grid grid-cols-2 rounded-2xl bg-surface-2 p-1" role="tablist">
          {(["register", "login"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                auth.reset();
              }}
              className="relative h-11 rounded-xl text-[15px] font-extrabold"
            >
              {mode === m && (
                <motion.span
                  layoutId="auth-tab"
                  className="absolute inset-0 rounded-xl bg-surface shadow-card"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <span className={`relative ${mode === m ? "text-text" : "text-muted"}`}>
                {m === "register" ? "Criar conta" : "Entrar"}
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3">
          {mode === "register" && (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome"
              autoComplete="name"
              required
              maxLength={40}
              aria-label="Seu nome"
              className={inputCls}
            />
          )}
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            inputMode="email"
            placeholder="E-mail"
            autoComplete="email"
            required
            aria-label="E-mail"
            className={inputCls}
          />
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            placeholder="Senha (mín. 6 caracteres)"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            required
            minLength={6}
            aria-label="Senha"
            className={inputCls}
          />

          {auth.error && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger"
            >
              {auth.error.message}
            </motion.p>
          )}

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={auth.isPending}
            className="h-14 w-full rounded-2xl bg-accent text-lg font-extrabold text-white shadow-card disabled:opacity-60"
          >
            {auth.isPending ? "Aguarde…" : mode === "register" ? "Começar" : "Entrar"}
          </motion.button>
        </form>
      </motion.div>
    </main>
  );
}
