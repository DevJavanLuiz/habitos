import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../api";
import { todayStr } from "./date";

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: () => api.me(), retry: false, staleTime: Infinity });
}

/** Data de hoje (local). Atualiza se o app ficar aberto de um dia para o outro. */
export function useToday(): string {
  const [today, setToday] = useState(todayStr);
  useEffect(() => {
    const check = () => setToday(todayStr());
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);
  return today;
}
