const test = require('node:test');
const assert = require('node:assert/strict');
const { avaliarHost, inspecionarHost, saltoRelogioExcede } = require('../src/hostGuard');

test('host pronto exige corrente, rede, disco suficiente e caffeinate', () => {
    const pronto = avaliarHost({ plataforma: 'darwin', corrente: true, rede: true, discoMb: 500, caffeinate: true });
    assert.equal(pronto.ok, true);
    assert.equal(pronto.verificacoes.length, 5);
});

test('host inseguro falha fechado e identifica cada condição em falta', () => {
    const resultado = avaliarHost({ plataforma: 'darwin', corrente: false, rede: false, discoMb: 20, caffeinate: false });
    assert.equal(resultado.ok, false);
    assert.deepEqual(resultado.verificacoes.filter(v => !v.ok).map(v => v.nome), ['Corrente', 'Rede', 'Disco', 'Caffeinate']);
});

test('recusa plataforma não suportada', () => {
    assert.equal(avaliarHost({ plataforma: 'linux', corrente: true, rede: true, discoMb: 500, caffeinate: true }).ok, false);
});

test('deteta salto de relógio entre tempo real e monotónico', () => {
    assert.equal(saltoRelogioExcede(1000, 31000, 500, 30500), false);
    assert.equal(saltoRelogioExcede(1000, 90000, 500, 30500), true);
});

// A1 (ronda 71): num Mac real o `caffeinate -i comando` NÃO fica como pai do comando. O pai do `node`
// era a shell e o `caffeinate` um processo irmão que segura a asserção «em nome de» o `node`.
// A saída de `pmset` vem de um Mac real (test/fixtures/macos/README.md); o `ps` de 74465 também é
// real (`724 /bin/zsh`); o resto (pai de 724, cabeçalhos, variantes) é inventado e diz-se em cada teste.
const fs = require('node:fs');
const path = require('node:path');
const PMSET_REAL = fs.readFileSync(path.join(__dirname, 'fixtures', 'macos', 'pmset-assertions-caffeinate.txt'), 'utf8');
/** @type {Record<number, string>} */
const PS_REAL = { 74465: '  724 /bin/zsh\n', 724: '    1 /usr/bin/login\n' }; // o 2.º é inventado: só fecha a cadeia

/** @param {{ assercoes?: string, ps?: Record<number, string>, falhaAssercoes?: boolean, pidProprio?: number, pidPai?: number }} [opcoes] */
function hostNoMac({ assercoes = PMSET_REAL, ps = PS_REAL, falhaAssercoes = false, pidProprio = 74960, pidPai = 74465 } = {}) {
    const executar = (/** @type {string} */ comando, /** @type {string[]} */ args) => {
        if (comando === 'pmset' && args[1] === 'batt') return "Now drawing from 'AC Power'\n";
        if (comando === 'pmset' && args[1] === 'assertions') {
            if (falhaAssercoes) throw new Error('pmset falhou');
            return assercoes;
        }
        if (comando === 'ps' && ps[Number(args[1])] !== undefined) return ps[Number(args[1])];
        throw new Error(`comando inesperado: ${comando} ${args.join(' ')}`);
    };
    const resultado = inspecionarHost({
        plataforma: 'darwin', redeOk: true, pidProprio, pidPai, executar,
        statfs: () => ({ bavail: 1024 * 1024, bsize: 1024 }), diretorio: '/sandbox'
    });
    const caffeinate = resultado.verificacoes.find(v => v.nome === 'Caffeinate');
    return { resultado, caffeinate: caffeinate && caffeinate.ok, detalhe: caffeinate && caffeinate.detalhe };
}

test('A1: Mac real, o pai é a shell mas a asserção do caffeinate é em nome do próprio node: vale', () => {
    const { resultado, caffeinate } = hostNoMac();
    assert.equal(caffeinate, true);
    assert.equal(resultado.ok, true);
});

test('A1: a asserção é em nome de outro processo: não vale (variante inventada: outro pid)', () => {
    const { resultado, caffeinate, detalhe } = hostNoMac({ assercoes: PMSET_REAL.replace('(pid 74960)', '(pid 1111)') });
    assert.equal(caffeinate, false);
    assert.equal(resultado.ok, false);
    assert.match(String(detalhe), /caffeinate -i/);
});

test('A1: asserção que só impede o sono do ecrã (-d) não vale (variante inventada: outro tipo)', () => {
    assert.equal(hostNoMac({ assercoes: PMSET_REAL.replace('PreventUserIdleSystemSleep', 'PreventUserIdleDisplaySleep') }).caffeinate, false);
});

test('A1: asserção de outro programa em nome do node não vale (variante inventada: não é o caffeinate)', () => {
    assert.equal(hostNoMac({ assercoes: PMSET_REAL.replace('pid 74961(caffeinate)', 'pid 74961(powerd)') }).caffeinate, false);
});

test('A1: sem asserção nenhuma não vale, nem que um pai se chame caffeinate (saída e pai inventados)', () => {
    const { caffeinate } = hostNoMac({
        assercoes: 'Assertion status system-wide:\n   PreventUserIdleSystemSleep     0\n',
        ps: { 74465: '    1 /usr/bin/caffeinate\n' }
    });
    assert.equal(caffeinate, false);
});

test('A1: se o pmset falha, falha fechado', () => {
    assert.equal(hostNoMac({ falhaAssercoes: true }).caffeinate, false);
});

test('A1: asserção em nome de um dos pais (por exemplo `caffeinate -i npm run agendar`) vale (pid do pai inventado)', () => {
    assert.equal(hostNoMac({ assercoes: PMSET_REAL.replace('(pid 74960)', '(pid 74465)') }).caffeinate, true);
});

test('A1: com o ps a falhar, a asserção em nome do próprio processo continua a valer', () => {
    assert.equal(hostNoMac({ ps: {} }).caffeinate, true);
});
