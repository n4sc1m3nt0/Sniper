// Onboarding da CLI (R126, D121, D122): os passos «Conta · Turmas · Ensaio · [Automação] · Pronto» e a
// regra de quando aparecem. Funções puras: só recebem booleanos e contagens, nunca valores do
// `.env`, e não acrescentam nenhuma ação nova no site real.
import { credenciaisCompletas } from './credenciais.js';

const NOMES = ['Conta', 'Turmas', 'Ensaio', 'Pronto'];
/** R157: com a automação disponível (só no macOS) entra antes de «Pronto»; fora dela a barra tem os quatro passos de sempre. */
const NOMES_COM_AUTOMACAO = ['Conta', 'Turmas', 'Ensaio', 'Automação', 'Pronto'];
/** C5.5g-2a (AC-U2, D375, D316): com o iA disponível o Enter final abre o iA, que trata das turmas, do ensaio e da automação; a barra só promete o que acontece. */
const NOMES_COM_IA = ['Conta', 'iA', 'Pronto'];

/**
 * «Conta» fica feita com as credenciais completas e «Turmas» sem grupos por escolher na proposta.
 * A CLI não guarda se o ensaio já correu, por isso «Ensaio» e «Pronto» nunca contam como feitos
 * aqui: o ensaio é um gesto do dono, não um estado que a CLI possa afirmar (regra «uncertain is not failed»);
 * a «Automação» também não: o onboarding não lê o computador.
 * C5.5g-2a: com `comIA` os passos são «Conta · iA · Pronto» (a automação e as turmas são do iA); só a conta se sabe feita, como o resto.
 * @param {{ credenciais: { utilizador: boolean, palavraPasse: boolean }, turmasPorEscolher: number, comAutomacao?: boolean, comIA?: boolean }} pedido
 */
export function passosDoOnboarding({ credenciais, turmasPorEscolher, comAutomacao = false, comIA = false }) {
    const conta = credenciaisCompletas(credenciais);
    const nomes = comIA ? NOMES_COM_IA : comAutomacao ? NOMES_COM_AUTOMACAO : NOMES;
    const feitos = comIA ? [conta] : [conta, conta && turmasPorEscolher === 0];
    const passos = nomes.map((nome, i) => ({ nome, feito: feitos[i] ?? false }));
    const primeiro = passos.findIndex(p => !p.feito);
    return { passos, atual: primeiro === -1 ? passos.length : primeiro + 1, comIA };
}

/** C5.5g-2a: o título da secção dos passos; «PASSO n DE m» só no caminho manual, onde os m passos são os que se percorrem um a um. */
export function tituloDosPassos({ passos, atual, comIA = false }) {
    return comIA ? 'Os teus passos' : `Passo ${Math.min(atual, passos.length)} de ${passos.length}`;
}

/** D121: primeiro arranque = sem `.env` completo ou com turmas ainda por escolher. */
export function precisaDeBoasVindas({ credenciais, turmasPorEscolher }) {
    return !credenciaisCompletas(credenciais) || turmasPorEscolher > 0;
}

/**
 * R328 (U14b-2, D307): o que o cartão «POR CONFIGURAR» do Estado lista e onde se resolve. Só «sim ou não» e contagens, como o resto deste ficheiro;
 * o ensaio não entra (a CLI não sabe se já correu). Nada aqui é obrigatório: o Estado funciona em demonstração sem isto.
 * R476 (D399, decisão 23): com o iA (`comIA`) as turmas escolhem-se na tecla `i`; sem ele, na linha Turmas das Configurações (`c`).
 * @param {{ credenciais: { utilizador: boolean, palavraPasse: boolean }, turmasPorEscolher: number, comIA?: boolean }} pedido
 * @returns {{ nome: string, detalhe: string }[]}
 */
export function porConfigurar({ credenciais, turmasPorEscolher, comIA = false }) {
    return [
        ...(credenciaisCompletas(credenciais) ? [] : [{ nome: 'Conta', detalhe: 'carrega em c' }]),
        ...(turmasPorEscolher > 0 ? [{ nome: 'Turmas', detalhe: comIA ? 'carrega em i' : 'c › Turmas' }] : [])
    ];
}

/**
 * C5.5g-1 (AC-U10): a linha das Configurações onde o cursor abre quando o Enter do estado «SEM DADOS» leva aos passos por fazer: a das credenciais
 * se faltam, a das turmas se há grupos por escolher, senão a primeira. Os índices seguem `LINHAS_DAS_CONFIGURACOES` (credenciais 0 ... turmas 3).
 * @param {{ credenciais: { utilizador: boolean, palavraPasse: boolean } | null, turmasPorEscolher: number }} pedido
 */
export function linhaDoPrimeiroPasso({ credenciais, turmasPorEscolher }) {
    if (credenciais && !credenciaisCompletas(credenciais)) return 0;
    return credenciais && turmasPorEscolher > 0 ? 3 : 0;
}
