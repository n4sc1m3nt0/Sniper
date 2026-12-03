// R198, U1 (F1 da auditoria da R188): nenhum ecrã da CLI pode escrever um aviso no `stderr` ao desenhar-se.
// O `patchConsole` do Ink está desligado, por isso um aviso do React (por exemplo «two children with the same key»)
// sai no mesmo terminal e empurra o ecrã, levando-lhe o cabeçalho. Os outros testes só olham para o quadro, nunca para o `stderr`.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { planoDeInstalacao } from '../src/automacao.js';

const { render } = await import('ink-testing-library');
const { AppTatico } = await import('../src/ecra-tatico.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const grupos = [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] }];
const SEM_GRUPOS = { lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 1 }) }; // sem grupos por escolher o ensaio não fica bloqueado e mostra o aviso
const NADA = { existe: false, utilizador: false, palavraPasse: false };
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const COM_TUDO = {
    lerTurmas: () => ({ erro: null, grupos, jaPreenchidas: 0 }),
    gravarTurmas: () => ({ ok: true }),
    lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
    lerAutomacao: () => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: ALVO }),
    executarAutomacao: () => ({ ok: true }),
    escreverCredenciais: () => ({ criado: false }),
    relerCredenciais: () => COMPLETAS,
    semMovimento: true
};

/** Desenha a app, carrega nas teclas e devolve tudo o que saiu para o `stderr` ou para `console.error`/`console.warn`. */
async function avisosApos(teclas, props = {}) {
    const avisos = [];
    const { error, warn } = console;
    const escreverStderr = process.stderr.write;
    console.error = (...a) => { avisos.push(a.map(String).join(' ')); };
    console.warn = (...a) => { avisos.push(a.map(String).join(' ')); };
    process.stderr.write = (parte, ...resto) => { avisos.push(String(parte)); return true; };
    const app = render(h(AppTatico, { ...COM_TUDO, ...props }));
    try {
        for (const t of teclas) { app.stdin.write(t); await esperar(); }
    } finally {
        app.unmount();
        console.error = error; console.warn = warn; process.stderr.write = escreverStderr;
    }
    return avisos;
}

const CAMINHOS = {
    'estado': [[], {}],
    'ajuda': [['?'], {}],
    'detalhes': [['d'], {}],
    'paleta': [[':'], {}],
    'turmas': [['t'], {}],
    'ensaio (bloqueado)': [['e'], {}],
    'ensaio (aviso)': [['e'], SEM_GRUPOS],
    'ensaio (com «si» escrito)': [['e', 's', 'i'], SEM_GRUPOS],
    'ensaio (a correr)': [['e', 's', 'i', 'm', '\r'], SEM_GRUPOS],
    'automação': [['a'], {}],
    'configurações': [['c'], {}],
    'boas-vindas': [[], { arranque: NADA, boasVindas: { turmasPorEscolher: 5 } }],
    'arranque sem credenciais': [['\r'], { arranque: NADA, boasVindas: { turmasPorEscolher: 5 } }],
    'arranque completo': [[], { arranque: COMPLETAS }],
    'credenciais': [['c'], { arranque: NADA }],
    'credenciais (com texto)': [['c', 'u', 'x', '\r', 'p'], { arranque: NADA }]
};

for (const [nome, [teclas, props]] of Object.entries(CAMINHOS)) {
    test(`sem avisos no stderr: ${nome}`, async () => {
        assert.deepEqual(await avisosApos(teclas, props), []);
    });
}
