# Changelog archive — rounds 238-238

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 238 — I4b-2b: a proposta, o diff e o «sim» no ecrã do assistente (v2.0.238)

- **Pedido do dono:** `avança` (a tarefa «Next up», I4b-2b).
- **O que mudou (núcleo):** `src/assistente.js`: `linhasDoDiff` («DIFF + uc: para», «- uc: de», «~ uc: de -> para», «igual», «indisponivel»), `diffDaProposta` (compara com o config.json, só leitura; ilegível dá `null`) e `aplicarPropostaEscrita` (lê a `config.proposto.json` e chama o `aplicarProposta` com `sim: true`; falha fechado). `src/assistente-cli.js`: escreve «PROPOSTA» antes do texto, o diff a seguir à proposta, e novo `--aplicar` (sem browser; recusa com o agendador ativo).
- **O que mudou (CLI):** `cli/src/assistente.js`: `resumoDaProposta`, `resumoDoAplicar`, e o lançador leva `argumentos` (`--listar` por omissão). `cli/src/ecra-tatico-assistente.js`: depois de escolher as UCs, `A PROPOR` (processo com `--ucs`), `PROPOSTA` com as turmas e o diff (`+`, `-`, `~`), campo «sim» só se há mudanças (diff igual ou indisponível não oferece escrever; proposta recusada mostra as linhas), `A ESCREVER` (processo com `--aplicar`; o Esc espera, não interrompe a escrita) e `CONFIG ESCRITO` com a cópia ou `NÃO ESCREVI` com o motivo. A CLI continua a não ler nem escrever o config.json: quem o faz é o script.
- **Testes:** 11 novos no núcleo e na CLI (diff em linhas, leitura e escrita com ficheiros temporários, sem «sim» nunca escreve, leitores das duas saídas, lançador com argumentos, fases do ecrã); cinco mutantes vermelhos (escrever sem «sim», Esc a escrever interrompe, `sim: false`, falha de escrita engolida, lançador sem argumentos).
- **Corrido:** raiz 604/604, `cli` 850/850, `tsc` limpo.
- **Não corrido:** o `npm run check` inteiro, o mock end-to-end, o `--ucs` e o `--aplicar` a sério (site real e config.json verdadeiro), nada no Terminal.app. **Gate nova (do dono), G-18:** no Mac, `i`, «sim», escolher UCs, ver a proposta e o diff, escrever «sim» e conferir o config.json e a cópia em `configs/anteriores/`.
- **Achado fora da tarefa:** o `validarConfig` acrescenta `opcoes` derivadas dos perfis ao escrever (já era assim; o teste passou a contar com isso). Com muitas UCs o ecrã mostra só parte da proposta e do diff (`… +n`).

