import ExcelJS from "exceljs";
import { cicloEscolhido } from "@/lib/ciclo";
import { anoCredenciamento } from "@/lib/credenciamento";
import { sql } from "@/lib/db";
import { ehEquipe, ehLeitura } from "@/lib/sessao";
import { normalizar } from "@/lib/texto";

export const dynamic = "force-dynamic";

type Expo = { id: string; nome: string; municipio: string; data: string | null; data_fim: string | null; responsavel: string | null };
type Linha = {
  exposicao_id: string; codigo: string; nome: string; empresa: string | null; municipio: string;
  presente: boolean; hora: string | null; representante_nome: string | null; avaliou: boolean; votou: boolean;
};

const VERDE = "FF1D5E2C";
const sim = (v: boolean) => (v ? "Sim" : "Não");
const pct = (n: number, t: number) => (t ? `${Math.round((n / t) * 100)}%` : "0%");

/** Nome de aba válido no Excel: até 31 letras, sem \ / ? * [ ] : e sem repetir. */
function nomeAba(nome: string, usados: Set<string>) {
  const base = nome.replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31) || "Exposição";
  let n = base;
  let i = 2;
  while (usados.has(n.toLowerCase())) {
    const sufixo = ` ${i++}`;
    n = base.slice(0, 31 - sufixo.length) + sufixo;
  }
  usados.add(n.toLowerCase());
  return n;
}

function cabecalho(ws: ExcelJS.Worksheet, linha: number) {
  const row = ws.getRow(linha);
  row.height = 22;
  row.eachCell((c) => {
    c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
}

function corpo(ws: ExcelJS.Worksheet, de: number, centradas: number[]) {
  ws.eachRow((row, n) => {
    if (n < de) return;
    row.eachCell({ includeEmpty: true }, (c, col) => {
      c.font = { name: "Arial", size: 10 };
      c.alignment = { vertical: "middle", wrapText: true, horizontal: centradas.includes(col) ? "center" : "left" };
      c.border = { bottom: { style: "thin", color: { argb: "FFD5E3CC" } } };
      if ((n - de) % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF6E8" } };
    });
  });
}

function titulo(ws: ExcelJS.Worksheet, colunas: number, texto: string, sub: string) {
  ws.mergeCells(1, 1, 1, colunas);
  ws.mergeCells(2, 1, 2, colunas);
  const t = ws.getCell(1, 1);
  t.value = texto;
  t.font = { name: "Arial", size: 14, bold: true, color: { argb: VERDE } };
  t.alignment = { vertical: "middle" };
  ws.getRow(1).height = 26;
  const s = ws.getCell(2, 1);
  s.value = sub;
  s.font = { name: "Arial", size: 10, color: { argb: "FF4F5E55" } };
  s.alignment = { vertical: "middle", wrapText: true };
}

/**
 * Relatório de participação em Excel.
 * - ?expo=<id>: uma aba só, com a exposição escolhida.
 * - sem expo: uma aba "Resumo" e uma aba para cada exposição do ciclo.
 * - ?visao=expositores: uma aba com todos os expositores e as exposições em que participaram.
 */
export async function GET(req: Request) {
  if (!(await ehLeitura())) return new Response("Acesso restrito ao organizador.", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const { ciclo } = await cicloEscolhido(sp.get("ciclo") ?? undefined);
  const cid = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";
  const ano = await anoCredenciamento();

  const expos = await sql()<Expo[]>`
    select e.id, e.nome, e.municipio, to_char(e.data_inicio::date, 'DD/MM/YYYY') data, to_char(e.data_fim::date, 'DD/MM/YYYY') data_fim, e.responsavel
    from exposicoes e where e.ciclo_id = ${cid} order by e.data_inicio, e.nome`;

  const consulta = (comRepresentante: boolean) => sql()<Linha[]>`
    select e.id exposicao_id, p.codigo, p.nome, p.empresa, p.municipio,
           (pr.produtor_id is not null) presente,
           to_char(pr.marcado_em at time zone 'America/Fortaleza', 'DD/MM HH24:MI') hora,
           ${comRepresentante ? sql()`pr.representante_nome` : sql()`null::text`} representante_nome,
           exists (select 1 from avaliacoes a where a.produtor_id = p.id and a.exposicao_id = e.id) avaliou,
           exists (select 1 from votos_cidades v where v.produtor_id = p.id and v.ano = ${ano}) votou
    from exposicoes e
    join participacoes pa on pa.exposicao_id = e.id
    join produtores p on p.id = pa.produtor_id
    left join presencas pr on pr.produtor_id = p.id and pr.ciclo_id = e.ciclo_id
    where e.ciclo_id = ${cid}
    order by p.nome`;
  let linhas: Linha[];
  try { linhas = await consulta(true); } catch { linhas = await consulta(false); }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Circuito Cearense de Exposição";
  const gerado = new Date().toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" }).replace(",", " às");
  const cicloNome = ciclo?.nome ?? "Circuito";
  const usados = new Set<string>();
  let base = cicloNome;

  if (sp.get("visao") === "expositores") {
    base = `${cicloNome} todos os expositores`;
    const ws = wb.addWorksheet(nomeAba("Todos os expositores", usados));
    const nomeExpo = new Map(expos.map((e) => [e.id, e.nome]));
    const mapa = new Map<string, { codigo: string; nome: string; empresa: string | null; municipio: string; exposicoes: string[] }>();
    for (const l of linhas) {
      const x = mapa.get(l.codigo) ?? { codigo: l.codigo, nome: l.nome, empresa: l.empresa, municipio: l.municipio, exposicoes: [] };
      const n = nomeExpo.get(l.exposicao_id);
      if (n) x.exposicoes.push(n);
      mapa.set(l.codigo, x);
    }
    const so = sp.get("expo");
    const ids = new Set(so ? linhas.filter((l) => l.exposicao_id === so).map((l) => l.codigo) : []);
    const lista = [...mapa.values()].filter((x) => !so || ids.has(x.codigo)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    titulo(ws, 6, "Todos os expositores", `${cicloNome} · ${lista.length} expositores · gerado em ${gerado}`);
    ws.getRow(4).values = ["ID", "Expositor", "Empresa", "Município", "Qtd. exposições", "Exposições em que participou"];
    cabecalho(ws, 4);
    for (const x of lista) ws.addRow([x.codigo, x.nome, x.empresa ?? "", x.municipio, x.exposicoes.length, x.exposicoes.join("; ")]);
    ws.columns.forEach((c, i) => (c.width = [9, 42, 32, 20, 12, 70][i]));
    corpo(ws, 5, [1, 5]);
    ws.views = [{ state: "frozen", ySplit: 4 }];
  } else {
    const escolhida = sp.get("expo") ? expos.find((e) => e.id === sp.get("expo")) : null;
    const mostrar = escolhida ? [escolhida] : expos;
    if (escolhida) base = `${cicloNome} ${escolhida.nome}`;

    if (!escolhida) {
      const ws = wb.addWorksheet(nomeAba("Resumo", usados));
      titulo(ws, 8, "Resumo por exposição", `${cicloNome} · gerado em ${gerado}`);
      ws.getRow(4).values = ["Exposição", "Período", "Responsável", "Participantes", "Presentes", "Avaliaram as exposições", "Votaram nos municípios", "Presentes que não avaliaram"];
      cabecalho(ws, 4);
      for (const e of expos) {
        const l = linhas.filter((x) => x.exposicao_id === e.id);
        ws.addRow([
          e.nome,
          e.data ? `${e.data}${e.data_fim && e.data_fim !== e.data ? ` a ${e.data_fim}` : ""}` : "",
          e.responsavel ?? "",
          l.length,
          l.filter((x) => x.presente).length,
          l.filter((x) => x.avaliou).length,
          l.filter((x) => x.votou).length,
          l.filter((x) => x.presente && !x.avaliou).length,
        ]);
      }
      ws.columns.forEach((c, i) => (c.width = [34, 24, 28, 14, 12, 18, 18, 18][i]));
      corpo(ws, 5, [4, 5, 6, 7, 8]);
      ws.views = [{ state: "frozen", ySplit: 4 }];
    }

    for (const e of mostrar) {
      const lista = linhas.filter((l) => l.exposicao_id === e.id);
      const presentes = lista.filter((l) => l.presente).length;
      const avaliaram = lista.filter((l) => l.avaliou).length;
      const votaram = lista.filter((l) => l.votou).length;
      const ws = wb.addWorksheet(nomeAba(e.nome, usados));
      const periodo = e.data ? `${e.data}${e.data_fim && e.data_fim !== e.data ? ` a ${e.data_fim}` : ""}` : "";
      titulo(ws, 8, e.nome, [cicloNome, periodo, e.responsavel ? `Responsável: ${e.responsavel}` : "", `gerado em ${gerado}`].filter(Boolean).join(" · "));
      ws.mergeCells(3, 1, 3, 8);
      const resumo = ws.getCell(3, 1);
      resumo.value = `${lista.length} participantes · ${presentes} presentes (${pct(presentes, lista.length)}) · ${avaliaram} avaliaram as exposições (${pct(avaliaram, lista.length)}) · ${votaram} votaram nos municípios (${pct(votaram, lista.length)})`;
      resumo.font = { name: "Arial", size: 10, bold: true };
      ws.getRow(5).values = ["ID", "Expositor", "Empresa", "Município", "Presente", "Hora da presença", "Representante", "Avaliou exposições", "Votou nos municípios"];
      cabecalho(ws, 5);
      for (const l of lista) {
        ws.addRow([l.codigo, l.nome, l.empresa ?? "", l.municipio, sim(l.presente), l.presente ? l.hora ?? "" : "", l.representante_nome ?? "", sim(l.avaliou), sim(l.votou)]);
      }
      ws.columns.forEach((c, i) => (c.width = [9, 40, 30, 20, 11, 16, 28, 14, 14][i]));
      corpo(ws, 6, [1, 5, 6, 8, 9]);
      ws.views = [{ state: "frozen", ySplit: 5 }];
      ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: 9 } };
    }
    if (mostrar.length === 0) wb.addWorksheet("Sem exposições").addRow(["Nenhuma exposição neste ano."]);
  }

  const arquivo = await wb.xlsx.writeBuffer();
  const nome = `relatorio-${normalizar(base).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.xlsx`;
  return new Response(arquivo as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "no-store",
    },
  });
}
