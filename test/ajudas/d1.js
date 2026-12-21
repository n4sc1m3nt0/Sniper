// R530: uma D1 de teste com o SQLite verdadeiro do Node (node:sqlite), com as migrações de site/migracoes aplicadas por ordem. Imita
// a parte da API da D1 que o Worker usa: prepare(sql).bind(...).run() / first() / all(), com os parâmetros ?1, ?2...
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const MIGRACOES = path.join(__dirname, '..', '..', 'site', 'migracoes');

/** @param {{ registo?: { sql: string, a: any[] }[] }} [op] registo: cada escrita (run) fica aqui, com o SQL e os parâmetros. */
function d1({ registo } = {}) {
    const db = new DatabaseSync(':memory:');
    for (const f of fs.readdirSync(MIGRACOES).filter(f => f.endsWith('.sql')).sort()) db.exec(fs.readFileSync(path.join(MIGRACOES, f), 'utf8'));
    const declaracao = (/** @type {string} */ sql, /** @type {any[]} */ a = []) => ({
        bind: (/** @type {any[]} */ ...b) => declaracao(sql, b),
        run: async () => { registo?.push({ sql, a }); const r = db.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
        first: async () => db.prepare(sql).get(...a) ?? null,
        all: async () => ({ results: db.prepare(sql).all(...a) })
    });
    return { prepare: (/** @type {string} */ sql) => declaracao(sql), db: /** @type {any} */ (db) };
}

module.exports = { d1 };
