'use strict';
// P2d-1 (C3.11, D278): os custos do conjunto do horário (buracos entre aulas, máximo de horas por dia, almoço livre). Não se somam por turma nem por par
// de turmas: dependem de todas as aulas de um dia, por isso calculam-se com o horário inteiro e a pesquisa com poda só os conta nas folhas (o limite
// inferior deles é 0). Tem de dar sempre a mesma saída que a pesquisa exaustiva.
const test = require('node:test');
const assert = require('node:assert/strict');
const { custosDoDia, validarCustosDoDia } = require('../src/custosDoDia');
const { otimizarOpcoes, otimizarOpcoesExaustivo, otimizarComEstatistica } = require('../src/otimizador');
const { validarConfig } = require('../src/config');
const { cenarioSintetico, gerador } = require('../src/espacoDeProcura');

const PESOS = { buraco: 3, diaCarregado: 5, almoco: 4, edificio: 3 };
const texto = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' ');
/** Um evento no formato do feed: `ev('2027-02-15', '09:00', '10:00')` (15 de fevereiro de 2027 é uma segunda-feira). */
function ev(data, de, ate, extra = {}) {
    const [a, m, d] = data.split('-').map(Number);
    const [h1, m1] = de.split(':').map(Number);
    const [h2, m2] = ate.split(':').map(Number);
    const inicio = Date.UTC(a, m - 1, d, h1, m1) / 60000;
    const fim = Date.UTC(a, m - 1, d, h2, m2) / 60000;
    return { inicio, fim, inicioStr: texto(inicio), fimStr: texto(fim), titulo: 'UC (TP1) Docente', ...extra };
}
const SEG = '2027-02-15';
const SEG2 = '2027-02-22';
const TER = '2027-02-16';

test('buracos: um buraco maior do que `buracoMaximo` pesa uma vez por buraco; igual ao máximo não pesa', () => {
    const eventos = [ev(SEG, '09:00', '10:00'), ev(SEG, '13:00', '14:00')];
    const r = custosDoDia(eventos, { buracoMaximo: 120 }, PESOS);
    assert.equal(r.pontuacao, 3);
    assert.equal(r.motivos.length, 1);
    assert.match(r.motivos[0], /buraco de 180 min/);
    assert.match(r.motivos[0], /seg 10:00–13:00/);
    assert.equal(custosDoDia(eventos, { buracoMaximo: 180 }, PESOS).pontuacao, 0);
    assert.equal(custosDoDia(eventos, {}, PESOS).pontuacao, 0, 'sem a preferência nada pesa');
});

test('buracos: só contam entre aulas do mesmo dia, e as aulas sobrepostas juntam-se (sem buraco entre elas)', () => {
    const doisDias = [ev(SEG, '09:00', '10:00'), ev(TER, '15:00', '16:00')];
    assert.equal(custosDoDia(doisDias, { buracoMaximo: 30 }, PESOS).pontuacao, 0);
    const sobrepostas = [ev(SEG, '09:00', '12:00'), ev(SEG, '10:00', '11:00'), ev(SEG, '12:00', '13:00')];
    assert.equal(custosDoDia(sobrepostas, { buracoMaximo: 0 }, PESOS).pontuacao, 0);
});

test('buracos: o mesmo buraco em duas semanas pesa duas vezes e vem num só motivo («2 vezes»)', () => {
    const eventos = [ev(SEG, '09:00', '10:00'), ev(SEG, '13:00', '14:00'), ev(SEG2, '09:00', '10:00'), ev(SEG2, '13:00', '14:00')];
    const r = custosDoDia(eventos, { buracoMaximo: 60 }, PESOS);
    assert.equal(r.pontuacao, 6);
    assert.equal(r.motivos.length, 1);
    assert.match(r.motivos[0], /2 vezes/);
});

test('as horas indisponíveis não são aulas: não criam buracos, dias carregados nem almoços ocupados; as aulas já inscritas contam', () => {
    const emprego = ev(SEG, '13:00', '14:00', { id: 'indisponivel', titulo: 'Indisponível: Emprego', inscrita: true });
    assert.equal(custosDoDia([ev(SEG, '09:00', '10:00'), emprego], { buracoMaximo: 60 }, PESOS).pontuacao, 0);
    const jaInscrita = ev(SEG, '13:00', '14:00', { id: '77', inscrita: true });
    assert.equal(custosDoDia([ev(SEG, '09:00', '10:00'), jaInscrita], { buracoMaximo: 60 }, PESOS).pontuacao, 3);
});

test('máximo por dia: um dia com mais horas de aulas do que `maxHorasPorDia` pesa uma vez; o igual ao máximo não pesa', () => {
    const dia = [ev(SEG, '08:00', '11:00'), ev(SEG, '11:00', '14:00'), ev(SEG, '14:00', '17:00')];
    const r = custosDoDia(dia, { maxHorasPorDia: 8 }, PESOS);
    assert.equal(r.pontuacao, 5);
    assert.match(r.motivos[0], /seg com 9h00 de aulas/);
    assert.equal(custosDoDia(dia, { maxHorasPorDia: 9 }, PESOS).pontuacao, 0);
    const sobrepostas = [ev(SEG, '08:00', '12:00'), ev(SEG, '10:00', '14:00')];
    assert.equal(custosDoDia(sobrepostas, { maxHorasPorDia: 6 }, PESOS).pontuacao, 0, 'as horas sobrepostas contam uma vez (6h de relógio)');
});

test('almoço: um dia com aulas sem `minutos` livres seguidos dentro da janela pesa uma vez; um dia sem aulas não pesa', () => {
    const almocoLivre = { inicio: '12:00', fim: '14:00', minutos: 60 };
    const apertado = [ev(SEG, '11:00', '13:00'), ev(SEG, '13:30', '15:00')];
    const r = custosDoDia(apertado, { almocoLivre }, PESOS);
    assert.equal(r.pontuacao, 4);
    assert.match(r.motivos[0], /sem 60 min livres entre 12:00 e 14:00 na seg/);
    const folgado = [ev(SEG, '11:00', '12:00'), ev(SEG, '13:30', '15:00')];
    assert.equal(custosDoDia(folgado, { almocoLivre }, PESOS).pontuacao, 0);
    const exato = [ev(SEG, '11:00', '12:00'), ev(SEG, '13:00', '15:00')];
    assert.equal(custosDoDia(exato, { almocoLivre }, PESOS).pontuacao, 0, 'exatamente 60 min livres chegam');
    assert.equal(custosDoDia([], { almocoLivre }, PESOS).pontuacao, 0);
    const soDeManha = [ev(SEG, '09:00', '11:00')];
    assert.equal(custosDoDia(soDeManha, { almocoLivre }, PESOS).pontuacao, 0, 'aulas fora da janela deixam-na toda livre');
});

test('os três custos somam-se e o resultado não depende da ordem dos eventos', () => {
    const eventos = [ev(SEG, '08:00', '11:00'), ev(SEG, '12:00', '14:30'), ev(SEG, '17:00', '19:00')];
    const prefs = { buracoMaximo: 30, maxHorasPorDia: 6, almocoLivre: { inicio: '12:00', fim: '14:00', minutos: 60 } };
    const direto = custosDoDia(eventos, prefs, PESOS);
    assert.equal(direto.pontuacao, 3 + 3 + 5 + 4, 'dois buracos (11:00-12:00 e 14:30-17:00), dia de 7h30 e almoço sem pausa');
    assert.deepEqual(custosDoDia([...eventos].reverse(), prefs, PESOS), direto);
});

test('validarCustosDoDia: dá um erro em português por problema e nada quando está certo ou ausente', () => {
    assert.deepEqual(validarCustosDoDia({}), []);
    assert.deepEqual(validarCustosDoDia({ buracoMaximo: 0, maxHorasPorDia: 8, almocoLivre: { inicio: '12:00', fim: '14:00', minutos: 60 } }), []);
    for (const mau of [{ buracoMaximo: -1 }, { buracoMaximo: 'x' }, { maxHorasPorDia: 0 }, { maxHorasPorDia: 25 }, { almocoLivre: 'x' },
        { almocoLivre: { inicio: '14:00', fim: '12:00', minutos: 30 } }, { almocoLivre: { inicio: '12:00', fim: '14:00', minutos: 0 } },
        { almocoLivre: { inicio: '12:00', fim: '13:00', minutos: 90 } }, { almocoLivre: { inicio: '25:00', fim: '26:00', minutos: 10 } }]) {
        const erros = validarCustosDoDia(mau);
        assert.ok(erros.length >= 1 && erros.every(e => e.startsWith('preferenciasHorario.')), JSON.stringify(mau));
    }
});

test('o config aceita os campos novos e os pesos novos, e recusa os inválidos', () => {
    const config = /** @type {any} */ ({ unidadesCurriculares: [{ nome: 'UC', opcoes: ['TP1'] }] });
    const certo = { buracoMaximo: 90, maxHorasPorDia: 7, almocoLivre: { inicio: '12:00', fim: '14:00', minutos: 45 }, pesos: { buraco: 2, diaCarregado: 3, almoco: 1 } };
    config.preferenciasHorario = certo;
    assert.deepEqual(validarConfig(config).preferenciasHorario, certo);
    config.preferenciasHorario = { buracoMaximo: -5 };
    assert.throws(() => validarConfig(config), /preferenciasHorario\.buracoMaximo/);
    config.preferenciasHorario = { maxHorasPorDia: 0 };
    assert.throws(() => validarConfig(config), /preferenciasHorario\.maxHorasPorDia/);
    config.preferenciasHorario = { almocoLivre: { inicio: '14:00', fim: '12:00', minutos: 30 } };
    assert.throws(() => validarConfig(config), /preferenciasHorario\.almocoLivre/);
    config.preferenciasHorario = { pesos: { almoco: -1 } };
    assert.throws(() => validarConfig(config), /preferenciasHorario\.pesos\.almoco/);
    config.preferenciasHorario = { pesos: { qualquer: 1 } };
    assert.throws(() => validarConfig(config), /preferenciasHorario\.pesos\.qualquer/);
});

test('o otimizador foge ao buraco: com a preferência escolhe a turma sem buraco; sem ela fica com a 1.ª opção', () => {
    const cursos = [{ nome: 'UC|TP', opcoes: [
        { codigo: 'TP1', eventos: [ev(SEG, '09:00', '10:00'), ev(SEG, '14:00', '15:00')] },
        { codigo: 'TP2', eventos: [ev(SEG, '09:00', '10:00'), ev(SEG, '10:00', '11:00')] }
    ] }];
    assert.equal(otimizarOpcoes(cursos, [], {}).opcoes[0].codigo, 'TP1');
    const com = otimizarOpcoes(cursos, [], { buracoMaximo: 60 });
    assert.equal(com.opcoes[0].codigo, 'TP2');
    assert.equal(com.pontuacao, 1, 'só o custo da ordem: a 2.ª opção');
    assert.deepEqual(com, otimizarOpcoesExaustivo(cursos, [], { buracoMaximo: 60 }));
});

test('o resultado só traz `motivosDoHorario` quando algum custo do conjunto pesa (a saída de sempre não muda)', () => {
    const cursos = [{ nome: 'UC|TP', opcoes: [{ codigo: 'TP1', eventos: [ev(SEG, '09:00', '10:00'), ev(SEG, '14:00', '15:00')] }] }];
    assert.ok(!('motivosDoHorario' in otimizarOpcoes(cursos, [], {})));
    assert.ok(!('motivosDoHorario' in otimizarOpcoes(cursos, [], { buracoMaximo: 300 })));
    const r = otimizarOpcoes(cursos, [], { buracoMaximo: 60 });
    assert.equal(r.pontuacao, 3);
    assert.equal(r.motivosDoHorario?.length, 1);
    assert.deepEqual(r, otimizarOpcoesExaustivo(cursos, [], { buracoMaximo: 60 }));
});

test('as preferências inválidas dos custos do conjunto lançam o mesmo erro nas duas pesquisas', () => {
    const cursos = [{ nome: 'a', opcoes: [{ codigo: '1', eventos: [ev(SEG, '09:00', '10:00')] }] }];
    for (const prefs of [{ buracoMaximo: -1 }, { maxHorasPorDia: 0 }, { almocoLivre: { inicio: '14:00', fim: '12:00', minutos: 30 } }, { pesos: { buraco: -1 } }]) {
        let esperado = '';
        try { otimizarOpcoesExaustivo(cursos, [], prefs); } catch (/** @type {any} */ erro) { esperado = erro.message; }
        assert.ok(esperado, `a exaustiva tem de lançar para ${JSON.stringify(prefs)}`);
        assert.throws(() => otimizarOpcoes(cursos, [], prefs), { message: esperado });
    }
});

/** Pedidos aleatórios (e determinísticos) com os custos do conjunto, pesos fracionários, aulas inscritas e horas indisponíveis. */
function pedidoAleatorio(semente) {
    const sorteio = gerador(semente * 104729 + 7);
    const inteiro = (n) => Math.floor(sorteio() * n);
    const cursos = cenarioSintetico({ grupos: 1 + inteiro(5), opcoes: 1 + inteiro(4), semanas: 1 + inteiro(2), semente });
    for (const curso of cursos) for (const opcao of curso.opcoes) if (sorteio() < 0.1) opcao.eventos = [];
    const outro = cenarioSintetico({ grupos: 2, opcoes: 1, semanas: 1 + inteiro(2), semente: semente + 5000 });
    const inscritas = sorteio() < 0.6 ? outro.flatMap(c => c.opcoes[0].eventos).map((e, i) => (i % 3 === 0 ? { ...e, id: 'indisponivel', inscrita: true } : { ...e, id: `i${i}`, inscrita: true })) : [];
    const preferencias = {};
    if (sorteio() < 0.7) preferencias.buracoMaximo = [0, 60, 120][inteiro(3)];
    if (sorteio() < 0.7) preferencias.maxHorasPorDia = [2, 3, 5][inteiro(3)];
    if (sorteio() < 0.7) preferencias.almocoLivre = { inicio: '12:00', fim: '14:00', minutos: [30, 60, 120][inteiro(3)] };
    if (sorteio() < 0.4) preferencias.diasLivres = ['seg'];
    if (sorteio() < 0.4) preferencias.janelasPreferidas = [{ inicio: '09:00', fim: '15:00' }];
    if (sorteio() < 0.7) {
        const peso = () => (sorteio() < 0.3 ? inteiro(4) + 0.1 * inteiro(3) : inteiro(5));
        preferencias.pesos = { diaLivre: peso(), foraJanela: peso(), ordemOpcoes: peso(), buraco: peso(), diaCarregado: peso(), almoco: peso() };
    }
    return { cursos, inscritas, preferencias };
}

test('a pesquisa com poda dá a mesma saída que a exaustiva em 600 pedidos aleatórios com os custos do conjunto (empates, pesos fracionários, aulas inscritas e horas indisponíveis incluídos)', () => {
    let comMotivos = 0;
    for (let semente = 1; semente <= 600; semente++) {
        const { cursos, inscritas, preferencias } = pedidoAleatorio(semente);
        const esperado = otimizarOpcoesExaustivo(cursos, inscritas, preferencias);
        assert.deepEqual(otimizarOpcoes(cursos, inscritas, preferencias), esperado, `semente ${semente}`);
        if (esperado.motivosDoHorario) comMotivos++;
    }
    assert.ok(comMotivos >= 60, `só ${comMotivos} pedidos tiveram um custo do conjunto: o teste não prova nada`);
});

test('a poda continua a cortar com os custos do conjunto ligados (o limite inferior deles é 0): bem menos nós do que combinações e a mesma saída', () => {
    const cursos = cenarioSintetico({ grupos: 8, opcoes: 4, semanas: 2, semente: 3 });
    const prefs = { buracoMaximo: 60, maxHorasPorDia: 4, almocoLivre: { inicio: '12:00', fim: '14:00', minutos: 60 } };
    const { resultado, nos } = otimizarComEstatistica(cursos, [], prefs);
    assert.deepEqual(resultado, otimizarOpcoesExaustivo(cursos, [], prefs));
    assert.ok(nos < 65536, `visitou ${nos} nós`);
});
