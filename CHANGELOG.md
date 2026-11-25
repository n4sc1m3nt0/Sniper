<!-- CHANGELOG_FINGERPRINT: seq=35 file=INFORESTUDANTE_BOT_PROJECT_STATUS-35.md app_sha256_12=6501b1fcfe0e changelog_sha256_12=5325139e11f8 (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

## Round 35 — C2.5 (D30): quatro flags estritas ligadas (v2.0.35)

- O dono aceitou a D30. `tsconfig.json` liga `strictFunctionTypes`, `strictBindCallApply`, `noImplicitThis` e `alwaysStrict` (`strict` continua `false`; as restantes flags vêm uma por ronda).
- `strictFunctionTypes` tinha 3 erros, vistos falhar antes e agora 0: em `src/listarTurmas.js` a conversão para `HTMLElement` passou do parâmetro de `evaluateAll` para o único sítio onde se lê `innerText` (o parâmetro estava mais estreito do que o que o Playwright passa); em `test/resilience.test.js` os dois `fetch` falsos têm conversão JSDoc para `any`. Comportamento igual, nenhuma asserção mudou.
- As outras três flags já tinham 0 erros, por isso não as vi falhar: ficam ligadas como proteção para código futuro, sem prova de vermelho. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Próximo: `useUnknownInCatchVariables` (37 erros).

## Round 34 — C2.5 (D29): `test/` inteiro no tsc (v2.0.34)

- O `include` do `tsconfig.json` passa a `src/**/*.js`, `mock/**/*.js`, `scripts/**/*.js` e `test/**/*.js`. Faltavam 9 ficheiros de `test/` com 21 erros, quase todos de dublês: conversão JSDoc para `any` onde o dublê é criado (`filho`, `terminal`, `emitter`, `page`, `fetchImpl`, `spawnFn`, e `nucleo` em `primeira-leitura` e `sequencial`, que lhe substituem funções) e `Error` no callback de `assert.throws` em `anonimizar`; nenhuma asserção mudou.
- Em `src/warmup.js` o JSDoc de `aquecerSessao` passou a descrever as opções (`signal`, `recuperarSessao`, `log`, `agora` e `esperarFn` opcionais), em vez de os testes terem de os passar todos. Só tipos, comportamento igual.
- Visto falhar antes (21 erros); agora 0 em todo o projeto. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Medido para o `strict` (src, mock, scripts e test juntos): `noImplicitAny` 672, `strictNullChecks` 121, `useUnknownInCatchVariables` 37, `strictFunctionTypes` 3, `strictPropertyInitialization` 1, `strictBindCallApply`, `noImplicitThis` e `alwaysStrict` 0. Proposta na D30.

## Round 33 — C2.5 (D29): três testes no tsc (v2.0.33)

- `test/heartbeat.test.js`, `test/agendar.test.js` e `test/evidencia.test.js` entram no `include` do `tsconfig.json`. Eram 29 erros, todos de dublês de teste (fetch, timers, `EventEmitter` como `page` ou como processo filho) passados onde se esperam os tipos reais. Corrigido com conversão JSDoc para `any` no ponto onde o dublê é criado (um auxiliar `criar` em `heartbeat.test.js`, `new EventEmitter()` e o `terminal` nos outros); nenhuma asserção mudou.
- Visto falhar antes (29 erros); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Faltam 9 ficheiros em `test/` (21 erros): `time-sync-warmup` 4, `cli-tools` 4, `sequencial` 3, `anonimizar` 3, `primeira-leitura` 2, `page-state` 2, `latencia` 1, `config-shutdown` 1, `check-runner` 1.

## Round 32 — C2.5 (D29): `mock/` e `scripts/` no tsc (v2.0.32)

- O dono aceitou a D29. Primeiro passo: o `include` do `tsconfig.json` passa a `src/**/*.js`, `mock/**/*.js` e `scripts/**/*.js`. Só havia 1 erro, em `mock/servidor.js` (`address().port` sem a conversão JSDoc para `AddressInfo`); corrigido sem mudar comportamento. Visto falhar antes (1 erro); agora 0. 180 testes passam em Node 22.
- Medido, não feito: `test/` tem 50 erros em 12 ficheiros (`heartbeat` 10, `agendar` 10, `evidencia` 9, `time-sync-warmup` 4, `cli-tools` 4, resto 1 a 3) e `strict: true` em `src/` dá cerca de 500 erros. Por isso a D29 fica em duas fases: `test/` (3 a 4 rondas) e só depois `strict`, ficheiro a ficheiro.
- Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.

## Round 31 — C2.5: tipos em warmup, ensaioCaos e inscrever; `src/` todo coberto (v2.0.31)

- `tsc` cobre `src/warmup.js`, `src/ensaioCaos.js` e `src/inscrever.js` (JSDoc; comportamento igual): `esperar` e o `log`/`aoReceber` por omissão com parâmetro; `AddressInfo` em `portaLivre`; em `inscrever.js` os tipos `Ciclo` e `ResultadoInscricao` (com `simulado` e `desistir` opcionais) para `cicloEmMemoria` e `executarInscricao`.
- Visto falhar antes (12 erros em 3 módulos); agora 0. Com isso os 40 ficheiros de `src/` passam sem erros, por isso o `include` do `tsconfig.json` passou a `src/**/*.js` (os módulos novos ficam cobertos sem lista à mão).
- Continua fora do `tsc`: `mock/`, `scripts/` e `test/`; `strict` continua a `false` (decisão por tomar, ver «Next up»). 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.

## Round 30 — C2.5: tipos em shutdown, heartbeat e listarTurmas (v2.0.30)

- `tsc` cobre também `src/shutdown.js`, `src/heartbeat.js` e `src/listarTurmas.js` (JSDoc e `tsconfig.json`; comportamento igual). O `log` por omissão passou de `() => {}` a `(_mensagem) => {}` em `shutdown.js` e `heartbeat.js`; em `listarTurmas.js` o `el` do `evaluateAll` é tipado como `HTMLElement`.
- Visto falhar antes (7 erros em 3 módulos); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Falta tipar: `agendar.js`, `inscrever.js`, `warmup.js`, `ensaioCaos.js` (e os módulos que ainda não estão no `include`).

## Round 29 — C2.5: tipos em preflight, diagnostico, pontosControlo e notificacoes (v2.0.29)

- `tsc` cobre também `src/preflight.js`, `src/diagnostico.js`, `src/pontosControlo.js` e `src/notificacoes.js` (JSDoc e `tsconfig.json`; comportamento igual). `notificacoes.js` entra porque os outros dois o importam e os erros vinham do `log` por omissão (`() => {}` passou a `(_mensagem) => {}`); é o quarto ficheiro desta ronda, com 3 linhas mudadas.
- `pontosControlo.js`: `PONTOS` tipado como `Array<[string, number]>` e `antesDoPonto` com um parâmetro. `diagnostico.js`: JSDoc com `destino`.
- Visto falhar antes (8 erros em 4 módulos); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Falta tipar: `shutdown.js`, `heartbeat.js`, `agendar.js`, `inscrever.js`, `warmup.js`, `listarTurmas.js`, `ensaioCaos.js`.

## Round 28 — C2.5: tipos em deriva e nucleo (v2.0.28)

- `tsc` cobre também `src/deriva.js` e `src/nucleo.js` (JSDoc e `tsconfig.json`; comportamento igual). `deriva.js`: conversão JSDoc para `HTMLElement` onde se lê `innerText`. `nucleo.js`: `entrarNaPaginaDaUC` ganha JSDoc com `log` de um argumento.
- Visto falhar antes (2 erros, um por módulo); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Próximos: `preflight.js`, `diagnostico.js`, `pontosControlo.js`, `shutdown.js`, `notificacoes.js`, `heartbeat.js`, `agendar.js`, `inscrever.js`, `warmup.js`.

## Round 27 — C2.5: tipos em mais três módulos (v2.0.27)

- `tsc` passa a cobrir também `src/latencia.js`, `src/limitePedidos.js` e `src/hostGuard.js`. Só JSDoc e `tsconfig.json`; o comportamento não mudou.
- `tsconfig.json` ganha `"types": ["node"]`: o TypeScript 7 já não carrega `@types/*` por omissão, e estes módulos usam `node:fs`, `node:perf_hooks` e `process`.
- Visto falhar antes: com os três módulos no `include` e sem as correções, `tsc` dava 11 erros; agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio` nem `ensaio-caos` (precisam do `config.json` do dono), nem em macOS; nada tocou no site real.
- Fora da tarefa: `src/deriva.js` (`innerText` em `Element`) e `src/nucleo.js` (linha 208, `waitForLoadState`/`click` com argumento a mais nos tipos) têm 1 erro cada e são os próximos; `warmup.js` tem 6.

## Round 26 — D28: o bot simula por omissão (v2.0.26)

- O dono confirmou a D28 («confirmo a decisão em aberto»): sem `DRY_RUN` escrito, o bot deixa de gravar a sério. Decisão registada no ROADMAP.
- Novo `src/modo.js` (`modoDeGravacao`, módulo puro): só `false` (sem espaços nem maiúsculas) grava; `true` simula; vazio ou qualquer outro valor simula e devolve um aviso. `src/inscrever.js` usa-o (`MODO`/`DRY_RUN`) e o arranque diz «SIMULAÇÃO» ou «GRAVAÇÃO REAL» no registo e no push «Bot iniciado», com o aviso quando o modo é por omissão ou o valor não é reconhecido.
- README (tabela de variáveis, passo do dia D, exemplo contra o mock com `DRY_RUN=false`) e `.env.example` (`DRY_RUN=true`, com o comentário) atualizados.
- Testes novos (8): `test/modo-gravacao.test.js`: a função pura, o clique em «Gravar» com uma página falsa em processos próprios (sem variável, `true`, valor estranho, `false`) e o aviso no arranque. 6 dos 8 vistos falhar antes do código (incluindo «sem DRY_RUN não clica», que antes clicava); 5 mutações apanhadas (vazio a gravar, valor estranho a gravar, sem aviso no registo, push sem aviso, voltar ao `=== 'true'`). Uma mutação passou à primeira (o teste do aviso só procurava o texto); apertei o teste e voltou a ser apanhada.
- 180 testes (172 + 8) a passar em Node 22 (Linux). Não corri nada no site real; nada gravado; não corri em macOS; não corri `npm run check`, `ensaio` nem `ensaio-caos` (precisam do `config.json` do dono).
- Fora da tarefa, notado: (1) o `.env` do dono pode não ter `DRY_RUN`; no dia D é preciso escrevê-lo `false`, senão só simula (o arranque avisa, mas só se alguém ler); o go/no-go de T-60 podia dizer o modo (proposta); (2) a rota `perfis` relê a lista a cada ronda em parcial; (3) por medir no site real: o limite de 2/s nos documentos.

## Round 25 — revisão das rondas 12 a 24 (v2.0.25)

- Pedido do dono: verificar o que o codex fez nas rondas 12 a 24 e corrigir como o Claude achasse melhor. Verificado: `chicla bump-round --verify` e `check-manifest` bem; 153 testes passam; `tsc` sem erros nos 3 módulos que cobre; sem dependências novas além das aprovadas (D23, D24); nada que grave a sério fora de `DRY_RUN=false`.
- **Limite de pedidos (C1.8)**: travava TODOS os pedidos do browser a 2/s; uma página real tem 55 a 68 recursos (contados nas fixtures reais), o que dava cerca de 30 s por página, com o «Gravar» na mesma fila. `src/limitePedidos.js`: só `document`, `xhr` e `fetch` esperam; scripts, estilos, imagens, letras e media passam; um tipo que não se sabe ler fica limitado (D27). Por medir no site real.
- **Primeira leitura da lista (C1.2)**: `reconciliarPrimeiraTentativa` lia a lista e reentrava na UC a CADA ronda (5 leituras em 5 rondas, medido numa experiência). Passa a ler uma vez por UC e por execução (memória no `ciclo`, não no disco). Lista ilegível: avisa e segue em vez de desistir da UC, com no máximo 2 leituras falhadas (D25). Falhar a reentrada na UC deixa de a abandonar: tenta na ronda seguinte. Uma turma inscrita fora das opções continua a travar e a desistir (D26).
- Testes novos (19): `test/limitador-recursos.test.js` (10) e `test/primeira-leitura.test.js` (9). Os que cobrem o comportamento novo (11 dos 19) foram vistos falhar antes do código; os outros 8 já passavam e protegem o que não mudou. 6 mutações apanhadas (sem leitura única, sem teto de falhas, limitar tudo, ilegível a desistir, documento a passar, reentrada falhada a desistir).
- `test/sequencial.test.js`: um teste («marca deteção de abertura…») dependia de a lista ilegível fazer a UC desistir à 1.ª ronda; agora a fixture dá a lista com a UC inscrita. Mudança deliberada, por causa da D25.
- 172 testes (153 + 19) a passar em Node 22 (Linux); o codex corria em Node 26 (macOS). Não corri nada no site real; nada gravado; não corri em macOS. Não corri `npm run check`, `ensaio` nem `ensaio-caos` (precisam do `config.json` do dono, que não vai nesta cópia).
- Notado fora da tarefa: (1) `DRY_RUN` sem a variável GRAVA a sério (D28, por responder); (2) na rota `perfis`, uma UC em parcial relê a lista e reentra na UC a cada ronda (da ronda 9); (3) o zip que o dono enviou trazia `auth.json`, `config.json`, `agendador.log` e `capturas/` (G-3); (4) o limite de 2/s nos documentos também não foi medido no site real.

## Round 24 — C3.1: planeador de horário com preferências (v2.0.24)

- O otimizador aceita dias livres, janelas preferidas e pesos para essas preferências e para a ordem das turmas.
- Minimiza conflitos primeiro; aplica a pontuação de preferências apenas entre combinações com o mesmo número de conflitos.
- Cada escolha explica a ordem da opção e as penalizações ou encaixes horários. `config.example.json` mostra `preferenciasHorario`; o otimizador não altera `config.json`.
- Testes cobrem escolha por janela e prioridade absoluta de conflitos; os tipos e os testes relevantes passaram. Não acessei o site nem submeti formulários.

## Round 23 — C2.5: JSDoc e verificação inicial de tipos (v2.0.23)

- Adicionados TypeScript e `@types/node` como dependências de desenvolvimento, com autorização explícita do dono; o projeto continua em JavaScript e usa JSDoc.
- `npm run typecheck` verifica o parser de horários, otimizador e máquina de estados; `npm run check` passa a incluir esta etapa.
- A verificação do restante de `src/` encontrou erros de tipagem em vários módulos e fica pendente para fatias seguintes. Não os suprimi.
- Suite completa: 153 testes passaram com Chromium local. O check de tipos selecionado passou; não acessei o site real nem submeti formulários.

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-1-12.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now.

## Round 22 — C2.4: fuzz determinístico dos parsers (v2.0.22)

- Novo `test/propriedades-parsers.test.js`: 500 casos para tokens/escapes, 300 eventos JSON malformados e 40 consultas de turma em DOM aninhado, com seed fixa e reprodutível.
- O fuzz revelou dois casos: `interpretarEvento` lançava com campos que não eram texto; `turmasNaLista` usava uma regex de lookbehind dentro de `locator({hasText})`, que não encontrava linhas no Playwright. Ambos os parsers agora normalizam entradas e aplicam a regex no texto lido.
- Os 3 testes de fuzz e contratos de fixtures passaram; a mutação temporária da regex fez o teste falhar. Não acessei o site nem submeti formulários.
- Correção de empacotamento: Chicla exclui agora toda a pasta `outputs/` das entregas, e o Git ignora essa pasta para não voltar a incluir ZIPs locais.

## Round 21 — C2.3: comparação estrutural com fixtures (v2.0.21)

- `npm run deriva` compara o estado e a estrutura das tabelas de turmas com a fixture anonimizada correspondente: cabeçalhos, linhas, células, controlos de inscrição e avisos de vaga.
- A análise da fixture é local e bloqueia pedidos externos; a página atual só é consultada em leitura, sem submeter formulários nem guardar HTML. Divergências são resumidas sem imprimir a página.
- Testes locais em Chromium confirmam tolerância a espaçamento e deteção de coluna acrescentada. Não executei `npm run deriva` contra a conta real.

## Round 20 — C2.2: verificação completa num comando (v2.0.20)

- `npm run check` executa a suite completa (145 testes), os testes end-to-end do mock (33), a consistência da ronda e o manifesto Chicla; depois verifica a sintaxe de todos os ficheiros `.js` e `.mjs` do projeto.
- O runner interrompe na primeira etapa que falhar e indica qual foi. Os testes do próprio runner confirmam a ordem, a interrupção e a exclusão de artefactos da verificação de sintaxe.
- `npm run check` passou; não executei inscrições nem acessei o site real.

## Round 19 — C2.1: replay de fixtures e cenários do mock (v2.0.19)

- Novo `mock/replay.js` serve fixtures HTML/JSON anonimizadas por identificador curto; o modo `MOCK_MODO=replay` só expõe `/replay/<id>` e recusa POSTs, incluindo gravações.
- O mock gerado ganhou cenários para resposta ambígua, atraso de gravação, HTML com espaços, coluna extra, feed vazio, `className` alternativo, pedido duplicado e salto de relógio. `sessao-ao-gravar` já cobria a expiração durante a gravação.
- Novo `test/mock-replay.test.js`: resolução restrita, igualdade com fixtures e integração local que confirma isolamento e bloqueio de gravações. 3 testes passam; não acessei o site real nem executei o bot contra uma conta.

## Round 18 — C1.8: medir latência e limitar o ritmo de pedidos (v2.0.18)

- Novo `src/latencia.js`: regista uma métrica por UC entre a deteção de inscrições abertas e o primeiro POST para `inscrever.do`/`gravar.do`; grava JSON em `debug/latencias/` (fora de entregas).
- Novo `src/limitePedidos.js`: limita todos os pedidos do browser a 2/s por omissão, com valor máximo configurável de 10/s em `INFORESTUDANTE_MAX_PEDIDOS_POR_SEGUNDO`; a rota é instalada antes da primeira navegação.
- `src/inscrever.js`: associa a UC ativa ao pedido, marca a abertura classificada e guarda as métricas no fim. Teste de contrato usa o formulário da fixture real 04.
- `test/latencia.test.js` e `test/sequencial.test.js`: 6 testes novos. A mutação que removeu o intervalo fez o teste de ritmo falhar. `npm test`: 140 testes passam em Node 26 (macOS). Não executei inscrições nem acessei o site real.

## Round 17 — C1.7: heartbeat e alarme de silêncio (v2.0.17)

- Novo `src/heartbeat.js`: envia ping inicial em T-60 e heartbeat a cada 60 segundos para Healthchecks.io; no fim sinaliza sucesso e pausa o check, ou sinaliza falha se a execução terminar sem sucesso. URLs, API key e endpoint nunca são escritos no log.
- `src/agendar.js` e `src/pontosControlo.js`: heartbeat ativo durante verificações e inscrição; os subprocessos de preflight/verificar/deriva passam a assíncronos para manter o timer a correr.
- `.env.example`, `docs/HEARTBEAT.md` e README: campos do `.env` e configuração externa com ntfy. O serviço alerta se o heartbeat deixa de chegar; o setup da conta/canal fica para o dono (G-6).
- `test/heartbeat.test.js` e `test/checkpoints.test.js`: 7 testes novos sobre arranque, periodicidade, falha, pausa e bloqueio. Não enviei pings reais nem configurei conta Healthchecks; não executei `agendar` nem acessei o site.

## Round 16 — C1.6: proteger o host macOS durante a execução (v2.0.16)

- Novo `src/hostGuard.js`: valida macOS, corrente, servidor acessível, pelo menos 250 MB livres e `caffeinate` em qualquer ponto da cadeia de processos; falha fechado se não conseguir medir.
- `src/agendar.js`: confirma o host na inicialização e nos três pontos de controlo; falha fechado se não sincronizar com o relógio HTTP. Enquanto espera, compara relógio de parede com relógio monotónico e interrompe se divergir mais de 5 segundos.
- Novo `docs/pt.inforestudante.bot.agendar.plist`: LaunchAgent com `caffeinate`, `KeepAlive` apenas para saídas com erro e espera de 10 segundos. A documentação explica as verificações e a instalação; não instalei o serviço.
- `test/host.test.js` e `test/agendar.test.js`: 7 testes novos. A mutação que ignorava a condição `caffeinate` fez o teste correspondente falhar. `npm test`: 127 testes passam em Node 26 (macOS); `plutil -lint` passou. Não executei `agendar` nem acessei o site real.

## Round 15 — C1.5: go/no-go automático antes da inscrição (v2.0.15)

- Novo `src/pontosControlo.js`: coordena verificações em série a T-60, T-10 e T-2; corre `preflight --login`, `verificar` e `deriva`, envia push verde/vermelho por ponto e falha fechado se uma verificação ou notificação falhar.
- Novo `src/deriva.js` e `npm run deriva`: compara a classificação visível da UC com a fixture real anonimizada correspondente. A comparação é limitada à classificação de estado e não inspeciona todo o HTML.
- `src/agendar.js`: só inicia `inscrever.js` depois dos três pontos verdes; se T-2 falhar ou acabar depois da hora-alvo, não inicia a inscrição.
- `test/checkpoints.test.js` e `test/deriva.test.js`: 5 testes novos. A mutação que ignorava falhas fez 2 testes falhar. `npm test`: 120 testes passam em Node 26 (macOS). Não corri verificações contra o site real nem gravei.

## Round 14 — C1.4: classificação e resposta a recusas do servidor (v2.0.14)

- `src/inscrever.js`: uma recusa explícita por falta de vaga volta a UC para `pendente` e tenta a próxima opção na mesma ronda. Um redirecionamento para login é classificado como sessão expirada; conflito explícito interrompe a UC. Respostas ambíguas ou 5xx continuam `incerta` e seguem a reconciliação da C1.1.
- `src/maquinaEstados.js`: permite `gravada → pendente` só com sinal explícito de recusa do servidor ou quando a gravação foi parcial; o sinal de autorização não fica guardado.
- `mock/servidor.js`: cenário `sessao-ao-gravar`. `test/perfis.test.js` cobre falta de vaga, sessão expirada e a recusa segura de tentar combinações às cegas em formulários com vários perfis; `test/estados.test.js` cobre a nova transição.
- Os testes novos falharam antes do código; uma mutação que removeu o tratamento de vaga esgotada fez o teste de fallback falhar. `npm test`: 115 testes passam em Node 26 (macOS). Só mock e páginas falsas; não acessei o site real nem gravei. Gate G-4 continua aberto.

## Round 13 — C1.3: evidência antes e depois de cada gravação (v2.0.13)

- Novo `src/evidencia.js`: guarda HTML e screenshot antes/depois de cada envio real de «Gravar», além de um JSON com a fase HTTP, caminho da resposta POST, URL final sem query string e mensagens visíveis. Os ficheiros ficam em `debug/evidencias-gravacao/`, já excluído das entregas.
- `src/inscrever.js`: as rotas de `opcoes` e `perfis` capturam a evidência, com o registo «gravada» persistido antes do primeiro screenshot. A captura só corre fora de DRY_RUN; se a captura anterior falhar, não envia o formulário.
- `test/evidencia.test.js` testa os ficheiros e a ordem antes/clique/depois com página falsa; `test/perfis.test.js` protege as duas integrações. Os testes de evidência falharam antes do código e a remoção temporária da captura posterior fez o teste ficar vermelho.
- `npm test`: 111 testes passam em Node 26 (macOS). Usei somente páginas falsas e o mock; não acessei o site real e nada foi gravado. Gate G-4 continua aberto.

