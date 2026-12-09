import { redirect } from "next/navigation";
import QRCode from "qrcode";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import AtualizarSozinho from "@/components/AtualizarSozinho";
import { anoCredenciamento } from "@/lib/credenciamento";
import { sql } from "@/lib/db";
import { lerRodada2, resultadoRodada2 } from "@/lib/rodada2";
import { ehAdmin } from "@/lib/sessao";
import { abrirRodada2, apagarRodada2, fecharRodada2 } from "./actions";

export const dynamic = "force-dynamic";

type Linha = { credenciamento_id: string; municipio: string; votos: number; pontos: string; posicao: number };

/** Segunda rodada (desempate): a organização marca os municípios empatados e abre; o resultado aparece ao vivo. */
export default async function Rodada2({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  if (!(await ehAdmin())) redirect("/admin");
  const q = await searchParams;
  const ano = await anoCredenciamento();
  const r = await lerRodada2();

  const primeira = await sql()<Linha[]>`
    select credenciamento_id, municipio, votos::int votos, pontos::text pontos, posicao::int posicao
    from exposicao_cearense.v_ranking_cidades where ano = ${ano} order by posicao, municipio`;
  const marcados = new Set(r ? (await sql()<{ id: string }[]>`select credenciamento_id id from exposicao_cearense.rodada2_municipios`).map((x) => x.id) : []);
  const resultado = r ? await resultadoRodada2() : [];
  const [{ votaram }] = r
    ? await sql()<{ votaram: number }[]>`select count(*)::int votaram from exposicao_cearense.votos_rodada2`
    : [{ votaram: 0 }];
  const [{ podem }] = await sql()<{ podem: number }[]>`select count(distinct produtor_id)::int podem from exposicao_cearense.votos_cidades where ano = ${ano}`;

  const base = process.env.SITE_URL || "https://circuitodeexposicaocearense.faec.org.br/";
  const url = base.replace(/\/+$/, "") + "/segunda-rodada";
  const svg = r?.aberta ? await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;

  return (
    <>
      <CabecalhoAdmin titulo="Segunda rodada (desempate)" subtitulo="Vote de novo só entre os municípios empatados. Só vota quem votou na primeira rodada, 1 voto por ID." />
      {q.ok && <div className="ok">{q.ok === "aberta" ? "Segunda rodada aberta." : q.ok === "fechada" ? "Segunda rodada fechada." : "Segunda rodada apagada."}</div>}
      {q.erro && <div className="erro" role="alert">{q.erro}</div>}

      <section className="bloco">
        <h2 className="bloco-titulo">Situação: {r?.aberta ? "ABERTA" : r ? "Fechada" : "Não iniciada"}</h2>
        <p className="suave">Expositores que podem votar (votaram na primeira rodada): <strong>{podem}</strong>. Já votaram na segunda: <strong>{votaram}</strong>.</p>

        <form action={abrirRodada2}>
          <p style={{ margin: "10px 0 6px" }}><strong>1. Marque os municípios empatados</strong> (mínimo 2) e depois clique em abrir.</p>
          <div className="tabela">
            <table className="tabela-simples">
              <thead><tr><th></th><th>Posição</th><th>Município</th><th>Votos</th><th>Pontos</th></tr></thead>
              <tbody>
                {primeira.map((l) => (
                  <tr key={l.credenciamento_id}>
                    <td><input type="checkbox" name="cidade" value={l.credenciamento_id} defaultChecked={marcados.has(l.credenciamento_id)} aria-label={`Marcar ${l.municipio}`} /></td>
                    <td>{l.posicao}º</td><td>{l.municipio}</td><td>{l.votos}</td><td>{l.pontos}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
            <button className="botao">{r?.aberta ? "Atualizar municípios" : "Abrir segunda rodada"}</button>
          </div>
        </form>

        {r && (
          <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
            {r.aberta && <form action={fecharRodada2}><button className="botao secundario">Fechar segunda rodada</button></form>}
            {!r.aberta && <form action={apagarRodada2}><button className="botao perigo" title="Apaga os votos e os municípios da segunda rodada">Apagar segunda rodada</button></form>}
          </div>
        )}
      </section>

      {svg && (
        <section className="bloco">
          <h2 className="bloco-titulo">2. Mostre este QR Code no telão</h2>
          <div style={{ width: 260, maxWidth: "100%" }} dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="suave">Endereço: {url}</p>
          <p style={{ marginTop: 10 }}><a className="botao secundario pequeno" href="/segunda-rodada/resultado" target="_blank" rel="noreferrer">Abrir resultado no telão</a></p>
        </section>
      )}

      {r && (
        <section className="bloco">
          <h2 className="bloco-titulo">Resultado da segunda rodada <AtualizarSozinho segundos={10} /></h2>
          <div className="tabela">
            <table className="tabela-simples">
              <thead><tr><th>Posição</th><th>Município</th><th>Votos</th><th>Pontos</th></tr></thead>
              <tbody>
                {resultado.map((l) => (<tr key={l.credenciamento_id}><td>{l.posicao}º</td><td>{l.municipio}</td><td>{l.votos}</td><td>{l.pontos}</td></tr>))}
              </tbody>
            </table>
          </div>
          <p style={{ marginBottom: 8 }}><a className="botao secundario pequeno" href="/segunda-rodada/resultado" target="_blank" rel="noreferrer">Abrir resultado no telão</a></p>
          <p className="suave">Em caso de empate de novo, vale a pontuação (peso do voto). Se continuar empatado, a organização decide.</p>
        </section>
      )}
    </>
  );
}
