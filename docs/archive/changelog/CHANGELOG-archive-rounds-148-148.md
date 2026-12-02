# Changelog archive — rounds 148-148

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 148 — a roda do rato deixa de rolar o histórico no ecrã tático (v2.0.148)

- **Pedido do dono:** viu o `--tatico` no Terminal.app (a funcionar com `--cores 24`; no terminal do JetBrains não, o que já estava retirado, D154) e disse que faltava uma moldura à volta e que dava para fazer scroll para trás, com o Sniper a ficar em baixo. Respondeu `ok` às **D168** e **D169**.
- **Feito (D168):** `ATIVAR_RATO` e `DESATIVAR_RATO` em `cli/src/ecra-tatico.js`; o `AppTatico` recebe `rato` ({ ligar, desligar }), liga-o ao montar e desliga-o ao desmontar; `cli/src/entrada.js` passa o `rato` que escreve no stdout e desliga-o sempre à saída do `--tatico`, mesmo com erro. Os outros ecrãs não o tocam. O Ink descarta as sequências de rato (verificado: nem chegam ao `useInput`), por isso a roda e os cliques não fazem nada e nunca contam como `Esc`. **Feito (D169):** a moldura é a margem do Terminal.app (cor de fundo do perfil), não se pinta; documentado em `docs/DESIGN-CLI.md` (perfil só para o Sniper com fundo `#141416`; `--cores 24`; Option para selecionar texto).
- **Não feito:** **não visto num Terminal.app real: o dono tem de confirmar que a roda já não rola o histórico** (se o Terminal.app ignorar o modo de rato, nada muda); com o rato capturado, selecionar texto pede Option; os estados em falta da D161 passam a R149.
- **Testes:** 4 novos em `cli/test/ecra-tatico.test.js` (sequências, ligar e desligar ao montar e desmontar com a roda a não mexer no ecrã, sem `rato` o terminal não é tocado, a entrada), escritos antes e vistos falhar; três garantias estragadas de propósito (sem desligar à saída da entrada, sem desligar ao desmontar, a entrada a ligar o rato por si), cada uma pôs o seu teste vermelho. Verificado também num pseudo-terminal Linux: `?1000h` depois do primeiro ecrã, a roda ignorada, `?1000l` na saída. Núcleo 498, CLI 355, `check` e `typecheck` limpos.

