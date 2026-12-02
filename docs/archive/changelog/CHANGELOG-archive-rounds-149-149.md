# Changelog archive — rounds 149-149

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 149 — o fundo do separador no Terminal.app (v2.0.149)

- **Pedido do dono:** `investiga e encontra uma maneira de nos livrarmos da margem de padding`. A pesquisa deu o `background color` do separador por AppleScript; o dono testou à mão (`funcionou`: a moldura desapareceu) e respondeu `ok` à **D170**.
- **Feito (D170):** `cli/src/fundo-terminal.js` (`corDe16Bits`, `ttyValido`, `ligarFundoDoTerminal`): só no macOS e no Terminal.app, lê o `tty`, lê a cor de fundo do separador desse `tty`, põe `#141416` e devolve `repor()` (idempotente, nunca lança); `cli/src/entrada.js` chama-o só no `--tatico`, antes de desenhar, e repõe na saída (também em erro). Sem ter lido a cor original não escreve nada; o `tty` só é aceite como `/dev/ttysNNN` porque entra num script; um `osascript` em falta ou lento deixa tudo como estava.
- **Não feito:** **o AppleScript da procura por `tty` (`repeat` sobre janelas e separadores) não correu num Mac: o dono tem de confirmar que o ecrã deixa de ter moldura sozinho e que a cor volta ao sair**; não sei se o macOS pede autorização de automação; se o processo for morto à força o separador fica com o fundo novo; os estados em falta da D161 passam a R150.
- **Testes:** `cli/test/fundo-terminal.test.js` (8) escritos antes e vistos falhar (módulo em falta); três garantias estragadas de propósito (escrever sem ter lido, aceitar qualquer `tty`, não repor à saída), cada uma pôs o seu teste vermelho. Núcleo 498, CLI 363, `check` e `typecheck` limpos. Não corri `osascript` (o contentor é Linux).

