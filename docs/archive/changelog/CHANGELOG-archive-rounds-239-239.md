# Changelog archive — rounds 239-239

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 239 — I5a-1: o formato com dia e hora por UC (D207) (v2.0.239)

- **Pedido do dono:** `avança` (a I5). Das três perguntas de desenho respondeu: **formato com dia e hora por UC** (fecha a D207), no mesmo diff e «sim» do assistente, e a automação do computador numa ronda a seguir. A I5 parte-se em fatias pequenas (abaixo).
- **O que mudou:** `src/config.js`: `diaExecucao` e `horaExecucao` opcionais dentro de cada UC, validados (formato, data de calendário, hora) com o nome da UC na mensagem; `momentosPorUC(config)`: o momento de cada UC, campo a campo, a herdar do par global, `null` quando falta (nunca inventado), `propria` quando a UC trouxe datas suas. `src/agendar.js`: `calcularAlvo` **recusa** um config com datas por UC («o agendador ainda não espera por cada UC»), para nunca as ignorar em silêncio. README: a linha do formato.
- **As fatias da I5 (por fazer, nesta ordem):** **I5a-2** o agendador e o `inscrever` esperam por cada UC (o alvo do agendador, os pontos de controlo T-60/T-10/T-2, o aquecimento, o heartbeat e o estado passam a olhar para a primeira abertura; cada UC inscreve-se à sua hora); **I5a-3** a proposta e o diff do assistente levam as datas por UC (da lista, `lerDatasDaLista`) e o mesmo «sim» escreve-as; **I5b** a automação do computador (macOS) depois de escrever, com outro «sim».
- **Testes:** `test/datas-por-uc.test.js` (5); três mutantes vermelhos (o agendador deixa de recusar, a validação do dia por UC desligada, a UC não manda sobre o global).
- **Corrido:** raiz 609/609, `tsc` limpo. A `cli` não foi tocada e não foi corrida nesta ronda.
- **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app, nada no site real.
- **Achado fora da tarefa:** `cli/src/automacao.js` lê só o par global; com datas por UC o agendador recusa, por isso não há como agendar errado, mas a automação só vai olhar para a primeira abertura na I5b.
- **Decisão de desenho a confirmar na I5a-2 (sem pressa):** com datas diferentes, o dia D tem várias aberturas; o `heartbeat`/`verificar` de T-60/T-10/T-2 vão ser da primeira.

