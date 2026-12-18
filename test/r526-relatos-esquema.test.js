const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R526 (item 12): os relatos dos testers, com rascunhos. A tabela só tem regras de leitura para os testers (cada um lê os seus; o dono, com o
// segundo fator, lê todos e marca-os como vistos); escrever é só pelas funções `guardar_rascunho`, `enviar_relato` e `apagar_rascunho`, que
// confirmam quem é e só mexem em rascunhos da própria pessoa. As regras das R521 (RLS, anon fora, só o dono escreve em políticas) continuam.
const FICHEIRO = path.join(__dirname, '..', 'supabase', 'migrations', '20261218010000_relatos.sql');
const sql = () => fs.readFileSync(FICHEIRO, 'utf8');

test('526: a tabela dos relatos tem RLS, o anon fora, e os testers só leem', () => {
    const t = sql();
    assert.match(t, /create table public\.relatos/i);
    assert.match(t, /alter table public\.relatos enable row level security/i);
    assert.match(t, /revoke all on table public\.relatos from anon/i);
    assert.match(t, /revoke insert, update, delete, truncate on table public\.relatos from authenticated/i);
    assert.match(t, /grant update \(estado\) on table public\.relatos to authenticated/i, 'o dono só muda o estado');
    assert.match(t, /check \(estado in \('rascunho', 'enviado', 'visto'\)\)/);
});

test('526: as funções confirmam a sessão, fixam o search_path, só mexem em rascunhos próprios e o anon não as corre', () => {
    const t = sql();
    for (const nome of ['guardar_rascunho', 'enviar_relato', 'apagar_rascunho']) {
        const corpo = t.match(new RegExp(`create function public\\.${nome}\\([\\s\\S]*?\\$\\$;`, 'i'))?.[0] ?? '';
        assert.ok(corpo, nome);
        assert.match(corpo, /security definer set search_path = ''/i, nome);
        assert.match(corpo, /auth\.uid\(\) is null/i, `${nome}: sem sessão, recusa`);
        if (nome !== 'guardar_rascunho') assert.match(corpo, /autor = auth\.uid\(\) and estado = 'rascunho'/i, nome);
        assert.match(t, new RegExp(`revoke all on function public\\.${nome}\\([^)]*\\) from public, anon`, 'i'), nome);
        assert.match(t, new RegExp(`grant execute on function public\\.${nome}\\([^)]*\\) to authenticated`, 'i'), nome);
    }
    assert.match(t, /count\(\*\)[\s\S]*?>= 20/, 'no máximo 20 rascunhos por pessoa');
});
