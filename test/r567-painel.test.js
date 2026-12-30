const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { criarPainel } = require('../src/painel');
const { criarAoVivo, lerAoVivo } = require('../src/aoVivo');
const { criarEstadoAgendador } = require('../src/estadoAgendador');
const { CURSOS, paginasDoCurso, fonteDoCurso } = require('./ajudas/cursos');
const { lerPlataforma } = require('../src/lerPlataforma');
const { arrancarMock } = require('./ajudas/mock');
const { chromiumInstalado, pastaDosBrowsers, SEM_CHROMIUM } = require('./ajudas/browsers');

// R567 (D501): um objeto só com tudo o que se sabe, para a CLI. Só leitura, sem segredos, e diz a hora do que leu.
const RAIZ = path.join(__dirname, '..');
const pastaNova = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-painel-')));
const escrever = (raiz, nome, v) => { const c = path.join(raiz, nome); fs.mkdirSync(path.dirname(c), { recursive: true }); fs.writeFileSync(c, typeof v === 'string' ? v : JSON.stringify(v)); return c; };
const semVerificacao = () => ({ disponivel: true, ativa: true, ultima: null });
const painel = (/** @type {string} */ raiz, mais = {}) => /** @type {() => any} */ (criarPainel({ raiz, env: {}, verificacao: semVerificacao, ...mais }));

/** @returns {Promise<any>} */
async function retratoDe(/** @type {any} */ curso) {
    const r = await lerPlataforma({ fonte: fonteDoCurso(paginasDoCurso(curso)) });
    return r.retrato;
}
/** @param {any} retrato Uma configuração com a primeira turma de cada tipo, e as outras como alternativas. */
const configDe = retrato => ({
    diaExecucao: '2099-02-08', horaExecucao: '10:00', notificacao: { ativa: true, ntfyTopic: 'topico-privado-xyz' },
    unidadesCurriculares: retrato.ucs.filter(u => u.turmas.length).map(u => {
        /** @type {Record<string, string[]>} */
        const perfis = {};
        for (const t of u.turmas) (perfis[String(/^[A-Z/]+/.exec(t.codigo)?.[0])] ??= []).push(t.codigo);
        return { nome: u.nome, perfis };
    })
});

test('uma pasta vazia dá um painel vazio, sem lançar e sem inventar nada', () => {
    const p = painel(pastaNova())();
    assert.equal(p.configuracao, 'em-falta');
    assert.deepEqual([p.cadeiras, p.aberturas, p.agendador, p.aoVivo, p.leitura, p.semana.aulas], [[], [], null, null, null, []]);
});

test('com a configuração e a última leitura: cada cadeira com turmas, vagas, a hora da leitura e a semana', async () => {
    const raiz = pastaNova(), retrato = await retratoDe(CURSOS.medicina);
    escrever(raiz, 'config.json', configDe(retrato));
    escrever(raiz, 'retratos/padrao/ultimo.json', retrato);
    const p = /** @type {any} */ (painel(raiz)());
    assert.equal(p.configuracao, 'ok');
    assert.equal(p.cadeiras.length, retrato.ucs.filter(u => u.turmas.length).length);
    for (const c of p.cadeiras) {
        const u = retrato.ucs.find(x => x.nome === c.nome);
        assert.equal(c.codigo, u.codigo);
        assert.ok(c.sigla && c.sigla !== '?');
        for (const e of c.escolhas) {
            assert.equal(e.vagas, u.turmas.find(t => t.codigo === e.turma).vagas);
            assert.equal(e.vagasEm, p.leitura.em);
        }
    }
    assert.equal(new Set(p.cadeiras.map(c => c.sigla)).size, p.cadeiras.length);
    assert.ok(p.semana.aulas.length > 0);
    assert.ok(p.semana.aulas.every(a => /^\d\d:\d\d$/.test(a.inicio) && a.rotulo.includes(' ')));
    assert.equal(p.aberturas[0].em, '2099-02-08T10:00:00.000Z');
    assert.ok(!JSON.stringify(p).includes('topico-privado'));
});

test('as vagas vistas agora ganham às da última leitura; as do simulador e as mais antigas não', async () => {
    const raiz = pastaNova(), retrato = await retratoDe(CURSOS.medicina);
    escrever(raiz, 'config.json', configDe(retrato));
    const lido = escrever(raiz, 'retratos/padrao/ultimo.json', retrato);
    const uc = retrato.ucs.find(u => u.turmas.length), turma = uc.turmas[0].codigo;
    const canal = (em, ensaio) => escrever(raiz, 'ao-vivo.json', { versao: 1, pid: 1, origem: 'caca', ensaio, emCurso: true, atualizadoEm: em, vagas: { [uc.codigo]: { nome: uc.nome, em, turmas: { [turma]: { vagas: 1234, estado: 'livre' } } } } });
    const ler = () => painel(raiz)().cadeiras.find(c => c.nome === uc.nome).escolhas[0].vagas;
    fs.utimesSync(lido, new Date('2027-01-01T10:00:00Z'), new Date('2027-01-01T10:00:00Z'));
    canal('2027-01-02T10:00:00.000Z', false); assert.equal(ler(), 1234);
    canal('2027-01-02T10:00:00.000Z', true); assert.equal(ler(), uc.turmas[0].vagas);
    canal('2026-12-31T10:00:00.000Z', false); assert.equal(ler(), uc.turmas[0].vagas);
});

test('593: cada turma leva o maior número de vagas que já se leu nela: o dos retratos guardados, o da última leitura e os que este painel já viu', async () => {
    const raiz = pastaNova(), retrato = await retratoDe(CURSOS.medicina), uc = retrato.ucs.find(u => u.turmas.length), [turma, outra] = uc.turmas.map(t => t.codigo);
    const com = (/** @type {number | null} */ n) => ({ ...retrato, ucs: retrato.ucs.map(u => (u === uc ? { ...u, turmas: u.turmas.map(t => (t.codigo === turma ? { ...t, vagas: n } : t)) } : u)) });
    escrever(raiz, 'config.json', configDe(retrato));
    escrever(raiz, 'retratos/padrao/2027-01-01.json', com(60)); escrever(raiz, 'retratos/padrao/2027-01-02.json', '{ estragado'); escrever(raiz, 'retratos/padrao/outro.json', com(999));
    escrever(raiz, 'retratos/padrao/ultimo.json', com(12));
    const ler = painel(raiz), da = () => ler().cadeiras.find(c => c.nome === uc.nome).escolhas[0];
    assert.deepEqual([da().vagas, da().vagasMaximas[turma]], [12, 60]);
    if (outra && da().alternativas.includes(outra)) assert.equal(da().vagasMaximas[outra], uc.turmas[1].vagas);
    const agora = (/** @type {number} */ n) => { const em = new Date(Date.now() + 60_000).toISOString(); escrever(raiz, 'ao-vivo.json', { versao: 1, pid: 1, origem: 'caca', ensaio: false, emCurso: true, atualizadoEm: em, vagas: { [uc.codigo]: { nome: uc.nome, em, turmas: { [turma]: { vagas: n, estado: 'livre' } } } } }); };
    agora(80); assert.deepEqual([da().vagas, da().vagasMaximas[turma]], [80, 80]);
    agora(5); assert.deepEqual([da().vagas, da().vagasMaximas[turma]], [5, 80]); // gastaram-se: o máximo fica
    const vazio = pastaNova(); escrever(vazio, 'config.json', configDe(retrato));
    assert.deepEqual(painel(vazio)().cadeiras[0].escolhas[0].vagasMaximas, {}); // sem leituras não se inventa nada
});

test('um canal de um processo que morreu não conta como ativo, e a etapa dele não se mostra', () => {
    const raiz = pastaNova();
    escrever(raiz, 'config.json', { diaExecucao: '2099-02-08', horaExecucao: '10:00', unidadesCurriculares: [{ nome: 'Álgebra', opcoes: ['TP1', 'TP2'] }] });
    let t = Date.parse('2027-02-08T10:00:00Z');
    const vivo = criarAoVivo({ caminho: path.join(raiz, 'ao-vivo.json'), agora: () => t, intervaloMs: 1 });
    vivo.comecar({ origem: 'inscrever', cadeiras: ['Álgebra'] });
    vivo.etapa('Álgebra', 'gravar', { turma: 'TP1' });
    vivo.terminar();
    const ficheiro = path.join(raiz, 'ao-vivo.json');
    fs.writeFileSync(ficheiro, JSON.stringify({ ...JSON.parse(fs.readFileSync(ficheiro, 'utf8')), emCurso: true }));
    const ler = painel(raiz, { agora: () => new Date(t) });
    assert.equal(ler().aoVivo.ativo, true);
    assert.equal(ler().cadeiras[0].etapa, 'gravar');
    t += 60_000;
    assert.equal(ler().aoVivo.ativo, false);
    assert.equal(ler().cadeiras[0].etapa, null);
});

test('a turma inscrita passa a ser a que conta, e as mudanças nos ficheiros veem-se na leitura seguinte', () => {
    const raiz = pastaNova();
    escrever(raiz, 'config.json', { diaExecucao: '2099-02-08', horaExecucao: '10:00', unidadesCurriculares: [{ nome: 'Álgebra', opcoes: ['TP1', 'TP2'] }] });
    const ler = painel(raiz);
    assert.equal(ler().cadeiras[0].escolhas[0].turma, 'TP1');
    assert.equal(ler().cadeiras[0].fase, 'pendente');
    escrever(raiz, 'estado.json', { versao: 1, ucs: { 'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true, turma: 'TP2', atualizadoEm: '2027-02-08T10:00:01.000Z' } } });
    const c = ler().cadeiras[0];
    assert.deepEqual([c.fase, c.turma, c.escolhas[0].turma, c.escolhas[0].alternativas], ['confirmada', 'TP2', 'TP2', ['TP1']]);
    escrever(raiz, 'config.json', '{ meio');
    assert.equal(ler().configuracao, 'invalida');
});

test('o agendador diz o relógio com a incerteza, o aquecimento, o fim e o que cada verificação viu', () => {
    const raiz = pastaNova();
    const estado = criarEstadoAgendador({ caminho: path.join(raiz, 'agendador.estado.json') });
    estado.atualizar({ fase: 'espera', desvioRelogioMs: 12, incertezaRelogioMs: 8, relogioEm: '2027-02-08T09:00:00.000Z', aquecimentoEm: '2027-02-08T09:50:00.000Z', fimEm: '2027-02-08T10:20:00.000Z', tentativa: 2, ciclo: 1, ciclos: 3, cadeiras: ['Álgebra', 4], verificacoes: [{ nome: 'Corrente', ok: true, detalhe: 'ligado à corrente', em: 'x', segredo: 'abc123' }, null, { nome: 3, ok: true }] });
    const a = painel(raiz)().agendador;
    assert.deepEqual([a.incertezaRelogioMs, a.tentativa, a.ciclo, a.ciclos, a.cadeiras], [8, 2, 1, 3, ['Álgebra']]);
    assert.deepEqual(a.verificacoes, [{ nome: 'Corrente', ok: true, detalhe: 'ligado à corrente', em: 'x' }]);
});

test('uma inscrição inteira contra o simulador vê-se ao vivo: respostas, etapas, ronda e vagas', { timeout: 120_000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const raiz = pastaNova();
    const { mock, porta } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    t.after(() => { mock.kill(); fs.rmSync(raiz, { recursive: true, force: true }); });
    escrever(raiz, 'config.json', { diaExecucao: '2099-02-08', horaExecucao: '10:00', unidadesCurriculares: [{ nome: 'Análise Matemática I', opcoes: ['TP1', 'TP2'] }, { nome: 'Tecnologias da Informática e Computadores', perfis: { TP: ['TP1'], PL: ['PL9', 'PL7'] } }] });
    const filho = spawn(process.execPath, [path.join(RAIZ, 'src', 'inscrever.js')], { cwd: raiz, env: { PATH: process.env.PATH, HOME: raiz, DRY_RUN: 'true', HEADLESS: 'true', MOCK_BASE_URL: `http://localhost:${porta}`, INFORESTUDANTE_USER: 'qualquer', INFORESTUDANTE_PASS: 'qualquer', TIMEOUT_ESPERA_MS: '20000', PLAYWRIGHT_BROWSERS_PATH: pastaDosBrowsers() } });
    let saida = '';
    filho.stdout.on('data', d => { saida += d; }); filho.stderr.on('data', d => { saida += d; });
    const vistos = [];
    const olhar = setInterval(() => { const v = lerAoVivo(path.join(raiz, 'ao-vivo.json')); if (v) vistos.push(v); }, 25);
    await new Promise(r => { filho.on('close', r); });
    clearInterval(olhar);
    const fim = lerAoVivo(path.join(raiz, 'ao-vivo.json'));
    assert.ok(fim, saida);
    assert.ok(vistos.some(v => v.emCurso), 'viu-se a meio');
    assert.equal(fim.emCurso, false);
    assert.equal(fim.modo, 'simulacao');
    assert.equal(fim.ensaio, true);
    assert.ok(fim.ligacao.pedidos > 5 && typeof fim.ligacao.medianaMs === 'number' && fim.ligacao.amostras.length > 3, JSON.stringify(fim.ligacao).slice(0, 200));
    assert.ok(fim.ronda >= 1);
    assert.ok(fim.cadeiras.length >= 2 && fim.cadeiras.every(c => c.etapa === 'simulada' && c.turma && c.tempos.abrir && c.tempos.marcar), JSON.stringify(fim.cadeiras) + saida);
});

// R571 (D505): o que os painéis passaram a dizer: a turma que se está a tentar, o plano B em uso, a sala, quantas turmas se leram e quando a corrida arrancou.
test('571: a turma que se está a tentar é a que se vê, com o plano B assinalado, e o bloco da semana muda com ela', async () => {
    const raiz = pastaNova(), retrato = await retratoDe(CURSOS.medicina), agora = new Date('2027-01-02T10:00:00Z');
    escrever(raiz, 'config.json', configDe(retrato));
    escrever(raiz, 'retratos/padrao/ultimo.json', retrato);
    const uc = configDe(retrato).unidadesCurriculares.find(u => Object.values(u.perfis).some(p => p.length > 1)), [primeira, segunda] = Object.values(uc.perfis).find(p => p.length > 1);
    const canal = (turma, em = agora) => escrever(raiz, 'ao-vivo.json', { versao: 1, pid: 1, origem: 'inscrever', ensaio: false, emCurso: true, atualizadoEm: em.toISOString(), cadeiras: [{ nome: uc.nome, etapa: 'marcar', desde: em.toISOString(), turma, tempos: {} }] });
    const ler = painel(raiz, { agora: () => agora }), ver = () => { const p = ler(), c = p.cadeiras.find(x => x.nome === uc.nome); return { e: c.escolhas.find(x => [primeira, segunda].includes(x.turma)), rotulos: p.semana.aulas.map(a => a.rotulo).filter(r => r.startsWith(`${c.sigla} `)) }; };
    canal(primeira); const antes = ver();
    assert.deepEqual([antes.e.turma, antes.e.planoB], [primeira, false]);
    canal(segunda); const depois = ver();
    assert.deepEqual([depois.e.turma, depois.e.planoB, depois.e.alternativas.includes(primeira)], [segunda, true, true]);
    assert.ok(depois.rotulos.some(r => r.endsWith(` ${segunda}`)) && !depois.rotulos.some(r => r.endsWith(` ${primeira}`)), depois.rotulos.join());
    canal(segunda, new Date('2027-01-02T09:00:00Z'));
    assert.deepEqual([ver().e.turma, ver().e.planoB], [primeira, false], 'uma corrida que já morreu não conta');
    escrever(raiz, 'estado.json', { ucs: { [uc.nome]: { fase: 'confirmada', inscrito: true, turma: segunda } } });
    assert.deepEqual([ver().e.turma, ver().e.planoB], [segunda, true], 'inscrita no plano B');
});

test('571: a leitura conta as turmas, e cada turma traz a sala que o horário diz', async () => {
    const raiz = pastaNova(), retrato = await retratoDe(CURSOS.medicina);
    const uc = retrato.ucs.find(u => u.turmas.some(t => t.eventos?.length)), turma = uc.turmas.find(t => t.eventos?.length);
    for (const ev of turma.eventos) ev.titulo = `XPTO${turma.codigo}(DEI - C5.4)`;
    escrever(raiz, 'config.json', { ...configDe(retrato), unidadesCurriculares: [{ nome: uc.nome, perfis: { [String(/^[A-Z/]+/.exec(turma.codigo)?.[0])]: [turma.codigo] } }] });
    escrever(raiz, 'retratos/padrao/ultimo.json', retrato);
    const p = painel(raiz)();
    assert.equal(p.leitura.turmas, retrato.ucs.reduce((n, u) => n + u.turmas.length, 0));
    assert.equal(p.cadeiras[0].escolhas[0].sala, 'DEI - C5.4');
    for (const ev of turma.eventos) ev.titulo = 'sem sala';
    escrever(raiz, 'retratos/padrao/ultimo.json', { ...retrato, x: 1 });
    assert.equal(painel(raiz)().cadeiras[0].escolhas[0].sala, null);
});

test('571: o agendador diz quando arrancou, e o estado guarda-o até ao fim', () => {
    const caminho = path.join(pastaNova(), 'agendador.estado.json'), estado = criarEstadoAgendador({ caminho });
    estado.atualizar({ fase: 'arranque', iniciadoEm: '2027-01-02T10:00:00.000Z' });
    estado.atualizar({ fase: 'espera' });
    assert.equal(JSON.parse(fs.readFileSync(caminho, 'utf8')).iniciadoEm, '2027-01-02T10:00:00.000Z');
    assert.match(fs.readFileSync(path.join(RAIZ, 'src/agendar.js'), 'utf8'), /fase: 'arranque'[^\n]*iniciadoEm: new Date\(\)\.toISOString\(\)/);
});
