const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { EMAIL, ID, jwt, mundo, pedir, ligar } = require('./ajudas/worker-contas.js');
const { desejado } = require('../scripts/supabase-auth.js');

// R531 (D456 a D460, o dono: «Quero contas completas no site, com nome e painel conta (muda de entrar para A minha conta)», «acrescenta
// o separador /dev num botão exclusivo na minha conta»):
// - qualquer pessoa cria conta com o nome e o email; o acesso à beta é um pedido dentro da conta (estado «sem_pedido»);
// - a pessoa muda o nome, o sistema, os avisos e o email (com um código mandado para o email novo; o antigo recebe um aviso);
// - os computadores ficam presos à conta (o id), não ao email, para a mudança de email não os perder;
// - o topo diz «A minha conta» com sessão; a conta é um painel com secções, e o dono tem lá o botão do painel /dev.
const RAIZ = path.join(__dirname, '..');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const migracao = () => ler('supabase/migrations/20261221100000_contas_completas.sql');

test('531: o perfil ganha o nome, os avisos e o estado «sem_pedido»; a conta nova precisa do nome', () => {
    const sql = migracao();
    assert.match(sql, /add column nome text/);
    assert.match(sql, /add column avisos boolean not null default true/);
    assert.match(sql, /estado in \('sem_pedido', 'pendente', 'aprovado', 'revogado'\)/);
    const criar = sql.slice(sql.indexOf('create or replace function public.criar_perfil'));
    assert.match(criar, /consentimento[\s\S]*raise exception[\s\S]*v_nome is null[\s\S]*raise exception 'sem o nome'/);
    assert.match(criar, /case when v_pedido then 'pendente' else 'sem_pedido' end/);
});

test('531: a pessoa só muda o nome, o sistema e os avisos, e só pede o acesso a partir de «sem_pedido»', () => {
    const sql = migracao();
    const atualizar = sql.slice(sql.indexOf('create function public.atualizar_o_meu_perfil'), sql.indexOf('create function public.pedir_acesso'));
    assert.match(atualizar, /security definer set search_path = ''/);
    assert.match(atualizar, /auth\.uid\(\) is null/);
    assert.match(atualizar, /update public\.perfis set nome = v_nome, sistema = p_sistema, avisos = coalesce\(p_avisos, true\) where id = auth\.uid\(\);/);
    assert.doesNotMatch(atualizar, /estado|canais|aprovado/, 'nunca o estado nem os canais');
    const pedirAcesso = sql.slice(sql.indexOf('create function public.pedir_acesso'));
    assert.match(pedirAcesso, /set estado = 'pendente', pedido = now\(\) where id = auth\.uid\(\) and estado = 'sem_pedido'/);
    assert.doesNotMatch(sql, /grant update \(/, 'sem colunas novas abertas à escrita direta');
    for (const f of ['atualizar_o_meu_perfil(text, text, boolean)', 'pedir_acesso()']) assert.ok(sql.includes(`revoke all on function public.${f} from public, anon;`), f);
});

test('531: o email do perfil segue o da conta', () => {
    assert.match(migracao(), /update public\.perfis set email = lower\(new\.email\) where id = new\.id/);
    assert.match(migracao(), /create trigger seguir_email after update of email on auth\.users/);
});

test('531: mudar o email confirma-se com um código no email novo, e o antigo recebe um aviso', () => {
    const d = desejado();
    assert.equal(d.mailer_secure_email_change_enabled, false, 'um só código, no email novo');
    assert.match(String(d.mailer_templates_email_change_content), /\{\{ \.Token \}\}/);
    assert.match(String(d.mailer_templates_email_change_content), /\{\{ \.NewEmail \}\}/);
    assert.equal(d.mailer_notifications_email_changed_enabled, true);
    assert.match(String(d.mailer_templates_email_changed_notification_content), /\{\{ \.OldEmail \}\}[\s\S]*\{\{ \.Email \}\}/);
    assert.doesNotMatch(String(d.mailer_templates_email_changed_notification_content), /\{\{ \.Token \}\}/, 'o aviso não tem código');
    assert.match(String(d.mailer_subjects_email_change), /email/i);
});

test('531: os computadores ficam presos à conta: depois de mudar o email, a conta continua a vê-los e a desligá-los', async () => {
    const m = mundo();
    try {
        await ligar(m, 'MacBook');
        assert.equal(m.db.prepare('SELECT conta FROM dispositivos').get().conta, ID, 'a ligação guarda o id da conta');
        const novo = jwt({ email: 'novo@exemplo.invalid' });
        const lista = await pedir(m, 'GET', '/api/conta/dispositivos', { token: novo });
        assert.deepEqual(lista.corpo.dispositivos.map((/** @type {any} */ d) => d.nome), ['MacBook']);
        // outra conta com o email antigo não os vê
        const outro = jwt({ sub: '00000000-1111-2222-3333-444444444444', email: EMAIL });
        assert.deepEqual((await pedir(m, 'GET', '/api/conta/dispositivos', { token: outro })).corpo.dispositivos, []);
        assert.equal((await pedir(m, 'DELETE', `/api/conta/dispositivos?id=${lista.corpo.dispositivos[0].id}`, { token: outro })).r.status, 404);
        assert.equal((await pedir(m, 'DELETE', `/api/conta/dispositivos?id=${lista.corpo.dispositivos[0].id}`, { token: novo })).r.status, 200);
    } finally { m.repor(); }
});

test('531: um computador de antes (sem conta, só com o email) passa para a conta na primeira vez que ela o lista', async () => {
    const m = mundo();
    try {
        m.db.prepare("INSERT INTO dispositivos (id, email, nome, canais, token_sha256, criado) VALUES ('antigo', ?, 'Linux', 'beta', 'x', '2026-12-20')").run(EMAIL);
        assert.equal((await pedir(m, 'GET', '/api/conta/dispositivos', { token: jwt() })).corpo.dispositivos.length, 1);
        assert.equal(m.db.prepare("SELECT conta FROM dispositivos WHERE id = 'antigo'").get().conta, ID);
    } finally { m.repor(); }
});

test('531: revogar no /dev e apagar a conta desligam também os computadores presos à conta com outro email', async () => {
    const dono = jwt({ app_metadata: { papel: 'admin' }, aal: 'aal2' });
    const m = mundo();
    try {
        await ligar(m);
        m.db.prepare("UPDATE dispositivos SET email = 'velho@exemplo.invalid'").run();
        assert.equal((await pedir(m, 'POST', '/api/dev/revogar', { token: dono, corpo: { email: EMAIL, id: ID } })).r.status, 200);
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM dispositivos').get().n, 0);
        await ligar(m);
        m.db.prepare("UPDATE dispositivos SET email = 'velho@exemplo.invalid'").run();
        assert.equal((await pedir(m, 'DELETE', '/api/conta', { token: jwt() })).r.status, 200);
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM dispositivos').get().n, 0);
    } finally { m.repor(); }
});

test('531: pedir o acesso dentro da conta avisa o dono, como a inscrição', async () => {
    const m = mundo({ estado: 'pendente', pedido: new Date().toISOString() });
    /** @type {any[]} */ const enviados = [];
    Object.assign(m.env, { AVISO: { send: async (/** @type {any} */ e) => { enviados.push(e); } }, AVISO_PARA: 'dono@exemplo.invalid' });
    try {
        const r = await pedir(m, 'POST', '/api/conta/inscrita', { token: jwt() });
        assert.equal(r.r.status, 200, r.texto);
        assert.equal(enviados.length, 1);
        assert.match(enviados[0].subject, /pedido de acesso|nova conta/i);
        assert.match(enviados[0].text, /https:\/\/rodrigonascimento\.dev\/dev/);
    } finally { m.repor(); }
    // já aprovado (ou sem pedido), não há nada a avisar, mesmo com um pedido recente
    const aprovado = mundo({ estado: 'aprovado', pedido: new Date().toISOString() });
    const nada = /** @type {any[]} */ ([]);
    Object.assign(aprovado.env, { AVISO: { send: async (/** @type {any} */ e) => { nada.push(e); } }, AVISO_PARA: 'dono@exemplo.invalid' });
    try {
        assert.equal((await pedir(aprovado, 'POST', '/api/conta/inscrita', { token: jwt() })).r.status, 200);
        assert.equal(nada.length, 0);
    } finally { aprovado.repor(); }
});

test('531: o topo diz «Entrar» e «Criar conta» sem sessão, e «A minha conta» com a inicial com sessão, sem carregar o Supabase', () => {
    const base = ler('site/src/layouts/Base.astro');
    assert.match(base, /data-topo-conta/);
    assert.match(base, />Entrar</);
    assert.match(base, />Criar conta</);
    const topo = ler('site/src/scripts/topo-conta.ts');
    assert.match(topo, /A minha conta/);
    assert.match(topo, /localStorage/);
    assert.doesNotMatch(topo, /from '(@supabase\/supabase-js|\.\/supabase)'/, 'sem o cliente do Supabase em todas as páginas');
    assert.doesNotMatch(topo, /innerHTML/, 'o nome entra como texto');
});

test('531: a conta é um painel com secções, e o botão do /dev só aparece ao dono', () => {
    const pagina = ler('site/src/pages/conta.astro');
    for (const s of ['visao', 'perfil', 'computadores', 'relatos', 'seguranca']) assert.match(pagina, new RegExp(`data-seccao="${s}"`), s);
    assert.match(pagina, /href="\/dev"[^>]*data-so-dono hidden|data-so-dono hidden[^>]*href="\/dev"/);
    const conta = ler('site/src/scripts/conta.ts');
    assert.match(conta, /papel === 'admin'/);
    assert.match(conta, /rpc\('atualizar_o_meu_perfil'/);
    assert.match(conta, /rpc\('pedir_acesso'/);
    assert.match(conta, /type: 'email_change'/);
    assert.match(conta, /data: \{ nome/, 'o nome vai também para os metadados, para o topo');
});

test('531: criar conta pede o nome, e pedir já o acesso à beta é uma escolha', () => {
    const pagina = ler('site/src/pages/testers.astro');
    assert.match(pagina, /id="nome"[^>]*required/);
    assert.match(pagina, /name="pedido"[^>]*checked/);
    const inscricao = ler('site/src/scripts/inscricao.ts');
    assert.match(inscricao, /data: \{ nome,/);
    assert.match(inscricao, /pedido: /);
});

test('531: a D1 guarda o id da conta em cada pedido e em cada computador', () => {
    const sql = ler('site/migracoes/0003_contas.sql');
    assert.match(sql, /ALTER TABLE dispositivos ADD COLUMN conta TEXT/);
    assert.match(sql, /ALTER TABLE ligacoes ADD COLUMN conta TEXT/);
    assert.match(sql, /CREATE INDEX IF NOT EXISTS dispositivos_conta ON dispositivos \(conta\)/);
});
