# Changelog archive — rounds 34-34

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 34 — C2.5 (D29): `test/` inteiro no tsc (v2.0.34)

- O `include` do `tsconfig.json` passa a `src/**/*.js`, `mock/**/*.js`, `scripts/**/*.js` e `test/**/*.js`. Faltavam 9 ficheiros de `test/` com 21 erros, quase todos de dublês: conversão JSDoc para `any` onde o dublê é criado (`filho`, `terminal`, `emitter`, `page`, `fetchImpl`, `spawnFn`, e `nucleo` em `primeira-leitura` e `sequencial`, que lhe substituem funções) e `Error` no callback de `assert.throws` em `anonimizar`; nenhuma asserção mudou.
- Em `src/warmup.js` o JSDoc de `aquecerSessao` passou a descrever as opções (`signal`, `recuperarSessao`, `log`, `agora` e `esperarFn` opcionais), em vez de os testes terem de os passar todos. Só tipos, comportamento igual.
- Visto falhar antes (21 erros); agora 0 em todo o projeto. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Medido para o `strict` (src, mock, scripts e test juntos): `noImplicitAny` 672, `strictNullChecks` 121, `useUnknownInCatchVariables` 37, `strictFunctionTypes` 3, `strictPropertyInitialization` 1, `strictBindCallApply`, `noImplicitThis` e `alwaysStrict` 0. Proposta na D30.

