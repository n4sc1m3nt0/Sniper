# Changelog archive — rounds 31-31

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 31 — C2.5: tipos em warmup, ensaioCaos e inscrever; `src/` todo coberto (v2.0.31)

- `tsc` cobre `src/warmup.js`, `src/ensaioCaos.js` e `src/inscrever.js` (JSDoc; comportamento igual): `esperar` e o `log`/`aoReceber` por omissão com parâmetro; `AddressInfo` em `portaLivre`; em `inscrever.js` os tipos `Ciclo` e `ResultadoInscricao` (com `simulado` e `desistir` opcionais) para `cicloEmMemoria` e `executarInscricao`.
- Visto falhar antes (12 erros em 3 módulos); agora 0. Com isso os 40 ficheiros de `src/` passam sem erros, por isso o `include` do `tsconfig.json` passou a `src/**/*.js` (os módulos novos ficam cobertos sem lista à mão).
- Continua fora do `tsc`: `mock/`, `scripts/` e `test/`; `strict` continua a `false` (decisão por tomar, ver «Next up»). 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.

