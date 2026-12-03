# Changelog archive — rounds 164-164

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 164 — migração da CLI para o estilo tático, T3a: primeiro arranque (v2.0.164)

- **Pedido do dono:** `avança` (o T3, partido em T3a e T3b por ser grande demais para uma ronda).
- **CLI:** `cli/src/ecra-tatico-arranque.js` (boas-vindas, barra de passos, arranque), `cli/src/ecra-tatico.js` (ecrãs `boas-vindas` e `arranque` no encaminhamento; props `arranque`, `boasVindas`, `comAutomacao`), `cli/src/entrada.js` (passa-os ao `--tatico`, nunca ao `--demo`).
- **Testes:** 27 novos em `cli/test/ecra-tatico-arranque.test.js`; 11 estragos de propósito, todos apanhados. Núcleo 513, CLI 569; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; a tecla `c` das credenciais (T3b); a sequência guiada (T4 a T6); T4 a T8.

