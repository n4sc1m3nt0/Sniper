# Changelog archive — rounds 237-237

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 237 — I4b-2a: o ecrã do assistente, até à escolha das UCs (v2.0.237)

- **Pedido do dono:** `ok avança` (a tarefa «Next up», I4b-2). Respondeu às escolhas de desenho: tecla própria no ecrã principal, um processo filho que faz o que toca ao `config.json` (a CLI só desenha), lista de UCs com setas e espaço lida antes da proposta, e a I4b-2 em duas rondas.
- **O que mudou (núcleo):** `src/assistente.js`: `listarUcs` (só a página da lista, nenhuma UC; recusa com o agendador ativo; falha fechado) e `linhasDaListaDeUcs` («UC código nome» e o total). `src/assistente-cli.js --listar` escreve essas linhas.
- **O que mudou (CLI):** `cli/src/assistente.js` (lançador, `ucsDoRegisto`, `resumoDoAssistente`; o processo é o do ensaio, com `argumentos` novos no `lancarEnsaio`). `cli/src/ecra-tatico-assistente.js`: aviso com «sim», a ler, escolher UCs (↑↓, Espaço, `a` todas, Enter; a lista rola), UCs escolhidas, recusa e erros. Tecla **`i`** («iA» no rodapé, para caber a 80 colunas) no estado, na ajuda e nos detalhes; fora da hora H (D160); entrada no mapa de ecrãs e em `docs/DESIGN-CLI.md`.
- **Acaba aqui:** com as UCs escolhidas o ecrã mostra o comando `npm run assistente -- --ucs …` e diz que a proposta, as diferenças e o «sim» ainda não estão no ecrã: **I4b-2b**.
- **Testes:** `cli/test/assistente.test.js` (5), `cli/test/ecra-tatico-assistente.test.js` (12), `cli/test/u9-assistente-na-cli.test.js` (6), 3 na raiz; o mapa e o título da janela passaram a conhecer o ecrã. Quatro mutantes vermelhos (a tecla abre na hora H, o Enter sem marcadas avança, o lançador sem `--listar`, o Esc a ler não pára o processo).
- **Corrido:** raiz 600/600, `cli` 838/838, `tsc` limpo.
- **Não corrido:** o `npm run check` inteiro, o mock end-to-end, o `--listar` a sério (site real), nada no Terminal.app. **Gate nova (do dono):** no Mac, abrir a CLI, carregar em `i`, escrever sim e ver se a lista das UCs aparece; escolher e conferir o comando.
- **Fora da tarefa:** o `src/assistente-cli.js` aceita `--listar` e `--ucs` juntos e ignora o `--ucs`; o rodapé do estado a 100 colunas já cortava o fim antes desta ronda (o do compacto, a 80, cabe).

