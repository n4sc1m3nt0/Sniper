# Changelog archive — rounds 27-27

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 27 — C2.5: tipos em mais três módulos (v2.0.27)

- `tsc` passa a cobrir também `src/latencia.js`, `src/limitePedidos.js` e `src/hostGuard.js`. Só JSDoc e `tsconfig.json`; o comportamento não mudou.
- `tsconfig.json` ganha `"types": ["node"]`: o TypeScript 7 já não carrega `@types/*` por omissão, e estes módulos usam `node:fs`, `node:perf_hooks` e `process`.
- Visto falhar antes: com os três módulos no `include` e sem as correções, `tsc` dava 11 erros; agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio` nem `ensaio-caos` (precisam do `config.json` do dono), nem em macOS; nada tocou no site real.
- Fora da tarefa: `src/deriva.js` (`innerText` em `Element`) e `src/nucleo.js` (linha 208, `waitForLoadState`/`click` com argumento a mais nos tipos) têm 1 erro cada e são os próximos; `warmup.js` tem 6.

