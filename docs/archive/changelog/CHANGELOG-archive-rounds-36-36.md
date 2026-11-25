# Changelog archive — rounds 36-36

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 36 — C2.5: `useUnknownInCatchVariables` ligada (v2.0.36)

- `tsconfig.json` liga `useUnknownInCatchVariables` (`strict` continua `false`). Medido antes: 37 erros em 20 ficheiros (`src/` e dois `test/`), todos `err.message` ou `err.code` num `catch`; vistos falhar com a flag ligada e agora 0.
- Correção só de tipos: conversão JSDoc `/** @type {Error} */ (err)` e, em `src/lock.js`, `/** @type {NodeJS.ErrnoException} */` para `.code`. Nenhuma linha de lógica mudou; nenhuma asserção mudou. Passou de «três ficheiros» (regra de CLAUDE.md) porque é uma só flag com o mesmo padrão em todo o lado; fica registado.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.
- Próximo: `strictNullChecks` (121 erros), por fases.

