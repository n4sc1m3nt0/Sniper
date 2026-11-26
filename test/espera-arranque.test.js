const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { esperarCondicoesDeArranque } = require('../src/esperaArranque');

const MIN = 60_000;

/**
 * Relógio virtual: `dormir` só avança o tempo. `passos` diz o que cada verificação encontra
 * (a última repete-se): `sinc: false` = relógio do servidor indisponível; `falhas` = [nome, detalhe].
 * @param {{ passos: { sinc?: boolean, falhas?: string[][] }[], prazoMs?: number, inicioMs?: number, avisarDevolve?: boolean, avisarLanca?: boolean }} o
 */
function montar({ passos, prazoMs = 10 * MIN, inicioMs = 0, avisarDevolve = true, avisarLanca = false }) {
    let t = inicioMs;
    let i = 0;
    /** @type {number[]} */ const esperas = [];
    /** @type {{ faltas: string[], prazoMs: number }[]} */ const avisos = [];
    /** @type {string[]} */ const linhas = [];
    const passo = () => passos[Math.min(i, passos.length - 1)];
    const deps = {
        prazoMs, intervaloMs: MIN,
        agora: () => t,
        dormir: async (/** @type {number} */ ms) => {
            esperas.push(ms);
            t += ms;
            if (esperas.length > 1000) throw new Error('espera sem fim (o teste apanhou um ciclo infinito)');
        },
        sincronizar: async () => (passo().sinc === false
            ? { sincronizado: false, offsetMs: 0, motivo: 'sem rede' }
            : { sincronizado: true, offsetMs: 100 + i }),
        inspecionar: (/** @type {{ redeOk: boolean }} */ { redeOk }) => {
            const falhas = passo().falhas || [];
            i++;
            const verificacoes = [
                { nome: 'Rede', ok: redeOk, detalhe: redeOk ? 'relógio do servidor acessível' : 'relógio do servidor inacessível' },
                ...falhas.map(([nome, detalhe]) => ({ nome, ok: false, detalhe })),
                { nome: 'Disco', ok: true, detalhe: '70000 MB livres' }
            ];
            return { ok: verificacoes.every(v => v.ok), verificacoes };
        },
        avisar: async (/** @type {string[]} */ faltas, /** @type {number} */ prazo) => {
            avisos.push({ faltas, prazoMs: prazo });
            if (avisarLanca) throw new Error('ntfy em baixo');
            return avisarDevolve;
        },
        log: (/** @type {string} */ linha) => { linhas.push(linha); }
    };
    return { deps, esperas, avisos, linhas, relogio: () => t };
}

const SEM_CORRENTE = [['Corrente', 'liga o Mac à corrente']];

test('A2: tudo em ordem à primeira: não espera nem avisa', async () => {
    const c = montar({ passos: [{}] });
    const r = await esperarCondicoesDeArranque(c.deps);
    assert.equal(r.ok, true);
    assert.equal(r.sincronizacao.sincronizado, true);
    assert.deepEqual(c.esperas, []);
    assert.deepEqual(c.avisos, []);
});

test('A2: falta a corrente, espera e repete; avisa UMA vez; segue quando repõem', async () => {
    const c = montar({ passos: [{ falhas: SEM_CORRENTE }, { falhas: SEM_CORRENTE }, { falhas: SEM_CORRENTE }, {}] });
    const r = await esperarCondicoesDeArranque(c.deps);
    assert.equal(r.ok, true);
    assert.deepEqual(c.esperas, [MIN, MIN, MIN]);
    assert.equal(c.avisos.length, 1, 'um único push, na 1.ª falha');
    assert.deepEqual(c.avisos[0].faltas, ['Corrente: liga o Mac à corrente']);
    assert.ok(c.linhas.some(l => /repost/i.test(l)), 'diz no registo que as condições voltaram');
});

test('A2: o push diz até quando espera (o prazo T-60)', async () => {
    const c = montar({ passos: [{ falhas: SEM_CORRENTE }, {}], prazoMs: 7 * MIN });
    await esperarCondicoesDeArranque(c.deps);
    assert.equal(c.avisos[0].prazoMs, 7 * MIN);
});

test('A2: se continuar a faltar até ao prazo, desiste (ok:false) sem dormir para além dele', async () => {
    const c = montar({ passos: [{ falhas: SEM_CORRENTE }], prazoMs: 5 * MIN + 20_000 });
    const r = await esperarCondicoesDeArranque(c.deps);
    assert.equal(r.ok, false);
    assert.deepEqual(r.faltas, ['Corrente: liga o Mac à corrente']);
    assert.equal(r.host.ok, false);
    assert.ok(c.relogio() <= 5 * MIN + 20_000, 'o relógio nunca passa o prazo');
    assert.equal(c.esperas[c.esperas.length - 1], 20_000, 'a última espera é só o que falta até ao prazo');
    assert.equal(c.avisos.length, 1);
});

test('A2: prazo já passado à partida: desiste logo, sem avisar nem dormir (como antes)', async () => {
    const c = montar({ passos: [{ falhas: SEM_CORRENTE }], prazoMs: 1000, inicioMs: 5000 });
    const r = await esperarCondicoesDeArranque(c.deps);
    assert.equal(r.ok, false);
    assert.deepEqual(c.esperas, []);
    assert.deepEqual(c.avisos, []);
});

test('A2: relógio do servidor indisponível também espera; a Rede não se conta duas vezes', async () => {
    const c = montar({ passos: [{ sinc: false }, { sinc: false }, {}] });
    const r = await esperarCondicoesDeArranque(c.deps);
    assert.equal(r.ok, true);
    assert.deepEqual(c.avisos[0].faltas, ['Relógio do servidor: sem rede']);
    assert.equal(r.sincronizacao.sincronizado, true);
    assert.equal(r.sincronizacao.offsetMs, 102, 'devolve a ÚLTIMA sincronização, não a primeira');
});

test('A2: desistir por relógio indisponível devolve a sincronização falhada (para o NO-GO do relógio)', async () => {
    const c = montar({ passos: [{ sinc: false }], prazoMs: 3 * MIN });
    const r = await esperarCondicoesDeArranque(c.deps);
    assert.equal(r.ok, false);
    assert.equal(r.sincronizacao.sincronizado, false);
    assert.equal(r.sincronizacao.motivo, 'sem rede');
});

test('A2: o registo só diz algo quando o que falta muda (senão semanas de espera enchiam o agendador.log)', async () => {
    const c = montar({ passos: [
        { falhas: SEM_CORRENTE }, { falhas: SEM_CORRENTE }, { falhas: SEM_CORRENTE }, { falhas: SEM_CORRENTE },
        { falhas: [['Disco', 'pouco espaço']] }, { falhas: [['Disco', 'pouco espaço']] }, {}
    ], prazoMs: 60 * MIN });
    await esperarCondicoesDeArranque(c.deps);
    const aFaltar = c.linhas.filter(l => /a faltar|falta/i.test(l) && !/repost/i.test(l));
    assert.equal(aFaltar.length, 2, `uma linha por mudança (corrente, depois disco): ${JSON.stringify(c.linhas)}`);
    assert.equal(c.avisos.length, 1, 'e continua a ser um só push');
});

test('A2: se o push falha (devolve false ou lança), a espera continua', async () => {
    for (const opcoes of [{ avisarDevolve: false }, { avisarLanca: true }]) {
        const c = montar({ passos: [{ falhas: SEM_CORRENTE }, {}], ...opcoes });
        const r = await esperarCondicoesDeArranque(c.deps);
        assert.equal(r.ok, true, JSON.stringify(opcoes));
        assert.equal(c.avisos.length, 1);
    }
});

test('A2: o agendar.js usa a espera antes do semáforo e mantém os NO-GO de quando se desiste', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main('));
    assert.ok(main.indexOf('esperarCondicoesDeArranque(') > 0);
    assert.ok(main.indexOf('esperarCondicoesDeArranque(') < main.indexOf('const semaforo ='));
    assert.ok(main.indexOf('esperarCondicoesDeArranque(') < main.indexOf('if (!host.ok)'));
    assert.match(main, /prazoMs: alvo\.getTime\(\) - 60 \* 60_000/);
});
