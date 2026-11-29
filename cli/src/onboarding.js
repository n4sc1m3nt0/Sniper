// Onboarding da CLI (R126, D121, D122): os quatro passos «Conta · Turmas · Ensaio · Pronto» e a
// regra de quando aparecem. Funções puras: só recebem booleanos e contagens, nunca valores do
// `.env`, e não acrescentam nenhuma ação nova no site real.
import { credenciaisCompletas } from './credenciais.js';

const NOMES = ['Conta', 'Turmas', 'Ensaio', 'Pronto'];

/**
 * «Conta» fica feita com as credenciais completas e «Turmas» sem grupos por escolher na proposta.
 * A CLI não guarda se o ensaio já correu, por isso «Ensaio» e «Pronto» nunca contam como feitos
 * aqui: o ensaio é um gesto do dono, não um estado que a CLI possa afirmar (regra «uncertain is not failed»).
 * @param {{ credenciais: { utilizador: boolean, palavraPasse: boolean }, turmasPorEscolher: number }} pedido
 */
export function passosDoOnboarding({ credenciais, turmasPorEscolher }) {
    const conta = credenciaisCompletas(credenciais);
    const feitos = [conta, conta && turmasPorEscolher === 0, false, false];
    const passos = NOMES.map((nome, i) => ({ nome, feito: feitos[i] }));
    const primeiro = passos.findIndex(p => !p.feito);
    return { passos, atual: primeiro === -1 ? passos.length : primeiro + 1 };
}

/** D121: primeiro arranque = sem `.env` completo ou com turmas ainda por escolher. */
export function precisaDeBoasVindas({ credenciais, turmasPorEscolher }) {
    return !credenciaisCompletas(credenciais) || turmasPorEscolher > 0;
}
