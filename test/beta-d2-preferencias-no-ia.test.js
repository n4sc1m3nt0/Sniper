'use strict';
// D2 (decisão 20 da R440, U2): o passo «As tuas preferências» no iA. Um aluno novo não tem config.json, e as preferências só se escreviam à mão
// lá dentro: o iA organizava sem os critérios dele. Agora a CLI faz quatro perguntas simples e passa as respostas ao autopiloto
// (`--preferencias livres=seg,sex;periodo=manha;almoco=sim;buracos=sim`); o núcleo traduz, junta às do config (as respostas mandam nas quatro;
// o resto fica: horas indisponíveis, calendário, pesos, docentes), propõe com elas e guarda-as no config.json com o mesmo «sim» da proposta.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { lerPreferenciasSimples, paraPreferenciasHorario, juntarPreferencias, resumoDasPreferencias } = require('../src/preferenciasSimples');
const { preferenciasDosArgumentos } = require('../src/autopiloto-cli');
const { diffDeConfig, aplicarProposta } = require('../src/aplicarProposta');
const { linhasDoDiff } = require('../src/autopiloto');

test('D2: lê as respostas da CLI', () => {
    assert.deepEqual(lerPreferenciasSimples('livres=seg,sex;periodo=manha;almoco=sim;buracos=nao'),
        { diasLivres: ['seg', 'sex'], periodo: 'manha', almoco: true, buracos: false });
    assert.deepEqual(lerPreferenciasSimples('livres=sab;periodo=qualquer;almoco=nao;buracos=nao').diasLivres, ['sáb'], 'sábado sem acento na linha de comandos, com acento no config');
    assert.deepEqual(lerPreferenciasSimples('livres=;periodo=qualquer;almoco=nao;buracos=sim'),
        { diasLivres: [], periodo: 'qualquer', almoco: false, buracos: true });
});

test('D2: recusa respostas mal escritas, com a razão (nunca adivinha)', () => {
    assert.throws(() => lerPreferenciasSimples('livres=dom;periodo=manha;almoco=sim;buracos=sim'), /dia/);
    assert.throws(() => lerPreferenciasSimples('livres=seg;periodo=madrugada;almoco=sim;buracos=sim'), /periodo/);
    assert.throws(() => lerPreferenciasSimples('livres=seg;periodo=manha;almoco=talvez;buracos=sim'), /almoco/);
    assert.throws(() => lerPreferenciasSimples('livres=seg;periodo=manha;almoco=sim'), /falta «buracos»/);
    assert.throws(() => lerPreferenciasSimples('livres=seg;livres=ter;periodo=manha;almoco=sim;buracos=sim'), /«livres» repetido/);
    assert.throws(() => lerPreferenciasSimples('livres=seg;periodo=manha;almoco=sim;buracos=sim;x=1'), /x/);
    assert.throws(() => lerPreferenciasSimples('livres=seg,seg;periodo=manha;almoco=sim;buracos=sim'), /repetido/);
});

test('D2: traduz para as preferências de horário do otimizador', () => {
    assert.deepEqual(paraPreferenciasHorario({ diasLivres: ['sex'], periodo: 'manha', almoco: true, buracos: true }), {
        diasLivres: ['sex'], janelasPreferidas: [{ inicio: '08:00', fim: '13:00' }],
        almocoLivre: { inicio: '12:00', fim: '14:30', minutos: 60 }, buracoMaximo: 90
    });
    assert.deepEqual(paraPreferenciasHorario({ diasLivres: [], periodo: 'tarde', almoco: false, buracos: false }), {
        diasLivres: [], janelasPreferidas: [{ inicio: '13:00', fim: '20:00' }]
    });
    assert.deepEqual(paraPreferenciasHorario({ diasLivres: [], periodo: 'qualquer', almoco: false, buracos: false }), { diasLivres: [] });
});

test('D2: as respostas mandam nas quatro perguntas; o resto do config fica', () => {
    const doConfig = {
        diasLivres: ['qua'], janelasPreferidas: [{ inicio: '09:00', fim: '11:00' }], almocoLivre: { inicio: '12:00', fim: '13:00', minutos: 30 }, buracoMaximo: 30,
        indisponiveis: [{ nome: 'Emprego', dias: ['ter'], inicio: '18:00', fim: '22:00' }], calendarioIcs: 'eu.ics', pesos: { diaLivre: 20 }, docentes: { evitar: ['X'] }
    };
    const junto = juntarPreferencias(doConfig, { diasLivres: ['sex'], periodo: 'qualquer', almoco: false, buracos: false });
    assert.deepEqual(junto, {
        indisponiveis: doConfig.indisponiveis, calendarioIcs: 'eu.ics', pesos: { diaLivre: 20 }, docentes: { evitar: ['X'] }, diasLivres: ['sex']
    });
});

test('D2: um resumo de uma linha, para o diff e para o ecrã', () => {
    assert.equal(resumoDasPreferencias({ diasLivres: ['seg', 'sex'], janelasPreferidas: [{ inicio: '08:00', fim: '13:00' }], almocoLivre: { inicio: '12:00', fim: '14:30', minutos: 60 }, buracoMaximo: 90 }),
        'dias livres: seg, sex · aulas 08:00–13:00 · almoço livre · buracos até 90 min');
    assert.equal(resumoDasPreferencias({}), 'sem preferências');
    assert.equal(resumoDasPreferencias(undefined), 'sem preferências');
});

test('D2: o autopiloto lê --preferencias (com espaço ou =); sem a opção não há nada', () => {
    assert.equal(preferenciasDosArgumentos(['--ucs', '12345678']), undefined);
    assert.deepEqual(preferenciasDosArgumentos(['--preferencias', 'livres=sex;periodo=qualquer;almoco=nao;buracos=nao']), { diasLivres: ['sex'], periodo: 'qualquer', almoco: false, buracos: false });
    assert.deepEqual(preferenciasDosArgumentos(['--preferencias=livres=;periodo=tarde;almoco=sim;buracos=nao']), { diasLivres: [], periodo: 'tarde', almoco: true, buracos: false });
    assert.throws(() => preferenciasDosArgumentos(['--preferencias']), /preferencias/);
});

test('D2: o diff mostra a mudança das preferências, e o «sim» guarda-as no config.json (o resto fica)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-d2-'));
    try {
        const caminho = path.join(pasta, 'cfg.json');
        const atual = { diaExecucao: '2027-02-15', horaExecucao: '11:00:00', notificacao: { ativa: false }, unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }], preferenciasHorario: { diasLivres: ['qua'], indisponiveis: [] } };
        fs.writeFileSync(caminho, JSON.stringify(atual));
        const novas = { diasLivres: ['sex'], indisponiveis: [] };
        const proposta = { config: { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }], preferenciasHorario: novas } };
        const diff = diffDeConfig(atual, proposta.config);
        assert.equal(diff.igual, false);
        assert.deepEqual(diff.preferencias, { de: 'dias livres: qua', para: 'dias livres: sex' });
        assert.ok(linhasDoDiff(diff).includes('DIFF ~ Preferências: dias livres: qua -> dias livres: sex'));
        const r = aplicarProposta(proposta, { caminho, pastaDeCopias: path.join(pasta, 'anteriores'), sim: true });
        assert.equal(r.escrito, true, JSON.stringify(r));
        const escrito = JSON.parse(fs.readFileSync(caminho, 'utf8'));
        assert.deepEqual(escrito.preferenciasHorario, novas);
        assert.deepEqual(escrito.notificacao, { ativa: false });
        // Sem preferências na proposta (o caminho antigo), as do config ficam como estão.
        assert.equal(diffDeConfig(atual, { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }] }).igual, true);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('D2: com o passo, a proposta escrita leva as preferências (para o mesmo «sim» as guardar); sem ele, não', async () => {
    const { prepararProposta } = require('../src/autopiloto');
    const DIR = path.join(__dirname, 'fixtures', 'real');
    const ler = (/** @type {string} */ nome) => fs.readFileSync(path.join(DIR, nome), 'utf8');
    const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
    const fonte = { lista: async () => ler('lista.html'), pagina: async (/** @type {any} */ uc) => ({ html: ler(FICHEIROS[uc.posicao - 1]), feed: JSON.parse(ler(FICHEIROS[uc.posicao - 1].replace('.html', '-feed.json'))) }) };
    const preferencias = juntarPreferencias({}, { diasLivres: ['sex'], periodo: 'manha', almoco: false, buracos: false });
    for (const guardarPreferencias of [true, false]) {
        const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-d2-'));
        try {
            const r = await prepararProposta({ fonte, ucs: ['01000068'], pasta, agendadorAtivo: () => ({ ativo: false }), preferencias, guardarPreferencias });
            assert.equal(r.estado, 'ok');
            const escrita = JSON.parse(fs.readFileSync(/** @type {string} */ (r.caminho), 'utf8'));
            if (guardarPreferencias) assert.deepEqual(escrita.preferenciasHorario, preferencias);
            else assert.equal('preferenciasHorario' in escrita, false);
        } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
    }
});
