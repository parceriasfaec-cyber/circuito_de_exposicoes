import ExcelJS from "exceljs";
import { anoCredenciamento } from "@/lib/credenciamento";
import { nomeProprio, rotuloEspecie } from "@/lib/credExpositores";
import { TIPOS_PIX } from "@/lib/dadosBancarios";
import { sql } from "@/lib/db";
import { ehAdmin, ehCoordenador } from "@/lib/sessao";
import { normalizar } from "@/lib/texto";

export const dynamic = "force-dynamic";

type Cad = {
  id: string; nome: string; tipo_documento: string; documento: string; email: string; telefone: string; endereco: string; cep: string;
  cidade: string; estado: string; fazenda: string | null; rebanho: string | null; banco: string | null; agencia: string | null; conta: string | null;
  pix_tipo: string | null; pix_chave: string | null; terceiro_nome: string | null; terceiro_parentesco: string | null; enviado_em: string;
};
type Animal = { cred: string; especie: string; raca: string; exposicao: string | null };

const cpfFmt = (d: string) => (d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : d);
const foneFmt = (t: string) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t.length === 10 ? `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}` : t);
const cepFmt = (c: string) => (c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);

function estilizar(ws: ExcelJS.Worksheet, larguras: number[]) {
  ws.columns.forEach((c, i) => (c.width = larguras[i]));
  const cab = ws.getRow(1);
  cab.height = 22;
  cab.eachCell((c) => {
    c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D5E2C" } };
    c.alignment = { horizontal: "center", vertical: "middle" };
  });
  ws.eachRow((row, n) => {
    if (n === 1) return;
    row.eachCell({ includeEmpty: true }, (c) => {
      c.font = { name: "Arial", size: 10 };
      c.alignment = { vertical: "middle", wrapText: true };
      c.border = { bottom: { style: "thin", color: { argb: "FFD5E3CC" } } };
      if (n % 2 === 0) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF6E8" } };
    });
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
}

/** Baixa os expositores credenciados do ano em Excel (só o administrador, porque leva os dados bancários). */
export async function GET(req: Request) {
  const soVer = await ehCoordenador();
  if (!soVer && !(await ehAdmin())) return new Response("Acesso restrito ao administrador.", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const ano = /^\d{4}$/.test(sp.get("ano") ?? "") ? Number(sp.get("ano")) : await anoCredenciamento();
  const q = normalizar(sp.get("q") ?? "");

  const db = sql();
  const todos = await db<Cad[]>`
    select c.id, x.nome, x.tipo_documento, x.documento, x.email, x.telefone, x.endereco, x.cep, x.cidade, x.estado, x.fazenda, x.rebanho,
           c.banco, c.agencia, c.conta, c.pix_tipo, c.pix_chave, c.conta_terceiro_nome terceiro_nome, c.conta_terceiro_parentesco terceiro_parentesco,
           to_char(c.enviado_em at time zone 'America/Fortaleza', 'DD/MM/YYYY HH24:MI') enviado_em
    from expositores_credenciamento c join expositores_cadastro x on x.id = c.expositor_id
    where c.ano = ${ano} order by x.nome`;
  const cads = q ? todos.filter((l) => normalizar(`${l.nome} ${l.cidade} ${l.fazenda ?? ""}`).includes(q)) : todos;
  const ids = new Set(cads.map((c) => c.id));
  const animais = (await db<Animal[]>`
    select p.credenciamento_id cred, p.especie, p.raca, e.nome exposicao
    from expositores_previsao p join expositores_credenciamento c on c.id = p.credenciamento_id
    left join exposicoes e on e.id = p.exposicao_id
    where c.ano = ${ano} order by p.especie, p.raca`).filter((a) => ids.has(a.cred));

  const wb = new ExcelJS.Workbook();
  wb.creator = "Circuito Cearense de Exposição";

  const aba1 = wb.addWorksheet(soVer ? "Cadastrados" : "Credenciados");
  aba1.addRow(["Expositor", "CPF", "E-mail", "Contato", "Endereço", "CEP", "Cidade", "UF", "Fazenda", "Rebanho", "Espécies e raças",
    "Banco", "Agência", "Conta", "Tipo da chave PIX", "Chave PIX", "Titular da conta (terceiro)", "Parentesco", "Enviado em"]);
  for (const c of cads) {
    const meus = animais.filter((a) => a.cred === c.id);
    const porEsp = new Map<string, string[]>();
    for (const a of meus) porEsp.set(a.especie, [...(porEsp.get(a.especie) ?? []), a.raca]);
    const resumo = [...porEsp.entries()].map(([e, r]) => `${rotuloEspecie(e)}: ${[...new Set(r)].join(", ")}`).join(" · ");
    aba1.addRow([
      nomeProprio(c.nome), cpfFmt(c.documento), c.email, foneFmt(c.telefone), c.endereco, cepFmt(c.cep), c.cidade, c.estado, c.fazenda ?? "", c.rebanho ?? "", resumo,
      c.banco ?? "", c.agencia ?? "", c.conta ?? "", TIPOS_PIX.find((t) => t.id === c.pix_tipo)?.rotulo ?? (c.pix_tipo === "NENHUMA" ? "Não possui" : ""),
      c.pix_chave ?? "", c.terceiro_nome ?? "", c.terceiro_parentesco ?? "", c.enviado_em,
    ]);
  }
  estilizar(aba1, [38, 16, 30, 17, 36, 11, 18, 5, 22, 22, 46, 20, 10, 14, 18, 30, 28, 16, 17]);

  const aba2 = wb.addWorksheet("Animais");
  aba2.addRow(["Expositor", "CPF", "Espécie", "Raça", "Exposição"]);
  const nomes = new Map(cads.map((c) => [c.id, c]));
  for (const a of animais.sort((x, y) => (nomes.get(x.cred)!.nome).localeCompare(nomes.get(y.cred)!.nome, "pt-BR"))) {
    const c = nomes.get(a.cred)!;
    aba2.addRow([nomeProprio(c.nome), cpfFmt(c.documento), rotuloEspecie(a.especie), a.raca, a.exposicao ?? ""]);
  }
  estilizar(aba2, [38, 16, 12, 26, 34]);

  const arquivo = await wb.xlsx.writeBuffer();
  return new Response(arquivo as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${soVer ? "cadastros-expositores" : "expositores-credenciados"}-${ano}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
