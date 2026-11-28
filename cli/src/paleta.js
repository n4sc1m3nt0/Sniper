// Paleta de comandos da tecla «:» (D95, D103 a D105). Só lista, pesquisa e mostra o comando
// equivalente: nunca o executa (D103). A lista é fixa no código (D104): nenhum comando que
// grava inscrições, apaga, captura ou abre o site real; um teste obriga a classificar cada script novo.
import { createElement as h } from 'react';
import { Text } from 'ink';
import { TEMA, SIMBOLOS } from './tema.js';
import { Painel } from './componentes.js';

const comando = (nome, descricao) => Object.freeze({ nome, comando: `npm run ${nome}`, descricao });

/** Comandos que a paleta mostra: não abrem o site real e não gravam inscrições. */
export const COMANDOS = Object.freeze([
    comando('estado', 'Estado de cada UC, lido do ficheiro de estado'),
    comando('relatorio', 'Relatório em Markdown de uma corrida (escreve em outputs/)'),
    comando('diagnostico', 'Pacote de diagnóstico para enviar, sem segredos (escreve em outputs/)'),
    comando('diagnostico-host', 'Verifica o computador: corrente, rede, disco (escreve em outputs/)'),
    comando('ics', 'Calendário .ics das aulas escolhidas (escreve em outputs/)')
]);

/** Scripts do package.json que ficam de fora de propósito (gravam, apagam, abrem o site real ou são do desenvolvimento). */
export const EXCLUIDOS = Object.freeze([
    'inscrever-agora', 'agendar', 'limpar', 'login-manual', 'capturar', 'ensaio', 'ensaio-caos', 'preflight',
    'verificar', 'deriva', 'listar', 'exportar', 'vigia', 'configurar', 'otimizar', 'anonimizar',
    'test', 'cli:test', 'cli', 'check', 'typecheck', 'mock'
]);

/** Minúsculas e sem acentos, para a pesquisa (D105). */
export function normalizarPesquisa(texto) {
    return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function filtrarComandos(texto) {
    const procura = normalizarPesquisa(texto).trim();
    if (!procura) return [...COMANDOS];
    return COMANDOS.filter(c => normalizarPesquisa(`${c.nome} ${c.descricao}`).includes(procura));
}

/** Mantém o índice dentro da lista filtrada. */
export function indiceValido(indice, total) {
    return total ? Math.min(Math.max(indice, 0), total - 1) : 0;
}

/** @param {{ texto: string, indice: number, mostrado: string | null, maxItens: number }} props */
export function PainelPaleta({ texto, indice, mostrado, maxItens }) {
    const achados = filtrarComandos(texto);
    const atual = indiceValido(indice, achados.length);
    const lugares = Math.max(1, maxItens - 3); // a pesquisa, a dica e a linha do comando escolhido
    const inicio = Math.min(Math.max(0, atual - lugares + 1), Math.max(0, achados.length - lugares));
    const visiveis = achados.slice(inicio, inicio + lugares);
    return h(Painel, { titulo: 'Comandos', ativo: true },
        h(Text, { color: TEMA.texto, wrap: 'truncate-end' }, `: ${texto}▏`),
        achados.length
            ? visiveis.map((c, i) => h(Text, { key: c.nome, color: TEMA.texto, wrap: 'truncate-end' },
                h(Text, { color: TEMA.identidade }, inicio + i === atual ? SIMBOLOS.cursor : ' '), ` ${c.comando}`,
                h(Text, { color: TEMA.atenuado }, `  ${c.descricao}`)))
            : h(Text, { color: TEMA.aviso }, 'Nenhum comando com esse texto.'),
        h(Text, { color: mostrado ? TEMA.info : TEMA.atenuado, wrap: 'truncate-end' },
            mostrado ? `Corre noutro terminal: ${mostrado}` : '↑↓ escolhe · Enter mostra o comando · Esc fecha'));
}
