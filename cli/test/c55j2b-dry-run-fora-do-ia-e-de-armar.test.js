import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// C5.5j-2b (AC-U9, D385 a D388, R397): o nome `DRY_RUN` deixa de aparecer nas frases do iA (autopiloto), de armar a gravação real e do ecrã da automação;
// o nome técnico fica só nos DETALHES (R396, c55j2a). O texto novo é um RASCUNHO para o dono rever (D387): estes testes fixam o SÍTIO do nome, não as palavras.
// Dizer «simulação» e «gravação real» continua obrigatório onde se pede um «sim»: quem confirma tem de saber o que muda no `.env`.
const FICHEIROS = ['../src/ecra-autopiloto.js', '../src/armar-gravacao.js', '../src/ecra-automacao.js'];
const semComentarios = texto => texto.split('\n').map(l => l.replace(/\s\/\/.*$/u, '')).filter(l => !l.trimStart().startsWith('//') && !l.trimStart().startsWith('*') && !l.trimStart().startsWith('/*')).join('\n');
const codigo = f => semComentarios(readFileSync(new URL(f, import.meta.url), 'utf8'));

for (const f of FICHEIROS) {
    test(`${f}: nenhuma frase escrita no código diz DRY_RUN`, () => {
        const linhas = codigo(f).split('\n').filter(l => /DRY_RUN/u.test(l) && /['"`][^'"`]*DRY_RUN[^'"`]*['"`]/u.test(l));
        assert.deepEqual(linhas.map(l => l.trim().slice(0, 100)), []);
    });
}

test('armar: a frase do modo diz «gravação real» e «simulação» e o .env', () => {
    const fonte = codigo('../src/armar-gravacao.js');
    const l = fonte.split('\n').find(x => /chave: 'modo'/u.test(x));
    assert.ok(l, 'sem a linha do modo');
    assert.match(l, /GRAVAÇÃO REAL/u);
    assert.match(l, /simulação/u);
    assert.match(l, /\.env/u);
});

test('autopiloto: os três pedidos que escrevem no .env dizem o que fica escrito, em palavras', () => {
    const fonte = codigo('../src/ecra-autopiloto.js');
    assert.match(fonte, /Escreve sim e carrega em Enter para [^']*simulação[^']*\.env/u, 'o pedido do «sim» da simulação');
    assert.match(fonte, /[Gg]ravação real escrita no \.env/u, 'o resultado de armar');
    assert.match(fonte, /[Ss]imulação escrita no \.env/u, 'o resultado de pôr em simulação');
});
