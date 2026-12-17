"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Icone from "@/components/Icone";
import Paginacao, { paginar } from "@/components/Paginacao";
import { CAMPOS_BUSCA, casaBusca, documentoCompleto, maiusculaInicial, nomeProprio, type CampoBusca } from "@/lib/texto";
import { desmarcarPresenca, desmarcarTodasPresencas, marcarPresenca, marcarPresencaRepresentante, tirarRepresentante } from "./actions";
import BotaoPdfPresenca from "./BotaoPdfPresenca";

export type Expositor = {
  id: string;
  codigo: string;
  nome: string;
  empresa: string | null;
  municipio: string;
  tipo_documento: string | null;
  documento: string | null;
  presente: boolean;
  hora: string | null;
  marcado_em: Date | null;
  representante_nome: string | null;
  representante_empresa: string | null;
  representante_cpf: string | null;
  tem_procuracao: boolean;
  total_exposicoes: number;
  avaliadas: number;
  votou_cidades: boolean;
  exposicoes: string | null;
};

/** 10192333380 -> 101.923.333-80 (vai formatando enquanto digita). */
const mascaraCpf = (v: string) =>
  v.replace(/\D/g, "").slice(0, 11).replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");

type Filtro = "todos" | "presentes" | "faltam" | "representante";
export type FiltroAval = "todos" | "avaliou" | "nao";

/** Já avaliou alguma exposição ou já votou nos municípios: a presença não pode mais ser desmarcada. */
const presencaFixa = (e: { avaliadas: number; votou_cidades: boolean }) => e.avaliadas > 0 || e.votou_cidades;
const avaliou = (e:{ total_exposicoes: number; avaliadas: number }) => e.total_exposicoes > 0 && e.avaliadas >= e.total_exposicoes;

const POR_PAGINA = 20;

/** Lista com todos os expositores do ciclo: busca por ID, nome ou município e um toque marca (ou desmarca) a presença. */
export default function MarcarPresenca({ cicloId, expositores: doServidor, avalInicial = "todos", admin = false }: { cicloId: string; expositores: Expositor[]; avalInicial?: FiltroAval; admin?: boolean }) {
  // Cópia local: a linha, o contador e os filtros mudam na hora, sem recarregar a página.
  const [expositores, setExpositores] = useState(doServidor);
  // Procuração: foto tirada na hora com a câmera do celular (reduzida para caber no limite de 4 MB)
  const arquivoProcRef = useRef<HTMLInputElement>(null);
  const [fotoProc, setFotoProc] = useState<string | null>(null);
  const usarFotoProcuracao = async (arq: File | undefined) => {
    if (!arq || !arquivoProcRef.current) return;
    try {
      const bmp = await createImageBitmap(arq);
      const esc = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(bmp.width * esc);
      cv.height = Math.round(bmp.height * esc);
      cv.getContext("2d")!.drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob: Blob | null = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.8));
      if (!blob) return;
      const f = new File([blob], `procuracao-${Date.now()}.jpg`, { type: "image/jpeg" });
      const dt = new DataTransfer();
      dt.items.add(f);
      arquivoProcRef.current.files = dt.files;
      setFotoProc(f.name);
    } catch { /* se o aparelho não suportar, use "Escolher arquivo" */ }
  };
  // O que foi mudado aqui (clique de presença) vale mais do que uma lista antiga que chegue do servidor depois.
  const locais = useRef<Record<string, Partial<Expositor>>>({});
  const comLocais = (lista: Expositor[]) => lista.map((x) => (locais.current[x.id] ? { ...x, ...locais.current[x.id] } : x));
  const router = useRouter();
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const editandoRef = useRef<string | null>(null);
  const [destaqueId, setDestaqueId] = useState<string | null>(null);
  useEffect(() => { editandoRef.current = editandoId; }, [editandoId]);
  // Depois de salvar, rola até o expositor editado e deixa a linha destacada por uns segundos.
  useEffect(() => {
    if (!destaqueId) return;
    const t0 = setTimeout(() => document.getElementById(`exp-${destaqueId}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
    const t1 = setTimeout(() => setDestaqueId(null), 4000);
    return () => { clearTimeout(t0); clearTimeout(t1); };
  }, [destaqueId]);
  // Atualiza a lista com o que veio do servidor (depois de salvar o cadastro na janela).
  useEffect(() => { setExpositores(comLocais(doServidor)); }, [doServidor]); // eslint-disable-line react-hooks/exhaustive-deps
  // A janela de edição avisa quando o cadastro é salvo: fecha e recarrega os dados, mantendo a busca.
  useEffect(() => {
    function aoReceber(ev: MessageEvent) {
      if (ev.origin !== window.location.origin || ev.data?.tipo !== "produtor-salvo") return;
      if (editandoRef.current) setDestaqueId(editandoRef.current);
      setEditandoId(null);
      router.refresh();
    }
    function aoTecla(ev: KeyboardEvent) { if (ev.key === "Escape") { setEditandoId(null); setAbertoId(null); } }
    window.addEventListener("message", aoReceber);
    window.addEventListener("keydown", aoTecla);
    return () => { window.removeEventListener("message", aoReceber); window.removeEventListener("keydown", aoTecla); };
  }, [router]);
  const [busca, setBusca] = useState("");
  const [campoBusca, setCampoBusca] = useState<CampoBusca>("todos");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [expoSel, setExpoSel] = useState(""); // filtro separado: só os expositores desta exposição
  const [filtroAval, setFiltroAval] = useState<FiltroAval>(avalInicial);
  const [pagina, setPagina] = useState(0);
  const [salvando, setSalvando] = useState<Set<string>>(new Set());
  // Quem acabou de ser marcado (ou desmarcado) continua na lista do filtro atual, para você ver a linha mudar em vez de sumir.
  const [mantidos, setMantidos] = useState<Set<string>>(new Set());
  const [erro, setErro] = useState<string | null>(null);
  // Expositor clicado: abre uma janelinha com as exposições em que participou.
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const abertoExp = expositores.find((x) => x.id === abertoId) ?? null;
  // Janela do representante: quem está sendo cadastrado e o estado do envio.
  const [reprId, setReprId] = useState<string | null>(null);
  const [reprErro, setReprErro] = useState<string | null>(null);
  const [reprEnviando, setReprEnviando] = useState(false);
  const reprExp = expositores.find((x) => x.id === reprId) ?? null;

  async function salvarRepresentante(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (!reprExp || reprEnviando) return;
    setReprErro(null);
    setReprEnviando(true);
    const fd = new FormData(ev.currentTarget);
    const idRepr = reprExp.id;
    try {
      const r = await Promise.race([
        marcarPresencaRepresentante(cicloId, idRepr, fd),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error("tempo")), 30000)),
      ]);
      if (!r.ok) { setReprErro(r.erro); return; }
      // Mostra o representante na lista na hora, sem precisar recarregar a página.
      const arq = fd.get("procuracao");
      const nomeRepr = String(fd.get("nome") ?? "").trim();
      const empRepr = String(fd.get("empresa") ?? "").trim();
      atualizar(idRepr, {
        presente: true,
        hora: r.hora,
        marcado_em: new Date(r.marcadoEm),
        representante_nome: nomeRepr,
        representante_empresa: empRepr || null,
        representante_cpf: String(fd.get("cpf") ?? "").replace(/\D/g, ""),
        ...(arq instanceof File && arq.size > 0 ? { tem_procuracao: true } : {}),
      });
      setReprId(null);
      router.refresh();
    } catch {
      setReprErro("O salvamento demorou demais e foi cancelado. Confira a internet, o tamanho do arquivo (até 4 MB) e se o SQL do representante foi rodado no Supabase.");
    } finally {
      setReprEnviando(false);
    }
  }
  async function removerRepresentante() {
    if (!reprExp || !confirm("Tirar o representante e a procuração? A presença do expositor continua marcada.")) return;
    const r = await tirarRepresentante(cicloId, reprExp.id);
    if (!r.ok) { setReprErro(r.erro ?? "Não foi possível tirar."); return; }
    atualizar(reprExp.id, { representante_nome: null, representante_empresa: null, representante_cpf: null, tem_procuracao: false });
    setReprId(null);
    router.refresh();
  }

  // Exposições do ciclo (a lista vem dos próprios expositores) e quantos presentes vieram por representante
  const opcoesExpo = useMemo(() => Array.from(new Set<string>(expositores.flatMap((e) => (e.exposicoes ? e.exposicoes.split(", ") : [])))).sort((a: string, b: string) => a.localeCompare(b, "pt-BR")), [expositores]);
  const daExpo = expoSel ? expositores.filter((e) => (e.exposicoes ?? "").split(", ").includes(expoSel)) : expositores;
  const comRepresentante = daExpo.filter((e) => e.presente && e.representante_nome).length;
  // Os números do topo seguem a exposição escolhida (sem escolher, valem para todos os expositores)
  const presentesGeral = expositores.filter((e) => e.presente).length;
  const presentes = daExpo.filter((e) => e.presente).length;
  const total = daExpo.length;
  const pct = total ? Math.round((presentes / total) * 100) : 0;

  const visiveis = useMemo(() => {
    return expositores.filter(
      (e) =>
        (expoSel === "" || (e.exposicoes ?? "").split(", ").includes(expoSel)) &&
        (filtro === "representante" ? Boolean(e.presente && e.representante_nome) : (filtro === "todos" || (filtro === "presentes") === e.presente || mantidos.has(e.id))) &&
        (filtroAval === "todos" || (filtroAval === "avaliou") === avaliou(e)) &&
        // Em "Tudo", a palavra "representante" mostra só quem veio por representante (e acha também pelo nome, empresa ou CPF dele).
        casaBusca(campoBusca, busca, e, e.representante_nome ? `representante ${e.representante_nome} ${e.representante_empresa ?? ""} ${e.representante_cpf ?? ""}` : ""),
    );
  }, [expositores, busca, campoBusca, filtro, filtroAval, mantidos, expoSel]);
  useEffect(() => { setMantidos(new Set()); }, [filtro]);
  const avaliaram = daExpo.filter(avaliou).length;
  const { atual, itens: daPagina } = paginar(visiveis, pagina, POR_PAGINA);

  const atualizar = (id: string, dados: Partial<Expositor>) => {
    locais.current[id] = { ...locais.current[id], ...dados };
    setExpositores((lista) => lista.map((x) => (x.id === id ? { ...x, ...dados } : x)));
  };
  const ocupar = (id: string, sim: boolean) =>
    setSalvando((s) => {
      const n = new Set(s);
      if (sim) n.add(id);
      else n.delete(id);
      return n;
    });

  async function alternar(e: Expositor) {
    if (salvando.has(e.id)) return;
    setErro(null);
    ocupar(e.id, true);
    setMantidos((m) => new Set(m).add(e.id));
    // A linha muda na hora; se o servidor não confirmar, volta ao que era e mostra o motivo.
    const antes = { presente: e.presente, hora: e.hora, marcado_em: e.marcado_em };
    atualizar(e.id, e.presente ? { presente: false, hora: null, marcado_em: null } : { presente: true, hora: "…", marcado_em: null });
    try {
      if (e.presente) {
        const r = await desmarcarPresenca(cicloId, e.id);
        if (!r.ok) { atualizar(e.id, antes); setErro(r.erro ?? "Não foi possível desmarcar."); }
      } else {
        const r = await marcarPresenca(cicloId, { id: e.id });
        if (r.ok) atualizar(e.id, { presente: true, hora: r.hora, marcado_em: new Date(r.marcadoEm) });
        else { atualizar(e.id, antes); setErro(r.erro); }
      }
    } catch {
      atualizar(e.id, antes);
      setErro("Não foi possível salvar. Confira a internet e toque de novo.");
    } finally {
      ocupar(e.id, false);
    }
  }

  async function desmarcarTodos() {
    const fixos = expositores.filter((x) => x.presente && presencaFixa(x)).length;
    const tirar = presentesGeral - fixos;
    if (tirar === 0) {
      setErro("Todos os presentes já avaliaram ou votaram nos municípios: a presença deles não pode ser desmarcada.");
      return;
    }
    if (!confirm(`Tirar a presença de ${tirar} expositor${tirar > 1 ? "es" : ""}?${fixos ? ` ${fixos} já avali${fixos > 1 ? "aram" : "ou"} ou vot${fixos > 1 ? "aram" : "ou"} nos municípios e continua${fixos > 1 ? "m" : ""} presente${fixos > 1 ? "s" : ""}.` : ""}`)) return;
    const antes = expositores;
    const locaisAntes = { ...locais.current };
    setErro(null);
    for (const x of expositores) if (!presencaFixa(x)) locais.current[x.id] = { ...locais.current[x.id], presente: false, hora: null, marcado_em: null };
    setExpositores((lista) => lista.map((x) => (presencaFixa(x) ? x : { ...x, presente: false, hora: null, marcado_em: null })));
    try {
      const r = await desmarcarTodasPresencas(cicloId);
      if (!r.ok) throw new Error();
    } catch {
      locais.current = locaisAntes;
      setExpositores(antes);
      setErro("Não foi possível desmarcar. Confira a internet e tente de novo.");
    }
  }

  return (
    <div className="pres">
      {/* Resumo no topo: presença (clicar filtra; clicar de novo mostra todos) e avaliação */}
      <style>{`
        .pres .pres-resumo { gap: 12px 14px; padding: 12px 18px; flex-wrap: wrap; }
        .pres .pres-resumo-total { min-width: 150px; padding-right: 14px; }
        .pres .pres-resumo-aval { display: grid; gap: 6px; }
        .pres .pres-resumo-pres { padding-right: 14px; }
        .pres .pres-resumo-grupo { flex-wrap: wrap; gap: 8px; }
        .pres .pres-chip { min-width: 0; padding: 6px 10px; gap: 8px; }
        .pres .pres-chip-ic { width: 22px; height: 22px; }
        .pres .pres-resumo-titulo { white-space: nowrap; }
        .pres .pres-barra-busca { flex-wrap: wrap; }
        .pres .pres-barra-busca .pres-busca { min-width: 220px; }
        .pres .pres-barra-busca select { flex: 0 1 230px !important; min-width: 0; }
      `}</style>
      <div className="cartao pres-resumo">
        <span className="pres-resumo-icone" aria-hidden="true"><Icone nome="usuarios" tamanho={40} /></span>
        <div className="pres-resumo-total">
          <span className="pres-resumo-titulo">Presença dos Expositores</span>
          <span className="pres-resumo-num"><strong>{presentes}</strong> / {total}</span>
          <div className="pres-barra" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
          {expoSel && <span style={{ justifySelf: "start", marginTop: 4, padding: "2px 10px", borderRadius: 999, background: "#e3f1da", color: "var(--verde-escuro)", fontSize: "0.75rem", fontWeight: 800 }}>{expoSel}</span>}
        </div>
        <div className="pres-resumo-aval pres-resumo-pres">
          <span className="pres-resumo-titulo"><Icone nome="escudo" tamanho={18} /> Presença</span>
        <div className="pres-resumo-grupo" role="group" aria-label="Filtro da presença">
          <button type="button" aria-pressed={filtro === "presentes"} className={`pres-chip verde${filtro === "presentes" ? " ativo" : ""}`} onClick={() => { setFiltro(filtro === "presentes" ? "todos" : "presentes"); setPagina(0); }}>
            <span className="pres-chip-ic"><Icone nome="check" tamanho={16} /></span><span>Presentes<strong>{presentes}</strong></span>
          </button>
          <button type="button" aria-pressed={filtro === "faltam"} className={`pres-chip cinza${filtro === "faltam" ? " ativo" : ""}`} onClick={() => { setFiltro(filtro === "faltam" ? "todos" : "faltam"); setPagina(0); }}>
            <span className="pres-chip-ic"><Icone nome="relogio" tamanho={16} /></span><span>Pendentes<strong>{total - presentes}</strong></span>
          </button>
          <button type="button" aria-pressed={filtro === "representante"} className={`pres-chip verde${filtro === "representante" ? " ativo" : ""}`} onClick={() => { setFiltro(filtro === "representante" ? "todos" : "representante"); setPagina(0); }}>
            <span className="pres-chip-ic"><Icone nome="usuarios" tamanho={16} /></span><span>Com representante<strong>{comRepresentante}</strong></span>
          </button>
        </div>
        </div>
        <div className="pres-resumo-aval">
          <span className="pres-resumo-titulo"><Icone nome="grafico" tamanho={18} /> Avaliação</span>
          <div className="pres-resumo-grupo" role="group" aria-label="Filtro da avaliação">
            <button type="button" aria-pressed={filtroAval === "todos"} className={`pres-chip escuro${filtroAval === "todos" ? " ativo" : ""}`} onClick={() => { setFiltroAval("todos"); setPagina(0); }}>
              <span className="pres-chip-ic"><Icone nome="usuarios" tamanho={16} /></span><span>Todos<strong>{total}</strong></span>
            </button>
            <button type="button" aria-pressed={filtroAval === "avaliou"} className={`pres-chip verde${filtroAval === "avaliou" ? " ativo" : ""}`} onClick={() => { setFiltroAval(filtroAval === "avaliou" ? "todos" : "avaliou"); setPagina(0); }}>
              <span className="pres-chip-ic"><Icone nome="check" tamanho={16} /></span><span>Avaliou<strong>{avaliaram}</strong></span>
            </button>
            <button type="button" aria-pressed={filtroAval === "nao"} className={`pres-chip laranja${filtroAval === "nao" ? " ativo" : ""}`} onClick={() => { setFiltroAval(filtroAval === "nao" ? "todos" : "nao"); setPagina(0); }}>
              <span className="pres-chip-ic"><Icone nome="alerta" tamanho={16} /></span><span>Não avaliou<strong>{total - avaliaram}</strong></span>
            </button>
          </div>
        </div>
      </div>

      <div className="pres-barra-busca">
        <select id="filtro-exposicao" aria-label="Filtrar por exposição" value={expoSel} onChange={(ev) => { setExpoSel(ev.target.value); setPagina(0); }}
          style={{ minHeight: 44, width: 230, flex: "none", padding: "0 10px", borderRadius: 12, border: "1.5px solid var(--borda, #cfd8cc)", background: "#fff", font: "inherit", fontWeight: 700, color: "var(--verde-escuro)" }}>
          <option value="">Todas as exposições</option>
          {opcoesExpo.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <input
          className="pres-busca"
          type="search"
          placeholder="Buscar por ID, nome, CPF, empresa, município ou “representante”..."
          value={busca}
          onChange={(ev) => { setBusca(ev.target.value); setPagina(0); }}
          autoFocus
        />
        <div className="campos-busca" role="group" aria-label="Buscar em">
          {CAMPOS_BUSCA.map((c) => (
            <button key={c.id} type="button" className={`campo-busca${campoBusca === c.id ? " ativo" : ""}`} aria-pressed={campoBusca === c.id} onClick={() => { setCampoBusca(c.id); setPagina(0); }}>{c.rotulo}</button>
          ))}
        </div>
        <BotaoPdfPresenca
          linhas={visiveis}
          filtros={[
            filtro === "presentes" ? "Presentes" : filtro === "faltam" ? "Pendentes" : filtro === "representante" ? "Com representante" : "Presentes e pendentes",
            ...(expoSel ? [`Exposição: ${expoSel}`] : []),
            filtroAval === "avaliou" ? "Avaliou" : filtroAval === "nao" ? "Não avaliou" : "Todas as avaliações",
            ...(busca.trim() ? [`Busca: “${busca.trim()}”`] : []),
          ].join(" · ")}
        />
        {admin && presentesGeral > 0 && (
          <button type="button" className="filtro desmarcar-todos" onClick={desmarcarTodos}>Desmarcar todos</button>
        )}
      </div>

      {erro && <div className="erro" role="alert">{erro}</div>}

      <div className="prod-quadro">
        <table className="tabela-org pres-tabela">
          <thead>
            <tr>
              <th aria-label="Foto" />
              <th>Expositor</th>
              <th className="centro">ID</th>
              <th className="centro"><span><Icone nome="trofeu" tamanho={18} /> Exposições</span></th>
              <th className="centro"><span><Icone nome="prancheta" tamanho={18} /> <span>Avaliação<br />das Etapas</span></span></th>
              <th className="centro"><span><Icone nome="local" tamanho={18} /> <span>Votação<br />Municípios</span></span></th>
              <th className="centro"><span><Icone nome="escudo" tamanho={18} /> <span>Status de<br />Presença</span></span></th>
              <th className="centro">Ações</th>
            </tr>
          </thead>
          <tbody>
            {visiveis.length === 0 && (
              <tr><td colSpan={8} className="suave" style={{ textAlign: "center", padding: 24 }}>Ninguém encontrado.</td></tr>
            )}
            {daPagina.map((e) => (
              <tr key={e.id} id={`exp-${e.id}`} className={`${e.presente ? "presente" : ""}${destaqueId === e.id ? " linha-destaque" : ""}`.trim() || undefined}>
                <td className="pres-avatar-cel"><span className="pres-avatar" aria-hidden="true"><Icone nome="usuario" tamanho={18} /></span></td>
                <td onClick={() => setAbertoId(e.id)} style={{ cursor: "pointer" }} title="Clique para ver as exposições em que participou">
                  <button type="button" className="nome" aria-haspopup="dialog" style={{ display: "block", padding: 0, border: 0, background: "none", fontFamily: "inherit", color: "inherit", textAlign: "left", cursor: "pointer" }}>{e.nome}</button>
                  <div className="doc">{documentoCompleto(e.tipo_documento, e.documento)}</div>
                  {e.empresa && <div className="prod-empresa">{e.empresa}</div>}
                </td>
                <td className="centro"><span className="prod-id">{e.codigo}</span></td>
                <td className="centro" onClick={() => setAbertoId(e.id)} style={{ cursor: "pointer" }}>
                  <span className={`prod-total${e.total_exposicoes === 0 ? " zero" : ""}`} title={e.exposicoes ?? "Nenhuma exposição neste ciclo"}>
                    {e.total_exposicoes}
                  </span>
                </td>
                <td className="centro">
                  {avaliou(e) ? (
                    <span className="pres-pill concl" title="Avaliou"><Icone nome="checkCirculo" tamanho={18} /> Concluída</span>
                  ) : (
                    <span className="pres-pill pend" title="Não avaliou"><Icone nome="relogio" tamanho={18} /> Pendente</span>
                  )}
                </td>
                <td className="centro">
                  {e.votou_cidades ? (
                    <span className="pres-pill concl" title="Votou nos municípios"><Icone nome="checkCirculo" tamanho={18} /> Concluída</span>
                  ) : (
                    <span className="pres-pill nao" title="Ainda não votou nos municípios"><Icone nome="prancheta" tamanho={18} /> Não iniciada</span>
                  )}
                </td>
                <td className="centro">
                  {e.presente ? (
                    <>
                      <span className="pres-txt sim" title={e.hora ? `Presente · marcado às ${e.hora}` : "Presente"}><Icone nome="checkCirculo" tamanho={20} /> Presente</span>
                      {e.representante_nome && (
                        <div className="pres-repr" title={`CPF ${mascaraCpf(e.representante_cpf ?? "")}`}>
                          <b>Representante:</b> {e.representante_nome}
                          {e.tem_procuracao ? (
                            <><br /><a href={`/admin/presenca/procuracao/${e.id}?ciclo=${cicloId}`} target="_blank" rel="noreferrer">ver procuração</a></>
                          ) : (
                            <><br /><button type="button" className="pres-repr-link" onClick={() => { setReprErro(null); setReprId(e.id); }}>anexar procuração</button></>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="pres-txt ausente" title="Ausente"><Icone nome="relogio" tamanho={20} /> Ausente</span>
                  )}
                </td>
                <td className="centro">
                  <button
                    type="button"
                    className={`pres-acao${e.presente ? " desfazer" : ""}`}
                    onClick={() => alternar(e)}
                    disabled={salvando.has(e.id) || (e.presente && presencaFixa(e))}
                    title={e.presente ? (presencaFixa(e) ? (e.avaliadas > 0 ? "Já avaliou: a presença não pode ser desmarcada" : "Já votou nos municípios: a presença não pode ser desmarcada") : "Desfazer presença") : "Marcar presença"}
                    aria-label={`${e.presente ? "Desfazer presença de" : "Marcar presença de"} ${e.nome}`}
                  >
                    <Icone nome={e.presente ? "atualizar" : "usuarioMais"} tamanho={22} />
                  </button>
                  <button
                    type="button"
                    className={`pres-acao editar${e.representante_nome ? " ativo" : ""}`}
                    onClick={() => { setReprErro(null); setReprId(e.id); }}
                    title={e.representante_nome ? "Ver ou alterar o representante e a procuração" : "Expositor não veio: registrar representante"}
                    aria-label={`Representante de ${e.nome}`}
                  >
                    <Icone nome="usuarios" tamanho={20} />
                  </button>
                  {admin && (
                    <>
                  <a
                    className="pres-acao editar"
                    href={`/admin/avaliacoes/${e.id}?ciclo=${cicloId}`}
                    title="Ver a avaliação (notas de cada exposição)"
                    aria-label={`Ver a avaliação de ${e.nome}`}
                  >
                    <Icone nome="olho" tamanho={20} />
                  </a>
                    </>
                  )}
                  <a
                    className="pres-acao editar"
                    href={`/admin/produtores/${e.id}?ciclo=${cicloId}&voltar=presenca`}
                    onClick={(ev) => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; if (window.matchMedia("(max-width: 760px)").matches) return; /* celular: abre a página de edição direto, sem janela */ ev.preventDefault(); setEditandoId(e.id); }}
                    title="Editar cadastro (abre aqui mesmo)"
                    aria-label={`Editar cadastro de ${e.nome}`}
                  >
                    <Icone nome="lapis" tamanho={20} />
                  </a>
                                    </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Paginacao pagina={atual} porPagina={POR_PAGINA} total={visiveis.length} aoMudar={setPagina} rotulo="Páginas da presença" />

      {abertoExp && (
        <div className="modal-edicao" role="dialog" aria-modal="true" aria-label="Exposições do expositor" onClick={() => setAbertoId(null)}>
          <div onClick={(ev) => ev.stopPropagation()} style={{ width: "min(420px, 92vw)", maxHeight: "85vh", overflowY: "auto", alignSelf: "center", margin: "auto", background: "#fff", borderRadius: 18, boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "16px 20px", background: "var(--verde-escuro)", color: "#fff" }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: "1.05rem" }}>{abertoExp.nome}</div>
                <div style={{ fontSize: "0.85rem", opacity: 0.85 }}>ID {abertoExp.codigo} · {abertoExp.total_exposicoes} {abertoExp.total_exposicoes === 1 ? "exposição" : "exposições"}</div>
              </div>
              <button type="button" onClick={() => setAbertoId(null)} aria-label="Fechar" style={{ alignSelf: "flex-start", border: 0, background: "none", color: "#fff", fontSize: "1.5rem", lineHeight: 1, cursor: "pointer" }}>×</button>
            </div>
            <div style={{ display: "grid", gap: 8, padding: "16px 20px" }}>
              {abertoExp.exposicoes ? (
                abertoExp.exposicoes.split(", ").map((n) => (
                  <div key={n} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "#f3faee", color: "var(--verde-escuro)", fontWeight: 700 }}>
                    <Icone nome="trofeu" tamanho={18} /> {n}
                  </div>
                ))
              ) : (
                <p className="suave" style={{ margin: 0 }}>Nenhuma exposição neste ciclo.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {reprExp && (
        <div className="modal-edicao" role="dialog" aria-modal="true" aria-label="Representante do expositor" onClick={() => setReprId(null)}>
          <form className="repr-caixa" key={reprExp.id} onSubmit={salvarRepresentante} onClick={(ev) => ev.stopPropagation()}>
            <h2>Representante de {reprExp.nome}</h2>
            <p className="suave">O expositor não veio e mandou alguém com procuração. Isto registra a presença e guarda os dados de quem veio.</p>
            <label>Nome completo do representante
              <input name="nome" required defaultValue={reprExp.representante_nome ?? ""} autoComplete="off" autoFocus onBlur={(ev) => { ev.currentTarget.value = nomeProprio(ev.currentTarget.value); }} />
            </label>
            <label>Empresa
              <input name="empresa" defaultValue={reprExp.representante_empresa ?? reprExp.empresa ?? ""} autoComplete="off" onBlur={(ev) => { ev.currentTarget.value = maiusculaInicial(ev.currentTarget.value); }} />
            </label>
            <label>CPF do representante
              <input name="cpf" required inputMode="numeric" placeholder="000.000.000-00" maxLength={14} defaultValue={mascaraCpf(reprExp.representante_cpf ?? "")} autoComplete="off" onChange={(ev) => { ev.currentTarget.value = mascaraCpf(ev.currentTarget.value); }} />
            </label>
            <label>Procuração (PDF ou foto, até 4 MB){reprExp.tem_procuracao && <> — já anexada; escolha outra para trocar</>}
              <input ref={arquivoProcRef} name="procuracao" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={() => setFotoProc(null)} />
            </label>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "4px 0 6px" }}>
              <label className="filtro" style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                📷 Tirar foto agora
                <input type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(ev) => { void usarFotoProcuracao(ev.target.files?.[0]); ev.target.value = ""; }} />
              </label>
              {fotoProc && <span className="suave" style={{ fontSize: "0.85rem" }}>Foto anexada: {fotoProc}</span>}
            </div>
            <p className="suave" style={{ fontSize: "0.85rem" }}>Pode salvar sem a procuração agora e anexar depois.</p>
            {reprErro && <div className="erro" role="alert">{reprErro}</div>}
            <div className="repr-botoes">
              <button type="submit" className="botao" disabled={reprEnviando}>{reprEnviando ? "Salvando…" : "Salvar representante"}</button>
              <button type="button" className="filtro" onClick={() => setReprId(null)}>Cancelar</button>
              {reprExp.representante_nome && <button type="button" className="filtro" onClick={removerRepresentante}>Tirar representante</button>}
            </div>
          </form>
        </div>
      )}

      {editandoId && (
        <div className="modal-edicao" role="dialog" aria-modal="true" aria-label="Editar expositor" onClick={() => setEditandoId(null)}>
          <div className="modal-edicao-caixa" onClick={(ev) => ev.stopPropagation()}>
            <button type="button" className="modal-edicao-fechar" onClick={() => setEditandoId(null)} aria-label="Fechar">× Fechar</button>
            <iframe className="modal-edicao-quadro" title="Editar expositor" src={`/admin/produtores/${editandoId}?ciclo=${cicloId}&voltar=presenca`} />
          </div>
        </div>
      )}
    </div>
  );
}
