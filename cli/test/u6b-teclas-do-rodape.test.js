import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R210 (U6b, D194, D228, F18 da auditoria): em todos os rodapés a tecla leva a cor de marca e o nome dela fica no cinzento de apoio
// (antes a tecla era branca e o nome cinzento, igual em tudo). Só a cor muda: o texto, a ordem e a largura dos rodapés ficam como estavam.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, EcraEstado } = await import('../src/app.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraPaleta } = await import('../src/ecra-paleta.js');
const { EcraTurmas } = await import('../src/ecra-escolher-turmas.js');
const { EcraArranque, EcraBoasVindas } = await import('../src/ecra-arranque.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { ASPETO } = await import('../src/aspeto.js');
const { planoDeInstalacao } = await import('../src/automacao.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const MARCA = rgb(ASPETO.marca);
const APOIO = rgb(ASPETO.secundario);

function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let fg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], fg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0' || p[i] === '39') fg = null;
                else if (p[i] === '38' && p[i + 1] === '2') { fg = p.slice(i + 2, i + 5).join(','); i += 4; } else if (p[i] === '48' && p[i + 1] === '2') i += 4;
            }
        }
        return saida;
    });
}
/** A última linha com texto do quadro, como células. */
const rodape = quadro => celulas(quadro).filter(l => l.some(x => x.c !== ' ')).at(-1);

function confere(quadro, pares, onde) {
    const linha = rodape(quadro);
    const texto = linha.map(x => x.c).join('');
    for (const [tecla, nome] of pares) {
        const i = texto.indexOf(`${tecla} ${nome}`);
        assert.ok(i >= 0, `${onde}: não achei «${tecla} ${nome}» no rodapé «${texto.trim()}»`);
        assert.deepEqual([...new Set(linha.slice(i, i + tecla.length).map(x => x.fg))], [MARCA], `${onde}: a tecla «${tecla}» na cor de marca`);
        const j = i + tecla.length + 1;
        assert.deepEqual([...new Set(linha.slice(j, j + nome.length).map(x => x.fg))], [APOIO], `${onde}: o nome «${nome}» no cinzento de apoio`);
    }
}

const espera = ESTADOS_DEMO.find(e => e.id === 'espera');
const c = { colunas: 100, linhas: 30 };
const CRED = { utilizador: true, palavraPasse: true };
const SEM = { utilizador: false, palavraPasse: false };
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };

const PURAS = {
    estado: [() => render(h(EcraEstado, { estado: espera, ...c, vivas: new Set(['?', 'd', '/', 'Ctrl+C']) })).lastFrame(), [['?', 'ajuda'], ['d', 'detalhes'], ['Ctrl+C', 'sair']]],
    ajuda: [() => render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', ...c })).lastFrame(), [['Esc', 'fechar'], ['d', 'detalhes'], ['Ctrl+C', 'sair']]],
    detalhes: [() => render(h(EcraDetalhes, { estado: espera, caminhos: {}, ...c })).lastFrame(), [['Esc', 'fechar'], ['?', 'ajuda'], ['Ctrl+C', 'sair']]],
    configuracoes: [() => render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', credenciais: CRED, ...c })).lastFrame(), [['1-7', 'opção'], ['↑↓←→', 'move'], ['Enter', 'abre'], ['Esc', 'volta'], ['Ctrl+C', 'sair']]],
    paleta: [() => render(h(EcraPaleta, { modo: 'simulacao', hora: '14:32', paleta: { texto: '', indice: 0, mostrado: null }, ...c })).lastFrame(), [['↑↓', 'escolhe'], ['Enter', 'corre'], ['Esc', 'fechar'], ['Ctrl+C', 'sair']]],
    turmas: [() => render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', proposta: { erro: null, grupos: [{ indice: 0, uc: 'A', tipo: 'TP', oferta: ['TP1', 'TP2'] }], jaPreenchidas: 0 }, indice: 0, cursor: 0, marcadas: [], escolhas: [], ...c })).lastFrame(), [['↑↓', 'move'], ['Espaço', 'marca'], ['Enter', 'confirma'], ['Esc', 'volta'], ['Ctrl+C', 'sair']]],
    arranque: [() => render(h(EcraArranque, { modo: 'simulacao', hora: '14:32', credenciais: SEM, comFluxo: true, ...c })).lastFrame(), [['Enter', 'continua'], ['c', 'credenciais'], ['Ctrl+C', 'sair']]],
    'boas-vindas': [() => render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: SEM, turmasPorEscolher: 0, ...c })).lastFrame(), [['Enter', 'começa'], ['s', 'salta'], ['Ctrl+C', 'sair']]]
};

for (const [nome, [desenhar, pares]] of Object.entries(PURAS)) {
    test(`${nome}: no rodapé a tecla vai na cor de marca e o nome no cinzento de apoio`, () => confere(desenhar(), pares, nome));
}

test('ensaio, automação e credenciais (pelo anfitrião): o mesmo', async () => {
    const a = render(h(App, {
        ler: () => espera, intervaloMs: 50,
        lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
        lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 0 }),
        escreverCredenciais: () => {}, relerCredenciais: () => CRED,
        lerAutomacao: () => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: ALVO }),
        executarAutomacao: () => ({ ok: true })
    }));
    const premir = async t => { a.stdin.write(t); await new Promise(r => setTimeout(r, 80)); };
    const apagada = () => new Promise(r => setTimeout(r, 300)); // R583: a tecla carregada fica acesa um instante
    try {
        await premir('e');
        await apagada();
        confere(a.lastFrame(), [['Enter', 'corre'], ['Esc', 'volta'], ['Ctrl+C', 'sair']], 'ensaio');
        await premir('\u001B');
        await premir('c');
        for (let i = 0; i < 4; i += 1) await premir('\u001B[B');
        await premir('\r');
        await apagada();
        confere(a.lastFrame(), [['Esc', 'volta'], ['Ctrl+C', 'sair']], 'automação');
        await premir('\u001B');
        await premir('\u001B');
        await premir('c');
        await premir('\r');
        await apagada();
        confere(a.lastFrame(), [['Enter', 'substitui'], ['Esc', 'mantém'], ['Ctrl+C', 'sair']], 'credenciais');
    } finally { a.unmount(); }
});

test('o aviso das turmas ao sair com respostas por gravar também leva as teclas na cor de marca', async () => {
    const a = render(h(App, {
        ler: () => espera, intervaloMs: 50,
        lerTurmas: () => ({ erro: null, grupos: [{ indice: 0, uc: 'A', tipo: 'TP', oferta: ['TP1', 'TP2'] }, { indice: 1, uc: 'B', tipo: 'TP', oferta: ['TP1', 'TP2'] }], jaPreenchidas: 0 }),
        escreverCredenciais: () => {}, relerCredenciais: () => CRED,
        gravarTurmas: () => ({ gravadas: 0, porEscolher: 0 })
    }));
    const premir = async t => { a.stdin.write(t); await new Promise(r => setTimeout(r, 80)); };
    const apagada = () => new Promise(r => setTimeout(r, 300)); // R583: a tecla carregada fica acesa um instante
    try {
        await premir('c'); for (let i = 0; i < 3; i += 1) await premir('\u001B[B'); await premir('\r');
        await premir(' '); await premir('\r'); // responde ao primeiro grupo: há respostas por gravar
        await premir('\u001B');
        await apagada();
        confere(a.lastFrame(), [['Enter', 'voltar sem gravar'], ['n', 'ficar']], 'aviso de sair');
    } finally { a.unmount(); }
});
