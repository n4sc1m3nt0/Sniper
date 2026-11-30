// R133: a 2.ª versão do mockup (D141) corrige a 1.ª só onde o núcleo o obriga (D132, D133, D135, D137, D141).
// A 1.ª fica como o dono a fez: o teste prende-a pelo hash. Estes testes lêem os ecrãs e procuram o que NÃO pode lá estar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const { criarTema } = await import('../src/tema.js');

const PASTA = fileURLToPath(new URL('../../docs/mockup/', import.meta.url));
const V1 = `${PASTA}ASPETO-DA-CLI.html`;
const V2 = process.env.MOCKUP_V2 || `${PASTA}ASPETO-DA-CLI-v2.html`;
const HASH_V1 = '3f9f1c15ffba1c16e7e0925722f1c39bb0a99ea18f5aa1f88fd6ea2f7a65ab8f';
const PAPEL = { i: 'identidade', d: 'destaque', k: 'dados', s: 'sucesso', a: 'aviso', e: 'erro', m: 'secundario' };

function bloco(html, tipo) {
    const m = new RegExp(`<script type="__bundler/${tipo}">\\s*([\\s\\S]*?)\\s*</script>`).exec(html);
    assert.ok(m, `falta o bloco ${tipo}`);
    return JSON.parse(m[1]);
}

function ler(ficheiro) {
    const html = fs.readFileSync(ficheiro, 'utf8');
    const manifesto = bloco(html, 'manifest');
    const quadro = bloco(html, 'template');
    const titulos = [...quadro.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m => m[1]);
    const ecras = bloco(html, 'page_order').map(id => {
        const e = manifesto[id];
        const bruto = Buffer.from(e.data, 'base64');
        return bloco((e.compressed ? zlib.gunzipSync(bruto) : bruto).toString('utf8'), 'template');
    });
    return { titulos, ecras };
}

/** Só o texto visível do terminal (sem as fontes e o CSS). */
const corpo = html => html.slice(html.indexOf('<div class="t"'), html.indexOf('</x-dc>')).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const ecra = (v, parte) => { const i = v.titulos.findIndex(t => t.startsWith(parte)); assert.ok(i >= 0, `falta o ecrã ${parte}`); return corpo(v.ecras[i]); };

test('a 1.ª versão está intacta (hash) e a 2.ª traz 20 ecrãs: os 19 mais o 2b', () => {
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(V1)).digest('hex'), HASH_V1);
    const v = ler(V2);
    assert.equal(v.ecras.length, 20);
    assert.equal(v.titulos.length, 20);
    assert.ok(v.titulos.some(t => t.startsWith('2b · ')));
});

test('D132: em simulação nunca há «confirmadas» nem verde de inscrição; a variante real tem-nas (2b)', () => {
    const v = ler(V2);
    const sim = ecra(v, '2 · ');
    assert.match(sim, /5 de 5 simuladas · nada gravado/);
    assert.doesNotMatch(sim, /confirmada/i);
    assert.doesNotMatch(sim, /✔ (Álgebra|Análise|Estruturas|Introdução|Tecnologias)/);
    const real = ecra(v, '2b · ');
    assert.match(real, /5 de 5 confirmadas/);
    assert.match(real, /gravação real/);
});

test('D133: depois do último o bot termina: sem «Agora», «Próxima ronda» nem «ao vivo»; «Processo parado»', () => {
    const v = ler(V2);
    for (const parte of ['2 · ', '2b · ']) {
        const t = ecra(v, parte);
        assert.match(t, /Terminada às \d\d:\d\d/);
        assert.match(t, /Processo parado/);
        assert.doesNotMatch(t, /Agora|Próxima ronda|ao vivo|próxima ronda em|PID/);
    }
});

test('D135: as verificações são as do núcleo, agrupadas em seis; a latência é medida à parte', () => {
    const v = ler(V2);
    for (const parte of ['2 · ', '2b · ', '3 · ', '4 · ']) {
        const t = ecra(v, parte);
        for (const grupo of ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos']) assert.ok(t.includes(grupo), `${parte}: falta ${grupo}`);
        assert.match(t, /Latência \(medida\)/);
        assert.doesNotMatch(t, /Notificações|Processo único|✔ Latência/);
    }
});

test('D137: sem «tentativas»; a incerta diz o que o bot faz de facto; o arranque não promete vigiar', () => {
    const v = ler(V2);
    for (const [i, t] of v.ecras.entries()) assert.doesNotMatch(corpo(t), /tentativa/i, v.titulos[i]);
    for (const parte of ['3 · ', '11 · ']) {
        const t = ecra(v, parte);
        assert.match(t, /se não estiver, tenta outra vez; se a lista mostrar só parte, pára/);
        assert.doesNotMatch(t, /não volta a gravar sozinho|não grava de novo/);
    }
    const pronto = ecra(v, '7 · ');
    assert.match(pronto, /Falta arrancar o agendador: npm run agendar/);
    assert.doesNotMatch(pronto, /fica a vigiar/);
    assert.match(pronto, /4 de 4 passos/);
});

test('D141: pesquisa por texto, registo que existe, frase do núcleo para a corrente', () => {
    const v = ler(V2);
    const paleta = ecra(v, '13 · ');
    assert.match(paleta, /: rel/);
    assert.match(paleta, /1 comando/);
    assert.match(paleta, /npm run relatorio/);
    assert.doesNotMatch(paleta, /: est\b|5 comandos/);
    assert.doesNotMatch(ecra(v, '8 · '), /logs\//);
    const parou = ecra(v, '14 · ');
    assert.match(parou, /liga o computador à corrente/);
    assert.doesNotMatch(parou, /bateria|portátil/);
});

test('a paleta escura da 2.ª versão continua a ser a de tema.js (todos os ecrãs escuros)', () => {
    const tema = criarTema({ profundidade: 24, tema: 'escuro' });
    const v = ler(V2);
    let escuros = 0;
    v.ecras.forEach((html, i) => {
        if (v.titulos[i].includes('(claro)')) return;
        escuros++;
        const caixa = /\.t\{([^}]*)\}/.exec(html);
        const cores = Object.fromEntries([...caixa[1].matchAll(/--(\w+):(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2].toUpperCase()]));
        for (const [variavel, papel] of Object.entries(PAPEL)) assert.equal(cores[variavel], tema[papel].toUpperCase(), `${v.titulos[i]}: --${variavel}`);
    });
    assert.equal(escuros, 19);
});

test('R136: na 2.ª versão, o ecrã claro e os fundos de realce de todos os ecrãs são os de tema.js', () => {
    const FUNDOS_DO_MOCKUP = { ln: 'linha', sel: 'selecao', cb: 'blocoConsola', vb: 'faixaSucesso', wb: 'faixaAviso', rb: 'faixaErro', ib: 'faixaInfo' };
    const v = ler(V2);
    let claros = 0;
    let fundosVistos = 0;
    v.ecras.forEach((html, i) => {
        const claro = v.titulos[i].includes('(claro)');
        const tema = criarTema({ profundidade: 24, tema: claro ? 'claro' : 'escuro' });
        const caixa = /\.t\{([^}]*)\}/.exec(html);
        const cores = Object.fromEntries([...caixa[1].matchAll(/--(\w+):(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2].toUpperCase()]));
        if (claro) {
            claros++;
            for (const [variavel, papel] of Object.entries(PAPEL)) assert.equal(cores[variavel], tema[papel].toUpperCase(), `${v.titulos[i]}: --${variavel}`);
        }
        for (const [variavel, fundo] of Object.entries(FUNDOS_DO_MOCKUP)) {
            if (cores[variavel] === undefined) continue;
            fundosVistos++;
            assert.equal(cores[variavel], tema[fundo].toUpperCase(), `${v.titulos[i]}: --${variavel} deve ser ${fundo}`);
        }
    });
    assert.equal(claros, 1);
    assert.ok(fundosVistos >= 10, `poucos fundos comparados: ${fundosVistos}`);
});

test('D146: o cabeçalho de todos os ecrãs da 2.ª versão diz UC-Sniper, sem o nome antigo (a 1.ª fica intacta, D141)', () => {
    {
        const v = ler(V2);
        let cabecalhos = 0;
        for (const [i, t] of v.ecras.entries()) {
            assert.doesNotMatch(t, /class="name">InforEstudante<\/span>|class="bot">Bot</, `${v.titulos[i]}: cabeçalho com o nome antigo`);
            cabecalhos += (t.match(/class="name">UC-Sniper<\/span>/g) ?? []).length;
        }
        assert.ok(cabecalhos >= 19, `esperava-se o nome novo em todos os ecrãs, há ${cabecalhos}`);
    }
});

test('D136: nenhum ecrã mostra o que o núcleo não escreve (REQ, T-120, «Faltam 90.0», «Lista lida», «Ronda concluída»)', () => {
    const v = ler(V2);
    for (const [i, t] of v.ecras.entries()) {
        const texto = corpo(t);
        assert.doesNotMatch(texto, /\bREQ\b|T-120|Faltam 90|[Ll]ista lida|[Rr]onda concluída|próxima ronda em|a aguardar T-10|ntfy enviado/, v.titulos[i]);
    }
});

test('D136: as linhas da consola são as que o núcleo escreve, com as frases dele', () => {
    const v = ler(V2);
    assert.match(ecra(v, '4 · '), /Faltam 1\.5 minutos\. A verificar de novo em 30s\.\.\./);
    assert.match(ecra(v, '4 · '), /Faltam 47\.0 segundos\.\.\./);
    assert.match(ecra(v, '2b · '), /inscrever\.js terminou normalmente\./);
    assert.match(ecra(v, '2b · '), /Lock do agendador libertado\./);
    assert.match(ecra(v, '12 · '), /Reconciliação com a lista \("TP9"\): 1 de 2 turma\(s\) da última gravação aparecem\./);
    assert.match(ecra(v, '9 · '), /Início do ENSAIO \(não é o bot real/);
});
