"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Icone from "@/components/Icone";

/** Filtra enquanto a pessoa digita (sem botão Buscar) e tem o "Limpar filtro". */
export default function BuscaAoDigitar({ inicial }: { inicial: string }) {
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  const [texto, setTexto] = useState(inicial);
  const [, iniciar] = useTransition();

  useEffect(() => {
    if (texto.trim() === (params.get("q") ?? "")) return;
    const espera = setTimeout(() => {
      const sp = new URLSearchParams(params.toString());
      if (texto.trim()) sp.set("q", texto.trim()); else sp.delete("q");
      const s = sp.toString();
      iniciar(() => router.replace(s ? `${caminho}?${s}` : caminho, { scroll: false }));
    }, 300);
    return () => clearTimeout(espera);
  }, [texto, params, caminho, router]);

  return (
    <>
      <label className="cx-campo"><Icone nome="busca" tamanho={18} /><input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Buscar por nome, cidade ou fazenda" aria-label="Buscar por nome, cidade ou fazenda" /></label>
      {texto && <button type="button" className="cx-botao-claro" onClick={() => setTexto("")}>✕ Limpar filtro</button>}
    </>
  );
}
