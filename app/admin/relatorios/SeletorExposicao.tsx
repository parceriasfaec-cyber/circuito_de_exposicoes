"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Opcao = { href: string; rotulo: string; detalhe?: string; ativo: boolean };

/** Lista suspensa das exposições: mostra a escolhida e abre a lista completa ao tocar. */
export default function SeletorExposicao({ opcoes }: { opcoes: Opcao[] }) {
  const [aberta, setAberta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const atual = opcoes.find((o) => o.ativo) ?? opcoes[0];

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberta(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberta(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [aberta]);

  return (
    <div className="rel-sel" ref={raiz}>
      <button type="button" className="rel-sel-botao" aria-haspopup="listbox" aria-expanded={aberta} onClick={() => setAberta((v) => !v)}>
        <span className="rel-sel-rotulo">Exposição</span>
        <strong>{atual?.rotulo}</strong>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {aberta && (
        <ul className="rel-sel-lista" role="listbox">
          {opcoes.map((o) => (
            <li key={o.href} role="option" aria-selected={o.ativo}>
              <Link href={o.href} className={o.ativo ? "ativo" : ""} onClick={() => setAberta(false)}>
                <span>{o.rotulo}</span>
                {o.detalhe && <small>{o.detalhe}</small>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
