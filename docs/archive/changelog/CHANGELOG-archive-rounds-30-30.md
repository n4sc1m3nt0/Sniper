# Changelog archive — rounds 30-30

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 30 — C2.5: tipos em shutdown, heartbeat e listarTurmas (v2.0.30)

- `tsc` cobre também `src/shutdown.js`, `src/heartbeat.js` e `src/listarTurmas.js` (JSDoc e `tsconfig.json`; comportamento igual). O `log` por omissão passou de `() => {}` a `(_mensagem) => {}` em `shutdown.js` e `heartbeat.js`; em `listarTurmas.js` o `el` do `evaluateAll` é tipado como `HTMLElement`.
- Visto falhar antes (7 erros em 3 módulos); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Falta tipar: `agendar.js`, `inscrever.js`, `warmup.js`, `ensaioCaos.js` (e os módulos que ainda não estão no `include`).

