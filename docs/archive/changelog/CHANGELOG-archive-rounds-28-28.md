# Changelog archive — rounds 28-28

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 28 — C2.5: tipos em deriva e nucleo (v2.0.28)

- `tsc` cobre também `src/deriva.js` e `src/nucleo.js` (JSDoc e `tsconfig.json`; comportamento igual). `deriva.js`: conversão JSDoc para `HTMLElement` onde se lê `innerText`. `nucleo.js`: `entrarNaPaginaDaUC` ganha JSDoc com `log` de um argumento.
- Visto falhar antes (2 erros, um por módulo); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Próximos: `preflight.js`, `diagnostico.js`, `pontosControlo.js`, `shutdown.js`, `notificacoes.js`, `heartbeat.js`, `agendar.js`, `inscrever.js`, `warmup.js`.

