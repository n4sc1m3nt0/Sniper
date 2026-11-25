# Changelog archive — rounds 32-32

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 32 — C2.5 (D29): `mock/` e `scripts/` no tsc (v2.0.32)

- O dono aceitou a D29. Primeiro passo: o `include` do `tsconfig.json` passa a `src/**/*.js`, `mock/**/*.js` e `scripts/**/*.js`. Só havia 1 erro, em `mock/servidor.js` (`address().port` sem a conversão JSDoc para `AddressInfo`); corrigido sem mudar comportamento. Visto falhar antes (1 erro); agora 0. 180 testes passam em Node 22.
- Medido, não feito: `test/` tem 50 erros em 12 ficheiros (`heartbeat` 10, `agendar` 10, `evidencia` 9, `time-sync-warmup` 4, `cli-tools` 4, resto 1 a 3) e `strict: true` em `src/` dá cerca de 500 erros. Por isso a D29 fica em duas fases: `test/` (3 a 4 rondas) e só depois `strict`, ficheiro a ficheiro.
- Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.

