import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';
import { semMoldura } from './ajudas/sem-moldura.js';

// R164 (D178, D179, T3a): o primeiro arranque no aspeto atual: as boas-vindas com a barra de passos e o arranque (estado das credenciais).
// Só mostram; o fluxo que escreve as credenciais é o T3b. Nunca recebem valores do `.env`, só «sim ou não» (D106).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, acaoDaTecla } = await import('../src/app.js');
const { EcraBoasVindas, EcraArranque, BarraDePassos } = await import('../src/ecra-arranque.js');
const { executar } = await import('../src/entrada.js');

const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let fg = null;
        let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], fg, bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0') { fg = null; bg = null; } else if (p[i] === '39') fg = null; else if (p[i] === '49') bg = null;
                else if ((p[i] === '38' || p[i] === '48') && p[i + 1] === '2') {
                    const valor = p.slice(i + 2, i + 5).join(',');
                    if (p[i] === '38') fg = valor; else bg = valor;
                    i += 4;
                }
            }
        }
        return saida;
    });
}
const texto = quadro => semMoldura(celulas(quadro).map(l => l.map(x => x.c).join('')).join('\n'));
const nada = { existe: false, utilizador: false, palavraPasse: false };
const completas = { existe: true, utilizador: true, palavraPasse: true };
const vindas = (extra = {}, colunas = 100, linhas = 30) => render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: nada, turmasPorEscolher: 5, colunas, linhas, ...extra })).lastFrame();
// R218 (U6j): a 100×30 os dois ecrãs têm duas colunas (o painel começa na coluna 71) e as frases quebram linha dentro delas: estes testes leem a esquerda e o painel, cada uma com os espaços colapsados.
const lido = q => { const ls = texto(q).split('\n'); return `${ls.map(l => l.slice(0, 71)).join(' ')} ${ls.map(l => l.slice(71)).join(' ')}`.replace(/\s+/gu, ' '); };
const arranque = (credenciais = nada, colunas = 100, linhas = 30) => render(h(EcraArranque, { modo: 'simulacao', hora: '14:32', credenciais, colunas, linhas })).lastFrame();

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    for (const [nome, desenhar] of [['boas-vindas', () => vindas({}, colunas, linhas)], ['boas-vindas com automação', () => vindas({ comAutomacao: true }, colunas, linhas)], ['arranque', () => arranque(nada, colunas, linhas)], ['arranque completo', () => arranque(completas, colunas, linhas)]]) {
        test(`${nome} a ${colunas}×${linhas}: ocupa o ecrã todo e nenhuma célula fica sem fundo (D167)`, () => {
            const grelha = celulas(desenhar());
            assert.equal(grelha.length, linhas);
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                const sem = linha.findIndex(x => x.bg === null);
                assert.equal(sem, -1, `a linha ${i} tem uma célula sem fundo na coluna ${sem}`);
            });
        });
    }
}

test('abaixo de 80×24 os dois ecrãs dizem o tamanho de que precisam', () => {
    assert.match(texto(vindas({}, 70, 20)), /Precisa de 80×24/);
    assert.match(texto(arranque(nada, 70, 20)), /Precisa de 80×24/);
});

test('barra de passos: ✓ nos feitos, ● no atual, ○ nos que faltam; quatro passos, ou cinco com a automação (R157)', () => {
    const passos = [{ nome: 'Conta', feito: true }, { nome: 'Turmas', feito: false }, { nome: 'Ensaio', feito: false }, { nome: 'Pronto', feito: false }];
    const t = texto(render(h(BarraDePassos, { passos, atual: 2 })).lastFrame());
    assert.match(t, /✓ Conta.*● Turmas.*○ Ensaio.*○ Pronto/);
    assert.match(texto(vindas({})), /Passo 1 de 4/);
    assert.match(texto(vindas({ comAutomacao: true })), /Passo 1 de 5/);
    assert.match(texto(vindas({ comAutomacao: true })), /○ Automação/);
});

test('boas-vindas: com a conta feita o passo atual é o 2; «Ensaio», «Automação» e «Pronto» nunca contam como feitos', () => {
    const t = texto(vindas({ credenciais: completas, turmasPorEscolher: 3, comAutomacao: true }));
    assert.match(t, /Passo 2 de 5/);
    assert.match(t, /✓ Conta/);
    assert.match(t, /● Turmas/);
    for (const nome of ['Ensaio', 'Automação', 'Pronto']) assert.doesNotMatch(t, new RegExp(`✓ ${nome}`), nome);
});

test('boas-vindas: honestas (D138): o ensaio entra no site real e não grava; nada de «mock»; nenhum passo grava inscrições', () => {
    const t = lido(vindas());
    assert.doesNotMatch(t, /mock/i);
    assert.match(t, /Ensaio.*site real.*sem gravar/s);
    assert.match(t, /Nenhum destes passos grava inscrições/);
    assert.match(t, /--arranque/);
    assert.match(t, /Enter começa/);
    assert.match(t, /s salta/);
    assert.match(t, /q sair/);
});

test('arranque: utilizador e palavra-passe só como «preenchido» ou «em falta», sem valores; diz onde ficam', () => {
    const t = lido(arranque({ existe: true, utilizador: true, palavraPasse: false }));
    assert.match(t, /Credenciais/);
    assert.match(t, /✓ Utilizador +preenchido/);
    assert.match(t, /○ Palavra-passe +em falta/);
    assert.match(t, /\.env desta pasta/);
    assert.match(t, /A palavra-passe nunca aparece no ecrã/);
    assert.match(t, /Enter continua/);
    assert.doesNotMatch(t, /c credenciais/, 'o fluxo que escreve é o T3b: não se promete a tecla');
});

test('arranque: sem `.env` diz que ainda não existe; incompleto manda copiar o .env.example; completo não o manda', () => {
    assert.match(lido(arranque(nada)), /ainda não existe/);
    assert.match(lido(arranque(nada)), /Copia \.env\.example para \.env e preenche INFORESTUDANTE_USER e INFORESTUDANTE_PASS/);
    const ok = lido(arranque(completas));
    assert.doesNotMatch(ok, /Copia \.env\.example/);
    assert.doesNotMatch(ok, /ainda não existe/);
    assert.match(ok, /✓ Palavra-passe +preenchida/);
});

test('encaminhamento: nas boas-vindas Enter continua, s salta, q e Esc saem (é o ecrã de base, como o estado); as outras teclas não fazem nada', () => {
    assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ecra: 'boas-vindas' }), 'continuar');
    assert.equal(acaoDaTecla({ tecla: 's', chave: {}, ecra: 'boas-vindas' }), 'saltar');
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: 'boas-vindas' }), 'sair');
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'boas-vindas' }), 'sair', 'R204 (D191, D225): o Esc já não é ignorado');
    for (const [tecla, chave] of [['?', {}], ['d', {}], ['/', {}], ['x', {}]]) assert.equal(acaoDaTecla({ tecla, chave, ecra: 'boas-vindas' }), null, tecla);
});

test('encaminhamento: no arranque Enter continua e q sai; o Esc volta às boas-vindas se houve, senão sai; o `s` e o resto não fazem nada', () => {
    assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ecra: 'arranque' }), 'continuar');
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: 'arranque' }), 'sair');
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'arranque', comBoasVindas: true }), 'voltar-boas-vindas', 'R204 (D191, D225)');
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'arranque' }), 'sair', 'sem boas-vindas atrás (--arranque) o Esc fecha, como no estado');
    for (const [tecla, chave] of [['s', {}], ['?', {}], ['/', {}]]) assert.equal(acaoDaTecla({ tecla, chave, ecra: 'arranque' }), null, tecla);
});

async function comApp(props, corpo) {
    const app = render(h(App, props));
    try { await corpo(app); } finally { app.unmount(); }
}
const vaiAoArranque = async stdin => { for (let i = 0; i < 4; i++) { stdin.write('\r'); await esperar(); } }; // R326 (U14a): as boas-vindas têm quatro páginas
const tudo = { arranque: nada, boasVindas: { turmasPorEscolher: 5 }, comAutomacao: false };

test('App: no primeiro arranque abre nas boas-vindas, Enter leva ao arranque e, sem credenciais, outro Enter vai ao Estado em demonstração (R224, U8; R327, U14b-1)', () => comApp(tudo, async ({ lastFrame, stdin }) => {
    assert.match(texto(lastFrame()), /Página 1 de 4/);
    await vaiAoArranque(stdin);
    assert.match(texto(lastFrame()), /Credenciais/);
    stdin.write('\r');
    await esperar();
    assert.match(texto(lastFrame()), /DEMONSTRAÇÃO/, 'sem configuração obrigatória: vai ao Estado, marcado como demonstração');
    assert.doesNotMatch(texto(lastFrame()), /primeiro as credenciais/i);
}));

test('App: `s` salta tudo e vai direto ao estado; depois o `?` já abre a ajuda', () => comApp(tudo, async ({ lastFrame, stdin }) => {
    stdin.write('s');
    await esperar();
    assert.match(texto(lastFrame()), /Pronto para a hora H/);
    stdin.write('?');
    await esperar();
    assert.match(texto(lastFrame()), /Ajuda/);
}));

test('App: com só `arranque` (--arranque) abre no arranque; sem nenhum dos dois abre no estado, como antes', async () => {
    await comApp({ arranque: completas }, async ({ lastFrame }) => assert.match(texto(lastFrame()), /Credenciais/));
    await comApp({}, async ({ lastFrame }) => assert.match(texto(lastFrame()), /Pronto para a hora H/));
});

test('App: durante o primeiro arranque o `?`, o `d` e o `:` não abrem nada por cima (o Esc já não é ignorado: R204)', () => comApp(tudo, async ({ lastFrame, stdin }) => {
    for (const t of ['?', 'd', '/']) { stdin.write(t); await esperar(60); }
    assert.match(texto(lastFrame()), /Página 1 de 4/);
}));

function tty() {
    return Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
}
async function correrEntrada({ argv, credenciais, turmas = 0, automacao = true }) {
    const props = [];
    await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => credenciais, lerTurmas: () => ({ grupos: Array.from({ length: turmas }, () => ({})) }),
        lerAutomacao: () => ({ plano: { ok: automacao } }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElemento: () => null, criarElementoDaApp: p => { props.push(p); return null; }
    });
    return props[0];
}

test('entrada: no primeiro arranque passa as credenciais, as turmas por escolher e se há automação; só «sim ou não»', async () => {
    const p = await correrEntrada({ argv: ['--cores', '24'], credenciais: { existe: false, utilizador: false, palavraPasse: false }, turmas: 4 });
    assert.deepEqual(p.boasVindas, { turmasPorEscolher: 4 });
    assert.deepEqual(p.arranque, { existe: false, utilizador: false, palavraPasse: false });
    assert.equal(p.comAutomacao, true);
});

test('entrada: com tudo pronto não há boas-vindas nem arranque; `--arranque` força só o arranque; `--demo` nunca os mostra', async () => {
    const pronto = { existe: true, utilizador: true, palavraPasse: true };
    const normal = await correrEntrada({ argv: ['--cores', '24'], credenciais: pronto });
    assert.equal(normal.boasVindas ?? null, null);
    assert.equal(normal.arranque ?? null, null);
    const forcado = await correrEntrada({ argv: ['--cores', '24', '--arranque'], credenciais: pronto });
    assert.equal(forcado.boasVindas ?? null, null);
    assert.deepEqual(forcado.arranque, pronto);
    const demo = await correrEntrada({ argv: ['--demo', '--cores', '24'], credenciais: { existe: false, utilizador: false, palavraPasse: false }, turmas: 4 });
    assert.equal(demo.boasVindas ?? null, null);
    assert.equal(demo.arranque ?? null, null);
});

test('entrada: fora do macOS (automação indisponível) ou com a leitura a falhar, a barra não leva o passo «Automação» (R157)', async () => {
    const sem = { existe: false, utilizador: false, palavraPasse: false };
    assert.equal((await correrEntrada({ argv: ['--cores', '24'], credenciais: sem, turmas: 2, automacao: false })).comAutomacao, false);
    const props = [];
    await executar({
        argv: ['--cores', '24'], env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => sem, lerTurmas: () => ({ grupos: [{}] }), lerAutomacao: () => { throw new Error('sem launchctl'); },
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }), criarElemento: () => null, criarElementoDaApp: p => { props.push(p); return null; }
    });
    assert.equal(props[0].comAutomacao, false);
});

test('App (R204, D191, D225): do arranque, o Esc volta às boas-vindas e outro Enter leva-o de novo ao arranque', () => comApp(tudo, async ({ lastFrame, stdin }) => {
    await vaiAoArranque(stdin);
    assert.match(texto(lastFrame()), /Credenciais/);
    stdin.write('\u001B');
    await esperar(80);
    assert.match(texto(lastFrame()), /Passo 1 de 4/, 'o Esc volta um nível');
    assert.doesNotMatch(texto(lastFrame()), /Credenciais/);
    stdin.write('\r');
    await esperar();
    assert.match(texto(lastFrame()), /Credenciais/);
}));
