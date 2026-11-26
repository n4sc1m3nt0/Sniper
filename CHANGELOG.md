<!-- CHANGELOG_FINGERPRINT: seq=70 file=INFORESTUDANTE_BOT_PROJECT_STATUS-70.md app_sha256_12=8aa8fbc9efb1 changelog_sha256_12=1b75d6e4bc93 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`

## Round 70 — o anonimizador recusa os campos do feed que não sabe ler; C0.6 concluído (v2.0.70)

- **Pedido do dono (`ok`, a tarefa de «Next up»: R70, `listaDocentesAula`).**
- **Os dados:** nos 1152 eventos dos 10 feeds de 2026-11-26, `listaDocentesAula`, `listaPessoas`, `siglasDocentes` e as outras listas vêm `[]`, e `numAluno`, `matrId` e `reservaId` vêm a `0`. Não há forma real para apurar, por isso não se escreveu um leitor.
- **`src/anonimizar.js`:** `camposDoFeedPorLer`; se `listaDocentesAula`, `listaPessoas`, `siglasDocentes`, `numAluno` ou `matrId` vier preenchido em qualquer evento, `anonimizarPasta` recusa, não escreve nada e diz o ficheiro, o campo e quantos eventos, sem o valor (D11, falhar fechado). Os feeds reais atuais passam.
- **`test/anonimizar-campos-feed.test.js` (novo, 5 testes):** os 3 que recusam vistos falhar antes; 2 controlos (feed como está; valores vazios de cada tipo). Mutação em cada um de três campos apanhada.
- **Verificação:** 350 testes passam em Node 22 (345 + 5); `npm run check` passa tudo (350 unitários, 36 do mock end-to-end, tsc, consistência, manifesto). Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 69 — as fixtures de 2026-11-26 e a nota (6) fechada (v2.0.69)

- **Pedido do dono (`ok` a D62, D63 e D64):** o dono fez a captura real e o `anonimizar`, e enviou as fixtures; G-3 e G-6 fechadas por ele.
- **`test/fixtures/real/`:** as fixtures de 2026-11-26 substituem as de 24-11 (21 ficheiros mudam). Os 343 testes passavam sem mudar nenhum valor esperado. README atualizado.
- **Nota (6):** na lista real a coluna «Turmas» não tem nenhum `<sup>`; os `<sup>*</sup>` estão nos nomes das UCs do 2.º semestre e não impedem o nome de casar.
- **`test/contrato-fixtures.test.js` (2 novos):** os `<sup>` da lista só existem nos nomes das UCs 06 a 10 e nunca na coluna «Turmas»; controlo com um `<sup>1)</sup>` posto à mão. Mutação A apanhada pelo controlo; mutação B (nome seguido de `*` deixa de casar) apanhada pelo teste existente da coluna «Turmas».
- **`src/nucleo.js`:** só o comentário de `regexTextoIsolado`.
- **Verificação:** 345 testes passam em Node 22 (343 + 2); `npm run check` passa tudo (345 unitários, 36 do mock end-to-end, tsc, consistência, manifesto).
- **Não corri:** `ensaio`, macOS; nada no site real; não li ficheiros secretos. A leitura das fixtures por nome ficou com o dono.

## Round 68 — guarda de 5xx depois de uma recusa por falta de vaga (v2.0.68)

- **Pedido do dono (`acrescenta a guarda`):** a nota 7 da ronda 67.
- **`src/inscrever.js`:** depois de uma recusa do servidor por falta de vaga, o bot volta à lista e reentra na UC para tentar a opção seguinte. Se a lista respondia 503 a UC «não aparecia» e o bot fazia `desistir: true`, abandonando a UC por um erro passageiro (e pedindo ao dono para confirmar à mão). Agora `exigirServidorDisponivel` (lista em 5xx) e `reentrarNaUC` (página da UC em 5xx) fazem a ronda falhar logo, com `servico_indisponivel`, e o ciclo tenta outra vez na ronda seguinte.
- **`mock/servidor.js`:** cenário novo `503-apos-recusa` (com `vaga-esgotada`; `MOCK_LISTA_503_N` e `MOCK_UC_503_N`, 0 por omissão).
- **`test/perfis.test.js` (3 novos, contra o mock):** 503 na lista a seguir à recusa (visto falhar antes: `desistir: true`), um só 503 na lista (controlo: recupera e tenta a opção seguinte), 503 na página da UC ao reabri-la. Mutação em cada guarda apanhada.
- **Verificação:** 343 testes passam em Node 22 (340 + 3); `npm run check` passa tudo (343 unitários, 36 do mock end-to-end, tsc, consistência, manifesto); `npm run ensaio-caos` passou no sandbox. Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 67 — D61: falhar logo com um 5xx ao reentrar na UC (v2.0.67)

- **Decisão do dono (`ok`, D61).**
- **`src/inscrever.js`:** o ajudante `reentrarNaUC` reentra na página da UC e, se o servidor respondeu 5xx, falha logo («servidor indisponível (HTTP 5xx) ao reentrar na UC «…»», `servico_indisponivel`). Usa-se nas quatro reconciliações: primeira leitura (lista lida e lista ilegível), UC em parcial e UC «incerta». Antes o bot seguia para as turmas na página de erro («Turma TP1 não encontrada na página…», «todas as opções esgotaram») e gastava a ronda; agora o ciclo tenta outra vez na seguinte.
- **`test/reentrada-5xx.test.js` (novo, 7 testes, vistos falhar antes):** um por reconciliação, um com 200 (tudo como antes) e um a mostrar que a ronda seguinte segue. Mutação em cada um dos quatro sítios apanhada.
- **Notado, não corrigido:** a reentrada depois de uma recusa por falta de vaga também não verifica a página (não grava nada; ver o estado).
- **Verificação:** 340 testes passam em Node 22 (333 + 7); `npm run check` passa tudo (340 unitários, 33 do mock end-to-end, tsc, consistência, manifesto); `npm run ensaio-caos` passou no sandbox. Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 66 — D60: falhar logo com um 5xx; `ensaio-caos` com 90 s (v2.0.66)

- **Decisão do dono (`ok`, D60):** correu `npm run ensaio-caos` no Mac (falhou igual ao sandbox) e disse `continua`.
- **`src/estadoHttp.js` (novo) e `src/login.js`:** o estado HTTP por página passou de `nucleo.js` para um módulo partilhado (sem import circular). `irParaListaDeInscricoes` falha logo («servidor indisponível (HTTP 5xx) …», `servico_indisponivel`) antes de «Inscrições em Turmas» e antes de «Selecionar», em vez de esperar os 20 s do timeout por um link que não existe na página de erro.
- **`src/ensaioCaos.js`:** o orçamento passou de 30 s para 90 s (`timeoutEsperaMinutos: 1.5`, `TIMEOUT_ESPERA_MS: 90000`); com 30% de 503 uma UC precisa de 3 a 4 rondas em média e 30 s davam para cerca de 5. Esta mudança sozinha já fazia o ensaio passar; a correção do bot é uma melhoria à parte.
- **`test/servidor-indisponivel.test.js` (novo, 4 testes, vistos falhar antes):** 503 na página inicial, 503 depois do 1.º clique, servidor saudável, o 503 não fica colado depois de uma navegação nova. 2 mutações apanhadas.
- **Achado, não corrigido (D61):** depois da reentrada na UC (primeira leitura e reconciliação em parcial) a página não é verificada; com um 503 o bot tenta as opções na página de erro e gasta a ronda.
- **Verificação:** 333 testes passam em Node 22 (329 + 4); `npm run check` passa tudo (333 unitários, 33 do mock end-to-end, tsc, consistência, manifesto); `npm run ensaio-caos` passou duas vezes seguidas no sandbox. Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 65 — D59 e o `ensaioCaos` pendurado (v2.0.65)

- **Decisão do dono (`ok`, D59):** numa UC em parcial, uma lista ilegível não se lê como «nada inscrito».
- **`src/inscrever.js`:** `executarInscricaoPorPerfis` devolve `pendente` (com as `jaInscritas` herdadas) quando a lista de uma UC em parcial não se lê, sem marcar nem gravar; tenta outra vez na ronda seguinte. Antes seguia com `''`, e a verificação «as inscritas continuam marcadas» não protegia nada. A mensagem «nada legível» passou a «sem turmas» quando a lista foi lida e está vazia.
- **`src/ensaioCaos.js`:** o `close` do mock ouve-se desde o arranque (`mockFechou`); antes, um mock que morria cedo deixava o `finally` à espera de um evento que já tinha passado. `main` aceita `{ servidorMock }` para o teste.
- **Testes (novos, vistos falhar antes):** 3 em `test/parcial-leitura.test.js` (não marca nem simula mesmo com vaga; o estado em parcial não se perde; a ronda seguinte segue) e `test/ensaio-caos.test.js` (2: mock que morre ao arrancar, com e sem erro escrito). Mutação apanhada no `ensaioCaos`.
- **Achado, não corrigido (D60):** `npm run ensaio-caos` falha neste sandbox também na ronda 63; um 503 faz um clique esperar 20 s e o ensaio tem 30 s. Ver o estado.
- **Verificação:** 329 testes passam em Node 22 (324 + 5); `npm run check` passa tudo (329 unitários, 33 do mock end-to-end, tsc, consistência, manifesto). Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 64 — nota 3: a UC em parcial lê a lista uma vez por execução (v2.0.64)

- **Decisão do dono (`ok`, D56 a D58; «avança com a tua parte»):** o plano em fases (fechar o núcleo, audit final, bot inteligente, CLI, distribuição) fica no ROADMAP; esta ronda faz a R64.
- **`src/inscrever.js`:** na rota `perfis`, uma UC em parcial relia a lista de inscrições a cada ronda (duas navegações por UC e por ronda). Agora lê-se uma vez por UC e por execução, só em memória (`ciclo.leiturasParcial`, como a primeira leitura da ronda 25). A leitura guardada deixa de valer quando se vai gravar; uma leitura falhada nunca fica guardada. O tipo `Ciclo` ganhou o campo.
- **`test/parcial-leitura.test.js` (novo, 4 testes, vistos falhar antes):** uma só leitura em cinco rondas; uma leitura por UC; releitura depois de uma tentativa de gravação; leitura ilegível não fica guardada. 1 mutação apanhada (tirar a invalidação).
- **Achado, não corrigido (D59):** numa UC em parcial, uma lista ilegível é tratada como «nada inscrito» e o bot segue; ver o estado.
- **Verificação:** 324 testes passam em Node 22 (320 + 4); `npm run check` passa tudo (324 unitários, 33 do mock end-to-end, tsc, consistência, manifesto). Não corri `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos.

## Round 63 — C4.1 fatia 4: guia para outro aluno (v2.0.63)

- **Decisão do dono (`avança`, D53):** o README para outro aluno. C4.1 fechada.
- **`docs/OUTRO-ALUNO.md` (novo):** instalar, configurar (`.env`, `npm run configurar`, `config.json` à mão), testar sem risco (preflight, verificar, mock; simula por omissão), o que nunca partilhar (`.env`, `auth.json`, `config.json`, `estado.json`, `capturas/`, `debug/`, logs), o dia (remete para o runbook; nunca manda gravar a sério) e o que fazer se algo correr mal. Diz com franqueza que foi testado com um só aluno. Ligado no topo do README.
- **`test/outro-aluno.test.js` (novo, 6 testes, vistos falhar antes):** secções obrigatórias, todo o `npm run X` é um script real, ligações existem, nenhum `DRY_RUN=false` e remete para o runbook, a secção de segredos nomeia os cinco, README liga ao guia. 5 mutações apanhadas à primeira.
- **Verificação:** 320 testes passam em Node 22 (314 + 6); `tsc` limpo. O texto é do Claude, a partir do README e do runbook: **não o ensaiei com um aluno que comece do zero** nem corri `npm run check`, `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos.

## Round 62 — C4.1 fatia 3: pós-mortem automático (v2.0.62)

- **Decisão do dono (`avança`, D52):** pós-mortem automático, só leitura.
- **`src/posmortem.js` (novo):** `posMortem({ resultados, pedidos })` é pura; classifica cada UC (confirmada, simulada, incerta, parcial, falhada, pendente), conta pedidos com erro ou HTTP >= 400 e lista ações por ordem de urgência (incerta, falhada, parcial, pendente). «Incerta» manda verificar à mão e não regravar; simulação nunca conta como inscrição; sem resultados diz que não sabe, não que correu bem. **`src/relatorio.js`:** `montarRelatorio({ posmortem })` e a opção `--posmortem` (`npm run relatorio -- --posmortem`). README e runbook atualizados.
- **`test/posmortem.test.js` (novo, 10 testes, vistos falhar antes):** 5 mutações pedidas; 4 apanhadas à primeira (simulada como confirmada, urgência trocada, incerta como falhada, pós-mortem sempre ligado); a do limite HTTP 400 sobreviveu e fechou-se com um teste novo (404 conta, 399 não).
- **Verificação:** 314 testes passam em Node 22 (304 + 10); `tsc` limpo. Não corri `npm run relatorio` com uma execução real, nem `npm run check`, `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos.

## Round 61 — C4.1 fatia 2: rotação do agendador.log (v2.0.61)

- **Decisão do dono (`ok`, D51):** rotação de logs. A D50 (ler o runbook) é do dono.
- **Falha:** o `agendador.log` crescia sem fim e o `limpar` não o apagava enquanto fosse escrito. **`src/rotacaoLog.js` (novo):** `rodarLogSeGrande(ficheiro, { maxBytes = 5 MB })` renomeia-o para `agendador-AAAAMMDDTHHMMSSZ.log`; não perde conteúdo, não sobrescreve um rodado existente (acrescenta `-1`, `-2`…), nunca lança. **`src/agendar.js`:** uma só chamada, depois de `adquirirLock()` e antes da 1.ª linha. **`src/limpar.js`:** reconhece os rodados.
- **`test/rotacao-log.test.js` (novo, 5 testes, vistos falhar antes):** pequeno/inexistente fica; grande roda com conteúdo intacto; sem sobrescrever e sem rebentar; `limpar` só apaga rodados velhos; a chamada está no sítio certo e é única. 4 mutações apanhadas.
- **Fora do âmbito:** o `diagnostico` só inclui o `agendador.log` atual, não os rodados.
- **Verificação:** 304 testes passam em Node 22 (299 + 5); `tsc` limpo. Não ensaiei com um log de 5 MB real. Não corri `npm run check`, `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos.

## Round 60 — C4.1 fatia 1: runbook do dia D (v2.0.60)

- **Decisão do dono (`ok`, D49):** a C4.1 como próxima tarefa sem depender do dono.
- **`docs/RUNBOOK-DIA-D.md` (novo):** D-7, D-1, dia D e D+1, só com comandos que existem; regras que valem sempre; o que fazer com um push vermelho, com uma UC incerta e ao parar. Ligado no README.
- **`test/runbook.test.js` (novo, 4 testes, vistos falhar antes):** secções presentes; todo o `npm run X` citado é um script; ligações reais; nenhum `DRY_RUN=false` antes do dia D e `DRY_RUN=true` depois. 3 mutações apanhadas.
- **Verificação:** 299 testes passam em Node 22 (295 + 4); `tsc` limpo. O texto não foi ensaiado de ponta a ponta. Não corri `npm run check`, `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos. Falta da C4.1: rotação de logs e pós-mortem automático.

## Round 59 — C3.3: o ciclo do vigia provado contra o mock (v2.0.59)

- **Decisão do dono (`ok`, D47):** exercitar o `vigiar` inteiro contra o mock.
- **`src/vigia.js`:** `vigiar(opcoes, { saida, avisar })`; a saída e o aviso são injetados (por omissão `console.log` e `enviarPushSemAguardar`); o comportamento não mudou.
- **`test/vigia-mock.test.js` (novo, 1 teste, visto falhar antes):** contra o mock, `umaVez`: um aviso só para o TP3 de «Estruturas Discretas» (o TP2 está sem vagas), nada escrito no disco, fim «Nenhuma inscrição foi submetida». Mutações apanhadas: toda a turma disponível; sem aviso. Não apanhada: retirar `isDisabled` (ramo sem efeito com o mock e o HTML real, onde a turma sem vagas não tem checkbox).
- **Verificação:** 295 testes passam em Node 22 (294 + 1); `tsc` limpo. Não corri o vigia no site real, nem `npm run check`, `ensaio`, `ensaio-caos`, macOS; não li ficheiros secretos.

## Round 58 — C3.3: o vigia avisa a cada reabertura de vaga (v2.0.58)

- **Decisão do dono (`ok`):** D46 aceite (a corrida do `configurar` no site real é do dono); a tarefa «Next up», C3.3. O ROADMAP diz só «rever o vigia»; a falha que achei foi esta.
- **Falha:** em `src/vigia.js`, `notificados` só crescia: uma vaga que abria, fechava e reabria avisava uma vez. **Correção:** `transicoesDeVagas(abertas, uc, disponiveis)` em `src/vigiaCore.js` devolve só as turmas que passaram de fechada a aberta e esquece as que fecharam; `abertas` substitui `notificados`.
- **`test/vigia-transicoes.test.js` (novo, 3 testes, vistos falhar antes):** abrir, manter, fechar, reabrir; UCs diferentes não se misturam; o vigia usa a função. 1 mutação apanhada (nunca esvaziar).
- **Verificação:** 294 testes passam em Node 22 (291 + 3); `tsc` limpo. Não corri o vigia contra o mock nem no site real, nem `npm run check`, `ensaio`, `ensaio-caos`, macOS; não li ficheiros secretos.

## Round 57 — C3.2 fatia 2: `npm run configurar` (v2.0.57)

- **Decisão do dono (`ok`):** a tarefa «Next up» (C3.2 fatia 2, por D39).
- **`src/configurar.js`:** `lerContaReal(page, opcoes)` lê a lista e, uma a uma, a página de cada UC (`garantirNaListaDeInscricoes` + `entrarNaPaginaDaUC` + `lerPaginaUC`), com `esperar(pausaMs)` entre UCs (2000 ms por omissão); uma UC que não abre fica de fora e a proposta regista-o nos avisos. `executarConfigurar(page, { pasta, ... })` lê, propõe e escreve `config.proposto.json`. Saída, pausa e entrada na UC são injetadas (princípio 7).
- **`src/configurar-cli.js` (novo) e `npm run configurar`:** camada fina; recusa com o agendador ativo antes de abrir o browser, exige as credenciais do `.env`, uma sessão e uma aba, só leitura; não escreve `config.json` nem `auth.json`.
- **`mock/servidor.js`:** a lista ganha a coluna «Código» e a página da UC o cabeçalho «Nome - código» (8 dígitos), como o site real; os outros testes do mock não mudaram.
- **Testes:** `test/configurar-mock.test.js` (2, só contra o mock: nomes exatos, nenhum POST nem `gravar.do`, uma pausa por UC, só a proposta no disco, UC que não abre vai para os avisos); `configurar-cli` entra em `test/scripts-sem-efeitos.test.js` e em `test/lock.test.js`. Vistos falhar antes; 3 mutações apanhadas (sem pausa, sem recusa do lock, proposta escrita em `config.json`).
- **Verificação:** 291 testes passam em Node 22 (288 + 3); `tsc` limpo. Não corri o `configurar` no site real, nem `npm run check`, `ensaio`, `ensaio-caos`, nem macOS; não li ficheiros secretos.

## Round 56 — D45: os testes que abrem fixtures não tocam na rede (v2.0.56)

- **Decisão do dono (`avança`, `aceito`):** (D45) bloquear a rede em todos os testes que abrem páginas com `setContent`; as fixtures reais trazem a ligação à folha de estilos de `apps.uc.pt` (regra 5).
- **`test/sem-rede-nos-testes.test.js` (novo, 1 teste, visto falhar antes):** lê o texto de cada `*.test.js` e exige `route('**/*', … abort())` em quem usa `setContent`; verifica o texto, não depende do código que abre as páginas.
- **Bloqueio acrescentado** em `test/capturar.test.js`, `test/confirmacao-lista.test.js`, `test/notas-rodape.test.js` e `test/propriedades-parsers.test.js`. 1 mutação apanhada (retirar o bloqueio de `capturar`). Nenhum código de `src/` mudou.
- **Verificação:** 288 testes passam em Node 22 (287 + 1); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.

## Round 55 — C3.2 fatia 1: a proposta de configuração (v2.0.55)

- **Decisões do dono (`ok`, D40 a D44):** (D40) esta ronda é só a parte que lê HTML já aberto, sem site nem browser próprio; a ligação ao site real e o `npm run configurar` ficam para a fatia 2; (D41) a proposta vai para `config.proposto.json`, nunca para `config.json`, e fica fora das entregas; (D42) só entram as UCs com a coluna «Inscrever» aberta, com o nome exato da lista; (D43) propõe tipos e códigos de turma, mas a ordem fica em `PREENCHER` (com a oferta) para o dono; (D44) nenhuma dependência nova.
- **`src/configurar.js` (novo):** `lerLista(page)` lê código, nome, regime, turmas gravadas e datas (o nome sem a nota `<sup>*` das UCs do 2.º semestre); `lerPaginaUC(page)` lê código e nome do cabeçalho «Nome - código», o estado (`classificarEstadoPagina`) e as turmas por ordem da página; `propostaDeConfig(lista, paginas)` devolve `{ config, avisos }` (um tipo de turma → `opcoes`, vários → `perfis`; UC sem página lida, sem turmas, sem coluna «Inscrever» ou com tipo que não cabe em `perfis`, como `T/TP`, ficam nos avisos); `gravarProposta(config, pasta)` escreve só `config.proposto.json`. `chicla.policy.json` e `.gitignore` ganham `config.proposto.json`.
- **`test/configurar.test.js` (novo, 8 testes, vistos falhar antes):** contra as 10 páginas e a lista reais; a proposta, tal como está, é recusada pelo `validarConfig` (por causa dos `PREENCHER`) e, preenchida como o dono faria, passa; `gravarProposta` não toca no `config.json`. 4 mutações apanhadas (ignorar o estado da página, escrever em `config.json`, escolher a ordem em vez de `PREENCHER`, casar páginas sem o código).
- **Notado fora da tarefa:** cada teste que abre uma fixture real com o browser tenta ir buscar `https://apps.uc.pt/sites/layout-elements-static/styles/main.css` (a página traz a ligação à folha de estilos). Numa corrida completa são centenas de pedidos ao site real (regra 5: ser gentil com o site). Nos testes desta ronda e em `test/contrato-fixtures.test.js` passou a bloquear-se a rede (`contexto.route('**/*', abort)`). **Por tratar:** o mesmo em `test/capturar.test.js`, `test/confirmacao-lista.test.js`, `test/deriva.test.js`, `test/notas-rodape.test.js` e `test/propriedades-parsers.test.js` (ver a decisão no status).
- **Verificação:** 287 testes passam em Node 22 (279 + 8); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos nem `.env`. O módulo ainda não tem comando: não se pode correr `configurar` (fatia 2).

## Round 54 — princípio 7: `inscrever.js` e `agendar.js` deixam de escrever no terminal (v2.0.54)

- **`src/agendar.js`:** o `log` do módulo (que escrevia com `console.log`) passa a `criarLog({ ficheiro, saida })`, exportado; `main({ saida, erro, terminal })` recebe para onde vai o que diz; `esperarAte` aceita `{ log }` (por omissão não escreve); `correrInscrever` já não tem o `console` como `terminal` por omissão (fica mudo, só escreve no ficheiro de log). O aviso de lock por libertar vai por `erro`. **`src/inscrever.js`:** `main({ saida })`; o registo continua a ir para `execucao-<id>.log`. Em ambos, o `console` só existe no bloco `require.main === module` (a camada fina), que passa `console` à `main`. Nada mudou no comportamento de quem corre `npm run agendar` ou `inscrever-agora`: continuam a ver as mesmas linhas.
- **`test/saida-injetada.test.js` (novo, 5 testes, todos vistos falhar antes):** fora do bloco `require.main` os dois ficheiros não têm «console»; `esperarAte` escreve na saída injetada e nunca no console nem em `agendador.log`; `correrInscrever` sem `terminal` não escreve no console; `criarLog` escreve no ficheiro e na saída injetada e em mais nenhum sítio. 2 mutações apanhadas (retirar a `saida` do `criarLog`; voltar a pôr `console.log` no `inscrever.js`).
- **Testes antigos ajustados (só texto de procura no código-fonte):** `test/agendar.test.js`, `test/latencia.test.js` e `test/modo-gravacao.test.js` procuravam `async function main()`; passou a `async function main(`. Em `test/agendar.test.js` a chamada esperada passou a `esperarAte(instanteWarmup, offsetServidorMs, { log })`. As asserções (ordem das verificações, NO-GO, modo, limitador antes de navegar) mantêm-se.
- **Verificação:** 279 testes passam em Node 22 (274 + 5); `tsc` limpo; `node src/agendar.js` e `node src/inscrever.js` numa pasta vazia continuam a arrancar e a falhar com a mensagem de config em falta. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; **o ensaio contra o mock não correu** (precisa do `config.json` do dono), por isso o caminho que grava só está coberto pelos testes unitários e pelo teste de texto; nada no site real; não li ficheiros secretos nem `.env`.

## Round 53 — princípio 7: importar um script não faz nada (v2.0.53)

- **Auditoria (ronda 52, `ok` do dono):** o núcleo (`nucleo`, `horarios`, `otimizador`, `vigiaCore`, `maquinaEstados`, `estado`, `lock`, `heartbeat`, …) não escreve no terminal nem lê argumentos; o `process.argv` só aparece em 6 módulos de linha de comandos. Falhas: (1) `inscrever.js` e `agendar.js` escrevem com `console` no `main` e no `log` (por tratar, ronda própria: mexe no caminho que grava); (2) `listarTurmas`, `exportarPagina`, `verificar` e `testarFluxoSemelhante` corriam ao serem importados; (3) `login.js` e `pontosControlo.js` têm `console.log` só como valor por omissão do `log` injetável (anotado).
- **Falha 2 corrigida:** os quatro scripts passam a ter `main()` exportado e só arrancam com `require.main === module` (`src/listarTurmas.js`: a função anónima autoexecutável passou a `main`). `npm run` e `node src/x.js` continuam a arrancar (visto com `verificar` e `exportarPagina`).
- **`test/scripts-sem-efeitos.test.js` (novo, 5 testes):** um processo filho importa cada script com `console`, `process.exit` e `playwright.chromium.launch` trocados por um registo, numa pasta vazia, e exige zero efeitos. Vistos falhar antes (4/4: `chromium.launch` e `unhandledRejection` no `listarTurmas`; `console.error` e `process.exit` nos outros); o quinto teste prova que o filho apanha efeitos.
- **Apanhado pela suite completa:** `test/lock.test.js` (C0.5) procurava o marcador `(async () => {` no `listarTurmas.js`; passou a `async function main()` (só o marcador; a asserção, que o lock vem antes do `chromium.launch`, mantém-se).
- **Verificação:** 274 testes passam em Node 22 (269 + 5); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos nem `.env`.

## Round 52 — C0.3: testes de contrato contra as fixtures reais (v2.0.52)

- **`test/contrato-fixtures.test.js` (novo, 46 testes, nenhum código de `src/` alterado):** para as 10 UCs e a lista reais (`test/fixtures/real/`): (1) `classificarEstadoPagina` e `secaoDeInscricaoAberta` dão o estado do README (01 a 05 `inscricoes_abertas`; 06 a 10 e a lista `desconhecido`) e só as páginas abertas têm checkbox «inscrever»; (2) `linhasDaTurma` dá exatamente 1 linha por cada turma do feed nas páginas 01 a 08 (inclui TP10 vs TP1, PL1 a PL9 e `T/TP1`) e 0 para turmas inexistentes e para 09/10; (3) `turmasNaLista` dá as turmas gravadas de cada UC («TP2», «TP9», «PL9 e TP1», «TP1», vazio) e `null` para UC desconhecida; (4) o feed: todos os eventos interpretam-se (turma, datas, UC), contagem de eventos por turma da própria UC, a própria UC nunca vem `classeHorario2` (é por isso que a confirmação é pela lista) e as outras UCs inscritas vêm marcadas, e o `text` traz «Turma:», «Hora:» e «Docente(s):» pela ordem do parser.
- **Achado:** os feeds de 09 e 10 trazem 92 aulas da própria UC (T/TP1 a T/TP4, 23 cada, as mesmas contagens da 08) embora as páginas não tenham tabela de turmas. Registado no teste; por apurar se é o site ou a captura.
- **Provas de vermelho:** como os testes de contrato descrevem código que já existia, passaram logo; o que se provou foi que apanham quebras: 5 mutações apanhadas (coluna/checkbox «Inscrever»: 5 falhas; regex «Turma:» do feed: 20; `classeHorario2`: 1; cabeçalho «Turmas» da lista: 1; leitura sem tirar os `<sup>`: 4). Uma mutação no filtro de `<tr>` folha não foi apanhada (equivalente: a exatidão da primeira célula já exclui os contentores).
- **Verificação:** 269 testes passam em Node 22 (223 + 46); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos nem `.env`.

## Round 51 — C0.6 fatia 2: o anonimizador lê o aluno das páginas (v2.0.51)

- **`src/anonimizar.js`:** nova `descobrirAluno(texto)`: lê a linha «Nome Completo - 2021123456<br>» do cabeçalho (existe nas 11 fixtures reais, logo em todas as páginas). Exige pelo menos duas palavras no nome e 7 dígitos no número, para não apanhar linhas como «Sala - C5.4<br>». Não usa os `<span>` com «Aluno» do cabeçalho: numa página anonimizada não se distingue o nome do rótulo. `lerArgumentos` deixa de exigir `--nome` e `--numero` (só valida que o número leva dígitos); `anonimizarPasta` lê-os das páginas e recusa, sem escrever nada, se faltarem, se as páginas trouxerem alunos diferentes (com a mesma grafia normalizada contam como um) ou se o `--nome`/`--numero` dado não bater com o lido. Devolve `alunoLido` (booleanos) e o `main` diz de onde veio cada um sem os imprimir.
- **Buraco fechado durante a ronda:** com «vale o dado à mão», um `--nome` diferente do das páginas deixava o nome real lá sem a verificação final o procurar (só procura o nome dado). Passou a recusar. Teste visto falhar antes.
- **`procurarResiduos`** devolve `quem` nos resíduos de docente e a recusa diz «docente «Nome» (linha N)» (os docentes não são dados sensíveis, ver ROADMAP C0.6). O resíduo do nome ou do número do aluno continua a não dizer valor nenhum (mutação que o dizia apanhada).
- **Não se lê o `.env`:** o `.env.example` só prevê utilizador e palavra-passe, não o nome; e a regra 2 do projeto proíbe ler o `.env`. Se o cabeçalho faltar, `--nome` e `--numero` continuam a servir.
- **Teste primeiro:** `test/anonimizar-aluno.test.js`, 9 testes, vistos falhar antes do código (o do `--nome` divergente depois de o buraco acima aparecer), com a fixture real da UC 03 (cabeçalho «Aluno - 0000000000» trocado por um nome inventado e os «Docente N» por nomes inventados). O teste de argumentos de `test/anonimizar.test.js` mudou de propósito: já não exige `--nome` nem `--numero`. 9 mutações apanhadas (nome de uma palavra, número curto, vários alunos, grafia, divergência de nome e de número, sem `quem`, nome do aluno no resíduo, falta de nome).
- 223 testes passam em Node 22 (214 + 9); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos; nenhuma captura real foi usada.
- **Limites:** só se vê o cabeçalho «Nome - número» (nome com pelo menos duas palavras; um aluno com um só nome tem de dar `--nome`); a descoberta de docentes só viu a UC 03; falta `listaDocentesAula`. C0.6 fica concluído, salvo esses limites.

## Round 50 — C0.6 fatia 1: o anonimizador descobre os docentes (v2.0.50)

- **`src/anonimizar.js`:** nova `descobrirDocentes(texto, 'html' | 'json')`. No feed (JSON lido e percorrido, por isso `\\uXXXX` não atrapalha) lê o «Docente(s):» de cada evento; no HTML lê a coluna «Docente(s)» das tabelas (só as linhas sem outra linha lá dentro, porque as páginas reais põem tabelas dentro de células; a coluna perde-se ao abrir outra tabela), o «Docente Responsável:» e os tooltips do horário (`<b>Docente(s):</b>`, mesmo formato do feed). Separa por `<br>`, quebra de linha ou « e ». `anonimizarPasta` junta os descobertos aos `--docente` (sem repetir, ignorando maiúsculas, acentos e espaços) e devolve a lista; o `main` diz quantos docentes anonimizou e só avisa se não houver nenhum.
- **Dois ajustes que a descoberta exigia:** (1) o nome mais comprido substitui-se primeiro («Ana Costa Silva» antes de «Ana Costa»; antes sobrava «Silva»); o número «Docente N» continua a ser o da ordem. (2) A verificação final compara palavras inteiras, para os nomes descobertos não a travarem à toa («Alves» já não dispara em «Gonçalves»); vale também para o nome do aluno.
- **Achado pelo teste contra a fixture real:** os tooltips do HTML também trazem docentes (3 na UC 03 que a coluna não via). A primeira versão não os lia e o teste ficou vermelho.
- **Teste primeiro:** `test/anonimizar-docentes.test.js`, 11 testes, os 10 do início vistos falhar antes do código (o 11.º, o da linha com outra célula, nasceu de uma mutação que passava). Os de descoberta usam as fixtures reais da UC 03 (HTML e feed) com os «Docente N» trocados por nomes inventados. 7 mutações apanhadas: sem tooltips, sem «mais comprido primeiro», sem palavras inteiras, sem repor a coluna entre tabelas, descobertos ignorados, linhas aninhadas e sem deduplicação.
- 214 testes passam em Node 22 (203 + 11); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos; nenhuma captura real (`capturas/`) foi usada.
- **Limites conhecidos:** entidades HTML nos nomes (`&aacute;`) não se reconhecem (as páginas reais trazem os acentos em UTF-8); um nome com « e » a meio parte-se em dois (só anonimiza a mais, nunca a menos); `listaDocentesAula` não se lê (vazia em todas as fixtures). Falta o ponto (2) do C0.6 (nome e número do aluno sem a linha de comandos) e o aviso de qual docente ficou.
- Decisões **D37** a **D39** confirmadas pelo dono (ver ROADMAP): ordem C0.6 → C0.3 → M2; auditoria do princípio 7 como primeiro passo da interface; `configurar` (C3.2) como primeira peça do «mais inteligente».

