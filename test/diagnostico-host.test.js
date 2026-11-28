'use strict';
// S1 do plano de vários sistemas (C3.9): `npm run diagnostico-host` recolhe, só em leitura, o que cada
// sistema responde sobre corrente e suspensão, para virar fixture real (regra 3). Sem máquinas reais:
// tudo com `executar`, `lerFicheiro` e `lerPasta` injetados.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { sondasPara, recolher, anonimizar, formatar, executarCli, COMANDOS_PERMITIDOS } = require('../src/diagnosticoHost');

const PLATAFORMAS = ['darwin', 'win32', 'linux'];
const AMBIENTE = { home: '/Users/rita', utilizador: 'rita', hostname: 'Portatil-da-Rita' };

/** @param {string} plataforma */
const comandos = plataforma => sondasPara(plataforma, { pidPai: 4242 }).filter(s => s.comando);

test('cada sistema tem as suas sondas, e um sistema desconhecido não tem nenhuma', () => {
    const texto = (/** @type {string} */ p) => comandos(p).map(s => [s.comando, ...(s.args || [])].join(' ')).join('\n');
    assert.match(texto('darwin'), /pmset -g batt/);
    assert.match(texto('darwin'), /pmset -g assertions/);
    assert.match(texto('win32'), /powershell .*Win32_Battery/);
    assert.match(texto('win32'), /powercfg \/requests/);
    assert.match(texto('linux'), /systemd-inhibit --list/);
    assert.deepEqual(sondasPara('freebsd', { pidPai: 1 }), []);
});

test('só se corre o que está na lista de permitidos, e nada que mude o sistema', () => {
    for (const plataforma of PLATAFORMAS) {
        for (const sonda of comandos(plataforma)) {
            const linha = [sonda.comando, ...(sonda.args || [])].join(' ');
            assert.ok(COMANDOS_PERMITIDOS.some(p => linha.startsWith(p)), `fora da lista: ${linha}`);
            assert.ok(!/\b(schedule|repeat|setactive|requestsoverride|disablestandby|\/change|\/hibernate|sudo)\b/i.test(linha), `muda o sistema: ${linha}`);
            assert.ok(!/\b(Set|Remove|New|Stop|Start|Restart|Invoke|Out|Add|Clear)-[A-Za-z]+/.test(linha), `cmdlet que escreve: ${linha}`);
        }
    }
});

test('a sonda do pai no macOS usa o pid dado', () => {
    const ps = comandos('darwin').find(s => s.comando === 'ps');
    assert.ok(ps);
    assert.ok((ps.args || []).includes('4242'));
});

test('uma sonda que falha fica registada e as outras continuam; o pedido leva limite de tempo', () => {
    /** @type {any[]} */
    const opcoesVistas = [];
    const executar = (/** @type {string} */ comando, /** @type {string[]} */ _args, /** @type {any} */ opcoes) => {
        opcoesVistas.push(opcoes);
        if (comando === 'pmset') throw new Error('pmset: comando não encontrado');
        return 'saida do ' + comando;
    };
    const r = recolher({ plataforma: 'darwin', executar, lerFicheiro: () => '', lerPasta: () => [], ambiente: AMBIENTE, pidPai: 4242 });
    const falhadas = r.itens.filter(i => i.estado === 'falhou');
    const boas = r.itens.filter(i => i.estado === 'ok');
    assert.ok(falhadas.length >= 2, 'os dois pmset falham');
    assert.match(falhadas[0].saida, /não encontrado/);
    assert.ok(boas.length >= 1, 'as outras continuam');
    assert.ok(opcoesVistas.length > 0 && opcoesVistas.every(o => Number(o.timeout) > 0), 'toda a sonda tem timeout');
});

test('Linux: só lê tipo, online e estado da energia, nunca o número de série nem o modelo', () => {
    /** @type {string[]} */
    const lidos = [];
    const ficheiros = {
        '/sys/class/power_supply/AC/type': 'Mains\n', '/sys/class/power_supply/AC/online': '1\n',
        '/sys/class/power_supply/BAT0/type': 'Battery\n', '/sys/class/power_supply/BAT0/status': 'Charging\n',
        '/sys/class/power_supply/BAT0/serial_number': 'SERIE-SECRETO\n', '/sys/class/power_supply/BAT0/model_name': 'MODELO-X\n',
        '/etc/os-release': 'NAME="Ubuntu"\nVERSION_ID="24.04"\nHOME_URL="https://exemplo"\nBUG_REPORT_URL="x"\n'
    };
    const lerFicheiro = (/** @type {string} */ f) => { lidos.push(f); if (!(f in ficheiros)) throw new Error('ENOENT'); return ficheiros[f]; };
    const lerPasta = (/** @type {string} */ p) => p === '/sys/class/power_supply' ? ['AC', 'BAT0'] : [];
    const r = recolher({ plataforma: 'linux', executar: () => 'sem asserções', lerFicheiro, lerPasta, ambiente: AMBIENTE, pidPai: 1 });
    const tudo = JSON.stringify(r);
    assert.match(tudo, /Mains/);
    assert.match(tudo, /Charging/);
    assert.match(tudo, /Ubuntu/);
    assert.ok(!tudo.includes('SERIE-SECRETO') && !tudo.includes('MODELO-X'));
    assert.ok(!tudo.includes('HOME_URL') && !tudo.includes('BUG_REPORT_URL'));
    assert.ok(!lidos.some(f => /serial|model|manufacturer/i.test(f)), 'nem sequer abre esses ficheiros');
});

test('anonimizar tira a pasta pessoal, o utilizador, o nome da máquina e os números de série', () => {
    const entrada = [
        'pid 99(caffeinate): [0x1] 00:10:00 PreventUserIdleSystemSleep named: "caffeinate command-line tool"',
        'cwd /Users/rita/Documents/inforestudante-bot',
        'sessão de rita em Portatil-da-Rita',
        'Serial Number: ABC123XYZ',
        'POWER_SUPPLY_SERIAL_NUMBER=12345',
        'C:\\Users\\rita\\AppData\\x'
    ].join('\n');
    const saida = anonimizar(entrada, { ...AMBIENTE, home: '/Users/rita' });
    assert.ok(!/rita/i.test(saida), saida);
    assert.ok(!saida.includes('Portatil-da-Rita'));
    assert.ok(!saida.includes('ABC123XYZ') && !saida.includes('12345'));
    assert.match(saida, /PreventUserIdleSystemSleep/, 'o que interessa fica');
    assert.match(saida, /<home>/);
});

test('anonimizar não estraga o texto quando o utilizador é curto ou vazio', () => {
    const saida = anonimizar('a corrente está ligada a 100%', { home: '', utilizador: '', hostname: '' });
    assert.equal(saida, 'a corrente está ligada a 100%');
    assert.equal(anonimizar('um utilizador qualquer', { home: '/home/a', utilizador: 'a', hostname: 'x' }), 'um utilizador qualquer', 'não troca letras soltas dentro de palavras');
});

test('formatar põe o sistema, as versões e uma nota de revisão; e o texto sai anonimizado', () => {
    const r = recolher({
        plataforma: 'darwin', pidPai: 1, ambiente: AMBIENTE, lerFicheiro: () => '', lerPasta: () => [],
        executar: () => 'Now drawing from \'AC Power\' em /Users/rita/x'
    });
    const texto = formatar(r, { node: 'v22.1.0', arch: 'arm64', versaoSistema: '24.1.0' });
    assert.match(texto, /darwin/);
    assert.match(texto, /v22\.1\.0/);
    assert.match(texto, /Revê/);
    assert.ok(!/rita/i.test(texto));
    assert.match(texto, /AC Power/);
});

test('executarCli escreve em outputs/ (não na raiz) e devolve 0 mesmo que todas as sondas falhem', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-host-'));
    try {
        /** @type {string[]} */
        const mensagens = [];
        const codigo = executarCli([], {
            cwd: pasta, plataforma: 'linux', log: m => mensagens.push(m),
            executar: () => { throw new Error('falhou'); }, lerFicheiro: () => { throw new Error('ENOENT'); }, lerPasta: () => { throw new Error('ENOENT'); },
            ambiente: AMBIENTE, versoes: { node: 'v22.0.0', arch: 'x64', versaoSistema: '6.8.0' }
        });
        assert.equal(codigo, 0);
        const ficheiro = path.join(pasta, 'outputs', 'diagnostico-host-linux.txt');
        assert.ok(fs.existsSync(ficheiro));
        assert.deepEqual(fs.readdirSync(pasta), ['outputs'], 'nada na raiz');
        assert.match(fs.readFileSync(ficheiro, 'utf8'), /falhou/);
        assert.ok(mensagens.join('\n').includes('diagnostico-host-linux.txt'), 'diz onde escreveu');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o script existe no package.json', () => {
    const pacote = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.equal(pacote.scripts['diagnostico-host'], 'node src/diagnosticoHost.js');
});
