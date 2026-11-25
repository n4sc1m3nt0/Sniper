# Changelog archive — rounds 35-35

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 35 — C2.5 (D30): quatro flags estritas ligadas (v2.0.35)

- O dono aceitou a D30. `tsconfig.json` liga `strictFunctionTypes`, `strictBindCallApply`, `noImplicitThis` e `alwaysStrict` (`strict` continua `false`; as restantes flags vêm uma por ronda).
- `strictFunctionTypes` tinha 3 erros, vistos falhar antes e agora 0: em `src/listarTurmas.js` a conversão para `HTMLElement` passou do parâmetro de `evaluateAll` para o único sítio onde se lê `innerText` (o parâmetro estava mais estreito do que o que o Playwright passa); em `test/resilience.test.js` os dois `fetch` falsos têm conversão JSDoc para `any`. Comportamento igual, nenhuma asserção mudou.
- As outras três flags já tinham 0 erros, por isso não as vi falhar: ficam ligadas como proteção para código futuro, sem prova de vermelho. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Próximo: `useUnknownInCatchVariables` (37 erros).

