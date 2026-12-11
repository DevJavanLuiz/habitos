import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

/** Número que conta até o valor. Sem animação com prefers-reduced-motion. */
export function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, reduce]);

  return (
    <>
      <span aria-hidden>{(reduce ? value : shown).toLocaleString("pt-BR")}</span>
      <span className="sr-only">{value.toLocaleString("pt-BR")}</span>
    </>
  );
}
