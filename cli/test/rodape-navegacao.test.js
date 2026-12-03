// R178, fatia N2 (D184, regra 3): o rodapé diz sempre como voltar e como sair, e quando uma tecla não abre diz porquê.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { planoDeInstalacao } from '../src/automacao.js';

const { render } = await import('ink-testing-library');
const { AppTatico, EcraTatico } = await import('../src/ecra-tatico.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ultimaLinha = quadro => semCor(quadro).split('\n').filter(l => l.trim()).at(-1);
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const grupos = [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] }];
const credenciais = { existe: false, utilizador: false, palavraPasse: false };

/** Abre o ecrã com as teclas dadas e devolve o rodapé (a última linha com texto). */
async function rodapeDepoisDe(teclas, props) {
    const a = render(h(AppTatico, props));
    try {
        for (const t of teclas) { a.stdin.write(t); await esperar(); }
        return ultimaLinha(a.lastFrame());
    } finally { a.unmount(); }
}

const COM_TUDO = {
    lerTurmas: () => ({ erro: null, grupos, jaPreenchidas: 0 }),
    lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
    lerAutomacao: () => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: ALVO }),
    executarAutomacao: () => ({ ok: true })
};

// Os ecrãs em que o `q` não sai (escreve no campo) ou não existe: o rodapé tem de dizer `Ctrl+C` e como voltar.
const CASOS = [
    ['o ensaio (aviso)', ['e'], COM_TUDO, /Esc volta/],
    ['as turmas', ['t'], COM_TUDO, /Esc volta/],
    ['a automação', ['a'], COM_TUDO, /Esc volta/],
    ['a paleta', [':'], COM_TUDO, /Esc fecha/],
    ['as credenciais', ['c'], { arranque: credenciais, escreverCredenciais: () => ({ ok: true }) }, /Esc (cancela|mantém)/]
];

for (const [nome, teclas, props, voltar] of CASOS) {
    test(`rodapé: ${nome} diz como voltar e que Ctrl+C sai (D184, regra 3)`, async () => {
        const rodape = await rodapeDepoisDe(teclas, props);
        assert.match(rodape, voltar, 'como voltar');
        assert.match(rodape, /Ctrl\+C sai/, 'como sair');
    });
}

test('o rodapé do estado, perto da hora H, diz porque `e` e `t` não abrem; fora da hora H não diz nada disso (D184, regra 3)', () => {
    for (const e of ESTADOS_TATICOS) {
        for (const [colunas, linhas] of [[140, 30], [100, 30], [80, 24]]) {
            const rodape = ultimaLinha(render(h(EcraTatico, { estado: e, colunas, linhas, vivas: new Set(['?', 'd', ':', 'q', 'e', 't', 'a']) })).lastFrame());
            assert.equal(/só fora da hora H/.test(rodape), Boolean(e.janela), `${e.id} ${colunas}×${linhas}: «${rodape.trim()}»`);
            if (e.janela) assert.match(rodape, /e t só fora da hora H/, `${e.id} ${colunas}×${linhas}: nomeia as duas teclas`);
        }
    }
});

test('rodapé: todos os passos das credenciais (confirmar, utilizador, palavra-passe) dizem como voltar e que Ctrl+C sai (D184, regra 3)', async () => {
    const preenchidas = { existe: true, utilizador: true, palavraPasse: true };
    const passos = [[['c'], /Esc mantém/], [['c', '\r'], /Esc cancela/], [['c', '\r', 'x', '\r'], /Esc cancela/]];
    for (const [teclas, voltar] of passos) {
        const rodape = await rodapeDepoisDe(teclas, { arranque: preenchidas, escreverCredenciais: () => ({ ok: true }) });
        assert.match(rodape, voltar, teclas.join(','));
        assert.match(rodape, /Ctrl\+C sai/, teclas.join(','));
    }
});
