// Ecrã de boas-vindas do onboarding (R126, D121, D122): «Passo n de 4» (ou 5, com a automação, R157) e uma linha por passo.
// Só mostra; não escreve nada. Enter começa, s salta (as teclas são de `app-estado.js`).
import { createElement as h } from 'react';
import { Text } from 'ink';
import { TEMA, SIMBOLOS } from './tema.js';
import { Ecra } from './ecra.js';
import { Painel } from './componentes.js';
import { passosDoOnboarding } from './onboarding.js';

const DESCRICAO = {
    Conta: 'Credenciais do InforEstudante, guardadas só no .env desta pasta.',
    Turmas: 'Escolher as turmas de cada grupo da proposta.',
    Ensaio: 'Um ensaio contra o mock, sem gravar nada no site real.',
    Automação: 'Agendador sozinho e despertar do Mac (só macOS).',
    Pronto: 'Voltas a este ecrã de estado quando quiseres.'
};

/** @param {{ colunas: number, linhas: number, modo: string, versao: string, credenciais: { utilizador: boolean, palavraPasse: boolean }, turmasPorEscolher: number, comAutomacao?: boolean }} props */
export function EcraBoasVindas({ colunas, linhas, modo, versao, credenciais, turmasPorEscolher, comAutomacao = false }) {
    const { passos, atual } = passosDoOnboarding({ credenciais, turmasPorEscolher, comAutomacao });
    return h(Ecra, { colunas, linhas, modo, nome: 'Sniper', versao, contexto: 'Boas-vindas', teclas: 'Enter começa · s salta · q sai' },
        h(Painel, { titulo: `Passo ${Math.min(atual, passos.length)} de ${passos.length}`, ativo: true },
            ...passos.map((p, i) => h(Text, { key: p.nome, color: TEMA.texto, wrap: 'truncate-end' },
                h(Text, { color: p.feito ? TEMA.sucesso : i + 1 === atual ? TEMA.identidade : TEMA.atenuado }, p.feito ? SIMBOLOS.feito : i + 1 === atual ? '▸' : '·'),
                ` ${p.nome}`, h(Text, { color: TEMA.atenuado }, ` · ${DESCRICAO[p.nome]}`))),
            h(Text, { color: TEMA.atenuado, wrap: 'wrap' }, 'Nada disto grava no site real. Podes saltar e voltar com --arranque.')));
}
