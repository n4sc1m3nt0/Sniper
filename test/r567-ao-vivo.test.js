const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');

// R567 (D500): o canal ao vivo. Quem fala com o site escreve o que vê (respostas, vagas, etapas); a CLI só lê.
const { criarAoVivo, caminhoAoVivo, lerAoVivo } = require('../src/aoVivo');
const { paginasDoCurso, CURSOS } = require('./ajudas/cursos');

const novo = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-ao-vivo-')), 'ao-vivo.json');
const ler = caminho => JSON.parse(fs.readFileSync(caminho, 'utf8'));
const BASE = 'https://site.test';

/** Uma página de mentira: só os acontecimentos que o canal ouve. */
class Pagina extends EventEmitter {
    pedido({ url = `${BASE}/nonio/x.do`, tipo = 'document', status = 200, corpo = '', metodo = 'GET' } = {}) {
        const pedido = { url: () => url, resourceType: () => tipo, method: () => metodo };
        this.emit('request', pedido);
        return { pedido, responder: () => this.emit('response', { request: () => pedido, status: () => status, headers: () => ({}), text: async () => corpo }), falhar: () => this.emit('requestfailed', pedido) };
    }
}
const canal = (mais = {}) => {
    const caminho = mais.caminho ?? novo();
    let t = 1_000_000;
    const vivo = criarAoVivo({ caminho, agora: () => t, intervaloMs: 5, pid: 77, ...mais });
    return { vivo, caminho, avancar: ms => { t += ms; } };
};
const pausa = ms => new Promise(r => setTimeout(r, ms));

test('o caminho segue as regras do estado.json: a variável, o perfil, a pasta', () => {
    assert.equal(caminhoAoVivo({}), path.resolve('ao-vivo.json'));
    assert.equal(caminhoAoVivo({ AO_VIVO_PATH: '/tmp/v.json' }), path.resolve('/tmp/v.json'));
    assert.equal(caminhoAoVivo({ INFORESTUDANTE_PERFIL: '2s' }), path.resolve('configs/2s.ao-vivo.json'));
});

test('sem começar uma corrida não se escreve nada: os testes e os módulos que o usam não deixam ficheiros', async () => {
    const { vivo, caminho } = canal();
    vivo.etapa('A', 'abrir');
    vivo.acontecimento('x');
    vivo.terminar();
    await pausa(20);
    assert.equal(fs.existsSync(caminho), false);
});

test('cada resposta do site conta: o tempo, o estado, os pedidos e as recusas', () => {
    const { vivo, caminho, avancar } = canal();
    const page = new Pagina();
    vivo.comecar({ origem: 'inscrever', modo: 'simulacao', baseUrl: BASE });
    vivo.ligar(page);
    for (const [ms, status] of [[80, 200], [120, 200], [100, 429]]) { const p = page.pedido({ status }); avancar(ms); p.responder(); }
    page.pedido({ url: 'https://outro.test/a.js' }).responder(); // de fora: não conta
    page.pedido({ tipo: 'stylesheet' }).responder(); // conta como pedido, não como amostra
    page.pedido().falhar();
    vivo.terminar();
    const { ligacao } = ler(caminho);
    assert.deepEqual(ligacao.amostras.map(a => a.ms), [80, 120, 100]);
    assert.equal(ligacao.ultimaMs, 100);
    assert.equal(ligacao.medianaMs, 100);
    assert.equal(ligacao.minimaMs, 80);
    assert.equal(ligacao.maximaMs, 120);
    assert.equal(ligacao.pedidos, 5);
    assert.equal(ligacao.recusados, 1);
    assert.equal(ligacao.falhados, 1);
    assert.equal(ligacao.ultimoEstado, 429);
});

test('as vagas vêm das páginas que o sniper já abriu, sem um pedido a mais', async () => {
    const { paginas } = paginasDoCurso(CURSOS.medicina);
    const { vivo, caminho } = canal();
    const page = new Pagina();
    vivo.comecar({ origem: 'inscrever', baseUrl: BASE });
    vivo.ligar(page);
    page.pedido({ corpo: paginas[0].html }).responder();
    await pausa(400);
    vivo.terminar();
    const [codigo] = Object.keys(ler(caminho).vagas);
    const lida = ler(caminho).vagas[codigo];
    assert.ok(lida.nome.length > 0);
    assert.ok(Object.keys(lida.turmas).length > 0);
    for (const t of Object.values(lida.turmas)) assert.equal(typeof t.vagas, 'number');
    assert.ok(lida.em);
});

test('as etapas de cada cadeira ficam com a hora a que começaram, e um acontecimento por mudança', () => {
    const { vivo, caminho, avancar } = canal();
    vivo.comecar({ origem: 'inscrever', cadeiras: ['Álgebra', 'Bases'], baseUrl: BASE });
    vivo.etapa('Álgebra', 'abrir'); avancar(300);
    vivo.etapa('Álgebra', 'marcar', { turma: 'TP1' }); avancar(200);
    vivo.etapa('Álgebra', 'marcar', { turma: 'TP1' }); // repetida: não é um acontecimento novo
    vivo.etapa('Álgebra', 'gravar'); avancar(400);
    vivo.etapa('Álgebra', 'confirmada');
    vivo.terminar();
    const lido = ler(caminho);
    assert.deepEqual(lido.cadeiras.map(c => [c.nome, c.etapa]), [['Álgebra', 'confirmada'], ['Bases', 'fila']]);
    const a = lido.cadeiras[0];
    assert.equal(a.turma, 'TP1');
    assert.equal(Date.parse(a.tempos.confirmada) - Date.parse(a.tempos.abrir), 900);
    assert.deepEqual(lido.acontecimentos.filter(x => x.cadeira === 'Álgebra').map(x => x.tipo), ['abrir', 'marcar', 'gravar', 'confirmada']);
    assert.equal(lido.emCurso, false);
});

test('só passam campos conhecidos: endereços, texto da página e segredos ficam de fora', async () => {
    const { vivo, caminho } = canal();
    const page = new Pagina();
    vivo.comecar({ origem: 'inscrever', baseUrl: BASE, .../** @type {any} */ ({ password: 'hunter2' }) });
    vivo.ligar(page);
    page.pedido({ url: `${BASE}/nonio/p.do?args=SEGREDO123&numero=2020123456`, corpo: '<p>Nome Do Aluno</p>' }).responder();
    vivo.acontecimento('aviso', /** @type {any} */ ({ texto: 'visível', cookie: 'JSESSIONID9' }));
    vivo.etapa('A', 'inventada');
    await pausa(300);
    vivo.terminar();
    const texto = fs.readFileSync(caminho, 'utf8');
    for (const s of ['SEGREDO123', '2020123456', 'hunter2', 'Nome Do Aluno', 'JSESSIONID9', 'inventada', 'args=']) assert.ok(!texto.includes(s), s);
    assert.match(texto, /visível/);
});

test('o ficheiro é só do dono, não deixa temporários e não cresce sem fim', { skip: process.platform === 'win32' }, () => {
    const { vivo, caminho } = canal();
    const page = new Pagina();
    vivo.comecar({ origem: 'vigia', baseUrl: BASE });
    vivo.ligar(page);
    for (let i = 0; i < 2000; i++) { page.pedido().responder(); vivo.acontecimento('aviso', { texto: `n${i}` }); }
    vivo.terminar();
    const lido = ler(caminho);
    assert.equal(fs.statSync(caminho).mode & 0o777, 0o600);
    assert.deepEqual(fs.readdirSync(path.dirname(caminho)), ['ao-vivo.json']);
    assert.ok(lido.ligacao.amostras.length <= 120 && lido.acontecimentos.length <= 80);
    assert.equal(lido.ligacao.pedidos, 2000);
    assert.equal(lido.acontecimentos.at(-1).texto, 'n1999');
    assert.ok(fs.statSync(caminho).size < 40_000);
});

test('uma corrida nova herda as últimas vagas e respostas, e não a corrida anterior', () => {
    const caminho = novo();
    fs.writeFileSync(caminho, JSON.stringify({ versao: 1, pid: 1, origem: 'caca', ensaio: true, emCurso: true, atualizadoEm: new Date(999_000).toISOString(), cadeiras: [{ nome: 'Velha', etapa: 'gravar' }], ligacao: { pedidos: 9, amostras: [{ em: new Date(999_000).toISOString(), ms: 50, estado: 200 }] }, vagas: { X1: { nome: 'Velha', em: new Date(999_000).toISOString(), turmas: { TP1: { vagas: 3, estado: 'livre' } } } } }));
    const { vivo } = canal({ caminho });
    vivo.comecar({ origem: 'inscrever', cadeiras: ['Nova'], baseUrl: BASE });
    vivo.terminar();
    const lido = ler(caminho);
    assert.equal(lido.vagas.X1.turmas.TP1.vagas, 3);
    assert.equal(lido.ligacao.amostras.length, 1);
    assert.equal(lido.ligacao.pedidos, 0);
    assert.deepEqual(lido.cadeiras.map(c => c.nome), ['Nova']);
    // o que se viu num ensaio não passa para uma corrida no site
    vivo.comecar({ origem: 'inscrever', baseUrl: 'https://inforestudante.uc.pt' });
    vivo.terminar();
    assert.deepEqual([ler(caminho).vagas, ler(caminho).ligacao.amostras, ler(caminho).ensaio], [{}, [], false]);
});

test('um disco que não escreve nunca chega a quem inscreve, e desiste depressa', () => {
    const { vivo } = canal({ caminho: path.join(novo(), 'nao', 'existe', '\0') });
    assert.doesNotThrow(() => { vivo.comecar({ origem: 'inscrever', baseUrl: BASE }); vivo.etapa('A', 'abrir'); vivo.ligar(null); vivo.terminar(); });
});

test('muitas mudanças seguidas dão poucas escritas: o caminho da gravação não espera pelo disco', async () => {
    let escritas = 0;
    const { vivo } = canal({ intervaloMs: 40, escrever: () => { escritas++; } });
    vivo.comecar({ origem: 'inscrever', baseUrl: BASE });
    const antes = escritas;
    for (let i = 0; i < 500; i++) vivo.etapa(`C${i % 5}`, i % 2 ? 'abrir' : 'marcar');
    assert.equal(escritas, antes, 'nada se escreve durante a chamada');
    await pausa(120);
    assert.ok(escritas - antes >= 1 && escritas - antes <= 4, String(escritas - antes));
    vivo.terminar();
});

test('ler: um ficheiro estragado, de outra versão ou em falta dá null, e o texto perde os caracteres de controlo', () => {
    const caminho = novo();
    assert.equal(lerAoVivo(caminho), null);
    fs.writeFileSync(caminho, '{ meio'); assert.equal(lerAoVivo(caminho), null);
    fs.writeFileSync(caminho, JSON.stringify({ versao: 9 })); assert.equal(lerAoVivo(caminho), null);
    fs.writeFileSync(caminho, JSON.stringify({ versao: 1, origem: 'x', cadeiras: [{ nome: 'A\u001b[31mB', etapa: 'abrir' }, null, 4], acontecimentos: 'não', ligacao: { amostras: [{ ms: 'x' }, { ms: 5, estado: 200, em: 'e' }] } }));
    const lido = /** @type {any} */ (lerAoVivo(caminho));
    assert.equal(lido.cadeiras.length, 1);
    assert.ok(!lido.cadeiras[0].nome.includes('\u001b'));
    assert.deepEqual(lido.acontecimentos, []);
    assert.equal(lido.ligacao.amostras.length, 1);
});
