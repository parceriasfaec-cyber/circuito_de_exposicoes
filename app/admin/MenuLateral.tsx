"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Icone, { type NomeIcone } from "@/components/Icone";
import { sair } from "./actions";

type Item = { href: string; rotulo: string; icone: NomeIcone; novaAba?: boolean; exato?: boolean };

type Grupo = { id: string; titulo: string; icone: NomeIcone; itens: Item[] };

/** Início solto no topo e quatro grupos recolhíveis: etapas e expositores, avaliações, votação dos municípios e telas públicas. */
const inicio: Item = { href: "/admin", rotulo: "Painel do Organizador", icone: "painel", exato: true };
const todosGrupos: Grupo[] = [
  {
    id: "credexp", titulo: "Credenciamento de Expositores", icone: "usuarioMais",
    itens: [
      { href: "/admin/expositores-credenciados", rotulo: "Expositores credenciados", icone: "usuarios" },
      { href: "/credenciamento-expositores", rotulo: "Formulário de credenciamento", icone: "usuarioCheio", novaAba: true },
    ],
  },
  {
    id: "circuito", titulo: "Circuito do ano", icone: "trofeu",
    itens: [
      { href: "/admin/exposicoes", rotulo: "Etapas do Circuito", icone: "trofeu" },
      { href: "/admin/produtores", rotulo: "Expositores do ano", icone: "usuarios" },
      { href: "/admin/presenca", rotulo: "Presença no evento", icone: "check" },
      { href: "/admin/relatorios", rotulo: "Relatórios", icone: "documento" },
      { href: "/admin/ciclos", rotulo: "Anos do Circuito", icone: "calendario" },
    ],
  },
  {
    id: "avaliacoes", titulo: "Avaliações", icone: "prancheta",
    itens: [
      { href: "/admin/horario", rotulo: "Horário da Avaliação", icone: "relogio" },
      { href: "/admin/perguntas", rotulo: "Perguntas", icone: "documento" },
      { href: "/admin/diagnostico", rotulo: "Resultado das Etapas", icone: "grafico" },
      { href: "/admin/notas", rotulo: "Notas em %", icone: "grafico" },
      { href: "/admin/zeragem", rotulo: "Comprovante de zeragem", icone: "check" },
      { href: "/ranking-exposicoes", rotulo: "Ranking das Avaliações", icone: "estrela", novaAba: true },
    ],
  },
  {
    id: "votacao", titulo: "Votação dos Municípios", icone: "urna",
    itens: [
      { href: "/admin/proximo", rotulo: "Painel de Votação", icone: "grafico", exato: true },
      { href: "/admin/proximo/credenciados", rotulo: "Municípios credenciados", icone: "escudo" },
      { href: "/admin/proximo/prazos", rotulo: "Prazos do Credenciamento", icone: "calendario" },
      { href: "/admin/rodada2", rotulo: "Segunda rodada (desempate)", icone: "urna" },
      { href: "/ranking", rotulo: "Ranking dos Municípios", icone: "estrela", novaAba: true },
      { href: "/segunda-rodada/resultado", rotulo: "Ranking da segunda rodada", icone: "estrela", novaAba: true },
    ],
  },
  {
    id: "telas", titulo: "Telas públicas", icone: "olho",
    itens: [
      { href: "/telao", rotulo: "Tela do telão", icone: "olho", novaAba: true },
      { href: "/indicadores", rotulo: "Indicadores no celular", icone: "grafico", novaAba: true },
    ],
  },
];

const CHAVE = "menu-organizador-grupos";
const ativoEm = (i: Item, caminho: string) => (i.exato ? caminho === i.href : caminho.startsWith(i.href));

const DO_OPERADOR = ["/admin/produtores", "/admin/presenca", "/admin/relatorios"];
// Gestor: só leitura (relatórios, resultados, notas e rankings)
const DO_GESTOR = ["/admin/relatorios", "/admin/diagnostico", "/admin/notas", "/ranking-exposicoes", "/ranking", "/segunda-rodada/resultado"];

// Coordenador: só a lista dos credenciados
const DO_COORDENADOR = ["/admin/expositores-credenciados"];

export default function MenuLateral({ anoProximo, perfil = "admin" }: { anoProximo: number; perfil?: string }) {
  const operador = perfil !== "admin";
  void anoProximo;
  // Operador: só Expositores, Presença e Relatórios. Admin: tudo.
  const permitidos = perfil === "gestor" ? DO_GESTOR : perfil === "coordenador" ? DO_COORDENADOR : DO_OPERADOR;
  const grupos = operador
    ? todosGrupos.map((g) => ({ ...g, itens: g.itens.filter((i) => permitidos.includes(i.href)) })).filter((g) => g.itens.length > 0)
        // Para o coordenador o nome é "Cadastro", não "Credenciamento"
        .map((g) => (perfil === "coordenador" ? { ...g, titulo: "Cadastros dos Expositores", itens: g.itens.map((i) => ({ ...i, rotulo: "Expositores cadastrados" })) } : g))
    : todosGrupos;
  const caminho = usePathname();
  // O ciclo escolhido no topo (?ciclo=) vai junto nos links do menu, para a escolha valer em todas as telas do admin.
  const cicloEscolhido = useSearchParams().get("ciclo");
  const comCiclo = (i: Item) => (cicloEscolhido && (i.href === "/ranking-exposicoes" || (!i.novaAba && i.href.startsWith("/admin"))) ? `${i.href}?ciclo=${encodeURIComponent(cicloEscolhido)}` : i.href);
  const [aberto, setAberto] = useState(false);
  // Por padrão só o grupo da página atual fica aberto; depois lembramos o que a pessoa abriu ou fechou.
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try { setAbertos(JSON.parse(localStorage.getItem(CHAVE) ?? "{}")); } catch { /* sem armazenamento */ }
  }, []);
  useEffect(() => {
    const atual = grupos.find((g) => g.itens.some((i) => !i.novaAba && ativoEm(i, caminho)));
    if (atual) setAbertos((o) => (o[atual.id] ? o : { ...o, [atual.id]: true }));
  }, [caminho]);

  const alternar = (id: string, estaAberto: boolean) => {
    const novo = { ...abertos, [id]: !estaAberto };
    setAbertos(novo);
    try { localStorage.setItem(CHAVE, JSON.stringify(novo)); } catch { /* sem armazenamento */ }
  };

  return (
    <aside className={`lateral${aberto ? " aberto" : ""}`}>
      <div className="lateral-topo">
        <Link href={perfil === "coordenador" ? "/admin/expositores-credenciados" : perfil === "gestor" ? "/admin/relatorios" : operador ? "/admin/presenca" : "/admin"} className="lateral-marca" aria-label="Circuito Cearense de Exposição" style={perfil === "coordenador" ? { visibility: "hidden" } : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/logo-circuito-oficial.png" alt="Circuito Cearense de Exposição" width={951} height={578} />
        </Link>
        <button type="button" className="lateral-botao" onClick={() => setAberto((a) => !a)} aria-label="Abrir menu" aria-expanded={aberto}>
          <span /><span /><span />
        </button>
      </div>

      <nav className="lateral-menu">
        {!operador && <div className="lateral-grupo">
          <Link href={comCiclo(inicio)} className={ativoEm(inicio, caminho) ? "ativo" : undefined} onClick={() => setAberto(false)}>
            <Icone nome={inicio.icone} tamanho={20} />
            {inicio.rotulo}
          </Link>
        </div>}
        {grupos.map((g) => {
          const estaAberto = !!abertos[g.id];
          const temAtivo = g.itens.some((i) => !i.novaAba && ativoEm(i, caminho));
          return (
            <div key={g.id} className={`lateral-grupo lateral-sanfona${estaAberto ? " aberto" : ""}${temAtivo ? " com-ativo" : ""}`}>
              <button type="button" className="lateral-cab" onClick={() => alternar(g.id, estaAberto)} aria-expanded={estaAberto} aria-controls={`menu-${g.id}`}>
                <span className="lateral-cab-ic"><Icone nome={g.icone} tamanho={26} /></span>
                <span className="lateral-cab-txt">{g.titulo}</span>
                <svg className="lateral-seta" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              <div id={`menu-${g.id}`} className="lateral-sub" hidden={!estaAberto}>
                {g.itens.map((i) => (
                  <Link
                    key={i.href}
                    href={comCiclo(i)}
                    className={!i.novaAba && ativoEm(i, caminho) ? "ativo" : undefined}
                    target={i.novaAba ? "_blank" : undefined}
                    onClick={() => setAberto(false)}
                  >
                    <Icone nome={i.icone} tamanho={18} />
                    {i.rotulo}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
        <div className="lateral-grupo">
          <form action={sair}>
            <button type="submit" className="lateral-sair">
              <Icone nome="sair" tamanho={20} />
              Sair
            </button>
          </form>
        </div>
      </nav>

      <div className="lateral-marcas">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="sistema" src="/marcas/sistema-todo-branco.png" alt="Sistema FAEC, SENAR Ceará e Sindicato Rural" width={900} height={331} />
        {/* Logo colorido do Governo num quadro branco, para aparecer sobre o fundo verde do menu */}
        <div className="lateral-sde">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/sde-ceara.png" alt="Governo do Estado do Ceará, Secretaria do Desenvolvimento Econômico" width={1684} height={648} />
        </div>
      </div>
    </aside>
  );
}
