'use strict';
// R535: `npm run ensaio-geral`. Um só login e uma só leitura (só leitura), e no fim «PRONTO» ou o que falta. Junta o que estava espalhado por
// cinco comandos (preflight, verificar, ler-plataforma, autopiloto, prontidao). Nunca diz «pronto» sobre o que não viu.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { avaliarEnsaioGeral } = require('../src/ensaioGeral');
const { correr, textoDoErro } = require('../src/ensaio-geral-cli');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const PAGINAS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }));
const AGORA = new Date('2027-01-20T12:00:00.000Z');
const ABRE = { dia: '2027-02-15', hora: '11:00' };
const FECHA = { dia: '2027-02-20', hora: '18:00' };
const AM2 = 'Análise Matemática II';
const EST = 'Estatística';
const AC = 'Arquitetura de Computadores';

/** @param {any} [datas] @returns {any} */
// O retrato das páginas reais (anonimizadas), com a data de abertura do 2.º semestre anunciada, como há de vir.
function retrato(datas = {}) {
    const { inicio = ABRE, fim = FECHA } = datas;
    const r = montarRetrato({ listaHtml: ler('lista.html'), paginas: PAGINAS });
    for (const u of r.ucs) if (/^2/.test(u.regime)) Object.assign(u, { inicio, fim });
    return r;
}
const completa = (/** @type {any} */ r) => /** @type {any} */ ({ estado: 'completo', lidoEm: AGORA.toISOString(), retrato: r });
const HOST = { ok: true, verificacoes: [{ nome: 'Corrente', ok: true, detalhe: 'ligado' }, { nome: 'Disco', ok: true, detalhe: '9 MB' }] };
const ENTRADAS = () => /** @type {any} */ ({ ambiente: { utilizador: true, password: true }, relogio: { sincronizado: true, offsetMs: 20 }, host: HOST, alertas: [{ canal: 'ntfy', ok: true }] });
const CONFIG = (extra = {}) => ({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00', notificacao: { ativa: true, ntfyTopic: 't' }, unidadesCurriculares: [{ nome: AM2, opcoes: ['TP1'] }], ...extra });
const avaliar = (o = {}) => avaliarEnsaioGeral({ agora: AGORA, config: CONFIG(), entradas: ENTRADAS(), leitura: completa(retrato()), ...o });
const item = (r, id) => r.itens.find(i => i.id === id);

test('535: com tudo visto e em ordem, o veredicto é «go»', () => {
    const r = avaliar();
    assert.deepEqual(r.itens.filter(i => i.estado !== 'verde').map(i => [i.id, i.estado, i.detalhe]), []);
    assert.equal(r.veredicto, 'go');
});

test('535: a hora do config diferente da do site é vermelho e diz as duas', () => {
    const r = avaliar({ config: CONFIG({ horaExecucao: '10:00' }) });
    assert.equal(r.veredicto, 'no-go');
    assert.equal(item(r, 'datas').estado, 'vermelho');
    assert.match(item(r, 'datas').detalhe, /2027-02-15 11:00.*2027-02-15 10:00/);
});

test('535: os segundos do config contam (11:00:30 não é 11:00)', () => {
    assert.equal(item(avaliar({ config: CONFIG({ horaExecucao: '11:00:30' }) }), 'datas').estado, 'vermelho');
});

test('535: cada UC com a sua data compara-se com a dela', () => {
    const lido = retrato();
    lido.ucs.find(u => u.nome === EST).inicio = { dia: '2027-02-16', hora: '14:00' };
    const ucs = data => [{ nome: AM2, opcoes: ['TP1'] }, { nome: EST, opcoes: ['T/TP1'], ...data }];
    const certa = avaliar({ leitura: completa(lido), config: CONFIG({ unidadesCurriculares: ucs({ diaExecucao: '2027-02-16', horaExecucao: '14:00' }) }) });
    assert.equal(item(certa, 'datas').estado, 'verde');
    const errada = avaliar({ leitura: completa(lido), config: CONFIG({ unidadesCurriculares: ucs({}) }) });
    assert.equal(item(errada, 'datas').estado, 'vermelho');
    assert.match(item(errada, 'datas').detalhe, /Estatística/);
});

test('535: datas por anunciar ficam por confirmar, nunca verdes; inscrições fechadas são vermelho; já abertas, amarelo', () => {
    const com = d => avaliar({ leitura: completa(retrato(d)) });
    const semDatas = com({ inicio: null, fim: null });
    assert.equal(item(semDatas, 'datas').estado, 'por-ver');
    assert.equal(semDatas.veredicto, 'incompleto');
    const fechada = avaliar({ leitura: completa(retrato({ inicio: { dia: '2027-01-02', hora: '10:00' }, fim: { dia: '2027-01-10', hora: '10:00' } })), config: CONFIG({ diaExecucao: '2027-01-02', horaExecucao: '10:00' }) });
    assert.equal(item(fechada, 'datas').estado, 'vermelho', 'mesmo com a data do config igual à do site');
    assert.match(item(fechada, 'datas').detalhe, /já fecharam/);
    assert.equal(item(com({ inicio: { dia: '2027-01-02', hora: '10:00' } }), 'datas').estado, 'amarelo');
});

test('535: uma hora H que já passou, com as datas por anunciar, é vermelho', () => {
    const r = avaliar({ leitura: completa(retrato({ inicio: null, fim: null })), config: CONFIG({ diaExecucao: '2026-12-01' }) });
    assert.equal(item(r, 'datas').estado, 'vermelho');
});

test('535: uma turma do config que já não existe é vermelho', () => {
    const r = avaliar({ config: CONFIG({ unidadesCurriculares: [{ nome: AM2, opcoes: ['TP1', 'TP99'] }] }) });
    assert.equal(item(r, 'proposta').estado, 'vermelho');
    assert.match(item(r, 'proposta').detalhe, /TP99/);
});

test('535: as sobreposições veem-se entre todas as opções, também entre a TP e a PL da mesma UC', () => {
    const lido = retrato();
    const uc = lido.ucs.find(u => u.nome === AC);
    const [pl, tp] = [uc.turmas.find(t => t.codigo === 'PL1'), uc.turmas.find(t => t.codigo === 'TP1')];
    const config = CONFIG({ unidadesCurriculares: [{ nome: AC, perfis: { TP: ['TP1'], PL: ['PL1'] }, opcoes: ['TP1', 'PL1'] }] });
    tp.eventos = [{ inicio: 100, fim: 200, inicioStr: '2027-02-15 09:00', fimStr: '2027-02-15 11:00', titulo: 'AC TP1' }];
    pl.eventos = [{ inicio: 300, fim: 400, inicioStr: '2027-02-15 14:00', fimStr: '2027-02-15 16:00', titulo: 'AC PL1' }];
    assert.equal(item(avaliar({ leitura: completa(lido), config }), 'cadeias').estado, 'verde');
    pl.eventos[0].inicio = 150;
    const r = avaliar({ leitura: completa(lido), config });
    assert.equal(item(r, 'cadeias').estado, 'vermelho');
    assert.match(item(r, 'cadeias').detalhe, /TP1 de Arquitetura de Computadores com PL1/);
});

test('535: uma opção em cima de uma aula já inscrita noutra UC é vermelho', () => {
    const lido = retrato();
    const am2 = lido.ucs.find(u => u.nome === AM2).turmas.find(t => t.codigo === 'TP1');
    const inscrita = lido.ucs.find(u => u.nome === EST).turmas[0];
    inscrita.estado = 'escolhida';
    inscrita.eventos = [{ ...am2.eventos[0], titulo: 'EST T/TP1' }];
    assert.equal(item(avaliar({ leitura: completa(lido) }), 'cadeias').estado, 'vermelho');
});

test('535: a 1.ª opção sem vagas avisa, sem impedir', () => {
    const lido = retrato();
    lido.ucs.find(u => u.nome === AM2).turmas.find(t => t.codigo === 'TP1').vagas = 0;
    const r = avaliar({ leitura: completa(lido), config: CONFIG({ unidadesCurriculares: [{ nome: AM2, opcoes: ['TP1', 'TP2'] }] }) });
    assert.equal(item(r, 'vagas').estado, 'amarelo');
    assert.match(item(r, 'vagas').detalhe, /TP1/);
});

for (const [nome, leitura] of /** @type {[string, any][]} */ ([['parcial', { estado: 'parcial', motivo: 'sessao_expirada', lidoEm: '', retrato: retrato() }], ['falhada', { estado: 'falhou', motivo: 'o login falhou', lidoEm: '', retrato: null }], ['em falta', null]])) {
    test(`535: com a leitura ${nome} nada do que depende dela fica verde, mesmo com medidas guardadas boas`, () => {
        const r = avaliar({ leitura, entradas: { ...ENTRADAS(), sessao: { valida: true }, proposta: { bate: true }, cadeias: { seguro: true, combinacoes: [], contraInscritas: [], semAulas: [] } } });
        assert.equal(item(r, 'leitura').estado, 'vermelho');
        for (const id of ['proposta', 'cadeias', 'datas', 'vagas', 'ia']) assert.notEqual(item(r, id)?.estado, 'verde', id);
        assert.equal(r.veredicto, 'no-go');
    });
}

test('535: sem config válido é vermelho com o passo a dar, e a leitura e a proposta do iA veem-se à mesma', () => {
    const r = avaliar({ config: null, erroDoConfig: 'ainda contém "PREENCHER"' });
    assert.equal(r.veredicto, 'no-go');
    assert.equal(item(r, 'config').estado, 'vermelho');
    assert.match(item(r, 'config').fazer, /iA/);
    assert.equal(item(r, 'leitura').estado, 'verde');
    assert.ok(r.escolhas.length > 0, 'a proposta do iA para o semestre a preparar');
});

test('535: a corrente e o sono só avisam no ensaio (contam na hora H); o disco impede', () => {
    const com = (nome) => item(avaliar({ entradas: { ...ENTRADAS(), host: { ok: false, verificacoes: [{ nome, ok: false, detalhe: 'x' }] } } }), 'host').estado;
    assert.equal(com('Corrente'), 'amarelo');
    assert.equal(com(require('../src/hostGuard').ADAPTADORES.darwin.nomeSono), 'amarelo');
    assert.equal(com('Disco'), 'vermelho');
});

test('535: alertas desligados avisam; ligados e por testar ficam por confirmar', () => {
    assert.equal(item(avaliar({ config: CONFIG({ notificacao: { ativa: false, ntfyTopic: 't' } }) }), 'alertas').estado, 'amarelo');
    const entradas = ENTRADAS(); delete entradas.alertas;
    assert.equal(item(avaliar({ entradas }), 'alertas').estado, 'por-ver');
});

/** Corre a CLI com tudo falso. */
async function corrida(o = {}) {
    const linhas = []; const medidas = []; let leituras = 0;
    const codigo = await correr({ agora: () => AGORA, env: {}, escrever: l => linhas.push(l), lerConfig: () => CONFIG(), entradas: async () => ENTRADAS(),
        ler: async () => { leituras++; return completa(retrato()); }, guardar: (k, d) => medidas.push([k, d]), ...o });
    return { codigo, texto: linhas.join('\n'), medidas, leituras: () => leituras };
}

test('535: a CLI lê a conta uma só vez, diz PRONTO, sai com 0 e guarda as medidas para a prontidão', async () => {
    const r = await corrida();
    assert.equal(r.codigo, 0, r.texto);
    assert.equal(r.leituras(), 1);
    assert.match(r.texto, /PRONTO/);
    assert.match(r.texto, /Nada foi gravado/);
    assert.deepEqual(r.medidas.map(m => m[0]).sort(), ['cadeias', 'proposta', 'sessao']);
});

test('535: com faltas sai com 1 e a lista final diz cada uma e o que fazer', async () => {
    const r = await corrida({ lerConfig: () => CONFIG({ horaExecucao: '10:00' }) });
    assert.equal(r.codigo, 1);
    const fim = r.texto.slice(r.texto.indexOf('FALTA'));
    assert.match(fim, /1\. .*Hora/);
    assert.doesNotMatch(r.texto, /PRONTO/);
});

test('535: por confirmar sai com 2 e não diz PRONTO', async () => {
    const r = await corrida({ ler: async () => completa(retrato({ inicio: null, fim: null })) });
    assert.equal(r.codigo, 2);
    assert.doesNotMatch(r.texto, /PRONTO/);
});

test('535: sem credenciais não abre o site', async () => {
    const r = await corrida({ entradas: async () => ({ ...ENTRADAS(), ambiente: { utilizador: true, password: false } }) });
    assert.equal(r.leituras(), 0);
    assert.equal(r.codigo, 1);
});

test('535: uma leitura que rebenta não derruba o ensaio nem deixa passar endereços; não guarda medidas', async () => {
    const r = await corrida({ ler: async () => { throw new Error('page.goto falhou em https://inforestudante.uc.pt/x?args=SEGREDO\n  registo'); } });
    assert.equal(r.codigo, 1);
    assert.doesNotMatch(r.texto, /SEGREDO/);
    assert.deepEqual(r.medidas, []);
    assert.equal(textoDoErro(new Error('a https://x.pt/y b\nc')), 'a (endereço) b');
});

test('535: contra o mock não guarda medidas', async () => {
    assert.deepEqual((await corrida({ env: { MOCK_BASE_URL: 'http://127.0.0.1:1' } })).medidas, []);
});

test('535: só lê: o código não tem como gravar, e recusa com o agendador ativo antes de tudo', () => {
    const codigo = ['ensaioGeral.js', 'ensaio-geral-cli.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8')).join('\n');
    assert.doesNotMatch(codigo, /require\('\.\/(inscrever|agendar|aplicarProposta|configurar|inscricaoPor\w+)'\)|prepararProposta|\.click\(|writeFile/);
    assert.match(codigo, /recusarSeAgendadorAtivo\('ensaio-geral'\)/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).scripts['ensaio-geral'], 'node src/ensaio-geral-cli.js');
});
