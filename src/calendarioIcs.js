'use strict';
/**
 * P2c-2b-2 (D287): o `.ics` pessoal do utilizador (a agenda dele) vive em `calendarios/`, a pasta que a `chicla.policy.json` e o `.gitignore` cobrem.
 * `preferenciasHorario.calendarioIcs` é só o NOME de um ficheiro dessa pasta, nunca um caminho: assim nada se lê fora da pasta coberta. Lê um ficheiro
 * normal (nunca uma ligação simbólica, que podia apontar para fora) de tamanho limitado. Falha fechado: devolve a razão, nunca texto parcial.
 */
const fs = require('node:fs');
const path = require('node:path');

const PASTA_DOS_CALENDARIOS = 'calendarios';
const MAXIMO_DO_CALENDARIO = 1024 * 1024; // 1 MiB: uma agenda de semestre cabe folgada; acima disto não é uma agenda
const NOME = /^[A-Za-z0-9](?:[A-Za-z0-9 _-]|\.(?!\.))*\.ics$/i;

/**
 * Os erros de `preferenciasHorario.calendarioIcs`; lista vazia se estiver certa, vazia ou ausente.
 * @param {unknown} valor
 * @returns {string[]}
 */
function validarCalendarioIcs(valor) {
    if (valor === undefined || valor === '') return [];
    if (typeof valor !== 'string' || valor.length > 100 || !NOME.test(valor)) {
        return ['preferenciasHorario.calendarioIcs tem de ser só o nome de um ficheiro .ics da pasta calendarios/ (letras, números, espaços, «-», «_» e «.»; sem pastas nem «..»).'];
    }
    return [];
}

/**
 * @param {string} nome o valor de `calendarioIcs`
 * @param {string} [raiz] a raiz do projeto (onde está `calendarios/`)
 * @returns {{ estado: 'ok', texto: string } | { estado: 'recusado', motivo: string }}
 */
function lerCalendario(nome, raiz = '.') {
    const erros = validarCalendarioIcs(nome);
    if (erros.length > 0) return { estado: 'recusado', motivo: erros[0] };
    const rotulo = `${PASTA_DOS_CALENDARIOS}/${nome}`;
    const ficheiro = path.join(raiz, PASTA_DOS_CALENDARIOS, nome);
    let info;
    try { info = fs.lstatSync(ficheiro); } catch (_) { return { estado: 'recusado', motivo: `o ficheiro ${rotulo} não existe` }; }
    if (info.isSymbolicLink()) return { estado: 'recusado', motivo: `${rotulo} é uma ligação simbólica; põe aí o ficheiro em si` };
    if (!info.isFile()) return { estado: 'recusado', motivo: `${rotulo} não é um ficheiro normal` };
    if (info.size > MAXIMO_DO_CALENDARIO) return { estado: 'recusado', motivo: `${rotulo} é grande demais (mais de ${MAXIMO_DO_CALENDARIO / 1024 / 1024} MiB)` };
    try { return { estado: 'ok', texto: fs.readFileSync(ficheiro, 'utf8') }; } catch (_) { return { estado: 'recusado', motivo: `não consegui ler ${rotulo}` }; }
}

/**
 * D291: os avisos do leitor de `.ics` (eventos que não contaram como hora ocupada) como linhas de texto para o terminal e para a CLI: uma por aviso,
 * «AVISO: calendário «nome»: …». O nome vem do ficheiro do utilizador: achata-se o espaço (uma quebra de linha partia a linha) e corta-se a 200.
 * @param {string[] | undefined} avisos
 * @returns {string[]}
 */
function linhasDeAvisosIcs(avisos) {
    return (avisos ?? []).map(a => `AVISO: calendário ${String(a).replace(/\s+/g, ' ').trim()}`.slice(0, 200));
}

module.exports = { linhasDeAvisosIcs, validarCalendarioIcs, lerCalendario, MAXIMO_DO_CALENDARIO, PASTA_DOS_CALENDARIOS };
