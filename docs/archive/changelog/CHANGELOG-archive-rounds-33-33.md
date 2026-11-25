# Changelog archive — rounds 33-33

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 33 — C2.5 (D29): três testes no tsc (v2.0.33)

- `test/heartbeat.test.js`, `test/agendar.test.js` e `test/evidencia.test.js` entram no `include` do `tsconfig.json`. Eram 29 erros, todos de dublês de teste (fetch, timers, `EventEmitter` como `page` ou como processo filho) passados onde se esperam os tipos reais. Corrigido com conversão JSDoc para `any` no ponto onde o dublê é criado (um auxiliar `criar` em `heartbeat.test.js`, `new EventEmitter()` e o `terminal` nos outros); nenhuma asserção mudou.
- Visto falhar antes (29 erros); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Faltam 9 ficheiros em `test/` (21 erros): `time-sync-warmup` 4, `cli-tools` 4, `sequencial` 3, `anonimizar` 3, `primeira-leitura` 2, `page-state` 2, `latencia` 1, `config-shutdown` 1, `check-runner` 1.

