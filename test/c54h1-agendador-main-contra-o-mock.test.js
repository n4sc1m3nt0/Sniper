'use strict';
// C5.4h1 (AN-M3, auditoria da R369): o `main()` do agendador, o caminho do dia D, corrido de verdade num processo à parte, numa pasta temporária, com o mock
// a servir o relógio e um `inscrever` de mentira que faz o que cada teste pede. R545 (D470): nada desiste antes do fim da janela. O relógio do servidor em
// baixo, as verificações falhadas, um agendador arrancado tarde, um `inscrever` que cai: em todos se continua. Os casos correm ao mesmo tempo: quase todo o
// tempo é de espera.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { arrancarMock } = require('./ajudas/mock');
const { horaDeCoimbra } = require('./ajudas/hora');

const CORRER = path.join(__dirname, 'ajudas', 'correr-agendador.js');
let MOCK = ''; // R488: a porta é a que o sistema dá ao mock
const CONFIG = { timeoutEsperaMinutos: 1, warmupMinutos: 0.001, keepAliveSegundos: 30, conflitosReserva: 'avisar',
    unidadesCurriculares: [{ nome: 'UC Teste', opcoes: ['T1'] }], notificacao: { ativa: false, ntfyTopic: 'x', timeoutMs: 1000 } };

let mock;
test.before(async () => {
    const arrancado = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } }); // R488: espera pelo mock
    mock = arrancado.mock;
    MOCK = `${arrancado.base}/nonio/`;
});
test.after(() => { mock?.kill(); });

/**
 * Uma pasta temporária com o `config.json` (hora H daqui a `emMs`) e um `src/inscrever.js` de mentira: escreve em `tentativas.txt` o ambiente que
 * recebeu e sai com os códigos de `saidas`, um por tentativa (o último repete-se). As verificações de mentira saem com `verificacoes`.
 * @param {{ emMs?: number, saidas?: number[], verificacoes?: number, duraMs?: number, config?: any }} [opcoes]
 */
function pastaDeTeste({ emMs = 1500, saidas = [0], verificacoes = 0, duraMs = 0, config = {} } = {}) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h1-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ ...CONFIG, ...horaDeCoimbra(emMs), ...config }));
    fs.mkdirSync(path.join(pasta, 'src'));
    fs.writeFileSync(path.join(pasta, 'src', 'inscrever.js'), `
        const fs = require('fs');
        const e = process.env;
        fs.appendFileSync('tentativas.txt', JSON.stringify({ t: Date.now(), utilizador: e.INFORESTUDANTE_USER, tentativa: e.INFORESTUDANTE_TENTATIVA, espera: Number(e.TIMEOUT_ESPERA_MS), incerteza: e.INFORESTUDANTE_INCERTEZA_MS, ucs: e.INFORESTUDANTE_UCS, desvio: Number(e.INFORESTUDANTE_OFFSET_SERVIDOR_MS), sessao: JSON.parse(fs.readFileSync('sessao.lock', 'utf8')).filho?.pid === process.pid }) + '\\n');
        const saidas = ${JSON.stringify(saidas)};
        setTimeout(() => process.exit(saidas[Math.min(Number(e.INFORESTUDANTE_TENTATIVA), saidas.length) - 1]), ${duraMs});`);
    for (const nome of ['preflight', 'verificar', 'contrato-cli']) fs.writeFileSync(path.join(pasta, 'src', `${nome}.js`), `require('fs').appendFileSync('verificacoes.txt', '${nome}\\n'); process.exit(${verificacoes});\n`);
    return pasta;
}

/** @returns {Promise<{ codigo: number | null, saida: string }>} */
function correr(/** @type {string} */ pasta, env = {}) {
    return new Promise(resolve => {
        const filho = spawn(process.execPath, [CORRER], { cwd: pasta, env: { ...process.env, SESSAO_TOKEN: '', AGENDADOR_LOCK_PATH: '', SESSAO_LOCK_PATH: '', AGENDADOR_ESTADO_PATH: '', INFORESTUDANTE_HEARTBEAT_URL: '', INFORESTUDANTE_USER: 'a', INFORESTUDANTE_PASS: 'a', DRY_RUN: 'true', VIGIA_DIARIA: 'false', TESTE_HOST: 'ok', MOCK_BASE_URL: MOCK, ...env } });
        let saida = '';
        filho.stdout.on('data', d => { saida += d; });
        filho.stderr.on('data', d => { saida += d; });
        filho.on('close', codigo => resolve({ codigo, saida }));
    });
}
const lerEstado = pasta => JSON.parse(fs.readFileSync(path.join(pasta, 'agendador.estado.json'), 'utf8'));
const linhas = (pasta, ficheiro) => { try { return fs.readFileSync(path.join(pasta, ficheiro), 'utf8').split('\n').filter(Boolean); } catch (_) { return []; } };
const tentativas = pasta => linhas(pasta, 'tentativas.txt').map(l => JSON.parse(l));
const avisos = pasta => linhas(pasta, 'avisos.txt');
const libertados = pasta => assert.deepEqual(['agendador.lock', 'sessao.lock'].filter(f => fs.existsSync(path.join(pasta, f))), [], 'o lock e a sessão ficam libertados');

/** @param {Parameters<typeof pastaDeTeste>[0]} opcoes @param {(pasta: string) => Promise<void>} corpo */
const emPasta = (opcoes, corpo) => async () => {
    const pasta = pastaDeTeste(opcoes);
    try { await corpo(pasta); } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
};

test.describe('o main do agendador contra o mock', { concurrency: 5 }, () => {
    test('C5.4h1: o inscrever termina bem à primeira: uma só tentativa, estado «terminado» e locks libertados', { timeout: 60000 }, emPasta({}, async pasta => {
        const r = await correr(pasta);
        assert.match(r.saida, /inscrever\.js terminou normalmente\./);
        const [t, ...mais] = tentativas(pasta);
        assert.equal(mais.length, 0);
        assert.equal(t.tentativa, '1');
        assert.ok(t.espera <= 60_000 && t.espera >= 50_000, `a janela do config: ${t.espera}`);
        assert.equal(t.sessao, true, 'R545: o bloqueio da sessão diz que processo está ligado à conta');
        assert.equal(lerEstado(pasta).fase, 'terminado');
        assert.equal(r.codigo, 0);
        libertados(pasta);
    }));

    test('R545: relógio do servidor indisponível: não desiste; inscreve com a hora do computador e a janela mais larga', { timeout: 60000 }, emPasta({}, async pasta => {
        const r = await correr(pasta, { MOCK_BASE_URL: 'http://127.0.0.1:1/nonio/' });
        assert.match(r.saida, /AVISO: relógio do servidor indisponível/);
        assert.equal(tentativas(pasta).length, 1);
        assert.equal(tentativas(pasta)[0].incerteza, '5000', 'sem medida, as rondas começam mais cedo');
        assert.equal(lerEstado(pasta).fase, 'terminado');
        libertados(pasta);
    }));

    test('C5.4h1: o computador a sério: só um sistema sem guarda pára o agendador; a corrente ou o sono só avisam', { timeout: 60000 }, emPasta({}, async pasta => {
        const r = await correr(pasta, { TESTE_HOST: '' }); // corre a verificação verdadeira
        const suportado = process.platform === 'darwin';
        assert.equal(tentativas(pasta).length, suportado ? 1 : 0);
        if (!suportado) assert.match(r.saida, /NO-GO: o agendador ainda não é suportado neste sistema/);
        libertados(pasta);
        assert.match(r.saida, /Lock do agendador libertado\./);
    }));

    test('R549: num sistema sem guarda não inscreve, diz porquê e larga tudo (em qualquer máquina onde o teste corra)', { timeout: 60000 }, emPasta({}, async pasta => {
        const r = await correr(pasta, { TESTE_HOST: 'sem-guarda' });
        assert.equal(tentativas(pasta).length, 0);
        assert.match(r.saida, /NO-GO: o agendador ainda não é suportado neste sistema/);
        libertados(pasta);
    }));

    // Aquece 6 s antes de H e o T-2 cai a 2,5 s: o `inscrever` de mentira ainda está aberto (dura 5 s). As verificações acabam muito antes, mesmo numa máquina lenta.
    test('R549: o ponto T-2 que cai durante o aquecimento vê o computador ao lado do inscrever, sem abrir outro browser', { timeout: 60000 }, emPasta({ emMs: 17000, duraMs: 5000, config: { warmupMinutos: 0.1 } }, async pasta => {
        const r = await correr(pasta, { TESTE_ANTECEDENCIAS: '13000,9500,2500' });
        assert.match(r.saida, /Ponto T-2: tudo certo/, r.saida.slice(-1500));
        assert.ok(r.saida.indexOf('A iniciar o aquecimento') < r.saida.indexOf('Ponto T-2'), 'já o inscrever corria');
        assert.equal(lerEstado(pasta).pontoAtual, 'T-2');
        assert.equal(linhas(pasta, 'verificacoes.txt').length, 6, 'só T-60 e T-10 abrem o browser');
        assert.equal(tentativas(pasta).length, 1);
    }));

    test('R549: o relógio do computador salta 20 s a meio da espera, com a rede em baixo: insiste em medir o do servidor e não dispara antes da hora', { timeout: 60000 }, emPasta({ emMs: 15000 }, async pasta => {
        // Um servidor que só dá a hora. Na espera ninguém lhe fala: o primeiro pedido depois de um silêncio é o do salto, e durante 1,5 s não responde.
        let ultimo = 0, emBaixoAte = 0;
        const servidor = http.createServer((req, res) => {
            const agora = Date.now();
            if (ultimo && !emBaixoAte && agora - ultimo > 2000) emBaixoAte = agora + 1500;
            ultimo = agora;
            if (agora < emBaixoAte) req.socket.destroy(); else res.end('ok');
        });
        await new Promise(r => { servidor.listen(0, '127.0.0.1', () => r(undefined)); });
        try {
            const r = await correr(pasta, { TESTE_SALTO: '20000', MOCK_BASE_URL: `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (servidor.address()).port}/nonio/` });
            assert.match(r.saida, /O relógio do computador saltou/, r.saida.slice(-1500));
            const [t, ...mais] = tentativas(pasta); // o `inscrever` de mentira tem o relógio certo
            assert.equal(mais.length, 0);
            assert.ok(emBaixoAte > 0, 'a rede esteve mesmo em baixo');
            assert.ok(t.t > Date.parse(lerEstado(pasta).horaH) - 2000, `disparou ${Date.parse(lerEstado(pasta).horaH) - t.t} ms antes`);
            assert.ok(lerEstado(pasta).desvioRelogioMs < -15_000, 'a CLI mostra o desvio novo');
        } finally { servidor.close(); }
    }));

    for (const [salto, nome] of [['-15000', 'atrasa-se'], ['15000', 'adianta-se']]) {
        test(`R550: o relógio ${nome} 15 s enquanto as verificações correm: dá por isso antes da espera seguinte, e dispara à hora`, { timeout: 60000 }, emPasta({ emMs: 12000 }, async pasta => {
            const r = await correr(pasta, { TESTE_SALTO_COM: `verificacoes.txt,3,${salto},0`, TESTE_ANTECEDENCIAS: '9000,30,20' }); // só um ponto antes do aquecimento: ninguém mede a seguir
            assert.match(r.saida, /O relógio do computador saltou/, r.saida.slice(-1500));
            const [t, ...mais] = tentativas(pasta); // o `inscrever` de mentira tem o relógio certo
            assert.equal(mais.length, 0);
            const atraso = t.t - Date.parse(lerEstado(pasta).horaH);
            assert.ok(atraso > -2000 && atraso < 3000, `disparou a ${atraso} ms da hora`);
        }));
    }

    test('R550: o relógio adianta-se uma hora enquanto o inscrever corre, e ele cai: não dá a janela por acabada', { timeout: 60000 }, emPasta({ saidas: [1, 0] }, async pasta => {
        const r = await correr(pasta, { TESTE_SALTO_COM: 'tentativas.txt,1,3600000,0' });
        assert.equal(tentativas(pasta).length, 2, r.saida.slice(-1500));
        assert.doesNotMatch(r.saida, /A janela acabou/);
        assert.equal(lerEstado(pasta).fase, 'terminado');
    }));

    test('R550: o relógio atrasa-se entre duas tentativas: a segunda já recebe o acerto novo', { timeout: 60000 }, emPasta({ saidas: [1, 0] }, async pasta => {
        const r = await correr(pasta, { TESTE_SALTO_COM: 'tentativas.txt,1,-600000,1000' });
        const [primeira, segunda] = tentativas(pasta);
        assert.ok(Math.abs(primeira.desvio) < 5000);
        assert.ok(Math.abs(segunda.desvio - 600_000) < 5000, `a segunda recebeu ${segunda.desvio} ms\n${r.saida.slice(-1500)}`);
    }));

    test('R549: com a vigia diária ligada, a poucos segundos da hora não se lê o site: inscreve', { timeout: 60000 }, emPasta({ config: { timeoutEsperaMinutos: undefined } }, async pasta => {
        const r = await correr(pasta, { VIGIA_DIARIA: '', TESTE_ALARME: 'nao-desliga', INFORESTUDANTE_HEARTBEAT_URL: 'https://127.0.0.1:1/ping' });
        assert.doesNotMatch(r.saida, /Vigia diária/);
        assert.equal(tentativas(pasta).length, 1);
        assert.ok(tentativas(pasta)[0].espera > 19 * 60_000, 'sem janela no config são 20 minutos');
        assert.match(r.saida, /Heartbeat terminou com aviso: sem resposta/);
        assert.equal(lerEstado(pasta).fase, 'terminado', 'o alarme que não desliga não estraga a inscrição');
    }));

    test('R545: verificações que falham sempre e avisos que não chegam não impedem a inscrição; o aviso sai uma vez, não a cada repetição', { timeout: 60000 }, emPasta({ emMs: 9000, verificacoes: 1 }, async pasta => {
        const r = await correr(pasta, { TESTE_ANTECEDENCIAS: '7500,3500,20', TESTE_PUSH: 'falha' });
        assert.equal(tentativas(pasta).length, 1, r.saida.slice(-1500));
        const t60 = avisos(pasta).filter(a => a.includes('T-60'));
        assert.equal(t60.length, 1, t60.join('\n'));
        assert.match(t60[0], /AMARELO/);
        assert.ok(linhas(pasta, 'verificacoes.txt').length >= 6, 'repetiu as verificações antes do ponto seguinte');
        assert.equal(lerEstado(pasta).prontidao.find(p => p.nome === 'Sessão').ok, false);
    }));

    test('R545: sem corrente e com o alarme de silêncio avariado em todos os pontos: diz-se o que falta, e inscreve na mesma', { timeout: 60000 }, emPasta({ emMs: 8000 }, async pasta => {
        const r = await correr(pasta, { TESTE_HOST: 'mal', TESTE_ANTECEDENCIAS: '6500,3000,20', INFORESTUDANTE_HEARTBEAT_URL: 'https://127.0.0.1:1/ping', INFORESTUDANTE_HEARTBEAT_PAUSE_URL: 'https://127.0.0.1:1/pausa', INFORESTUDANTE_HEARTBEAT_API_KEY: 'x' });
        assert.match(r.saida, /\[AVISO\] Host T-60 — Corrente: sem corrente/);
        assert.match(r.saida, /o alarme de silêncio não arrancou/);
        assert.match(String(avisos(pasta).find(a => a.includes('T-60'))), /AMARELO.*corrente.*alarme de silêncio/);
        assert.equal(tentativas(pasta).length, 1);
        assert.equal(lerEstado(pasta).prontidao.find(p => p.nome === 'Monitor e avisos').ok, false);
        assert.equal(lerEstado(pasta).fase, 'terminado');
    }));

    test('R545: com o alarme de silêncio a funcionar: liga-se uma vez e no fim desliga-se a dizer que correu bem', { timeout: 60000 }, emPasta({ emMs: 6000 }, async pasta => {
        await correr(pasta, { TESTE_ALARME: 'ok', TESTE_ANTECEDENCIAS: '4500,2500,20', INFORESTUDANTE_HEARTBEAT_URL: 'https://127.0.0.1:1/ping' });
        assert.deepEqual(linhas(pasta, 'alarme.txt'), ['ligado', 'desligado true']);
        assert.equal(tentativas(pasta).length, 1);
        assert.equal(lerEstado(pasta).prontidao.find(p => p.nome === 'Monitor e avisos').ok, true);
    }));

    test('R546: o inscrever acaba com UCs por inscrever: não se relança, diz-se no registo, e o alarme de silêncio não fica a dizer que correu bem', { timeout: 60000 }, emPasta({ emMs: 6000, saidas: [4] }, async pasta => {
        const r = await correr(pasta, { TESTE_ALARME: 'ok', TESTE_ANTECEDENCIAS: '4500,2500,20', INFORESTUDANTE_HEARTBEAT_URL: 'https://127.0.0.1:1/ping' });
        assert.equal(tentativas(pasta).length, 1);
        assert.match(r.saida, /ficaram UCs por inscrever/);
        assert.deepEqual(linhas(pasta, 'alarme.txt'), ['ligado', 'desligado false']);
        assert.equal(lerEstado(pasta).fase, 'terminado');
        assert.equal(r.codigo, 0, 'o launchd não o lança outra vez');
    }));

    test('R545: login recusado em T-60: VERMELHO, e não se repete a mesma palavra-passe a cada volta', { timeout: 60000 }, emPasta({ emMs: 9000, verificacoes: 3 }, async pasta => {
        await correr(pasta, { TESTE_ANTECEDENCIAS: '7500,3500,20' });
        assert.deepEqual(linhas(pasta, 'verificacoes.txt'), ['preflight', 'preflight'].slice(0, linhas(pasta, 'verificacoes.txt').length), 'só o preflight, e no máximo uma vez por ponto');
        assert.match(avisos(pasta)[0], /T-60: VERMELHO/);
        assert.equal(tentativas(pasta).length, 1, 'à hora H tenta-se na mesma');
    }));

    test('R545: sem tempo para verificar a sessão, o aviso diz que ficou por verificar; não diz que está tudo bem', { timeout: 60000 }, emPasta({ emMs: 6000 }, async pasta => {
        await correr(pasta, { TESTE_ANTECEDENCIAS: '4500,2500,20', TESTE_MINIMO_NO_BROWSER: '60000' });
        assert.deepEqual(linhas(pasta, 'verificacoes.txt'), []);
        assert.match(avisos(pasta)[0], /AMARELO.*ficaram por verificar/);
        assert.equal(tentativas(pasta).length, 1);
    }));

    test('R545: arrancado com a hora H já passada: tenta logo', { timeout: 60000 }, emPasta({ emMs: -20 * 60_000 }, async pasta => {
        const r = await correr(pasta);
        assert.match(r.saida, /Arranquei depois da hora H/);
        const [t] = tentativas(pasta);
        assert.ok(t.espera > 4 * 60_000, 'mesmo depois da janela do config tem 5 minutos: podem sobrar vagas');
        assert.equal(lerEstado(pasta).fase, 'terminado');
        libertados(pasta);
    }));

    test('R545: uma abertura de há mais de um dia não se tenta: o arranque automático corre a cada entrada no Mac', { timeout: 60000 }, emPasta({ emMs: -25 * 60 * 60_000 }, async pasta => {
        const r = await correr(pasta);
        assert.match(r.saida, /já passou além da janela/);
        assert.equal(tentativas(pasta).length, 0);
        assert.deepEqual(avisos(pasta), []);
        assert.equal(r.codigo, 0, 'o launchd não o volta a arrancar');
    }));

    test('R545: reiniciado depois de já ter inscrito tudo: não volta ao site', { timeout: 60000 }, emPasta({ emMs: -60_000 }, async pasta => {
        fs.writeFileSync(path.join(pasta, 'estado.json'), JSON.stringify({ versao: 1, atualizadoEm: null, ucs: { 'UC Teste': { fase: 'confirmada', uc: 'UC Teste', turma: 'T1', sucesso: true } } }));
        const r = await correr(pasta, { ESTADO_PATH: '' });
        assert.match(r.saida, /já estão inscritas/);
        assert.equal(tentativas(pasta).length, 0);
        assert.equal(lerEstado(pasta).fase, 'terminado');
    }));

    test('R545: o inscrever cai três vezes e à quarta corre bem: não desiste à terceira, e avisa uma vez', { timeout: 60000 }, emPasta({ saidas: [1, 1, 1, 0] }, async pasta => {
        const r = await correr(pasta);
        const t = tentativas(pasta);
        assert.deepEqual(t.map(x => x.tentativa), ['1', '2', '3', '4']);
        assert.ok(t[1].t - t[0].t < 6000, 'à hora H relança-se depressa');
        assert.match(r.saida, /inscrever\.js terminou normalmente/);
        assert.equal(avisos(pasta).filter(a => a.includes('está com problemas')).length, 1);
        assert.equal(lerEstado(pasta).fase, 'terminado');
        libertados(pasta);
    }));

    test('C5.4h1: o inscrever cai sempre: só pára no fim da janela, avisa para fazer à mão, estado «parado» e locks libertados', { timeout: 60000 }, emPasta({ saidas: [1] }, async pasta => {
        const r = await correr(pasta, { TIMEOUT_ESPERA_MS: '7000' });
        assert.ok(tentativas(pasta).length >= 3);
        assert.match(r.saida, /A janela acabou/);
        assert.match(String(avisos(pasta).at(-1)), /o bot parou — faz à mão já \| .*UC Teste: T1/);
        assert.equal(lerEstado(pasta).fase, 'parado');
        assert.equal(r.codigo, 0);
        libertados(pasta);
    }));

    test('R545: duas recusas do login param a insistência; se a palavra-passe mudar no ficheiro, volta a tentar com a nova', { timeout: 60000 }, emPasta({ saidas: [3, 3, 0] }, async pasta => {
        const corrida = correr(pasta);
        while (tentativas(pasta).length < 2) await new Promise(res => setTimeout(res, 200));
        await new Promise(res => setTimeout(res, 3000));
        assert.equal(tentativas(pasta).length, 2, 'não insiste com a mesma palavra-passe');
        assert.match(String(avisos(pasta).at(-1)), /recusou a tua palavra-passe/);
        fs.writeFileSync(path.join(pasta, '.env'), 'INFORESTUDANTE_USER=novo\nINFORESTUDANTE_PASS=nova\n');
        const r = await corrida;
        assert.deepEqual(tentativas(pasta).map(t => t.utilizador), ['a', 'a', 'novo']);
        assert.match(r.saida, /A palavra-passe mudou/);
        assert.equal(lerEstado(pasta).fase, 'terminado');
    }));

    test('R545: um erro inesperado no ciclo não acaba com a inscrição: avisa e recomeça', { timeout: 60000 }, emPasta({}, async pasta => {
        const r = await correr(pasta, { TESTE_ERRO_NO_CICLO: '1' });
        assert.match(r.saida, /erro inesperado \(erro de teste\)/);
        assert.equal(tentativas(pasta).length, 1);
        assert.match(avisos(pasta)[0], /tive um erro e recomecei/);
        assert.equal(lerEstado(pasta).fase, 'terminado');
    }));

    test('R545: duas aberturas seguidas: a primeira não come o tempo da segunda', { timeout: 60000 }, emPasta({ saidas: [1, 1, 1, 1, 1, 1, 1, 1], config: { unidadesCurriculares: [] } }, async pasta => {
        const config = JSON.parse(fs.readFileSync(path.join(pasta, 'config.json'), 'utf8'));
        config.unidadesCurriculares = [{ nome: 'Primeira', opcoes: ['T1'], ...horaDeCoimbra(-62_000) }, { nome: 'Segunda', opcoes: ['T1'], ...horaDeCoimbra(3000) }];
        fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify(config));
        const r = await correr(pasta, { TIMEOUT_ESPERA_MS: '4000' });
        assert.match(r.saida, /a abertura seguinte está a começar: passo a ela/);
        const t = tentativas(pasta);
        assert.ok(t.length >= 1 && t.every(x => x.ucs === '["Segunda"]'), JSON.stringify(t));
    }));

    test('C5.4h1: um agendador já em execução (lock de um processo vivo): recusa e não toca no lock do outro', { timeout: 60000 }, emPasta({}, async pasta => {
        const dono = { pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'de-outro' };
        fs.writeFileSync(path.join(pasta, 'agendador.lock'), `${JSON.stringify(dono)}\n`, { mode: 0o600 });
        const r = await correr(pasta);
        assert.match(r.saida, /FIM erro Já existe um agendador em execução/);
        assert.equal(r.codigo, 1);
        assert.equal(JSON.parse(fs.readFileSync(path.join(pasta, 'agendador.lock'), 'utf8')).token, 'de-outro');
        assert.equal(tentativas(pasta).length, 0);
    }));

    test('C5.4h1: a sessão da conta ocupada por outro processo: recusa (regra 5) e liberta o lock do agendador que tinha tomado', { timeout: 60000 }, emPasta({}, async pasta => {
        const dono = { pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'de-outro' };
        fs.writeFileSync(path.join(pasta, 'sessao.lock'), `${JSON.stringify(dono)}\n`, { mode: 0o600 });
        const r = await correr(pasta);
        assert.match(r.saida, /FIM erro .*uma sessão na conta/);
        assert.equal(r.codigo, 1);
        assert.equal(fs.existsSync(path.join(pasta, 'agendador.lock')), false, 'o lock do agendador não fica preso');
        assert.equal(tentativas(pasta).length, 0);
    }));
});
