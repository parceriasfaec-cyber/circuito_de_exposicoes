import { cnpjValido, cpfValido, soDigitos } from "@/lib/texto";

export const TIPOS_PIX = [
  { id: "CPF", rotulo: "CPF" },
  { id: "CNPJ", rotulo: "CNPJ" },
  { id: "CELULAR", rotulo: "Celular" },
  { id: "EMAIL", rotulo: "E-mail" },
  { id: "ALEATORIA", rotulo: "Chave aleatória" },
] as const;

export type DadosBancarios = {
  banco: string | null;
  agencia: string | null;
  conta: string | null;
  pix_tipo: string | null;
  pix_chave: string | null;
  /** Conta de terceiro: nome completo do titular e grau de parentesco (vazios = conta do próprio expositor). */
  conta_terceiro_nome: string | null;
  conta_terceiro_parentesco: string | null;
};

const limpo = (s: string) => s.trim().replace(/\s+/g, " ");

/**
 * Confere banco, agência, conta e PIX. Com `obrigatorio` (página do expositor), banco + agência + conta são exigidos e o PIX é opcional.
 * Com `obrigatorio` falso (cadastro do organizador), vale o PIX completo OU a conta completa, ou tudo em branco.
 */
export function lerDadosBancarios(get: (campo: string) => string, obrigatorio: boolean): { erro: string } | { dados: DadosBancarios } {
  const banco = limpo(get("banco")).slice(0, 60);
  const agencia = get("agencia").toUpperCase().replace(/[^0-9X-]/g, "");
  const conta = get("conta").toUpperCase().replace(/[^0-9X-]/g, "");
  const pixTipo = get("pix_tipo");
  let pixChave = limpo(get("pix_chave"));
  // "Não possui" chave PIX: ignora qualquer chave digitada.
  const semPix = pixTipo === "NENHUMA";
  if (semPix) pixChave = "";
  const terceiro = get("conta_de") === "TERCEIRO";
  const terceiroNome = limpo(get("terceiro_nome")).slice(0, 100);
  const terceiroParentesco = limpo(get("terceiro_parentesco")).slice(0, 40);

  const temConta = !!(banco || agencia || conta);
  const temPix = !!pixChave;
  if (!temConta && !temPix) {
    return obrigatorio
      ? { erro: "Preencha banco, agência e conta." }
      : { dados: { banco: null, agencia: null, conta: null, pix_tipo: null, pix_chave: null, conta_terceiro_nome: null, conta_terceiro_parentesco: null } };
  }

  if (obrigatorio && !temConta) return { erro: "Preencha banco, agência e conta." };
  if (temConta) {
    if (!banco || !agencia || !conta) return { erro: "Para a conta bancária, preencha banco, agência e conta." };
    if (soDigitos(agencia).length < 3 || soDigitos(agencia).length > 6) return { erro: "Agência inválida. Confira os números." };
    if (soDigitos(conta).length < 3 || soDigitos(conta).length > 14) return { erro: "Conta inválida. Digite o número com o dígito." };
    if (terceiro) {
      if (terceiroNome.split(" ").filter((x) => x.length > 1).length < 2) return { erro: "A conta é de terceiro: digite o nome completo do titular da conta." };
      if (terceiroParentesco.length < 3) return { erro: "A conta é de terceiro: informe o grau de parentesco com o titular." };
    }
  }

  if (obrigatorio && !semPix) {
    if (!TIPOS_PIX.some((t) => t.id === pixTipo)) return { erro: "Escolha o tipo da chave PIX ou marque \"Não possui\"." };
    if (!temPix) return { erro: "Digite a chave PIX ou escolha \"Não possui\"." };
  }

  let tipo: string | null = null;
  if (temPix) {
    if (!TIPOS_PIX.some((t) => t.id === pixTipo)) return { erro: "Escolha o tipo da chave PIX." };
    tipo = pixTipo;
    if (pixTipo === "CPF") {
      pixChave = soDigitos(pixChave);
      if (!cpfValido(pixChave)) return { erro: "A chave PIX (CPF) é inválida." };
    } else if (pixTipo === "CNPJ") {
      pixChave = soDigitos(pixChave);
      if (!cnpjValido(pixChave)) return { erro: "A chave PIX (CNPJ) é inválida." };
    } else if (pixTipo === "CELULAR") {
      pixChave = soDigitos(pixChave);
      if (pixChave.length < 10 || pixChave.length > 11) return { erro: "A chave PIX (celular) é inválida. Digite o DDD e o número." };
    } else if (pixTipo === "EMAIL") {
      pixChave = pixChave.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pixChave)) return { erro: "A chave PIX (e-mail) é inválida." };
    } else {
      pixChave = pixChave.toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(pixChave)) return { erro: "A chave aleatória do PIX é inválida. Copie e cole do aplicativo do banco." };
    }
  }

  return { dados: { banco: temConta ? banco : null, agencia: temConta ? agencia : null, conta: temConta ? conta : null, pix_tipo: tipo, pix_chave: temPix ? pixChave : null, conta_terceiro_nome: temConta && terceiro ? terceiroNome : null, conta_terceiro_parentesco: temConta && terceiro ? terceiroParentesco : null } };
}
