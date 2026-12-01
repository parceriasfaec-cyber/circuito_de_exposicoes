"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Se a página ficar aberta até o fim do prazo, recarrega sozinha e mostra o credenciamento encerrado. */
export default function EncerrarNoHorario({ ms }: { ms: number }) {
  const router = useRouter();
  useEffect(() => {
    if (ms > 2_000_000_000) return; // limite do navegador (uns 23 dias)
    const t = setTimeout(() => router.refresh(), Math.max(ms, 0) + 1000);
    return () => clearTimeout(t);
  }, [ms, router]);
  return null;
}
