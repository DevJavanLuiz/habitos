import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { Insights } from "../api";
import { WEEKDAY_NAMES } from "../lib/series";

interface Card {
  key: string;
  emoji: string;
  title: string;
  text: string;
  to?: string;
}

function toCards({ comparison, weekday, habits }: Insights): Card[] {
  const cards: Card[] = [];
  if (comparison) {
    const { delta, currentPct, previousPct, xpCurrent, xpPrevious } = comparison;
    cards.push({
      key: "comparison",
      emoji: delta > 0 ? "📈" : delta < 0 ? "📉" : "➖",
      title:
        delta === 0
          ? "Mesmo ritmo dos 30 dias anteriores"
          : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} pontos nos últimos 30 dias`,
      text: `Cumprimento: ${previousPct}% → ${currentPct}% · XP: ${xpPrevious} → ${xpCurrent}`,
    });
  }
  if (weekday) {
    cards.push({
      key: "weekday",
      emoji: "📅",
      title: `Seu melhor dia é ${WEEKDAY_NAMES[weekday.best.weekday]} (${weekday.best.pct}%)`,
      text: `O mais difícil é ${WEEKDAY_NAMES[weekday.worst.weekday]} (${weekday.worst.pct}%) · últimos 90 dias`,
    });
  }
  if (habits) {
    const { strongest, weakest } = habits;
    cards.push({
      key: "strongest",
      emoji: strongest.emoji,
      title: `${strongest.name} é o seu ponto forte`,
      text: `${strongest.pct}% nos últimos 30 dias`,
      to: `/progresso/habito/${strongest.id}`,
    });
    cards.push({
      key: "weakest",
      emoji: weakest.emoji,
      title: `${weakest.name} pede atenção`,
      text: `${weakest.pct}% nos últimos 30 dias`,
      to: `/progresso/habito/${weakest.id}`,
    });
  }
  return cards;
}

export function InsightCards({ insights }: { insights: Insights }) {
  const cards = toCards(insights);

  if (cards.length === 0) {
    return (
      <p className="rounded-3xl bg-surface p-5 text-center font-semibold text-muted shadow-card">
        Continue marcando para ver seus insights.
      </p>
    );
  }

  return (
    <ul className="space-y-2.5">
      {cards.map((c, i) => {
        const body = (
          <>
            <span className="text-2xl" aria-hidden>
              {c.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold leading-tight">{c.title}</span>
              <span className="mt-0.5 block text-xs font-semibold text-muted">{c.text}</span>
            </span>
            {c.to && <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />}
          </>
        );
        const cls = "flex min-h-16 items-center gap-3 rounded-3xl bg-surface p-4 shadow-card";
        return (
          <motion.li
            key={c.key}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.08, type: "spring", stiffness: 260, damping: 24 }}
          >
            {c.to ? (
              <Link to={c.to} className={`${cls} transition-transform active:scale-[0.98]`}>
                {body}
              </Link>
            ) : (
              <div className={cls}>{body}</div>
            )}
          </motion.li>
        );
      })}
    </ul>
  );
}
