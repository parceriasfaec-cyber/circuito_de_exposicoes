"use client";

import { useState, type ReactNode } from "react";
import Paginacao, { paginar } from "@/components/Paginacao";

const POR_PAGINA = 15;

/** Tabela dos credenciados com páginas. As linhas chegam prontas do servidor. */
export default function TabelaPaginada({ cabecalho, linhas, classe = "" }: { cabecalho: ReactNode; linhas: ReactNode[]; classe?: string }) {
  const [pagina, setPagina] = useState(0);
  const { atual, itens } = paginar(linhas, pagina, POR_PAGINA);
  return (
    <>
      <div className={`cx-tabela ${classe}`}>
        <table>
          <thead>{cabecalho}</thead>
          <tbody>{itens}</tbody>
        </table>
      </div>
      <Paginacao pagina={atual} porPagina={POR_PAGINA} total={linhas.length} aoMudar={setPagina} rotulo="Páginas dos expositores credenciados" />
    </>
  );
}
