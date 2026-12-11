'use strict';
// C5.4e (AN-B1, auditoria da R369): um lock vazio ou com JSON parcial e acabado de criar é de quem o está a escrever (o `wx` cria e só depois
// escreve): não se toma. Um ilegível com mais de 2 s é lixo de uma morte a meio e recupera-se como antes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { adquirirLock, tomarSessao } = require('../src/lock');

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-lock-c54e-'));
const envelhecer = (f, segundos) => { const t = new Date(Date.now() - segundos * 1000); fs.utimesSync(f, t, t); };

for (const [nome, conteudo] of [['vazio', ''], ['com JSON parcial', '{"pid":12']]) {
    test(`C5.4e: um lock ${nome} e recente não se toma (alguém está a escrevê-lo)`, () => {
        const p = pasta(), f = path.join(p, 'agendador.lock');
        try {
            fs.writeFileSync(f, conteudo, { mode: 0o600 });
            assert.throws(() => adquirirLock(f), /Já existe um agendador em execução/);
            assert.equal(fs.readFileSync(f, 'utf8'), conteudo, 'o ficheiro de outro não é tocado');
        } finally { fs.rmSync(p, { recursive: true, force: true }); }
    });

    test(`C5.4e: um lock ${nome} com mais de 2 s é lixo de uma morte a meio e recupera-se`, () => {
        const p = pasta(), f = path.join(p, 'agendador.lock');
        try {
            fs.writeFileSync(f, conteudo, { mode: 0o600 });
            envelhecer(f, 60);
            const libertar = adquirirLock(f);
            assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).pid, process.pid);
            libertar();
        } finally { fs.rmSync(p, { recursive: true, force: true }); }
    });
}

test('C5.4e: a sessão da conta também recusa um sessao.lock vazio e recente (regra 5)', () => {
    const p = pasta(), f = path.join(p, 'sessao.lock');
    try {
        fs.writeFileSync(f, '', { mode: 0o600 });
        assert.throws(() => tomarSessao('vigia', f), /uma sessão na conta/);
    } finally { fs.rmSync(p, { recursive: true, force: true }); }
});

test('C5.4e: um ficheiro de recuperação vazio e recente também trava quem quer recuperar um lock órfão', () => {
    const p = pasta(), f = path.join(p, 'agendador.lock');
    try {
        fs.writeFileSync(f, `${JSON.stringify({ pid: 2147483646, iniciadoEm: new Date().toISOString(), token: 'x' })}\n`, { mode: 0o600 });
        fs.writeFileSync(`${f}.recovery`, '', { mode: 0o600 });
        assert.throws(() => adquirirLock(f), /recuperar o lock/);
    } finally { fs.rmSync(p, { recursive: true, force: true }); }
});
