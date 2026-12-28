import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A6-2a (D328 a D332): o núcleo puro da fase que pede o «sim» para gravar a sério. Sem ecrã e sem ligar a nada: a regra de quando a fase existe, as linhas do pedido,
// uma frase fixa por código de erro e o leitor da conta (só o utilizador, D331). Tudo em pastas temporárias; nada corre o bot nem grava a sério (regra 1).
const { armarPorPedir, linhasDoPedido, fraseDaFalhaAoArmar, contaDoTexto, lerConta } = await import('../src/armar-gravacao.js');

const SEGREDO = 'segredo-inventado-xyz';
const ENV = `DRY_RUN=true\nINFORESTUDANTE_USER=a99999999\nINFORESTUDANTE_PASS=${SEGREDO}\n`;
const TUDO = { agenteInstalado: true, agenteCarregado: true, despertarAgendado: true };
/** O ponto de partida: config escrito, simulação escrita, automação ligada, hora H e conta à vista, ainda por armar. */
const BASE = Object.freeze({
    fase: 'feito', aplicado: { escrito: true }, modoEnv: 'simulacao-escrita', modoFeito: null,
    auto: { dados: { plano: { ok: true }, estado: TUDO }, aCorrer: false, resultado: null },
    proposta: { horaH: '2026-12-10 09:00:00' }, conta: { utilizador: 'a99999999' }, armado: null
});
const com = extra => ({ ...BASE, ...extra });

test('armarPorPedir: com tudo resolvido a fase existe', () => {
    assert.equal(armarPorPedir(BASE), true);
});

test('armarPorPedir: só no ecrã «feito», com o config escrito', () => {
    for (const fase of ['aviso', 'a-ler', 'escolher', 'proposta', 'a-aplicar', 'fim']) assert.equal(armarPorPedir(com({ fase })), false, fase);
    assert.equal(armarPorPedir(com({ aplicado: { escrito: false } })), false);
    assert.equal(armarPorPedir(com({ aplicado: null })), false);
});

test('armarPorPedir: exige a simulação escrita, no .env à chegada ou escrita agora; o resto deixa o modo por resolver e a fase não existe (D329)', () => {
    assert.equal(armarPorPedir(com({ modoEnv: 'simulacao-escrita' })), true);
    assert.equal(armarPorPedir(com({ modoEnv: 'nao-escrito', modoFeito: { mudou: true } })), true, 'escreveu o DRY_RUN=true nesta sessão');
    assert.equal(armarPorPedir(com({ modoEnv: 'nao-escrito', modoFeito: { mudou: false } })), true);
    assert.equal(armarPorPedir(com({ modoEnv: 'nao-escrito', modoFeito: null })), false, 'o modo ainda não foi resolvido');
    assert.equal(armarPorPedir(com({ modoEnv: 'nao-escrito', modoFeito: { erro: 'sem-permissao' } })), false, 'a escrita falhou: não se arma em cima disso');
    assert.equal(armarPorPedir(com({ modoEnv: 'gravacao' })), false, 'já está a gravar a sério: não há nada a armar');
    assert.equal(armarPorPedir(com({ modoEnv: 'gravacao', modoFeito: { mudou: false } })), false);
    assert.equal(armarPorPedir(com({ modoEnv: 'desconhecido' })), false);
    assert.equal(armarPorPedir(com({ modoEnv: null })), false, 'sem saber o modo não se pede nada');
});

test('armarPorPedir: vem depois da automação (D332): por resolver, a trabalhar ou falhada, a fase não existe', () => {
    assert.equal(armarPorPedir(com({ auto: { dados: { plano: { ok: true }, estado: { ...TUDO, despertarAgendado: false } }, aCorrer: false, resultado: null } })), false, 'por instalar');
    assert.equal(armarPorPedir(com({ auto: { dados: { plano: { ok: true }, estado: { ...TUDO, despertarAgendado: false } }, aCorrer: true, resultado: null } })), false, 'a instalar');
    assert.equal(armarPorPedir(com({ auto: { dados: { plano: { ok: true }, estado: null }, aCorrer: false, resultado: { ok: false, passo: 'carregar' } } })), false, 'falhou');
    assert.equal(armarPorPedir(com({ auto: { dados: { plano: { ok: true }, estado: null }, aCorrer: false, resultado: { ok: true } } })), true, 'acabou de instalar');
});

test('armarPorPedir: a instalar não abre a fase, nem que o estado lido já diga «ligada»', () => {
    assert.equal(armarPorPedir(com({ auto: { dados: { plano: { ok: true }, estado: TUDO }, aCorrer: true, resultado: null } })), false);
});

test('armarPorPedir: sem automação neste computador (plano recusado ou sem leitor) vem logo a seguir ao modo (D332)', () => {
    assert.equal(armarPorPedir(com({ auto: null })), true);
    assert.equal(armarPorPedir(com({ auto: { dados: null, aCorrer: false, resultado: null } })), true);
    assert.equal(armarPorPedir(com({ auto: { dados: { plano: { ok: false, motivo: 'só no macOS' }, estado: null }, aCorrer: false, resultado: null } })), true);
});

test('armarPorPedir: sem hora H ou sem conta à vista não se pede (D329); depois de armado também não', () => {
    assert.equal(armarPorPedir(com({ proposta: { horaH: null } })), false);
    assert.equal(armarPorPedir(com({ proposta: null })), false);
    assert.equal(armarPorPedir(com({ proposta: { horaH: '   ' } })), false);
    assert.equal(armarPorPedir(com({ conta: null })), false);
    assert.equal(armarPorPedir(com({ conta: { utilizador: null } })), false);
    assert.equal(armarPorPedir(com({ conta: { utilizador: '  ' } })), false);
    assert.equal(armarPorPedir(com({ armado: { mudou: true } })), false);
    assert.equal(armarPorPedir(com({ armado: { erro: 'sem-env' } })), false, 'um resultado, bom ou mau, fecha a fase: não se pede duas vezes');
});

test('armarPorPedir: lixo nunca abre a fase', () => {
    for (const lixo of [undefined, null, 'sim', 1, [], {}]) assert.equal(armarPorPedir(/** @type {any} */ (lixo)), false);
});

test('linhasDoPedido: o modo, a hora H, a conta e a frase de que o bot grava sozinho, por esta ordem', () => {
    const linhas = linhasDoPedido({ horaH: '2026-12-10 09:00:00', conta: { utilizador: 'a99999999' }, automacao: true });
    assert.deepEqual(linhas.map(l => l.chave), ['modo', 'horaH', 'conta', 'sozinho', 'pedido']);
    const texto = linhas.map(l => l.texto).join('\n');
    assert.match(linhas[0].texto, /GRAVAÇÃO REAL/);
    assert.match(linhas[0].texto, /passa de simulação/);
    assert.match(linhas[0].texto, /a gravação real/);
    assert.equal(linhas[1].texto, 'Hora H: 2026-12-10 09:00:00');
    assert.equal(linhas[2].texto, 'Conta: a99999999');
    assert.match(linhas[3].texto, /grava sozinho na hora H/);
    assert.match(linhas[4].texto, /sim/);
    assert.match(linhas[4].texto, /simulação/, 'diz o que acontece com qualquer outra resposta');
    assert.ok(!texto.includes(SEGREDO));
});

test('linhasDoPedido: sem a automação ligada a frase não promete gravar sozinho (D332)', () => {
    const linhas = linhasDoPedido({ horaH: '2026-12-10 09:00:00', conta: { utilizador: 'a99999999' }, automacao: false });
    const frase = linhas.find(l => l.chave === 'sozinho')?.texto ?? '';
    assert.doesNotMatch(frase, /grava sozinho/);
    assert.match(frase, /automação/);
});

test('linhasDoPedido: as horas por UC entram quando existem e o texto do site vem cortado e sem controlos', () => {
    const horas = Array.from({ length: 20 }, (_, i) => ({ nome: `UC ${i}`, hora: '2026-12-10 09:00:00' }));
    const linhas = linhasDoPedido({ horaH: '2026-12-10 09:00:00', horasPorUc: horas, conta: { utilizador: 'a99999999' }, automacao: true });
    const porUc = linhas.filter(l => l.chave.startsWith('uc-'));
    assert.ok(porUc.length > 0 && porUc.length <= 6, 'poucas linhas: o ecrã cabe em 80×24');
    assert.match(porUc[0].texto, /UC 0/);
    const sujo = linhasDoPedido({ horaH: '2026-12-10 09:00:00', horasPorUc: [{ nome: 'A\u001b[31mB\nC', hora: '09:00' }], conta: { utilizador: 'a99999999' }, automacao: true });
    const c1 = linhasDoPedido({ horaH: '2026-12-10 09:00:00', conta: { utilizador: 'a\u009b31mb\u0085c\u007fd' }, automacao: true });
    assert.ok(c1.every(l => !/[\u0000-\u001F\u007F-\u009F]/.test(l.texto)), 'nem os controlos C1 (o CSI de 8 bits)');
    assert.ok(sujo.every(l => !/[\u0000-\u001F\u007F]/.test(l.texto)), 'sem caracteres de controlo');
    const comprida = linhasDoPedido({ horaH: '2026-12-10 09:00:00', conta: { utilizador: 'x'.repeat(500) }, automacao: true });
    assert.ok(comprida.find(l => l.chave === 'conta').texto.length <= 80);
});

test('fraseDaFalhaAoArmar: uma frase fixa por código; um código desconhecido ou lixo nunca entra no texto', () => {
    for (const codigo of ['sem-confirmacao', 'sem-env', 'sem-credenciais', 'sem-permissao', 'sem-espaco', 'erro-de-escrita', 'erro-de-leitura']) {
        const frase = fraseDaFalhaAoArmar(codigo);
        assert.ok(frase.length > 10, codigo);
        assert.ok(!frase.includes(codigo), `a frase de ${codigo} não repete o código`);
        if (codigo !== 'sem-confirmacao') assert.match(frase, /\.env/);
        assert.match(frase, /simulação|como estava/);
    }
    assert.notEqual(fraseDaFalhaAoArmar('sem-env'), fraseDaFalhaAoArmar('sem-credenciais'));
    const estranho = fraseDaFalhaAoArmar('ENOENT /Users/dono/.env segredo-inventado-xyz');
    assert.equal(estranho, fraseDaFalhaAoArmar('erro-de-escrita'));
    assert.ok(!estranho.includes('Users') && !estranho.includes(SEGREDO));
    for (const lixo of [undefined, null, 1, {}, []]) assert.equal(fraseDaFalhaAoArmar(/** @type {any} */ (lixo)), fraseDaFalhaAoArmar('erro-de-escrita'));
});

test('contaDoTexto: devolve só o utilizador, nunca a palavra-passe (D331, exceção à D106)', () => {
    const conta = contaDoTexto(ENV);
    assert.deepEqual(conta, { utilizador: 'a99999999' });
    assert.deepEqual(Object.keys(conta), ['utilizador']);
    assert.ok(!JSON.stringify(conta).includes(SEGREDO));
    assert.deepEqual(contaDoTexto("INFORESTUDANTE_USER='a 1'\nINFORESTUDANTE_PASS=x\n"), { utilizador: 'a 1' }, 'a mesma leitura do bot (aspas)');
    assert.deepEqual(contaDoTexto('INFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=x\n'), { utilizador: null });
    assert.deepEqual(contaDoTexto('INFORESTUDANTE_USER=   \n'), { utilizador: null });
    assert.deepEqual(contaDoTexto('DRY_RUN=true\n'), { utilizador: null });
    assert.deepEqual(contaDoTexto(''), { utilizador: null });
    assert.deepEqual(contaDoTexto(/** @type {any} */ (undefined)), { utilizador: null });
});

test('contaDoTexto: sem palavra-passe no .env não há conta que mostrar (a A6-1 recusaria com sem-credenciais)', () => {
    assert.deepEqual(contaDoTexto('INFORESTUDANTE_USER=a99999999\n'), { utilizador: null });
    assert.deepEqual(contaDoTexto('INFORESTUDANTE_USER=a99999999\nINFORESTUDANTE_PASS=  \n'), { utilizador: null });
});

test('lerConta: lê do ficheiro e não o escreve; sem ficheiro ou ilegível devolve sem conta e nunca lança', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'cli-conta-'));
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, ENV);
        assert.deepEqual(lerConta(caminho), { utilizador: 'a99999999' });
        assert.equal(readFileSync(caminho, 'utf8'), ENV, 'só lê');
        assert.deepEqual(lerConta(join(pasta, 'nao-existe')), { utilizador: null });
        assert.deepEqual(lerConta(pasta), { utilizador: null }, 'uma pasta em vez do ficheiro');
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});
