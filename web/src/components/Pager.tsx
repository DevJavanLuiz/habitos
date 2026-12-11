import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface PagerPage {
  label: string;
  node: ReactNode;
}

/** Carrossel por deslize lateral (CSS scroll-snap) com indicadores de página. */
export function Pager({ pages }: { pages: PagerPage[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = Math.max(0, Math.min(pages.length - 1, i));
    el.scrollTo({ left: target * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  const onScroll = () => {
    const el = ref.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex((cur) => (cur === i ? cur : i));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") (e.preventDefault(), goTo(index + 1));
    if (e.key === "ArrowLeft") (e.preventDefault(), goTo(index - 1));
  };

  const many = pages.length > 1;

  return (
    <div>
      <div
        ref={ref}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="region"
        aria-roledescription="carrossel"
        aria-label="Páginas"
        className="flex snap-x snap-mandatory items-start overflow-x-auto overscroll-x-contain rounded-2xl [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: "none" }}
      >
        {pages.map((p, i) => (
          <section
            key={p.label}
            aria-label={`${p.label} (página ${i + 1} de ${pages.length})`}
            className="w-full shrink-0 snap-center snap-always"
          >
            {p.node}
          </section>
        ))}
      </div>

      {many && (
        <div className="mt-4 flex flex-col items-center gap-2">
          <div className="flex items-center gap-2" role="group" aria-label="Escolher página">
            {pages.map((p, i) => (
              <button
                key={p.label}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Ir para ${p.label}`}
                aria-current={i === index}
                className="flex size-6 items-center justify-center"
              >
                <span
                  className={`block h-2 rounded-full transition-all ${i === index ? "w-6 bg-accent" : "w-2 bg-border"}`}
                />
              </button>
            ))}
          </div>
          <p className="text-xs font-bold text-muted" aria-live="polite">
            {pages[index]?.label} · página {index + 1} de {pages.length}
          </p>
        </div>
      )}
    </div>
  );
}
