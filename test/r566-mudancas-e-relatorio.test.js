'use strict';
// R566 (D498, D499): a verificação diária acompanha a proposta até à abertura das inscrições, e o relatório de compatibilidade chega a quem o pode usar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ETIQUETA, ativar, verificar, aAcompanhar } = require('../src/verificacaoDiaria');
const { vigiarLeituras, textoDoAviso } = require('../src/vigiaLeituras');
const { compararRetratos } = require('../src/diferencaDeRetratos');
const { guardarRetrato } = require('../src/retratosGuardados');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoRelatorio, problemasDeAnonimato } = require('../src/compatibilidade');
const { linhasDoAutopiloto } = require('../src/autopiloto');
const { montarDiagnostico, enviarDiagnostico } = require('../scripts/enviar-diagnostico');
const { oferecerEnvio } = require('../src/compatibilidade-cli');
const { CURSOS, paginasDoCurso } = require('./ajudas/cursos');

const HOJE = new Date('2027-01-10T12:00:00Z');
const AMANHA = new Date('2027-01-11T12:00:00Z');
const DEPOIS = new Date('2027-02-02T12:00:00Z');
const dh = (/** @type {string} */ s) => ({ dia: s.slice(0, 10), hora: s.slice(11) });
/** Uma aula por semana a partir da segunda-feira 2027-02-08. @param {number} dia 0 = segunda @param {number} de @param {number} [semanas] */
const aulas = (dia, de, semanas = 10) => Array.from({ length: semanas }, (_, s) => {
    const d = new Date(Date.UTC(2027, 1, 8 + dia + 7 * s, de));
    const texto = (/** @type {number} */ h) => `${d.toISOString().slice(0, 10)} ${String(h).padStart(2, '0')}:00`;
    return { inicio: d.getTime() / 60000, fim: d.getTime() / 60000 + 120, inicioStr: texto(de), fimStr: texto(de + 2), titulo: 'x' };
});
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex'];
const turma = (/** @type {string} */ codigo, /** @type {number} */ dia, /** @type {number} */ de, mais = {}) => ({ codigo, tipo: 'TP', id: codigo, aulas: 1, vagas: 10, estado: 'sem-coluna', horario: `${DIAS[dia]} ${de}:00–${de + 2}:00`, docentes: [], eventos: aulas(dia, de), ...mais });
const uc = (/** @type {string} */ codigo, /** @type {string} */ nome, /** @type {any[]} */ turmas, mais = {}) => ({ codigo, nome, regime: '2.º Semestre', inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00'), pagina: true, turmas, ...mais });
const retrato = (/** @type {any[]} */ ...ucs) => /** @type {any} */ ({ ucs, datas: {}, avisos: [] });
const ALGEBRA = [turma('TP1', 0, 9), turma('TP2', 1, 9), turma('TP3', 2, 9)];
const FISICA = [turma('PL1', 1, 9), turma('PL2', 3, 9)];
const antes = retrato(uc('01000068', 'Álgebra', ALGEBRA), uc('01000085', 'Física', FISICA));
const config = { unidadesCurriculares: [{ nome: 'Álgebra', opcoes: ['TP1', 'TP2', 'TP3'] }, { nome: 'Física', opcoes: ['PL1', 'PL2'] }] };

function pastaTemporaria() { return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r566-'))); }
/** @param {any} depois @param {any} [base] */
async function vigiar(depois, base = antes) {
    const pasta = pastaTemporaria();
    try {
        guardarRetrato(base, { pasta, agora: HOJE });
        let corpo = '';
        const r = await vigiarLeituras({ config, pasta, agora: () => AMANHA, ler: /** @type {any} */ (async () => ({ estado: 'completo', lidoEm: 'x', retrato: depois })), semVagas: true, avisar: async (_c, _t, texto) => { corpo = texto; return true; } });
        return { r, corpo };
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}

test('R566: a turma escolhida mudou de hora: diz se a proposta ainda serve', async () => {
    const { corpo } = await vigiar(retrato(uc('01000068', 'Álgebra', [turma('TP1', 0, 14), ...ALGEBRA.slice(1)]), uc('01000085', 'Física', FISICA)));
    assert.equal(corpo, 'UC 01000068 TP1: a turma escolhida mudou de horário (seg 9:00–11:00 → seg 14:00–16:00). A proposta continua sem sobreposições; corre o iA para rever as alternativas');
    assert.doesNotMatch(corpo, /Álgebra/, 'o nome não sai da máquina');
});

test('R566: se passar a sobrepor-se, diz a quê e que alternativa cabe', async () => {
    const { corpo } = await vigiar(retrato(uc('01000068', 'Álgebra', [turma('TP1', 1, 10), ...ALGEBRA.slice(1)]), uc('01000085', 'Física', FISICA)));
    assert.match(corpo, /Passa a sobrepor-se a UC 01000085 PL1\. Alternativa sem sobreposição: TP3; corre o iA para atualizar a proposta$/, 'a TP2 choca com a PL1');
});

test('R566: se a turma desaparecer, aponta a alternativa; sem nenhuma, diz que não há', async () => {
    assert.match((await vigiar(retrato(uc('01000068', 'Álgebra', ALGEBRA.slice(1)), uc('01000085', 'Física', FISICA)))).corpo, /TP1: a turma escolhida desapareceu\. Alternativa sem sobreposição: TP3; corre o iA/);
    const semNada = retrato(uc('01000068', 'Álgebra', [turma('TP2', 1, 9), turma('TP3', 2, 9, { vagas: 0 })]), uc('01000085', 'Física', FISICA));
    assert.match((await vigiar(semNada)).corpo, /desapareceu\. Nenhuma alternativa da configuração serve; corre o iA para obter uma proposta nova$/);
});

test('R566: uma sobreposição que já existia e foi aceite não se apresenta como nova', async () => {
    const jaChocava = retrato(uc('01000068', 'Álgebra', [turma('TP1', 1, 10), ...ALGEBRA.slice(1)]), uc('01000085', 'Física', FISICA));
    const outraHora = retrato(uc('01000068', 'Álgebra', [turma('TP1', 1, 8), ...ALGEBRA.slice(1)]), uc('01000085', 'Física', FISICA));
    assert.match((await vigiar(outraHora, jaChocava)).corpo, /As sobreposições são as mesmas de antes/);
});

test('R566: sem as aulas de uma turma escolhida, não afirma que está tudo bem', async () => {
    const { corpo } = await vigiar(retrato(uc('01000068', 'Álgebra', [turma('TP1', 0, 14), ...ALGEBRA.slice(1)]), uc('01000085', 'Física', [{ ...FISICA[0], eventos: [], horario: null }, FISICA[1]])));
    assert.match(corpo, /Não foi possível confirmar se há sobreposições; corre o iA para rever a proposta$/);
});

test('R566: conta a turma em que já há inscrição e as outras aulas da mesma cadeira', () => {
    const { efeitoNaProposta } = require('../src/efeitoNaProposta');
    const alerta = { nome: 'Álgebra', turma: 'TP1', motivo: 'escolhida-mudou-horario' };
    const perfis = { unidadesCurriculares: [{ nome: 'Álgebra', perfis: { TP: ['TP1', 'TP3'], T: ['T1'] } }, config.unidadesCurriculares[1]] };
    const cena = (/** @type {number} */ dia, estado = 'sem-coluna') => retrato(uc('01000068', 'Álgebra', [turma('TP1', dia, 9), turma('TP3', 2, 9), turma('T1', 4, 9)]), uc('01000085', 'Física', [FISICA[0], { ...FISICA[1], estado }]));
    assert.match(String(efeitoNaProposta({ alerta, config: perfis, retratoAnterior: cena(0), retrato: cena(4) })), /^Passa a sobrepor-se a UC 01000068 T1\. Alternativa sem sobreposição: TP3;/);
    assert.match(String(efeitoNaProposta({ alerta, config: perfis, retratoAnterior: cena(0, 'escolhida'), retrato: cena(3, 'escolhida') })), /^Passa a sobrepor-se a UC 01000085 PL2\./, 'já inscrito na PL2, não na PL1');
    assert.equal(efeitoNaProposta({ alerta: { ...alerta, motivo: 'datas-mudaram' }, config: perfis, retratoAnterior: cena(0), retrato: cena(4) }), null);
});

test('R566: datas alteradas dizem a data nova, e as vagas continuam a ser de outra ferramenta', async () => {
    const { corpo } = await vigiar(retrato(uc('01000068', 'Álgebra', ALGEBRA, { inicio: dh('2027-02-03 10:00') }), uc('01000085', 'Física', FISICA)));
    assert.equal(corpo, 'UC 01000068: mudaram as datas de inscrição (abertura a 03/02 às 10:00); corre o iA para atualizar a hora H');
    const vagas = await vigiar(retrato(uc('01000068', 'Álgebra', [turma('TP1', 0, 9, { vagas: 0 }), ...ALGEBRA.slice(1)]), uc('01000085', 'Física', FISICA)));
    assert.deepEqual(vagas.r.alertas, []);
    assert.equal(vagas.r.guardado, true);
});

test('R566: ler mais semanas, ou menos, não é uma mudança de horário', () => {
    const com = (/** @type {any[]} */ eventos, /** @type {string} */ horario) => retrato(uc('01000068', 'Álgebra', [turma('TP1', 0, 9, { eventos, horario })]));
    const curto = com(aulas(0, 9, 6), 'seg 9:00–11:00');
    const longo = com([...aulas(0, 9, 10), ...aulas(80, 14, 1)], 'seg 9:00–11:00, qui 14:00–16:00');
    for (const [a, b] of [[curto, longo], [longo, curto]]) assert.deepEqual(compararRetratos(a, b).alteracoes, []);
    const mudou = com(aulas(2, 9, 6), 'qua 9:00–11:00');
    assert.deepEqual(compararRetratos(curto, mudou).alteracoes.map(a => a.tipo), ['horario']);
    const semAulasLidas = com([], 'ter 9:00–11:00');
    assert.deepEqual(compararRetratos(com([], 'seg 9:00–11:00'), semAulasLidas).alteracoes.map(a => a.tipo), ['horario'], 'sem as aulas, vale o resumo');
});

test('R566: a verificação diária fica ativa até as inscrições abrirem, e só então termina', async () => {
    assert.equal(aAcompanhar(antes, HOJE), true, 'tudo publicado, por abrir');
    assert.equal(aAcompanhar(antes, DEPOIS), false, 'já abriram');
    assert.equal(aAcompanhar(retrato(uc('1', 'x', [], { porPublicar: true })), DEPOIS), true, 'abertas, com turmas por publicar');
    assert.equal(aAcompanhar(null, HOJE), false);
    const base = pastaTemporaria();
    try {
        const pasta = path.join(base, 'retratos'), casa = path.join(base, 'casa');
        const sistema = { plataforma: 'darwin', casa, raiz: base, uid: 501, node: '/usr/local/bin/node', executar: () => ({ status: 0 }) };
        const plist = path.join(casa, 'Library', 'LaunchAgents', `${ETIQUETA}.plist`);
        guardarRetrato(antes, { pasta, agora: HOJE });
        ativar(sistema);
        const correr = (/** @type {Date} */ agora) => verificar({ sistema, pasta, agora: () => agora, avisar: async () => true, vigiar: async () => ({ estado: 'completo', motivo: null, alertas: [] }) });
        assert.equal((await correr(HOJE)).terminou, false);
        assert.ok(fs.existsSync(plist));
        assert.equal((await correr(DEPOIS)).terminou, true);
        assert.equal(fs.existsSync(plist), false);
    } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

test('R566: o relatório diz os períodos, os tipos do site e a forma dos códigos das cadeiras, sem dados pessoais', () => {
    const r = montarRetrato(paginasDoCurso([...CURSOS.codigos, ...CURSOS.regimes.map(c => ({ ...c, nome: `Outra ${c.nome}` }))]));
    const texto = linhasDoRelatorio(r, /** @type {any} */ (propostaDeTurmas(r)), { versao: 'x', hoje: '2027-01-10' }).join('\n');
    assert.match(texto, /^Códigos de cadeira: N com 8 algarismos ×\d+\.$/m);
    assert.match(texto, /^Períodos: .*Anual ×1.*4\.º Trimestre ×1/m);
    assert.match(texto, /tipos no site: TP ×2, PL ×1/);
    assert.deepEqual(problemasDeAnonimato(texto, r), []);
    const estranho = montarRetrato(paginasDoCurso([{ ...CURSOS.uma[0], regime: 'Bloco da Joana' }]));
    assert.doesNotMatch(linhasDoRelatorio(estranho, null, { versao: 'x', hoje: 'y' }).join('\n'), /Joana/, 'um período desconhecido só mostra a forma');
});

test('R566: o iA sugere o relatório quando encontra algo que não reconhece, e só então', () => {
    const r = (/** @type {string} */ motivo) => /** @type {any} */ ({ estado: 'ok', retrato: antes, proposta: { estado: 'ok', escolhas: [], excluidas: [{ uc: 'Álgebra', motivo }], sobreposicoes: [], config: { unidadesCurriculares: [] } } });
    const tem = (/** @type {string} */ motivo) => linhasDoAutopiloto(r(motivo)).some(l => l.includes('/compatibilidade'));
    for (const m of ['pagina-desconhecida', 'horario-desconhecido', 'tipo-sem-perfil', 'turmas-desconhecidas']) assert.equal(tem(m), true, m);
    for (const m of ['sem-turmas', 'inscricoes-fechadas', 'nao-pedida', 'sem-horario']) assert.equal(tem(m), false, m);
});

/** Uma cópia mínima do projeto, com um relatório escrito. */
function copia() {
    const raiz = pastaTemporaria();
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "9.9.9";\n');
    fs.writeFileSync(path.join(raiz, 'instalar.sh'), 'BASE_URL="https://exemplo.invalid"\n');
    fs.mkdirSync(path.join(raiz, 'outputs'));
    fs.writeFileSync(path.join(raiz, 'outputs', 'compatibilidade-2027-01-09.txt'), 'antigo\n');
    fs.writeFileSync(path.join(raiz, 'outputs', 'compatibilidade-2027-01-10.txt'), 'UCs na lista: 3\n');
    fs.writeFileSync(path.join(raiz, 'agendador.log'), 'linha do agendador\n');
    fs.mkdirSync(path.join(raiz, '.config', 'sniper'), { recursive: true });
    return raiz;
}
const acesso = { canal: 'beta', segredo: 'segredo-de-teste' };

test('R566: o diagnóstico leva o relatório mais recente; o envio do relatório leva só o relatório', async () => {
    const raiz = copia();
    try {
        assert.equal(montarDiagnostico({ raiz, casa: raiz, acesso }).ficheiros['compatibilidade.txt'], 'UCs na lista: 3\n');
        /** @type {any[]} */
        const pedidos = [];
        const pedir = /** @type {any} */ (async (/** @type {string} */ url, /** @type {any} */ o) => { pedidos.push(JSON.parse(o.body)); return { status: 201, text: async () => '{"codigo":"ABC"}' }; });
        /** @type {string[]} */
        const ecra = [];
        const enviar = (/** @type {string} */ resposta) => enviarDiagnostico({ raiz, casa: raiz, env: { SNIPER_BASE_URL: 'https://exemplo.invalid' }, acesso, so: 'compatibilidade.txt', escrever: t => { ecra.push(t); }, perguntar: async () => resposta, pedir });
        assert.deepEqual(await enviar('não'), { enviado: false });
        assert.equal(pedidos.length, 0);
        assert.deepEqual(await enviar('sim'), { enviado: true, codigo: 'ABC' });
        assert.deepEqual(Object.keys(pedidos[0].ficheiros), ['compatibilidade.txt']);
        assert.doesNotMatch(ecra.join('\n'), /agendador/);
    } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
});

test('R566: sem ligação de beta tester não se oferece o envio; com ela, uma falha de rede não estraga o relatório', async () => {
    /** @type {string[]} */
    const ecra = [];
    const escrever = (/** @type {string} */ t) => { ecra.push(t); };
    await oferecerEnvio({ acesso: null, escrever, enviar: async () => { throw new Error('não devia'); } });
    assert.match(ecra.join('\n'), /Podes enviá-lo a quem mantém o sniper/);
    ecra.length = 0;
    await oferecerEnvio({ acesso, escrever, enviar: async () => { throw new Error('fetch failed'); } });
    assert.match(ecra.join('\n'), /Não foi possível enviar o relatório \(fetch failed\)\. O ficheiro ficou guardado/);
});

test('R566: os textos dos avisos sem pormenor não mudam', () => {
    assert.equal(textoDoAviso(/** @type {any} */ ({ uc: '01000068', turma: 'TP1', motivo: 'escolhida-fechou', alteracoes: [] })), 'UC 01000068 TP1: a turma escolhida ficou sem vagas');
});
