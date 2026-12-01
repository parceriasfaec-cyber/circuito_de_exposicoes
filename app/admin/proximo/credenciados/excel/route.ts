import ExcelJS from "exceljs";
import { anoCredenciamento, formatarCpf, formatarTelefone } from "@/lib/credenciamento";
import { sql } from "@/lib/db";
import { ehAdmin } from "@/lib/sessao";

export const dynamic = "force-dynamic";

type Linha = {
  municipio: string;
  instituicao: string;
  responsavel: string;
  funcao: string | null;
  cpf: string | null;
  telefone: string | null;
  email: string;
  periodo1_inicio: Date;
  periodo1_fim: Date;
  periodo2_inicio: Date;
  periodo2_fim: Date;
  criado_em: Date;
  apresentou: boolean;
};

/** Baixa em Excel todos os municípios credenciados do ano, em ordem alfabética. */
export async function GET() {
  if (!(await ehAdmin())) return new Response("Acesso restrito ao organizador.", { status: 401 });
  const ano = await anoCredenciamento();

  const linhas = await sql()<Linha[]>`
    select m.nome municipio, c.instituicao, c.responsavel, c.funcao, c.cpf, c.telefone, c.email,
           c.periodo1_inicio, c.periodo1_fim, c.periodo2_inicio, c.periodo2_fim, c.criado_em, c.apresentou
    from credenciamentos c join municipios m on m.codigo = c.municipio_codigo
    where c.ano = ${ano}
    order by m.nome`;

  const wb = new ExcelJS.Workbook();
  wb.creator = "Circuito Cearense de Exposição";
  const ws = wb.addWorksheet(`Credenciados ${ano}`);
  ws.addRow([
    "Município", "Instituição", "Responsável", "Cargo", "CPF", "Telefone", "E-mail",
    "Período 01 - início", "Período 01 - fim", "Período 02 - início", "Período 02 - fim", "Enviado em", "Apresentou",
  ]);
  for (const l of linhas) {
    ws.addRow([
      l.municipio, l.instituicao, l.responsavel, l.funcao ?? "", formatarCpf(l.cpf) ?? "",
      l.telefone ? formatarTelefone(l.telefone) : "", l.email,
      l.periodo1_inicio, l.periodo1_fim, l.periodo2_inicio, l.periodo2_fim,
      l.criado_em.toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" }),
      l.apresentou ? "Sim" : "Não",
    ]);
  }

  [26, 38, 34, 24, 16, 17, 34, 19, 17, 19, 17, 20, 13].forEach((largura, i) => (ws.getColumn(i + 1).width = largura));
  ws.eachRow((row, n) => {
    row.eachCell({ includeEmpty: true }, (c, coluna) => {
      if (n === 1) {
        c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D5E2C" } };
        c.alignment = { horizontal: "center", vertical: "middle" };
        return;
      }
      c.font = { name: "Arial", size: 10 };
      c.alignment = { vertical: "middle", wrapText: true };
      c.border = { bottom: { style: "thin", color: { argb: "FFD5E3CC" } } };
      if (n % 2 === 0) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF6E8" } };
      if (coluna >= 8 && coluna <= 11) c.numFmt = "dd/mm/yyyy";
    });
  });
  ws.getRow(1).height = 22;
  ws.views = [{ state: "frozen", ySplit: 1, xSplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };

  const arquivo = await wb.xlsx.writeBuffer();
  return new Response(arquivo as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="municipios-credenciados-${ano}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
