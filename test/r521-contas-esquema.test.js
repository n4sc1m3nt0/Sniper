const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R521 (D431): o esquema das contas no Supabase. Estas regras conferem-se no texto das migrações; o comportamento (cada papel só vê
// e muda o que deve) confere-se contra a base de dados verdadeira, a fingir cada papel (ver o ESTADO.md da ronda).
const PASTA = path.join(__dirname, '..', 'supabase', 'migrations');
const sql = () => fs.readdirSync(PASTA).filter(f => f.endsWith('.sql')).sort().map(f => fs.readFileSync(path.join(PASTA, f), 'utf8')).join('\n');

test('521: cada tabela pública tem as regras por linha (RLS) ligadas, e o anon não lhe toca', () => {
    const texto = sql();
    const tabelas = [...texto.matchAll(/create table public\.(\w+)/gi)].map(m => m[1]);
    assert.ok(tabelas.includes('perfis'));
    for (const t of tabelas) {
        assert.match(texto, new RegExp(`alter table public\\.${t} enable row level security`, 'i'), t);
        assert.match(texto, new RegExp(`revoke all on table public\\.${t} from anon`, 'i'), t);
    }
});

test('521: as funções com privilégios fixam o search_path, e nenhuma regra dá acesso ao anon', () => {
    const texto = sql();
    for (const f of texto.split(/create function/i).slice(1)) {
        if (/security definer/i.test(f.split('$$')[0])) assert.match(f.split('$$')[0], /set search_path = ''/i, f.slice(0, 60));
    }
    for (const p of texto.match(/create policy[\s\S]*?;/gi) || []) assert.doesNotMatch(p, /\bto (anon|public)\b/i, p.slice(0, 60));
});

test('521: o dono é admin só pela app_metadata (que só a chave secreta escreve) e com o segundo fator', () => {
    const texto = sql();
    const admin = texto.match(/create function public\.e_admin\(\)[\s\S]*?\$\$;/i)?.[0] || '';
    assert.match(admin, /'app_metadata' ->> 'papel'\) = 'admin'/);
    assert.match(admin, /->> 'aal', ''\) = 'aal2'/);
    assert.doesNotMatch(admin, /user_metadata/, 'a user_metadata escreve-a o próprio utilizador');
    for (const p of (texto.match(/create policy[\s\S]*?;/gi) || []).filter(p => /for (update|insert|delete|all)/i.test(p))) {
        assert.match(p, /e_admin\(\)/, `só o dono escreve: ${p.slice(0, 60)}`);
    }
});

test('521: uma conta nova precisa do consentimento, e apagar a conta é só a própria', () => {
    const texto = sql();
    assert.match(texto, /consentimento[\s\S]*raise exception/);
    assert.match(texto, /delete from auth\.users where id = auth\.uid\(\)/);
});

test('521: os modelos dos emails do Supabase mostram o código e não pedem nada de fora', () => {
    const pasta = path.join(__dirname, '..', 'supabase', 'templates');
    const modelos = fs.readdirSync(pasta).filter(f => f.endsWith('.html'));
    assert.deepEqual(modelos.sort(), ['confirmar-inscricao.html', 'confirmar-mudanca.html', 'email-mudado.html', 'entrar.html', 'mudar-email.html']);
    for (const f of modelos) {
        const html = fs.readFileSync(path.join(pasta, f), 'utf8');
        assert.equal(html.match(/\{\{ \.Token \}\}/g)?.length ?? 0, f === 'email-mudado.html' ? 0 : 1, `${f}: o código, uma vez (R531: o aviso não tem)`);
        assert.doesNotMatch(html, /\{\{ \.ConfirmationURL \}\}|<img|<script|<link|@import|url\(/i, f);
        for (const [url] of html.matchAll(/https?:\/\/[^"'\s<)]+/g)) assert.equal(url, 'https://rodrigonascimento.dev', `${f}: ${url}`);
        assert.match(html, /Assunto: «[^»]+»/, `${f}: o assunto, para colar no painel`);
    }
});
