/** Espécies de animais do credenciamento dos expositores. */
export const ESPECIES = [
  { id: "BOVINO", rotulo: "Bovino" },
  { id: "OVINO", rotulo: "Ovino" },
  { id: "CAPRINO", rotulo: "Caprino" },
  { id: "EQUINO", rotulo: "Equino" },
] as const;

export type Especie = (typeof ESPECIES)[number]["id"];

export const rotuloEspecie = (id: string) => ESPECIES.find((e) => e.id === id)?.rotulo ?? id;

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

/** Dados do cadastro fixo do expositor (valem para todos os anos). */
export type CadastroExpositor = {
  nome: string;
  documento: string;
  email: string;
  telefone: string;
  endereco: string;
  cep: string;
  cidade: string;
  estado: string;
  fazenda: string;
  rebanho: string;
};

export type LinhaAnimal = { especie: string; raca: string; exposicao_id: string };

export type ExposicaoOpcao = { id: string; nome: string };
export type RacaOpcao = { especie: string; nome: string };

export const emojiEspecie = (id: string) => ({ BOVINO: "🐂", OVINO: "🐑", CAPRINO: "🐐", EQUINO: "🐴" } as Record<string, string>)[id] ?? "🐾";

/** O que o expositor enviou, para ele conferir (sem mostrar dados bancários). */
export type ResumoCred = {
  protocolo: string;
  ano: number;
  nome: string;
  cpfFinal: string;
  banco: boolean;
  pix: boolean;
  enviadoEm: string;
  animais: { especie: string; raca: string; exposicao_id: string | null; exposicao: string | null }[];
};

/** Nome com só as iniciais maiúsculas ("NATHAN IAN DE PAULA" vira "Nathan Ian de Paula"). */
export function nomeProprio(nome: string): string {
  const miudas = new Set(["de", "da", "do", "das", "dos", "e"]);
  return nome.trim().toLocaleLowerCase("pt-BR").split(/\s+/).filter(Boolean)
    .map((p, i) => (i > 0 && miudas.has(p) ? p : p.replace(/(^|['-])(\p{L})/gu, (_m, ini: string, l: string) => ini + l.toLocaleUpperCase("pt-BR"))))
    .join(" ");
}
