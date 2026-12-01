// Catálogo da galeria `--mockup` (R143, D153): os 20 ecrãs da 2.ª versão do mockup (docs/mockup/ASPETO-DA-CLI-v2.html),
// pela ordem do mockup (primeiro os quatro passos do arranque). Cada um diz se já está desenhado em Ink e, se não,
// de que decisões depende. Os desenhados usam os componentes reais com dados fixos: nada daqui é estado real (princípio 4).
import { createElement as h } from 'react';
import { EcraEstado } from './ecra-estado.js';
import { EcraEnsaio } from './ecra-ensaio.js';
import { bloqueioDoEnsaio } from './app-estado.js';

const NOTA_DE_ESTADO_INICIAL = 'O ecrã real já bate com o mockup; falta a galeria chegar a este estado (o componente ainda não aceita um estado inicial).';
const D132_A_D136 = ['D132', 'D133', 'D134', 'D135', 'D136'];

const ecra = (id, titulo, resumo, extra = {}) => ({ id, titulo, resumo, tema: 'escuro', modo: 'simulacao', depende: [], situacao: 'por-desenhar', ...extra });

const ESTADO_VAZIO = Object.freeze({ erro: null, registo: [], resumo: { total: 0, confirmadas: 0, itens: [], incertas: [], atualizadoEm: null } });

/** @type {ReadonlyArray<{ id: string, titulo: string, resumo: string, tema: string, modo: string, depende: string[], situacao: string, nota?: string, desenhar?: (tamanho: any) => any }>} */
export const ECRAS = Object.freeze([
    ecra('1', 'Primeiro arranque, passo 1', 'boas-vindas, passos «Conta · Turmas · Ensaio · Pronto», utilizador e palavra-passe, modo', { depende: ['D141'] }),
    ecra('5', 'Primeiro arranque, passo 2: turmas', 'uma UC de cada vez, ordem de preferência, dia e hora, «Já escolhidas»', { depende: ['D139'] }),
    ecra('6', 'Primeiro arranque, passo 3: ensaio', 'o que o ensaio faz e escreve, pedido do «sim»', {
        situacao: 'desenhado',
        desenhar: ({ colunas, linhas, modo, versao }) => h(EcraEnsaio, { colunas, linhas, modo, versao, semMovimento: true, lancar: () => ({ cancelar() {} }) }) // no mockup o ensaio nunca arranca
    }),
    ecra('7', 'Primeiro arranque, passo 4: pronto', 'resumo dos quatro passos, «Ensaio ✔ 5 de 5»', { depende: ['D137', 'D138'] }),
    ecra('2', 'Estado, tudo feito (escuro)', '«5 de 5 simuladas · nada gravado», verificações 6/6, agora, controlo, registo, consola', { depende: D132_A_D136 }),
    ecra('2b', 'Estado, tudo feito, gravação real', 'o mesmo «tudo feito», com as confirmadas', { depende: D132_A_D136, modo: 'gravacao' }),
    ecra('3', 'Estado, uma incerta, gravação real (claro)', 'uma gravação incerta, «a reconciliar com a lista»', { depende: ['D137', 'D140'], tema: 'claro', modo: 'gravacao' }),
    ecra('4', 'Estado, à espera da abertura (escuro)', 'contagem decrescente e pontos T-60, T-10, T-2', { depende: ['D134', 'D136'] }),
    ecra('8', 'Detalhes técnicos (tecla d)', 'fase, categoria, turmas por UC; ficheiros', { depende: ['D141'] }),
    ecra('9', 'Ensaio a correr (tecla e)', 'progresso por UC, painel «Segurança», registo do ensaio', { depende: ['D136'] }),
    ecra('10', 'Resumo do ensaio, com uma falha', 'totais, motivo da falha, «Ficou tudo como estava», «Escrito nesta pasta»', { depende: ['D136'] }),
    ecra('11', 'Porquê isto? (tecla ?)', 'ajuda com símbolos, modo, barra de cima, incerta', { depende: ['D137'] }),
    ecra('12', 'Consola inteira (tecla l)', 'registo cru, só leitura, com máscara', { depende: ['D136'] }),
    ecra('13', 'Paleta de comandos (tecla :)', 'pesquisa e comando equivalente', { depende: ['D141'] }),
    ecra('14', 'O bot parou (vermelho)', 'porquê, o que fazer, UCs «não vai inscrever»', { depende: ['D135', 'D141'] }),
    ecra('15', 'O ensaio falhou (login)', 'erro e registo do ensaio', { nota: NOTA_DE_ESTADO_INICIAL }),
    ecra('16', 'Credenciais já preenchidas', 'Enter substitui, Esc mantém', { nota: NOTA_DE_ESTADO_INICIAL }),
    ecra('17', 'Escolher turmas, fim', 'ordem escolhida, `g` grava em `config.proposto.json`', { nota: NOTA_DE_ESTADO_INICIAL }),
    ecra('18', 'Ensaio bloqueado', 'grupos por escolher', {
        situacao: 'desenhado',
        desenhar: ({ colunas, linhas, modo, versao }) => h(EcraEnsaio, { colunas, linhas, modo, versao, bloqueio: bloqueioDoEnsaio(() => ({ grupos: [{}, {}] })), lancar: () => ({ cancelar() {} }) })
    }),
    ecra('19', 'Estado, ainda sem progresso', 'estado vazio', {
        situacao: 'desenhado',
        desenhar: ({ colunas, linhas, modo, versao }) => h(EcraEstado, { colunas, linhas, modo, versao, dados: ESTADO_VAZIO })
    })
]);

export const ECRAS_DESENHADOS = Object.freeze(ECRAS.filter(e => e.situacao === 'desenhado'));

/** A fatia de `total` linhas que cabe em `maximo`, com o selecionado sempre dentro. */
export function janela(total, selecionado, maximo) {
    if (total <= maximo) return { inicio: 0, fim: total };
    const inicio = Math.min(Math.max(0, selecionado - Math.floor(maximo / 2)), total - maximo);
    return { inicio, fim: inicio + maximo };
}
