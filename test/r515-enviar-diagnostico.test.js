const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { montarDiagnostico, enviarDiagnostico, limpar } = require('../scripts/enviar-diagnostico.js');

// R515 (D422): `sniper enviar-diagnostico`, a 2.ª exceção ao «tudo local», só para beta testers. Junta a versão, o sistema e o fim dos
// registos, tira o nome, o número, os emails, os caminhos da casa e os segredos dos URLs, MOSTRA TUDO e só envia com «sim». Nunca lê a
// palavra-passe, o ficheiro da sessão nem o config.json. A resposta é um código curto para mandar ao dono.
// Os ficheiros de credenciais aqui são falsos, numa pasta temporária: servem para provar que nada deles sai.
const CHAVE = 'AbCdEf0123456789_-AbCdEf0123456789';
const NUMERO = '2021123456';
const ENV = '.' + 'env';
const SESSAO = 'auth' + '.json';

function instalacao({ acesso = /** @type {object|null} */ ({ canal: 'beta', chave: CHAVE }) } = {}) {
    const mae = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r515d-'));
    const raiz = path.join(mae, 'sniper');
    const casa = path.join(mae, 'casa');
    fs.mkdirSync(raiz); fs.mkdirSync(casa);
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.1.0-beta.515.nightly.202612170317";\n');
    fs.copyFileSync(path.join(__dirname, '..', 'instalar.sh'), path.join(raiz, 'instalar.sh'));
    fs.writeFileSync(path.join(raiz, ENV), `INFORESTUDANTE_USER=uc${NUMERO}@student.uc.pt\nINFORESTUDANTE_PASS=segredo-que-nunca-sai\n`);
    fs.writeFileSync(path.join(raiz, SESSAO), '{"cookies":[{"value":"cookie-secreto"}]}');
    fs.writeFileSync(path.join(raiz, 'config.json'), '{"ntfy":"topico-privado-xyz"}');
    const linhas = Array.from({ length: 400 }, (_, i) => `[10:00:${String(i % 60).padStart(2, '0')}] linha ${i}`);
    linhas.push(
        'Maria Joana Silva - 2021123456<br>',
        `sessão de uc${NUMERO}@student.uc.pt a abrir`,
        `a ler ${path.join(casa, 'sniper', 'config.json')} e /Users/maria/sniper`,
        'aviso para https://ntfy.sh/topico-privado-xyz e https://hc-ping.com/1234-abcd',
        'página https://inforestudante.uc.pt/nonio/inscricoes/turmas.do?args=ABCDEF123',
        'pid 4242, versão 2.1.0-beta.515.nightly.202612170317'
    );
    fs.writeFileSync(path.join(raiz, 'agendador.log'), `${linhas.join('\n')}\n`);
    fs.writeFileSync(path.join(raiz, 'estado.json'), '{"versao":1,"ucs":{"123":{"estado":"incerto"}}}\n');
    if (acesso) {
        fs.mkdirSync(path.join(casa, '.config', 'sniper'), { recursive: true });
        fs.writeFileSync(path.join(casa, '.config', 'sniper', 'acesso.json'), JSON.stringify(acesso));
    }
    return { raiz, casa };
}

test('515: o diagnóstico tem o que ajuda e nada do que identifica', () => {
    const { raiz, casa } = instalacao();
    const d = montarDiagnostico({ raiz, casa, agora: new Date('2026-12-17T10:00:00Z') });
    const texto = JSON.stringify(d);
    assert.equal(d.versao, '2.1.0-beta.515.nightly.202612170317');
    assert.equal(d.canal, 'beta');
    assert.ok(d.ficheiros['agendador.log'].split('\n').length <= 201, 'só o fim do registo');
    assert.match(d.ficheiros['agendador.log'], /linha 399/);
    assert.match(d.ficheiros['estado.json'], /incerto/);
    for (const segredo of ['Maria', 'Joana', NUMERO, '@student.uc.pt', 'segredo-que-nunca-sai', 'cookie-secreto', 'topico-privado-xyz', '1234-abcd', 'ABCDEF123', casa, '/Users/maria', CHAVE]) {
        assert.ok(!texto.includes(segredo), `ficou: ${segredo}`);
    }
    assert.match(texto, /inforestudante\.uc\.pt\/nonio\/inscricoes\/turmas\.do/, 'o caminho do site fica, sem a query');
    assert.match(texto, /2\.1\.0-beta\.515\.nightly\.202612170317/, 'a versão não é um número de aluno');
    assert.deepEqual(Object.keys(d.ficheiros).sort(), ['agendador.log', 'estado.json']);
});

test('515: limpar tira números de 9 ou mais algarismos, emails e o nome do cabeçalho do site', () => {
    const t = limpar('Ana Sofia Reis - 2019876543<br>\nnum 2019876543 e ana@exemplo.pt; Ana Sofia Reis outra vez; pid 31337', {});
    assert.ok(!/2019876543|ana@exemplo|Ana Sofia Reis/.test(t), t);
    assert.match(t, /pid 31337/);
});

test('515: mostra tudo e sem «sim» não envia nada', async () => {
    const { raiz, casa } = instalacao();
    /** @type {string[]} */
    const ecra = [];
    let pedidos = 0;
    for (const resposta of ['', 'não', 's', 'SIM ']) {
        const r = await enviarDiagnostico({
            raiz, casa, escrever: t => ecra.push(t), perguntar: async () => resposta,
            pedir: /** @type {any} */ (async () => { pedidos++; return new Response('{"codigo":"abcd2345"}', { status: 201 }); })
        });
        if (resposta.trim().toLowerCase() !== 'sim') assert.equal(r.enviado, false, resposta);
    }
    assert.match(ecra.join('\n'), /linha 399/, 'o que vai é mostrado');
    assert.equal(pedidos, 1, 'só o «SIM» enviou');
});

test('515: com «sim», envia com a chave e diz o código', async () => {
    const { raiz, casa } = instalacao();
    /** @type {string[]} */
    const ecra = [];
    /** @type {any[]} */
    const pedidos = [];
    const r = await enviarDiagnostico({
        raiz, casa, escrever: t => ecra.push(t), perguntar: async () => 'sim',
        pedir: /** @type {any} */ (async (/** @type {string} */ url, /** @type {any} */ op) => { pedidos.push({ url, op }); return new Response('{"codigo":"abcd2345"}', { status: 201 }); })
    });
    assert.deepEqual(r, { enviado: true, codigo: 'abcd2345' });
    assert.equal(pedidos[0].url, 'https://rodrigonascimento.dev/api/diagnostico');
    assert.equal(pedidos[0].op.headers.authorization, `Bearer ${CHAVE}`);
    assert.deepEqual(JSON.parse(pedidos[0].op.body), JSON.parse(String(ecra.find(t => t.startsWith('{')))), 'vai exatamente o que se mostrou');
    assert.match(ecra.join('\n'), /abcd2345/);
    assert.ok(!ecra.join('\n').includes(CHAVE), 'a chave não se mostra');
});

test('515: sem acesso de tester não envia, e diz como ter acesso', async () => {
    const { raiz, casa } = instalacao({ acesso: null });
    await assert.rejects(enviarDiagnostico({ raiz, casa, escrever: () => {}, perguntar: async () => 'sim', pedir: /** @type {any} */ (async () => { throw new Error('não devia'); }) }), /testers/);
});

test('515: um erro do site diz-se, sem código inventado', async () => {
    const { raiz, casa } = instalacao();
    await assert.rejects(enviarDiagnostico({
        raiz, casa, escrever: () => {}, perguntar: async () => 'sim',
        pedir: /** @type {any} */ (async () => new Response('{"erro":"esta chave não é de um tester aprovado"}', { status: 403 }))
    }), /não é de um tester aprovado/);
});

test('522: o diagnóstico leva o cli.log (os erros que a CLI mostrou), limpo como os outros registos', () => {
    const { raiz, casa } = instalacao();
    fs.writeFileSync(path.join(raiz, 'cli.log'), [
        '[2026-12-17T11:53:00.000Z] autopiloto.js --listar: acabou com o código 1',
        `  a entrar como uc${NUMERO}@student.uc.pt`,
        `  Error: falhou em ${path.join(casa, 'sniper-2.1.0-beta.521', 'src', 'x.js')}`,
        '  Maria Joana Silva - 2021123456<br>'
    ].join('\n') + '\n');
    const d = montarDiagnostico({ raiz, casa, agora: new Date('2026-12-17T12:00:00Z') });
    assert.match(d.ficheiros['cli.log'], /autopiloto\.js --listar: acabou com o código 1/);
    assert.match(d.ficheiros['cli.log'], /Error: falhou em/);
    for (const segredo of ['Maria', NUMERO, '@student.uc.pt', casa]) assert.ok(!d.ficheiros['cli.log'].includes(segredo), `ficou: ${segredo}`);
});

// R550: o que aconteceu à inscrição está em outputs/. Quem a corre à mão (no Linux é sempre assim) não a tem no agendador.log, e dias de procura de
// vaga empurram-na para fora do fim dele.
test('550: o diagnóstico leva as duas últimas inscrições, o último resultado e a última procura de vaga, limpos', () => {
    const { raiz, casa } = instalacao();
    const saidas = path.join(raiz, 'outputs');
    fs.mkdirSync(saidas);
    for (const [id, nome] of [['1795780407012', 'velha'], ['1795781395025', 'penúltima'], ['1795865004204', 'última']]) {
        fs.writeFileSync(path.join(saidas, `execucao-${id}.log`), `início da ${nome}\nMaria Joana Silva - ${NUMERO}<br>\nem ${casa}/x\nfim da ${nome}\n`);
    }
    fs.writeFileSync(path.join(saidas, 'resultado-1795781395025.json'), '[{"uc":"X","motivo":"antigo"}]');
    fs.writeFileSync(path.join(saidas, 'resultado-1795865004204.json'), '[{"uc":"X","motivo":"sem vagas"}]');
    fs.writeFileSync(path.join(saidas, 'caca-1795865009999.log'), 'à procura de vaga\n');
    fs.writeFileSync(path.join(saidas, 'pedidos-1795865004204.json'), '{"nao":"vai"}');
    fs.writeFileSync(path.join(saidas, 'horario.ics'), 'nao-vai');
    const d = montarDiagnostico({ raiz, casa });
    assert.deepEqual(Object.keys(d.ficheiros).sort(), ['agendador.log', 'estado.json', 'inscricao-anterior.log', 'inscricao.log', 'resultado.json', 'vagas.log']);
    assert.match(d.ficheiros['inscricao.log'], /fim da última/);
    assert.match(d.ficheiros['inscricao-anterior.log'], /fim da penúltima/);
    assert.match(d.ficheiros['resultado.json'], /sem vagas/);
    assert.match(d.ficheiros['vagas.log'], /à procura/);
    const texto = JSON.stringify(d);
    for (const segredo of ['Maria', NUMERO, casa, 'nao-vai', '"nao"', 'velha']) assert.ok(!texto.includes(segredo), `ficou: ${segredo}`);
});

test('550: de uma inscrição comprida ficam o princípio e o fim, e diz-se quantas linhas faltam', () => {
    const { raiz, casa } = instalacao();
    fs.mkdirSync(path.join(raiz, 'outputs'));
    fs.writeFileSync(path.join(raiz, 'outputs', 'execucao-1795865004204.log'), Array.from({ length: 1000 }, (_, i) => `ronda ${i}.`).join('\n') + '\n');
    const linhas = montarDiagnostico({ raiz, casa }).ficheiros['inscricao.log'].split('\n');
    assert.equal(linhas[0], 'ronda 0.');
    assert.equal(linhas.at(-1), 'ronda 999.');
    assert.ok(linhas.includes('… (760 linhas a meio) …'), linhas.slice(35, 45).join('|'));
    assert.equal(linhas.length, 241);
});

test('550: com todos os registos no máximo, o diagnóstico cabe no que o site aceita (1 MB)', () => {
    const { raiz, casa } = instalacao();
    fs.mkdirSync(path.join(raiz, 'outputs'));
    const cheio = `${'ação '.repeat(400)}\n`.repeat(400);
    for (const f of ['agendador.log', 'cli.log', 'estado.json', 'agendador.estado.json', 'prontidao.estado.json', 'outputs/execucao-1.log', 'outputs/execucao-2.log', 'outputs/resultado-2.json', 'outputs/caca-2.log']) fs.writeFileSync(path.join(raiz, f), cheio);
    const d = montarDiagnostico({ raiz, casa });
    assert.equal(Object.keys(d.ficheiros).length, 9);
    assert.ok(Buffer.byteLength(JSON.stringify(d, null, 2)) < 1_000_000);
});
