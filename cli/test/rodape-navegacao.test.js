// R178, fatia N2 (D184, regra 3): o rodapé diz sempre como voltar e como sair, e quando uma tecla não abre diz porquê.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { planoDeInstalacao } from '../src/automacao.js';

const { render } = await import('ink-testing-library');
const { App, EcraEstado } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ultimaLinha = quadro => semCor(quadro).split('\n').filter(l => l.trim()).at(-1);
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const grupos = [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] }];
const BAIXO = '\u001B[B';
const PARA_TURMAS = ['c', BAIXO, BAIXO, BAIXO, '\r']; // R325 (U15b): pelas Configurações
const PARA_AUTOMACAO = ['c', BAIXO, BAIXO, BAIXO, BAIXO, '\r'];
const credenciais = { existe: false, utilizador: false, palavraPasse: false };

/** Abre o ecrã com as teclas dadas e devolve o rodapé (a última linha com texto). */
async function rodapeDepoisDe(teclas, props) {
    const a = render(h(App, props));
    try {
        for (const t of teclas) { a.stdin.write(t); await esperar(); }
        return ultimaLinha(a.lastFrame());
    } finally { a.unmount(); }
}

const COM_TUDO = {
    escreverCredenciais: () => ({ ok: true }), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
    lerTurmas: () => ({ erro: null, grupos, jaPreenchidas: 0 }),
    lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
    lerAutomacao: () => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: ALVO }),
    executarAutomacao: () => ({ ok: true })
};

// Os ecrãs em que o `q` não sai (escreve no campo): o rodapé tem de dizer `Ctrl+C` e como voltar (D191, R204: uma só palavra, `sair`).
const CASOS = [
    ['o ensaio (aviso)', ['e'], COM_TUDO, /Esc volta/],
    ['a automação', PARA_AUTOMACAO, COM_TUDO, /Esc volta/],
    ['a paleta', ['/'], COM_TUDO, /Esc fecha/],
    ['as credenciais', ['c'], { arranque: credenciais, escreverCredenciais: () => ({ ok: true }) }, /Esc (cancela|mantém)/]
];

for (const [nome, teclas, props, voltar] of CASOS) {
    test(`rodapé: ${nome} diz como voltar e que Ctrl+C sair (D184, regra 3, D191)`, async () => {
        const rodape = await rodapeDepoisDe(teclas, props);
        assert.match(rodape, voltar, 'como voltar');
        assert.match(rodape, /Ctrl\+C sair/, 'como sair');
    });
}

test('o rodapé do estado, perto da hora H, diz porque `e` não abre (a `t` já não existe, R325); fora da hora H não diz nada disso (D184, regra 3)', () => {
    for (const e of ESTADOS_DEMO) {
        for (const [colunas, linhas] of [[140, 30], [100, 30], [80, 24]]) {
            const quadro = render(h(EcraEstado, { estado: e, colunas, linhas, vivas: new Set(['?', 'd', '/', 'Ctrl+C', 'e', 't', 'a']) })).lastFrame(), rodape = colunas < 100 ? ultimaLinha(quadro) : quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''); // R571: com o painel dos controlos à vista, é lá que se diz
            assert.doesNotMatch(ultimaLinha(quadro), /…/, `${e.id} ${colunas}×${linhas}: o rodapé cabe inteiro`);
            assert.equal(/só fora da hora H/.test(rodape), Boolean(e.janela), `${e.id} ${colunas}×${linhas}: «${rodape.trim()}»`);
            if (e.janela) assert.match(rodape, colunas < 100 ? /e só fora da hora H/ : /e +Ensaio +só fora da hora H/, `${e.id} ${colunas}×${linhas}: nomeia a tecla`);
        }
    }
});

test('rodapé: todos os passos das credenciais (confirmar, utilizador, palavra-passe) dizem como voltar e que Ctrl+C sair (D184, regra 3, D191)', async () => {
    const preenchidas = { existe: true, utilizador: true, palavraPasse: true };
    const passos = [[['c'], /Esc mantém/], [['c', '\r'], /Esc cancela/], [['c', '\r', 'x', '\r'], /Esc cancela/]];
    for (const [teclas, voltar] of passos) {
        const rodape = await rodapeDepoisDe(teclas, { arranque: preenchidas, escreverCredenciais: () => ({ ok: true }) });
        assert.match(rodape, voltar, teclas.join(','));
        assert.match(rodape, /Ctrl\+C sair/, teclas.join(','));
    }
});

// R204 (U4a, D191), R569 (D503): uma só regra de saída em todos os ecrãs: `Ctrl+C sair`. Nenhum rodapé usa `sai` nem `fechar` para sair.
const preenchidas = { existe: true, utilizador: true, palavraPasse: true };
const COM_CONFIGURACOES = { ...COM_TUDO, arranque: null, escreverCredenciais: () => ({ ok: true }), relerCredenciais: () => preenchidas };
const SEM_CAMPO = [
    ['o estado', [], COM_TUDO],
    ['a ajuda', ['?'], COM_TUDO],
    ['os detalhes', ['d'], COM_TUDO],
    ['as turmas', PARA_TURMAS, COM_TUDO],
    ['as configurações', ['c'], COM_CONFIGURACOES],
    ['as boas-vindas', [], { arranque: credenciais, boasVindas: { turmasPorEscolher: 2 } }],
    ['o arranque', ['\r'], { arranque: credenciais, boasVindas: { turmasPorEscolher: 2 } }]
];
const ONDE_SE_ESCREVE = [
    ['o ensaio', ['e'], COM_TUDO],
    ['a automação', PARA_AUTOMACAO, COM_TUDO],
    ['a paleta', ['/'], COM_TUDO],
    ['as credenciais', ['c'], { arranque: credenciais, escreverCredenciais: () => ({ ok: true }) }]
];

for (const [nome, teclas, props] of SEM_CAMPO) {
    test(`D191: ${nome}: o rodapé diz \`Ctrl+C sair\` (R569, D503)`, async () => {
        const rodape = await rodapeDepoisDe(teclas, props);
        assert.match(rodape, /Ctrl\+C sair/);
        assert.doesNotMatch(rodape, /q (sai|fechar)\b|\bq\b.*\bfechar\b/, 'uma só palavra');
    });
}

for (const [nome, teclas, props] of ONDE_SE_ESCREVE) {
    test(`D191: ${nome}: o rodapé diz \`Ctrl+C sair\` e não promete o \`q\``, async () => {
        const rodape = await rodapeDepoisDe(teclas, props);
        assert.match(rodape, /Ctrl\+C sair/);
        assert.doesNotMatch(rodape, /\bq (sair|sai|fechar)/);
        assert.doesNotMatch(rodape, /Ctrl\+C sai\b(?!r)/, 'uma só palavra');
    });
}
