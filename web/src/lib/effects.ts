import confetti from "canvas-confetti";
import { useSyncExternalStore } from "react";

export function haptic(ms: number | number[] = 12) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sem suporte */
  }
}

/** Confete. `origin` em fração da tela (0..1). Respeita prefers-reduced-motion. */
export function celebrate(opts: { color?: string; big?: boolean; origin?: { x: number; y: number } } = {}) {
  const { color, big = false, origin = { x: 0.5, y: 0.65 } } = opts;
  const colors = color ? [color, "#ffffff", "#ffd166"] : ["#7c5cff", "#ff6b9d", "#ffd166", "#3ccf91", "#4cc9f0"];
  confetti({
    particleCount: big ? 140 : 50,
    spread: big ? 90 : 60,
    startVelocity: big ? 45 : 32,
    origin,
    colors,
    disableForReducedMotion: true,
    zIndex: 100,
  });
}

// --- Toast mínimo (sem contexto) ---
export interface ToastMsg {
  id: number;
  text: string;
  emoji?: string;
}

let toasts: ToastMsg[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(text: string, emoji?: string) {
  const id = nextId++;
  toasts = [...toasts, { id, text, emoji }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, 2800);
}

export function useToasts(): ToastMsg[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => toasts,
  );
}
