'use strict';
// R541 (D465): a caça às vagas. A decisão e o ciclo com uma sessão falsa, e o comando inteiro num processo à parte contra o mock (nunca o site real).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { cacar, decidirUC, pausaDaCaca, MAX_RECUSAS_SEGUIDAS } = require('../src/cacaAsVagas');
const { lerArgumentos, aberturaPorVir } = require('../src/caca-cli');
const { arrancarMock } = require('./ajudas/mock');
const { chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');
const { avaliar } = require('../scripts/claude-guarda');

const UC = { nome: 'UC A', opcoes: ['TP1', 'TP2', 'TP3'] };
const PERFIS = { nome: 'UC B', perfis: { TP: ['TP1', 'TP2'], PL: ['PL1', 'PL2'] } };
const decidir = (uc, naLista, registo) => decidirUC({ uc, naLista, registo });

test('só se inscreve numa UC em que a lista não mostra turma nenhuma', () => {
    for (const vazio of ['', ' ', '-', '—']) assert.equal(decidir(UC, vazio).acao, 'inscrever', JSON.stringify(vazio));
    const comTurma = decidir(UC, 'TP3');
    assert.equal(comTurma.acao, 'avisar');
    assert.deepEqual(comTurma.turmas, ['TP1', 'TP2'], 'só as que preferia à sua');
    assert.equal(decidir(UC, 'TP1').acao, 'nada', 'já tem a primeira escolha');
    assert.equal(decidir(UC, 'TP9').acao, 'avisar', 'uma turma fora do config também conta como turma');
});

test('uma lista ilegível, estranha ou que contradiz o registo não deixa gravar', () => {
    assert.equal(decidir(UC, null).acao, 'nada');
    assert.equal(decidir(UC, undefined).acao, 'nada');
    assert.equal(decidir(UC, 'Em lista de espera').acao, 'avisar');
    assert.equal(decidir(UC, '', { uc: 'UC A', fase: 'confirmada', turma: 'TP1' }).acao, 'avisar', 'já o tinha inscrito: a pessoa pode ter saído de propósito');
});

test('uma gravação por confirmar: a lista confirma-a, ou só se avisa', () => {
    const incerta = { uc: 'UC A', fase: 'incerta', tentativa: ['TP2'] };
    assert.deepEqual([decidir(UC, 'TP2', incerta).acao, decidir(UC, 'TP2', incerta).turmas], ['confirmar', ['TP2']]);
    assert.equal(decidir(UC, 'TP3', incerta).acao, 'avisar');
    assert.equal(decidir(PERFIS, 'TP1', { uc: 'UC B', fase: 'incerta', tentativa: ['TP1', 'PL1'] }).acao, 'avisar', 'só metade: não se mexe');
    assert.equal(decidir(UC, '-', incerta).acao, 'inscrever', 'sem turma na lista, o motor reconcilia antes de gravar');
});

test('uma UC com vários tipos só se completa se foi o sniper a deixá-la a meio', () => {
    const parcial = { uc: 'UC B', fase: 'pendente', parcial: true, turmas: ['TP2'], faltam: ['PL'] };
    const d = decidir(PERFIS, 'TP2', parcial);
    assert.equal(d.acao, 'inscrever');
    assert.deepEqual(d.turmas, ['PL1', 'PL2'], 'não volta a mexer na TP');
    assert.equal(decidir(PERFIS, 'TP2').acao, 'avisar', 'a TP foi a pessoa que a escolheu');
    assert.deepEqual(decidir(PERFIS, 'TP2').turmas, ['TP1', 'PL1', 'PL2']);
    assert.equal(decidir(PERFIS, 'TP1', parcial).acao, 'avisar', 'a lista já não é a que o sniper deixou');
    assert.equal(decidir(PERFIS, 'TP1 e PL1').acao, 'nada');
});

/**
 * Uma sessão falsa: `voltas[i]` diz o que a lista e as páginas mostram na volta i (a última repete-se).
 * @param {any[]} voltas @param {any} [opcoes] @returns {Promise<any>}
 */
function cenario(voltas, { resultado = () => ({ sucesso: true, turma: 'TP2' }), ucs = [UC], registos = {}, ...op } = {}) {
    let i = -1;
    let relogio = 0;
    /** @type {Record<string, any>} */
    const r = { gravou: [], avisos: [], linhas: [], aberturas: 0, fechos: 0, pausas: [], confirmou: [] };
    const atual = () => voltas[Math.min(i, voltas.length - 1)];
    const abrir = async () => {
        r.aberturas++;
        return {
            lerLista: async lista => { i++; if (atual().erro) throw new Error(atual().erro); return new Map(lista.map(u => [u.nome, atual().lista?.[u.nome] ?? ''])); },
            vagasDe: async uc => atual().vagas?.[uc.nome] ?? [],
            inscrever: async uc => { r.gravou.push(uc.nome); return resultado(uc, r.gravou.length); },
            confirmar: (uc, turmas) => { r.confirmou.push([uc.nome, turmas]); },
            fechar: async () => { r.fechos++; }
        };
    };
    const corrida = cacar({ ucs, registoDe: n => registos[n], abrir, inscreverSozinho: true, simular: false, intervaloMs: 60_000, duracaoMs: (voltas.length - 1) * 60_000,
        log: m => r.linhas.push(m), avisar: (t, c) => r.avisos.push(`${t} | ${c}`), agora: () => relogio, dormir: async ms => { r.pausas.push(ms); relogio += ms; }, ...op });
    return corrida.then(fim => ({ ...r, ...fim, avisos: r.avisos.filter(a => !/^A caça às vagas acabou/.test(a)) })); // R547: o aviso do fim tem os testes dele
}

test('apanha a vaga quando ela abre, avisa, e acaba quando não há mais nada a esperar', async () => {
    const r = await cenario([{ vagas: {} }, { vagas: { 'UC A': ['TP1'] } }, { lista: { 'UC A': 'TP1' } }], { resultado: () => ({ sucesso: true, turma: 'TP1' }) });
    assert.deepEqual(r.gravou, ['UC A']);
    assert.deepEqual(r.apanhadas, [{ uc: 'UC A', turma: 'TP1' }]);
    assert.equal(r.fim, 'completo');
    assert.equal(r.avisos.length, 1);
    assert.match(r.avisos[0], /Vaga apanhada: UC A \| Estás inscrito na turma TP1/);
    assert.equal(r.fechos, r.aberturas, 'o browser fica sempre fechado');
});

test('sem o «sim» só avisa, uma vez por abertura, e volta a avisar se a vaga fechar e reabrir', async () => {
    const com = { vagas: { 'UC A': ['TP2'] } };
    const r = await cenario([com, com, { vagas: {} }, com], { inscreverSozinho: false });
    assert.deepEqual(r.gravou, []);
    assert.equal(r.avisos.length, 2);
    assert.match(r.avisos[0], /Vaga disponível: UC A \| Abriu vaga em TP2/);
});

test('com turma na UC nunca grava, mesmo com o «sim»: avisa só de uma turma melhor', async () => {
    const r = await cenario([{ lista: { 'UC A': 'TP2' }, vagas: { 'UC A': ['TP1', 'TP3'] } }]);
    assert.deepEqual(r.gravou, []);
    assert.equal(r.avisos.length, 1);
    assert.match(r.avisos[0], /TP1/);
    assert.doesNotMatch(r.avisos[0], /TP3/);
});

test('nunca em ciclo no «Gravar»: ao fim das recusas seguidas espera que a turma feche e reabra', async () => {
    const com = { vagas: { 'UC A': ['TP2'] } };
    const recusa = () => ({ sucesso: false, motivo: 'vaga esgotada' });
    const r = await cenario([com, com, com, com, com, com], { resultado: recusa });
    assert.equal(r.gravou.length, MAX_RECUSAS_SEGUIDAS);
    assert.equal(r.avisos.filter(a => /Vaga por apanhar/.test(a)).length, 1);
    const reabriu = await cenario([com, com, com, com, { vagas: {} }, com], { resultado: recusa });
    assert.equal(reabriu.gravou.length, MAX_RECUSAS_SEGUIDAS + 1);
});

test('quando o motor manda verificar à mão, não volta a tentar essa UC', async () => {
    const com = { vagas: { 'UC A': ['TP2'] } };
    const r = await cenario([com, com, com], { resultado: () => ({ sucesso: false, desistir: true, motivo: 'verifica à mão' }) });
    assert.equal(r.gravou.length, 1);
    assert.match(r.avisos[0], /Confirma à mão: UC A/);
});

test('em simulação diz que nada foi gravado e não repete', async () => {
    const com = { vagas: { 'UC A': ['TP2'] } };
    const r = await cenario([com, com, com], { simular: true, resultado: () => ({ sucesso: true, simulado: true, turma: 'TP2' }) });
    assert.equal(r.gravou.length, 1);
    assert.match(r.avisos[0], /simulação: nada foi gravado/);
});

test('uma falha recomeça com um browser novo e espera cada vez mais, até 15 minutos', async () => {
    const mau = { erro: 'net::ERR_INTERNET_DISCONNECTED' };
    const r = await cenario([mau, mau, { vagas: {} }], { duracaoMs: 60_000 * 7 });
    assert.equal(r.aberturas, 3);
    assert.equal(r.fechos, 3);
    assert.deepEqual(r.pausas.slice(0, 3), [120_000, 240_000, 60_000]);
    assert.equal(pausaDaCaca(60_000, 50), 15 * 60_000);
    assert.equal(pausaDaCaca(60_000, 0), 60_000);
});

test('com o login recusado duas vezes pára: insistir podia bloquear a conta', async () => {
    const mau = { erro: 'O site não aceitou o login: ao fim de 30 s continuava na página de entrada.' };
    const r = await cenario([mau, mau, mau, mau]);
    assert.equal(r.fim, 'login');
    assert.equal(r.aberturas, 2);
    assert.match(r.avisos[0], /A caça às vagas parou/);
});

test('sai da frente do agendador assim que aparece uma abertura marcada', async () => {
    let n = 0;
    const r = await cenario([{ vagas: {} }, { vagas: {} }, { vagas: {} }], { temAberturaMarcada: () => (++n > 1 ? '15/02/2027, 11:00' : null) });
    assert.equal(r.fim, 'abertura');
    assert.equal(r.aberturas, 1);
    assert.equal(r.fechos, 1);
});

test('uma gravação incerta que a lista confirma fica confirmada, sem gravar', async () => {
    const r = await cenario([{ lista: { 'UC A': 'TP2' } }], { registos: { 'UC A': { uc: 'UC A', fase: 'incerta', tentativa: ['TP2'] } } });
    assert.deepEqual(r.confirmou, [['UC A', ['TP2']]]);
    assert.deepEqual(r.gravou, []);
});

test('os argumentos: por omissão só avisa, e um engano não passa em silêncio', () => {
    assert.deepEqual(lerArgumentos([]), { inscrever: false, umaVez: false, dias: 7, intervaloSegundos: 60 });
    assert.equal(lerArgumentos(['--intervalo-segundos', '1']).intervaloSegundos, 30, 'o mínimo do vigia');
    assert.equal(lerArgumentos(['--dias', '400']).dias, 30);
    assert.throws(() => lerArgumentos(['--dias']), /número/);
    assert.throws(() => lerArgumentos(['--inscreve']), /Opção desconhecida/);
});

test('a abertura por vir: uma no futuro trava a caça, uma que passou não', () => {
    const agora = new Date('2027-02-15T12:00:00').getTime();
    assert.equal(aberturaPorVir({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [UC] }, agora), null);
    assert.match(String(aberturaPorVir({ diaExecucao: '2027-02-16', horaExecucao: '11:00', unidadesCurriculares: [UC] }, agora)), /16\/02/);
    const comDatas = { diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [UC, { ...PERFIS, diaExecucao: '2027-02-17', horaExecucao: '09:00' }] };
    assert.match(String(aberturaPorVir(comDatas, agora)), /17\/02/, 'basta uma UC por abrir');
});

test('a guarda do agente também trava a caça com o modo real armado', () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-caca-guarda-'));
    fs.writeFileSync(path.join(raiz, '.env'), 'DRY_RUN=false\n');
    const correr = command => avaliar({ tool_name: 'Bash', tool_input: { command } }, { raiz, env: {} }).bloquear;
    assert.equal(correr('npm run caca -- --inscrever'), true);
    assert.equal(correr('node src/caca-cli.js --inscrever'), true);
    assert.equal(correr('DRY_RUN=true npm run caca'), false);
    fs.rmSync(raiz, { recursive: true, force: true });
});

/**
 * O comando num processo à parte, numa pasta só dele, contra um mock acabado de arrancar.
 * @param {string[]} argumentos @param {{ modo?: string, dia?: string, inscritas?: Record<string, string>, estado?: any }} [opcoes]
 */
async function correrContraOMock(argumentos, { modo, dia = '2026-09-15', inscritas = {}, estado } = {}) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-caca-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({
        diaExecucao: dia, horaExecucao: '11:00:00',
        unidadesCurriculares: [{ nome: 'Estruturas Discretas', opcoes: ['TP2', 'TP3'] }, { nome: 'Análise Matemática I', opcoes: ['TP1', 'TP3'] }]
    }));
    if (estado) fs.writeFileSync(path.join(pasta, 'estado.json'), JSON.stringify(estado));
    const base = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, ...(process.env.PLAYWRIGHT_BROWSERS_PATH ? { PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH } : {}) };
    const { mock, porta, saida: saidaDoMock } = await arrancarMock({ env: { ...base, MOCK_DELAY_MS: '0', MOCK_INSCRITAS: JSON.stringify(inscritas) } });
    try {
        const filho = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'caca-cli.js'), ...argumentos], {
            cwd: pasta, stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...base, MOCK_BASE_URL: `http://localhost:${porta}`, HEADLESS: 'true', INFORESTUDANTE_USER: 'qualquer', INFORESTUDANTE_PASS: 'qualquer', ...(modo ? { DRY_RUN: modo } : {}) }
        });
        let texto = '';
        filho.stdout.on('data', d => { texto += d; });
        filho.stderr.on('data', d => { texto += d; });
        const codigo = await new Promise(r => { filho.on('close', r); });
        const ficheiroEstado = path.join(pasta, 'estado.json');
        return { codigo, texto, mock: saidaDoMock(), vivo: require('../src/aoVivo').lerAoVivo(path.join(pasta, 'ao-vivo.json')), estado: fs.existsSync(ficheiroEstado) ? JSON.parse(fs.readFileSync(ficheiroEstado, 'utf8')) : null };
    } finally {
        mock.kill();
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}
const gravadas = r => [...r.mock.matchAll(/"(\w+)" gravou a turma "([^"]+)"/g)].map(m => `${m[1]}:${m[2]}`);

test('contra o mock, armada: inscreve na UC sem turma e não toca na que já tem', { timeout: 120000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const estado = { versao: 1, atualizadoEm: null, ucs: { 'Estruturas Discretas': { uc: 'Estruturas Discretas', fase: 'falhada', sucesso: false, motivo: 'todas as opções esgotaram/falharam' } } };
    const r = await correrContraOMock(['--inscrever', '--uma-vez'], { modo: 'false', inscritas: { am1: 'TP3' }, estado });
    assert.equal(r.codigo, 0, r.texto);
    assert.deepEqual(gravadas(r), ['ed:TP3'], `${r.texto}\n${r.mock}`);
    assert.match(r.texto, /Análise Matemática I\] Vaga em TP1/);
    assert.equal(r.estado.ucs['Estruturas Discretas'].fase, 'confirmada');
    assert.equal(r.estado.ucs['Estruturas Discretas'].turma, 'TP3');
    // R567: a procura vê-se ao vivo, com as vagas de cada turma e a etapa de cada cadeira
    assert.deepEqual([r.vivo?.origem, r.vivo?.modo, r.vivo?.emCurso, r.vivo?.ronda], ['caca', 'gravacao', false, 1]);
    assert.equal(r.vivo?.cadeiras.find(c => c.nome === 'Estruturas Discretas')?.etapa, 'confirmada');
    assert.ok(Object.values(r.vivo?.vagas ?? {}).some(v => v.nome === 'Estruturas Discretas' && Object.keys(v.turmas).length > 1), JSON.stringify(r.vivo?.vagas));
});

test('contra o mock: sem o «sim», ou em simulação, nada se grava e o estado não muda', { timeout: 120000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const [soAvisa, simula] = await Promise.all([correrContraOMock(['--uma-vez'], { modo: 'false' }), correrContraOMock(['--inscrever', '--uma-vez'])]);
    for (const r of [soAvisa, simula]) {
        assert.equal(r.codigo, 0, r.texto);
        assert.deepEqual(gravadas(r), []);
        assert.equal(r.estado, null);
    }
    assert.match(soAvisa.texto, /só com aviso, sem inscrição/);
    assert.match(simula.texto, /SIMULAÇÃO/);
    assert.match(simula.texto, /em simulação/);
});

test('com uma abertura por vir recusa arrancar, sem abrir o site', { timeout: 60000 }, async () => {
    const r = await correrContraOMock(['--inscrever', '--uma-vez'], { dia: '2099-02-15' });
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /Tens uma abertura marcada/);
});

test('557: uma vaga que choca com uma turma que já tens não se tenta nem se avisa; as outras seguem', async () => {
    const { lerChoques } = require('../src/choques');
    const op = { ucs: [UC, { nome: 'UC C', opcoes: ['TP1'] }], choques: lerChoques({ choques: { 'UC A|TP2': ['UC C|TP1'] } }), resultado: () => ({ sucesso: true, turma: 'TP3' }) };
    const lista = { 'UC C': 'TP1' };
    const so = await cenario([{ lista, vagas: { 'UC A': ['TP2'] } }, { lista, vagas: { 'UC A': ['TP2'] } }], op);
    assert.deepEqual([so.gravou, so.avisos], [[], []]);
    const outra = await cenario([{ lista, vagas: { 'UC A': ['TP2', 'TP3'] } }, { lista: { ...lista, 'UC A': 'TP3' } }], op);
    assert.deepEqual(outra.gravou, ['UC A']);
    const livre = await cenario([{ lista: {}, vagas: { 'UC A': ['TP2'] } }, { lista: {}, vagas: {} }], op);
    assert.deepEqual(livre.gravou, ['UC A'], 'sem a turma da outra, a vaga serve');
});
