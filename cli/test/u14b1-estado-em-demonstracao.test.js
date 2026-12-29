import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R327 (U14b-1, D307): sem configuração obrigatória. O Enter do arranque, sem as credenciais completas, já não fica preso numa nota: vai ao Estado em
// demonstração (dados de exemplo, com a marca «DEMONSTRAÇÃO» no cabeçalho e a dica do `c`). Com as credenciais completas a marca desaparece e o Estado é o real.
// O cartão «Por configurar» é a U14b-2. Nenhum teste lê o `.env` nem lança nada a sério.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, EcraEstado } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const SEM = { existe: false, utilizador: false, palavraPasse: false };
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const ENTER = '\r';
const ESC = '\u001B';
const REAL = { ...ESTADOS_DEMO.find(e => e.id === 'sem-dados'), alvos: [{ nome: 'UC Real Inventada', simbolo: '○', estado: 'em mira', detalhe: 'x' }], contagem: '0/1' };

const estadoDemo = { ...ESTADOS_DEMO.find(e => e.id === 'espera'), demonstracao: true };
const quadro = (estado, extra = {}) => semCor(render(h(EcraEstado, { estado, vivas: new Set(['?', 'd', '/', 'Ctrl+C']), colunas: 100, linhas: 30, ...extra })).lastFrame());

test('o Estado com `demonstracao` mostra a marca «DEMONSTRAÇÃO» no cabeçalho; sem ela, não', () => {
    assert.match(quadro(estadoDemo), /DEMONSTRAÇÃO/);
    assert.doesNotMatch(quadro(ESTADOS_DEMO[0]), /DEMONSTRAÇÃO/);
});

function montar({ credenciais = SEM, relida = credenciais, ler = () => REAL } = {}) {
    const a = render(h(App, {
        arranque: credenciais, boasVindas: { turmasPorEscolher: 0 }, semMovimento: true, ler,
        escreverCredenciais: () => ({}), relerCredenciais: () => relida,
        lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 1 }), lancarEnsaio: () => ({ cancelar() {}, pid: 1 })
    }));
    const q = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, q, premir };
}
const noArranque = async m => { for (let i = 0; i < 4; i++) await m.premir(ENTER); assert.match(m.q(), /Credenciais/); };

test('sem credenciais, o Enter do arranque vai ao Estado em demonstração: marca, dados de exemplo, dica do `c`; nada do estado real', async () => {
    const m = montar();
    try {
        await noArranque(m);
        await m.premir(ENTER);
        const q = m.q();
        assert.match(q, /Alvos/);
        assert.match(q, /DEMONSTRAÇÃO/);
        assert.match(q, /Álgebra Linear/, 'alvos de exemplo');
        assert.doesNotMatch(q, /UC Real Inventada/, 'a leitura real não se mistura com o exemplo');
        assert.match(q, /Carrega em c para configurar/);
        assert.doesNotMatch(q, /primeiro as credenciais/i, 'já não há nota a bloquear');
    } finally { m.a.unmount(); }
});

test('na demonstração o `c` abre as Configurações e o Esc volta à demonstração', async () => {
    const m = montar();
    try {
        await noArranque(m);
        await m.premir(ENTER);
        await m.premir('c');
        assert.match(m.q(), /Configurações/i);
        await m.premir(ESC);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
    } finally { m.a.unmount(); }
});

test('com as credenciais completas (relidas ao abrir as Configurações) a marca desaparece e o Estado é o real', async () => {
    const m = montar({ credenciais: SEM, relida: COMPLETAS });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        await m.premir('c');
        await m.premir(ESC);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/);
        assert.match(m.q(), /UC Real Inventada/);
    } finally { m.a.unmount(); }
});

test('com as credenciais completas desde o início não há demonstração: o onboarding segue para as turmas e o ensaio como antes', async () => {
    const m = montar({ credenciais: COMPLETAS });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.q(), /Ensaio/);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/);
    } finally { m.a.unmount(); }
});
