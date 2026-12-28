const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { faseDaUC, ucsDoAlvo, resumoDaSituacao, agoraNoPortal } = require('../src/situacao');

// R525 (D434, o dono: «faz com que ele seja capaz de perceber melhor a situação: altura do semestre, quando abrem as inscrições, que
// cadeiras são de cada semestre»): o iA classifica cada UC pela data de hoje (hora do portal, Lisboa) e escolhe o semestre a preparar.
const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = (/** @type {string} */ nome) => fs.readFileSync(path.join(DIR, nome), 'utf8');
const real = montarRetrato({
    listaHtml: ler('lista.html'),
    paginas: fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }))
});
const HOJE = new Date('2026-12-17T12:00:00Z');
const uc = (/** @type {any} */ o) => ({ codigo: '01000001', nome: 'UC', regime: '2.º Semestre', inicio: null, fim: null, pagina: true, turmas: [], ...o });
const dh = (/** @type {string} */ s) => ({ dia: s.slice(0, 10), hora: s.slice(11) });

test('525: a hora do portal é a de Lisboa (no verão, uma hora à frente de UTC)', () => {
    assert.equal(agoraNoPortal(new Date('2027-07-01T08:30:00Z')), '2027-07-01 09:30');
    assert.equal(agoraNoPortal(new Date('2027-01-10T08:30:00Z')), '2027-01-10 08:30');
    const antes = process.env.TZ;
    process.env.TZ = 'America/New_York'; // uma máquina noutro fuso: a hora do portal não muda
    try { assert.equal(agoraNoPortal(new Date('2027-01-10T08:30:00Z')), '2027-01-10 08:30'); } finally { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes; }
});

test('525: as quatro fases, pela hora do portal (os limites contam: no início já está aberta, no fim já fechou)', () => {
    const inicio = dh('2027-02-01 14:00');
    const fim = dh('2027-02-10 10:00');
    assert.equal(faseDaUC(uc({}), HOJE), 'sem-datas');
    assert.equal(faseDaUC(uc({ inicio, fim }), HOJE), 'por-abrir');
    assert.equal(faseDaUC(uc({ inicio, fim }), new Date('2027-02-01T14:00:00Z')), 'aberta');
    assert.equal(faseDaUC(uc({ inicio, fim }), new Date('2027-02-05T09:00:00Z')), 'aberta');
    assert.equal(faseDaUC(uc({ inicio, fim }), new Date('2027-02-10T10:00:00Z')), 'fechada');
    assert.equal(faseDaUC(uc({ inicio, fim: null }), new Date('2027-03-01T00:00:00Z')), 'aberta', 'sem fim conhecido, depois do início está aberta');
});

test('525: fixtures reais a 17/12: o 1.º semestre fechou, o 2.º tem as datas por anunciar e é esse o alvo', () => {
    const fases = Object.fromEntries(real.ucs.map(u => [u.codigo, faseDaUC(u, HOJE)]));
    assert.deepEqual(new Set(real.ucs.filter(u => u.regime === '1.º Semestre').map(u => fases[u.codigo])), new Set(['fechada']));
    assert.deepEqual(new Set(real.ucs.filter(u => u.regime === '2.º Semestre').map(u => fases[u.codigo])), new Set(['sem-datas']));
    assert.deepEqual(ucsDoAlvo(real.ucs, HOJE), real.ucs.filter(u => u.regime === '2.º Semestre').map(u => u.codigo));
});

test('525: o alvo é o semestre mais urgente: aberta antes de por abrir, por abrir pela data mais cedo, e só depois sem datas', () => {
    const a = uc({ codigo: '01000001', regime: '1.º Semestre', inicio: dh('2027-03-01 14:00'), fim: dh('2027-03-05 10:00') });
    const b = uc({ codigo: '01000002', regime: '2.º Semestre', inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-05 10:00') });
    const c = uc({ codigo: '01000003', regime: 'Anual' });
    assert.deepEqual(ucsDoAlvo([a, b, c], HOJE), ['01000002', '01000003'], 'a anual acompanha o semestre (R564, D494)');
    assert.deepEqual(ucsDoAlvo([a, b, c], new Date('2027-03-02T12:00:00Z')), ['01000001', '01000003'], 'a aberta ganha');
    assert.deepEqual(ucsDoAlvo([a, b, c], new Date('2027-04-01T12:00:00Z')), ['01000003'], 'com as outras fechadas, fica a sem datas');
    assert.deepEqual(ucsDoAlvo([a, b], new Date('2027-04-01T12:00:00Z')), [], 'tudo fechado: nada a preparar');
});

test('525: o resumo diz, por semestre, a fase, as datas, as turmas que já tens e as UCs sem turmas publicadas', () => {
    const linhas = resumoDaSituacao(real.ucs, HOJE);
    const s1 = linhas.find(l => l.startsWith('1.º Semestre'));
    const s2 = linhas.find(l => l.startsWith('2.º Semestre'));
    assert.ok(s1 && s2, linhas.join('\n'));
    assert.match(s1, /inscrições fechadas desde 30\/11 às 10:00/);
    assert.match(s1, /já tens turma em 5 de 5 UCs/);
    assert.match(s2, /5 UCs/);
    assert.match(s2, /datas das inscrições ainda por anunciar/);
    assert.match(s2, /2 ainda sem turmas publicadas/);
    const abre = resumoDaSituacao([uc({ inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00') })], HOJE)[0];
    assert.match(abre, /inscrições abrem a 01\/02 às 14:00/);
    const aberta = resumoDaSituacao([uc({ inicio: dh('2026-12-01 14:00'), fim: dh('2026-12-20 10:00') })], HOJE)[0];
    assert.match(aberta, /inscrições abertas até 20\/12 às 10:00/);
});

const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto, MOTIVOS_DE_FORA } = require('../src/autopiloto');

test('525: com a data, as UCs de inscrições fechadas saem da proposta e do config, e não há hora H no passado (fixtures reais)', () => {
    const antes = propostaDeTurmas(real);
    assert.equal(antes.config?.diaExecucao, '2026-09-16', 'sem a data, o comportamento antigo (a hora H do 1.º semestre)');
    const p = propostaDeTurmas(real, { agora: HOJE });
    assert.equal(p.estado, 'ok');
    const nomesDoS1 = real.ucs.filter(u => u.regime === '1.º Semestre').map(u => u.nome);
    for (const nome of nomesDoS1) {
        assert.ok(p.excluidas.some(x => x.uc === nome && x.motivo === 'inscricoes-fechadas'), nome);
        assert.ok(!p.escolhas.some(e => e.uc === nome), nome);
        assert.ok(!(/** @type {any} */ (p.config)).unidadesCurriculares.some((/** @type {any} */ c) => c.nome === nome), nome);
    }
    assert.equal(/** @type {any} */ (p.config).diaExecucao, undefined, 'o 2.º semestre ainda não tem datas: sem hora H');
    assert.ok(MOTIVOS_DE_FORA['inscricoes-fechadas'], 'o motivo tem frase em português');
});

test('525: a hora H vem só das UCs por abrir; uma UC aberta não tem hora H à espera e a proposta di-lo', () => {
    const ev = (/** @type {string} */ ini, /** @type {string} */ fim) => ({ inicio: Date.parse(ini), fim: Date.parse(fim), inicioStr: ini, fimStr: fim, titulo: 'aula' });
    const t = (/** @type {string} */ codigo, /** @type {any[]} */ eventos) => ({ codigo, id: codigo, aulas: 1, vagas: 10, estado: 'livre', horario: 'x', docentes: [], eventos });
    const porAbrir = uc({ codigo: '01000001', nome: 'A', inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00'), turmas: [t('TP1', [ev('2027-02-15T09:00:00', '2027-02-15T11:00:00')])] });
    const fechada = uc({ codigo: '01000002', nome: 'B', inicio: dh('2026-09-16 14:00'), fim: dh('2026-11-30 10:00'), turmas: [t('TP1', [ev('2027-02-16T09:00:00', '2027-02-16T11:00:00')])] });
    const p = propostaDeTurmas(/** @type {any} */ ({ ucs: [porAbrir, fechada], datas: {}, avisos: [] }), { agora: HOJE });
    assert.equal(/** @type {any} */ (p.config).diaExecucao, '2027-02-01');
    assert.equal(/** @type {any} */ (p.config).horaExecucao, '14:00');
    const aberta = uc({ codigo: '01000003', nome: 'C', inicio: dh('2026-12-10 14:00'), fim: dh('2026-12-30 10:00'), turmas: [t('TP1', [ev('2027-02-17T09:00:00', '2027-02-17T11:00:00')])] });
    const q = propostaDeTurmas(/** @type {any} */ ({ ucs: [aberta], datas: {}, avisos: [] }), { agora: HOJE });
    assert.equal(/** @type {any} */ (q.config).diaExecucao, undefined, 'a abertura de uma UC aberta já passou: não é hora H');
    assert.deepEqual(/** @type {any} */ (q).abertas, ['C']);
    const linhas = linhasDoAutopiloto(/** @type {any} */ ({ estado: q.estado, proposta: q, caminho: 'config.proposto.json', retrato: null, lidoEm: '' }));
    assert.ok(linhas.some(l => /Inscrições abertas agora em C: não há hora H à espera/.test(l)), linhas.join('\n'));
});

test('525: sem UCs pedidas, a proposta com a data fica no semestre a preparar', () => {
    const p = propostaDeTurmas(real, { agora: HOJE });
    const s2 = real.ucs.filter(u => u.regime === '2.º Semestre').map(u => u.nome);
    assert.ok(p.escolhas.length > 0);
    assert.ok(p.escolhas.every(e => s2.includes(e.uc)));
});

test('525: com dois semestres por fazer, sem UCs pedidas, só entra o mais urgente; o outro fica como não pedido', () => {
    const ev = (/** @type {string} */ ini, /** @type {string} */ fim) => ({ inicio: Date.parse(ini), fim: Date.parse(fim), inicioStr: ini, fimStr: fim, titulo: 'aula' });
    const t = (/** @type {any[]} */ eventos) => ({ codigo: 'TP1', id: 'TP1', aulas: 1, vagas: 10, estado: 'livre', horario: 'x', docentes: [], eventos });
    const s2 = uc({ codigo: '01000001', nome: 'S2', regime: '2.º Semestre', inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00'), turmas: [t([ev('2027-02-15T09:00:00', '2027-02-15T11:00:00')])] });
    const anual = uc({ codigo: '01000002', nome: 'S1', regime: '1.º Semestre', turmas: [t([ev('2027-02-16T09:00:00', '2027-02-16T11:00:00')])] });
    const p = propostaDeTurmas(/** @type {any} */ ({ ucs: [s2, anual], datas: {}, avisos: [] }), { agora: HOJE });
    assert.deepEqual(p.escolhas.map(e => e.uc), ['S2']);
    assert.ok(p.excluidas.some(x => x.uc === 'S1' && x.motivo === 'nao-pedida'));
    const pedidas = propostaDeTurmas(/** @type {any} */ ({ ucs: [s2, anual], datas: {}, avisos: [] }), { agora: HOJE, ucs: ['01000001', '01000002'] });
    assert.deepEqual(pedidas.escolhas.map(e => e.uc).sort(), ['S1', 'S2'], 'as UCs marcadas à mão mandam');
});

test('525: o iA começa a proposta pela situação de cada semestre', () => {
    const r = { estado: 'vazia', proposta: { estado: 'vazia', excluidas: [] }, caminho: null, retrato: null, lidoEm: '', situacao: resumoDaSituacao(real.ucs, HOJE) };
    const linhas = linhasDoAutopiloto(/** @type {any} */ (r));
    assert.match(linhas[0], /^Situação: 1\.º Semestre: /);
    assert.match(linhas[1], /^Situação: 2\.º Semestre: /);
});

const { listarUcs, linhasDaListaDeUcs } = require('../src/autopiloto');
const { notaDaUC } = require('../src/situacao');

test('525: a lista de UCs diz o semestre e a fase de cada uma e sugere só as do semestre a preparar (fixtures reais)', async () => {
    const r = await listarUcs({ fonte: /** @type {any} */ ({ lista: async () => ler('lista.html') }), agendadorAtivo: () => ({ ativo: false }), agora: () => HOJE });
    assert.equal(r.estado, 'ok');
    const s2 = real.ucs.filter(u => u.regime === '2.º Semestre').map(u => u.codigo);
    assert.deepEqual(r.sugeridas, s2);
    const linhas = linhasDaListaDeUcs(r.ucs, r.sugeridas);
    assert.ok(linhas.includes(`SUGERIDAS ${s2.join(',')}`), linhas.join('\n'));
    assert.ok(linhas.includes('NOTA 01000010 1.º Semestre, inscrições fechadas'));
    assert.ok(linhas.includes('NOTA 01000068 2.º Semestre, datas por anunciar'));
    assert.equal(linhas[linhas.length - 1], `UCs: ${real.ucs.length}`);
    assert.ok(linhasDaListaDeUcs(r.ucs, []).includes('SUGERIDAS -'), 'nada a preparar diz-se, não se marca tudo');
});

test('525: a nota de cada fase', () => {
    assert.equal(notaDaUC(uc({ inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00') }), HOJE), '2.º Semestre, abrem a 01/02 às 14:00');
    assert.equal(notaDaUC(uc({ inicio: dh('2026-12-01 14:00'), fim: dh('2026-12-20 10:00') }), HOJE), '2.º Semestre, abertas até 20/12 às 10:00');
    assert.equal(notaDaUC(uc({ regime: '' }), HOJE), 'datas por anunciar');
});
