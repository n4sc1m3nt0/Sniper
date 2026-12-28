# Changelog archive — rounds 202-236

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 236 — fundo e moldura do Sniper em sRGB 25 26 28 (v2.0.236)

- **Pedido do dono:** mudar a cor do fundo do Sniper para sRGB 25 26 28 e a moldura também.
- **O que mudou:** `cli/src/tema-tatico.js`: `TATICO.fundo` e `TATICO.tintaDoSelo` passam de `#141416` a `#191A1C`. A moldura (a margem do separador no Terminal.app) usa `TATICO.fundo` por `corParaOTerminal`, por isso segue sem mais código. `docs/DESIGN-CLI.md` atualizado (a explicação histórica da R185 fica).
- **Testes:** `R236` em `cli/test/fundo-terminal.test.js` (o fundo é `#191A1C`, 25 26 28, e a moldura vê-se 25 26 28 no modelo de gama 1,8), visto a falhar antes da mudança; dois testes passaram a usar `TATICO.fundo` em vez do valor fixo.
- **Corrido:** raiz 597/597, `cli` 815/815, `tsc` limpo.
- **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app. **Gate do dono:** no Mac, medir a margem em sRGB (deve dar `25 26 28`).

## Round 235 — I4b-1: o fluxo do assistente, sem ecrã (v2.0.235)

- **Pedido do dono:** `avança` (a tarefa «Next up», a I4b, partida outra vez: esta ronda é o fluxo e o comando; o ecrã Ink e o «sim» no ecrã ficam para a I4b-2).
- **O que mudou:** `src/assistente.js`: `prepararProposta({ fonte, preferencias, inscritas, ucs, pasta })` lê a plataforma (só leitura, fonte injetável), propõe e escreve **só** `config.proposto.json`; `linhasDoAssistente` faz o texto (turma, horário, vagas, motivos, alternativas, exclusões, sobreposições). Falha fechado: leitura que não ficou completa não propõe nem escreve; proposta recusada, vazia ou grande demais não escreve. `src/assistente-cli.js` e `npm run assistente [-- --ucs código,código]`: login, leitura com o `fonteBrowser`, preferências do `config.json` se for válido (senão só a ordem das turmas), mostra as linhas; nunca toca no `config.json`; recusa com o agendador ativo. O script fica nos **excluídos** da paleta (abre o site real).
- **Achado de uso:** as 10 UCs reais de uma vez dão «demasiadas combinações» (limite de 50 000); a mensagem lista os códigos e pede `--ucs`. Em uso real o ecrã (I4b-2) tem de deixar escolher as UCs.
- **Testes:** 9 novos em `test/assistente.test.js` (fixtures reais em memória, vistos a falhar); quatro mutantes vermelhos (leitura parcial propõe, escreve sempre, ignora `ucs`, sem o aviso «nada foi escrito»).
- **Corrido:** raiz 597/597, `cli` 814/814, `tsc` limpo. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, `npm run assistente` (abre o site real: fica para o dono, gate G-16), nada no Terminal.app.

## Round 234 — I4a: o «sim» da proposta, sem ecrã (v2.0.234)

- **Pedido do dono:** `avança`; sem decisões abertas, a tarefa «Next up» era a I4 (o ecrã do assistente). É grande e só se vê num terminal, por isso partiu-se: esta ronda é a **I4a**, o núcleo da D205; o ecrã (I4b) fica para a seguir.
- **O que mudou:** `src/aplicarProposta.js`: `diffDeConfig(atual, nova)` (UCs adicionadas, retiradas e alteradas, com o antes e o depois em texto) e `aplicarProposta(proposta, { caminho, pastaDeCopias, sim, agora })`. Só escreve com `sim === true`; troca só as `unidadesCurriculares` e guarda o resto do config.json; a versão anterior vai, em texto exato, para `configs/anteriores/<nome>-<data>.json` (a `chicla.policy.json` já cobre o `configs/`, sem lhe tocar); a escrita é atómica e confirmada relendo o ficheiro. Falha fechado, sem escrever: sem «sim», proposta recusada, config atual ilegível, resultado que o `validarConfig` rejeita, nada a mudar, ou cópia com esse nome já existente.
- **Testes:** 7 novos em `test/aplicar-proposta.test.js`, só em ficheiros temporários, vistos a falhar; sete mutantes deram vermelho (qualquer valor como «sim», sem validar, sem cópia, cópia que substitui, perder as outras chaves, ilegível que sobrescreve, sem verificar «nada muda»).
- **Corrido:** raiz 588/588, `cli` 814/814, `tsc` limpo. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app, nada no site real; nenhum `config.json` real foi lido (regra 2).
- **Fica para a I4b:** o ecrã (o «sim», o progresso, o resumo, a confirmação, o diff mostrado e a leitura leve ao abrir) e a ligação do `fonteBrowser` + `montarRetrato` + `propostaDeTurmas` + `aplicarProposta`.

## Round 233 — D250 e D251: alternativas na proposta e a paleta (v2.0.233)

- **Pedido do dono:** `avança` (D250 e D251 aceites com as minhas sugestões).
- **D250:** cada escolha de `propostaDeTurmas` traz `alternativas`: as outras turmas do mesmo tipo que não se sobrepõem às outras escolhas nem às aulas inscritas, por pontuação e depois pela ordem da página; as sem vagas contam (as vagas só informam). A `config` leva-as a seguir à escolhida (`opcoes` e `perfis`). Cada alternativa é avaliada com as outras escolhas fixas: duas alternativas usadas ao mesmo tempo podem sobrepor-se (o `conflitosReserva` trata disso).
- **D251, com correção à sugestão:** o `ler-plataforma` abre o site real (só leitura), por isso entra nos excluídos da paleta, como o `configurar` e o `listar`; pô-lo na paleta, como sugeri, contrariava o critério da D104.
- **Testes:** 5 novos em `test/proposta.test.js` e 1 em `cli/test/paleta.test.js`, vistos a falhar; quatro mutantes deram vermelho (um sobrevivia, a ordenação; acrescentou-se o teste que o apanha).
- **Corrido:** raiz 581/581, `cli` 814/814, `tsc` limpo. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app nem no site real.

## Round 232 — I3: a proposta (v2.0.232)

- **Pedido do dono:** `instala npm chicla e avança`; sem decisões abertas, `avança` foi a tarefa «Next up»: a **I3**.
- **O que mudou:** `src/proposta.js` com `propostaDeTurmas(retrato, { preferencias, inscritas, ucs })`: puro, liga o retrato (I2b) ao otimizador (C3.1) e às preferências, e devolve uma turma por tipo de aula de cada UC com os motivos (ordem, janelas, dias livres), o horário e as vagas (só informação: nunca decidem). Uma combinação com sobreposições (entre as escolhidas ou com as aulas já inscritas) é **recusada**: sem `config`, com as sobreposições listadas (recontadas par a par, não só pela contagem do otimizador). Mais de 50 000 combinações não se tentam (`demasiado-grande`; restringe-se com `ucs`; as 10 UCs reais de uma vez dão isto). UC sem página, sem turmas, sem horário ou com um tipo que não cabe em `perfis` (T/TP junto de outro tipo) fica de fora com o motivo. O `config` sai no formato de hoje (`opcoes` num tipo, `perfis` em vários).
- **`src/retrato.js`:** cada turma leva agora `eventos` (início, fim e título da aula; sem docentes), para o planeador.
- **Testes:** 11 novos em `test/proposta.test.js` e 1 em `test/retrato.test.js`, vistos a falhar antes do código; seis mutantes deram vermelho (sem recusa, sem limite, sem inscritas, sem preferências, sem filtro de tipo, vagas a decidir). Um caso contra as fixtures reais, com a conta de sobreposições feita à parte.
- **Corrido:** raiz 577/577, `tsc --noEmit` limpo, `cli` 812/813. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app, nada contra o site real (regra 1).
- **Achado fora da tarefa (não corrigido):** `cli/test/paleta.test.js` (D104) falha: o script `ler-plataforma` (R231) não está classificado na paleta da CLI nem nos excluídos.

## Round 231 — I2c-2: a fonte de leitura com o browser (v2.0.231)

- **Pedido do dono:** `ok avança` (D249 aceite: a I2c parte-se em I2c-1 feita e I2c-2, a fonte com o browser) e a tarefa seguinte, a I2c-2.
- **O que mudou:** `src/fonteBrowser.js` com `fonteBrowser(page, opcoes)`, a fonte de leitura com o Playwright para o `lerPlataforma`. SÓ LEITURA: a página da lista, a de cada UC e o feed de horários. Por cada UC: volta à lista (`garantirNaListaDeInscricoes`), entra pelo nome (`entrarNaPaginaDaUC`), vê o estado da página (`classificarEstadoPagina`), lê o HTML, pede o feed (`obterFeedBruto`) e espera 2 s (como o `configurar`). Os ajudantes são injetáveis, como no `lerContaReal`, para a lógica se testar sem Chromium. Os erros levam um `motivo` e nunca o texto da página.
- **`npm run ler-plataforma`:** `src/ler-plataforma-cli.js`, camada fina como o `configurar-cli.js`: recusa com o agendador ativo, faz login, vai à lista, lê tudo e **mostra** o retrato no terminal (UCs, datas, turmas com vagas, estado e horário, avisos). Não escreve ficheiros (a pasta `retratos/` depende da D210), não grava nada no site, não toca no `config.json`.
- **Mudança no `lerPlataforma` (I2c-1):** passa a parar também com `multiplos_separadores` e `servico_indisponivel` (os códigos do `classificarEstadoPagina`), além de `sessao_expirada`; insistir com outra aba aberta ou com o site em baixo só pioraria. O motivo do resultado é o do erro.
- **Gate nova G-15 (do dono):** no Mac, com o agendador parado, correr `npm run ler-plataforma` uma vez e conferir se bate com o site. Era para ser a G-13, mas essa já existe (o repositório no GitHub); corrigi o que tinha escrito na R230.
- **Código:** `src/fonteBrowser.js` e `src/ler-plataforma-cli.js` (novos), `src/lerPlataforma.js`, `package.json` (o script). **Testes:** `test/fonte-browser.test.js` (12, vistos a falhar antes do código) e mais um em `test/ler-plataforma.test.js`; nove mutantes, todos vermelhos (sem voltar à lista, sem ver o estado, feed antes do estado, sem pausa, página que não abre sem falha, sem `multiplos_separadores` no conjunto de paragem, a fonte a tocar noutra coisa da página, a CLI sem a recusa do agendador, a CLI a escrever ficheiros).
- **Corrido:** ver o fecho da ronda na resposta; **não corrido:** a ligação aos ajudantes reais com um browser (não há Chromium neste ambiente: só se vê no Mac, G-15), o `npm run check` inteiro, nada no site nem no Terminal.app. O `npm run ler-plataforma` nunca foi corrido.

## Round 230 — I2c-1: a leitura única da plataforma, com a fonte injetável (v2.0.230)

- **Pedido do dono:** `avança` (aceita a sugestão da D248, que acabei por retirar, ver abaixo) e, sem mais decisões a bloquear, a tarefa seguinte, a I2c.
- **Correção minha (D248 retirada):** a D248 (aproximar o mock gerado do HTML real) assentava numa premissa por verificar: o mock já tem o modo `replay` (`MOCK_MODO=replay`, `mock/replay.js`), que serve a lista, as páginas e os feeds **reais** anonimizados, só de leitura. Para o teste de ponta a ponta da leitura isso chega; o mock gerado fica como está (o que ele simula são cenários de gravação, que a leitura não usa). Não se mexeu no mock.
- **O que mudou:** `src/lerPlataforma.js` com `lerPlataforma({ fonte, agendadorAtivo, agora })`: lê a lista uma vez e depois cada UC, uma de cada vez, pela ordem da lista, e devolve `{ estado, motivo, lidoEm, retrato }` (`completo`, `parcial`, `recusado` ou `falhou`). A fonte tem só duas operações, `lista()` e `pagina(uc)`; nenhuma grava. `src/fonteReplay.js` é a fonte que lê do mock em modo replay por HTTP.
- **Regras (regra 5, D206):** com o agendador ativo recusa e não pede nada à fonte (usa o `lock` real por omissão, só de leitura); à primeira sessão expirada (`erro.motivo === 'sessao_expirada'`, o código que o `nucleo.js` já usa) para sem pedir as UCs seguintes; uma UC que falha por outra razão fica com o aviso `leitura-falhou` e as outras lêem-se; a mensagem do erro da fonte nunca vai para o resultado (pode trazer URLs com `args`); lista ilegível ou em falta: `falhou` sem pedir nenhuma UC.
- **Código:** `src/lerPlataforma.js` e `src/fonteReplay.js` (novos). **Testes:** `test/ler-plataforma.test.js` (9, vistos a falhar antes do código; um deles sobe o mock em modo replay e compara o retrato com o das fixtures); seis mutantes, todos vermelhos (ignorar o agendador, não parar na sessão expirada, tratá-la como falha normal, ler em paralelo, copiar a mensagem do erro, seguir com a lista ilegível).
- **Corrido:** ver o fecho da ronda na resposta; **não corrido:** o `npm run check` inteiro, nada com o browser (não há Chromium neste ambiente, os testes do mock que o usam saltam aqui), nada no site nem no Terminal.app. A fonte com o browser é a I2c-2 e ainda não existe.

## Round 229 — I2b: o modelo único da plataforma, sem browser (v2.0.229)

- **Pedido do dono:** `ok` (D247 aceite: a I2 parte-se em I2a, I2b e I2c) e, sem decisões a bloquear, a I2b.
- **O que mudou:** módulo novo `src/retrato.js` com `montarRetrato({ listaHtml, paginas })`: a lista (UCs e datas), a página de cada UC (turmas, vagas, estado) e o feed de horários dessa página, juntos num só objeto (`ucs`, `datas`, `avisos`). Reutiliza `datasLista.js`, `turmasDaPagina.js` e `horarios.js` (`interpretarEvento`, `resumoSlots`). Puro: sem browser nem ficheiros. O modelo não leva docentes, nomes de alunos nem os `args` das ligações.
- **Regra de junção:** um evento do feed só entra numa turma que a tabela da própria página liste, com o mesmo id **e** o mesmo código de turma, e só se o código da UC na descrição for o da página (os eventos `classeHorario2` das outras UCs nunca entram). O que não casa fica contado num aviso (`evento-sem-turma`, ou `feed-sem-turma` quando a página não tem turmas) e não entra. Datas ilegíveis num evento: sem horário e contado.
- **Achado nas fixtures reais:** os feeds das UCs 09 e 10 trazem as mesmas 4 turmas, os mesmos ids (253168 a 253171) e os mesmos horários da 08 (Estatística) com outro nome (`ESTAT/TP1` passa a `PPPT/TP1`), e as páginas 09 e 10 não têm turmas. Quem confiasse nesses feeds inventava horários; por isso o modelo deixa os dois sem turmas e com o aviso (n = 92 eventos cada). Não se verificou porque o site faz isto; só se viu que acontece.
- **Achado no mock:** o mock não tem a coluna «Vagas», nem a caixa `visibilidade`, nem as colunas de datas na lista (o site real tem as três), por isso o parser da I2a não lê as páginas do mock; a I2b foi testada só com as fixtures reais (regra 3). A aproximação do mock ao HTML real é a D248, por confirmar.
- **Código:** `src/retrato.js` (novo). **Testes:** `test/retrato.test.js` (14, vistos a falhar antes do código); seis mutantes, todos vermelhos (sem o filtro do código da UC, `feed-sem-turma` sempre `evento-sem-turma`, sem a guarda das datas, ligar só pelo código, ligar só pelo id, eventos soltos sem aviso). Dois deles (ligar só pelo código e só pelo id) sobreviveram à primeira versão dos testes e levaram a dois testes novos.
- **Corrido:** ver o fecho da ronda na resposta; **não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no site nem no Terminal.app. O modelo ainda não está ligado a nada (a I2c liga-o ao browser).

## Round 228 — I2a: a tabela de turmas de uma página de UC, sem browser (v2.0.228)

- **Pedido do dono:** `ok` às D205 e D206 (aceites) e, sem decisões a bloquear, a tarefa seguinte, a I2 (a leitura única). A I2 inteira não cabe numa ronda pequena, por isso foi partida em **I2a** (o parser da tabela de turmas, feita), **I2b** (juntar a lista, as páginas das UCs e os horários num modelo único) e **I2c** (ligar ao browser); a partição é a D247, por confirmar.
- **O que mudou:** módulo novo `src/turmasDaPagina.js` com `lerTurmasDaPagina(html)`: por turma, o código, o id do site, o número de aulas, as vagas e o estado (`escolhida`, `livre`, `sem-vagas`, `sem-coluna`). Puro, sem browser nem ficheiros. Lê todas as tabelas da página com as colunas «Turma» e «Vagas» (a 04 tem duas); não lê docentes. Falha fechado: vagas ilegíveis vão a `null` com aviso, uma linha que não bate com o cabeçalho não entra, uma página sem tabela dá o aviso `sem-tabela`. `escolhida` quer dizer «caixa marcada» (inscrita ou selecionada; não se distingue). `src/datasLista.js` passa a exportar `textoDe` (sem mais mudanças).
- **O que se viu nas fixtures reais:** 01 a 05 têm a coluna «Inscrever» (01: 5 turmas, 4 sem vagas, uma escolhida; 03 e 04: 10 turmas cada); 06, 07 e 08 têm vagas mas não a coluna (5, 9 e 4 turmas); 09 e 10 não têm tabela.
- **Código:** `src/turmasDaPagina.js` (novo), `src/datasLista.js` (uma linha). **Testes:** `test/turmas-da-pagina.test.js` (10, vistos a falhar antes do código); quatro mutantes, todos deram vermelho (sem a marca `checked`, sem a guarda de células, `sem-coluna` nunca, vagas ilegíveis sem aviso).
- **Corrido:** ver o fecho da ronda na resposta; **não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no site nem no Terminal.app. O parser ainda não está ligado a nada.

## Round 227 — I1: as datas de início e fim da lista, sem browser (v2.0.227)

- **Pedido do dono:** «instala npm chicla e avança»; propus mais painéis para o estado e, ao abrir o ecrã, vi que a D243 tinha a premissa falsa (ALVOS, HORA H e PRONTIDÃO já existem); o dono pediu para saltar a tarefa e passar à frente, e voltar aos painéis quando o iA estiver feito. Não se construiu nenhum painel.
- **O que mudou:** a fatia I1 do iA (C3.10, D207): módulo novo `src/datasLista.js` com `lerDatasDaLista(html)` (as UCs da lista com as datas de início e fim como `{ dia: 'AAAA-MM-DD', hora: 'HH:MM' }`, hora do portal, sem fusos) e `analisarDatas(ucs)` (as mesmas datas para todas, ou um grupo por par). Puro: não abre browser nem lê ficheiros. Falha fechado: data impossível ou noutro formato vira `null` com um aviso (código da UC e motivo, nunca o valor); célula vazia é «ainda sem data», sem aviso; fim antes do início é um aviso.
- **O que se viu na fixture real** (lista do 1.º semestre): as 5 UCs do 1.º semestre têm o mesmo par (16-09-2026 14:00 a 30-11-2026 10:00) e as 5 do 2.º vêm com as células vazias. O par único chega para o que se viu, mas a **D207 fica aberta** até haver a lista real do 2.º semestre com datas (regra 3: só se decide com fixture real).
- **Código:** `src/datasLista.js` (novo). **Testes:** `test/datas-lista.test.js` (10, vistos a falhar antes do código); três mutantes, todos deram vermelho (sem validar o calendário, vazio a dar aviso, «iguais» com zero grupos).
- **Corrido:** ver o fecho da ronda na resposta; **não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no site nem no Terminal.app. O parser ainda não está ligado a nada (a I2 liga-o).

## Round 226 — U10: a CONSOLA no ecrã de estado (v2.0.226)

- **Pedido do dono:** uma consola com os outputs em bruto do sniper em tempo real, no ecrã de estado, «para dar segurança e tranquilidade de ver o programa a correr», sem pausa («é um último recurso»). Respondeu às D239 a D241 com: no estado (não num ecrã novo), sem pausa, o resto bem. O estado vai ficar «cheio de informação, estilo centro de controlo»: mais painéis virão.
- **O que mudou:** módulo novo `cli/src/consola.js` (`lerConsola`: as últimas 200 linhas do `agendador.log`, sem escapes nem controlos, sem filtrar por corrida; `PainelConsola`). No estado, a 100×30 ou mais a CONSOLA fica por baixo do REGISTO (que passa a ter 2 a 6 linhas); a 80×24 ocupa o lugar do REGISTO; com `--demo` fica tudo como estava. Lê a cada 250 ms, só enquanto o estado está à vista (nem na ajuda nem noutros ecrãs); não há tecla de pausa (o `p`, o Espaço e o `l` não fazem nada). `entrada.js` liga-a ao `--registo` pedido.
- **Código:** `cli/src/consola.js` (novo), `cli/src/ecra-tatico.js`, `cli/src/entrada.js`. **Testes:** `cli/test/u10-consola.test.js` (9, vistos a falhar antes do código); quatro mutantes: três deram vermelho (ler fora do estado, sem limpeza dos escapes, mostrar o início em vez do fim); o quarto (o REGISTO a crescer) é equivalente, porque as linhas já preenchem o espaço.
- **Regras:** o log não foi lido por mim (regra 2); os testes usam logs inventados numa pasta temporária.
- **Corrido:** `cli` 813/813, raiz 508/508, `tsc --noEmit` limpo; vi o ecrã a 100×30 e a 80×24 num render de teste. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app (sobretudo: a leitura de 250 ms com o agendador a escrever a sério).
- **Aberta:** nenhuma. Próxima: sem tarefa marcada; a **U11** (navegação) precisa de casos concretos do dono, e há mais painéis para o estado.

## Round 225 — U9: o REGISTO só mostra a corrida em curso (v2.0.225)

- **Pedido do dono:** `avança` (D238 aceite; tarefa **U9**): o registo não devia mostrar logs de corridas passadas.
- **O que mudou:** `cli/src/dados-tatico-real.js`: com o agendador a correr, o REGISTO mostra as linhas desde a última «Lock do agendador adquirido. PID n.» com o PID do `agendador.estado.json`. Se essa linha já não está na cauda lida (corrida longa), mostra o que lá está. Agendador parado, terminado, com o processo morto, ou sem `agendador.estado.json` legível: uma só linha «sem corrida em curso». O ficheiro `agendador.log` não é lido a mais nem apagado.
- **Testes:** `cli/test/u9-registo-da-corrida.test.js` (7, vistos a falhar antes do código); três mutantes (sem o «sem corrida» nos estados parados, sem cortar na corrida em curso, a aceitar qualquer PID) deram vermelho.
- **Nota:** o estado antigo, sem agendador, mostrava as últimas linhas do log para ajudar a diagnosticar; agora não (D238). Quem quiser ver o log inteiro abre `agendador.log` à mão.
- **Corrido:** `cli` 804/804, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app.
- **Aberta:** nenhuma. Próxima: sem tarefa marcada; a **U10** (navegação) precisa de casos concretos do dono.

## Round 224 — U8: o onboarding avança passo a passo (v2.0.224)

- **Pedido do dono:** `avança` (D237 e D238 aceites; a tarefa é a **U8**). O onboarding saltava das credenciais para o estado.
- **O que mudou:** no primeiro arranque (com boas-vindas) o Enter do arranque leva ao primeiro passo por fazer: sem credenciais completas fica no arranque e diz «Faz primeiro as credenciais: carrega em c.»; com elas, e sem proposta ou com grupos por escolher, abre as turmas (onde o Enter corre o `configurar`, U7c); com tudo feito abre o ensaio, e o Esc do ensaio acaba no estado. O Esc das turmas volta ao arranque (que relê a proposta). O arranque mostra a barra «PASSO n DE 4»; o trilho diz «ARRANQUE › TURMAS» ou «ARRANQUE › ENSAIO». Só com `--arranque` (sem boas-vindas) tudo fica como estava. O `t` e o `e` do estado já não herdam o trilho do arranque.
- **Código:** `cli/src/ecra-tatico.js`, `cli/src/ecra-tatico-arranque.js`, `cli/src/trilho.js`. **Testes:** `cli/test/u8-onboarding.test.js` (7, vistos a falhar antes do código); o teste antigo de `ecra-tatico-arranque.test.js` que fixava o salto das credenciais para o estado foi reescrito; quatro mutantes (sem a verificação das credenciais, sem o trilho do arranque, Esc das turmas direto ao estado, trilho que fica ao abrir pelo `t`) deram vermelho.
- **Fica por fazer (não está na U8):** o passo «Automação» (macOS) não entra no fluxo; o texto «Passo n de 4» só está no arranque, não nas turmas e no ensaio; a D238 (registo, U9) é a próxima.
- **Corrido:** `cli` 797/797, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app.
- **Aberta:** nenhuma. Próxima: **U9** (D238 aceite: o REGISTO só mostra as linhas desde o arranque do agendador em curso).

## Round 223 — o roadmap ganha U8, U9 e U10 (só docs, v2.0.223)

- **Pedido do dono:** a CLI tem o onboarding avariado (das credenciais salta para o estado), o REGISTO mostra logs que ele não sabe de onde vêm, e a navegação continua pouco natural. Pediu: corrigir o onboarding, o registo não mostrar corridas passadas, a navegação melhora-se depois, e pôr tudo no roadmap.
- **O que mudou:** só `ROADMAP.md` e o estado: **U8** onboarding, **U9** registo sem corridas passadas, **U10** navegação (depois, com casos concretos). Nenhum código tocado. O que o dono disse responde à D236: a próxima tarefa é a U8.
- **Achados (lidos no código, não reproduzidos no terminal):** depois das credenciais o `aoTerminarCredenciais` volta ao arranque e o `continuar` do arranque abre o estado; o REGISTO são as últimas 40 linhas de `agendador.log`. `agendador.log` não foi lido (regra 2).
- **Corrido:** `chicla bump-round --verify` e `check-manifest`. Testes não corridos: não há código novo.
- **Aberta:** **D237** (U8) e **D238** (U9), com sugestões no ficheiro de estado.

## Round 222 — U7c: o Enter das turmas abre o `configurar` (v2.0.222)

- **Pedido do dono:** `instala npm chicla e avança`. Sem decisões abertas, `avança` é a tarefa «Next up» (CLAUDE.md, 1b): a **U7c**.
- **O que mudou:** no ecrã das turmas, sem proposta ou com ela ilegível, o Enter abre o aviso do `configurar` (rodapé «Enter corre o configurar» e uma linha a dizer que só lê e só escreve `config.proposto.json`). Com proposta legível, sem grupos por preencher, sem lançador (`--demo`) ou perto da hora H, o Enter não faz nada de novo. O Esc do `configurar` (a correr, pára o processo) volta às turmas, que leem a proposta de novo. Ecrã novo «Configurar» no quadro (título «Sniper - Configurar», trilho ESTADO › TURMAS › CONFIGURAR, rato desligado, `q` escreve no campo). `entrada.js` liga o lançador real. A U7 fica toda feita.
- **Código:** `cli/src/ecra-tatico-turmas.js`, `cli/src/ecra-tatico.js`, `cli/src/entrada.js`, `cli/src/mapa-ecras.js`, `cli/src/trilho.js`, `docs/DESIGN-CLI.md` (uma linha no quadro). **Testes:** `cli/test/u7c-configurar-nas-turmas.test.js` (9, vistos a falhar antes do código) e `u2b-titulo-da-janela.test.js` com o nome novo; três mutantes (abrir com proposta legível, ignorar a hora H, não reler a proposta) deram vermelho, e o segundo só depois de eu trocar um teste vazio por um direto ao fluxo.
- **Regras:** só lançadores falsos nos testes (regras 1 e 2); nada lê `config.json`, `.env` nem logs.
- **Corrido:** `cli` 790/790, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro de uma vez, o mock end-to-end, nada no Terminal.app; nenhuma execução do `configurar` a sério.
- **Aberta:** **D236** (o que vem depois da U7).

## Round 221 — U7b: o ecrã do `configurar` (v2.0.221)

- **Pedido do dono:** `instala npm chicla e avança`. Sem decisões abertas (D233 a D235 aceites na R220), `avança` é a tarefa «Next up» (CLAUDE.md, 1b): a **U7b**.
- **O que mudou:** módulo novo `cli/src/ecra-tatico-configurar.js`. `EcraConfigurarTatico` só desenha as três fases (aviso com «sim» escrito, a correr com o registo, fim) e o bloqueio; no fim mostra a proposta escrita (UCs, caminho, avisos, «O config.json não foi alterado»), a recusa «agendador ativo» (nada tocado), a falha com as últimas linhas, e não inventa proposta se a linha dela não veio. `FluxoConfigurarTatico` trata do «sim», lança o processo uma só vez e só depois do «sim», o Esc pára-o (uma vez) e desmontar a correr também; um lançador que rebenta mostra «Não foi possível arrancar» sem a mensagem. Ainda sem tecla que o abra (U7c).
- **Código:** `cli/src/ecra-tatico-configurar.js` (novo, ~140 linhas; reutiliza `Tecla`, `linha`, `titulo` do ecrã do ensaio e `resumoDoConfigurar`). **Testes:** `cli/test/ecra-tatico-configurar.test.js` (14, vistos a falhar antes de o módulo existir); quatro mutantes (lançar sem «sim», recusa tratada como erro, bloqueio ignorado, Esc sem cancelar) deram todos vermelho.
- **Regras:** só lançadores falsos nos testes (regras 1 e 2); nada lê `config.json`, `.env` nem logs.
- **Corrido:** `cli` 781/781, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro de uma vez, o mock end-to-end, nada no Terminal.app; nenhuma execução do `configurar` a sério.
- **Aberta:** nenhuma. Próxima: **U7c** (o Enter das turmas, sem proposta ou com ela ilegível, abre o aviso).

## Round 220 — U7a: o lançador do `configurar` (v2.0.220)

- **Pedido do dono:** `instala npm chicla e avança`. Sem resposta expressa às D233 a D235 (abertas na R219), o `avança` aceitou as sugestões (CLAUDE.md, 1b): a U7 parte-se em U7a lançador, U7b ecrã e U7c ligação às teclas; o `configurar` abre-se no ecrã das turmas; as regras de segurança são as do ensaio.
- **O que mudou:** módulo novo `cli/src/configurar.js`. `lancarConfigurar` arranca `src/configurar-cli.js` como processo filho com o mecanismo do ensaio (`lancarEnsaio`): linhas sem escapes nem controlos, cancelar com SIGTERM e depois SIGKILL, ninguém é avisado depois de cancelar. `resumoDoConfigurar` lê as linhas no fim: UCs da proposta, caminho, avisos, recusa «agendador ativo» (distinta de outro erro). Ainda não há ecrã nem tecla.
- **Código:** `cli/src/configurar.js` (novo, ~45 linhas). **Testes:** `cli/test/configurar.test.js` (9, vistos a falhar antes; dois de contrato com o `configurar-cli.js` e o `package.json`); quatro mutantes deram vermelho.
- **Regras:** o lançador não lê `config.json`, `.env` nem logs (regra 2) e não corre o `configurar` a sério em teste (regra 1); só processos falsos.
- **Notado fora da tarefa:** a linha «Current version» do ficheiro de estado estava em v2.0.215; corrigida.
- **Corrido:** `cli` 767/767, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro de uma vez, o mock end-to-end, nada no Terminal.app.
- **Aberta:** nenhuma. Próxima: **U7b** (o ecrã).

## Round 219 — correção: nada fica no terminal depois de sair (v2.0.219)

- **Pedido do dono:** «gostava que não ficassem mensagens no terminal depois de sair do sniper» (colou o que ficava: o resumo «Confirmadas… Próxima ação… Registo»). Antes disso, na R218, tinha respondido à D232 com `avança para a u7` e `deixa as gates abertas na mesma` (G-11 e G-12 ficam abertas); a pergunta sobre a U7 voltou como D233 a D235, ainda sem resposta; o dono disse «Espera» para corrigir isto primeiro.
- **O que mudou:** ao sair da interface (q, Ctrl+C ou sinal) a CLI já não escreve o resumo a cor no ecrã normal (R211, U6c): só repõe o terminal (rato, cor do separador, título da janela) e acaba. Fora de um terminal interativo (redirecionado para um ficheiro ou para outro programa) continua a escrever o resumo em texto simples, porque aí é a única saída. `resumoComCor` e `proximaAcao` ficam no código (nada apagado).
- **Código:** `cli/src/entrada.js` (uma linha e o comentário do cabeçalho).
- **Testes:** o da R211 sobre o resumo a cor passou a dizer o contrário (visto a falhar antes da mudança) e o do Ctrl+C no tático (`entrada-tatico-por-omissao.test.js`) passou a verificar que depois de sair do ecrã alternativo não se escreve nada; um mutante (o resumo de volta) deu vermelho nos dois. Os outros testes do resumo (próxima ação, cores, texto simples) não mudaram.
- **A notar (regra 4):** o resumo era também onde se via a «incerta» depois de sair. Agora só se vê dentro da interface (estado, detalhes) ou no `npm run estado`; se quiseres, uma fatia pequena pode voltar a avisar numa só linha quando há uma incerta ou uma falha (decisão tua, não feita).
- **As linhas `npm notice run …` não são do Sniper:** vêm do `npm run`. Para não aparecerem, corre `npm run -s cli` (ou `node cli/src/principal.js`).
- **Corrido:** `cli` 758/758, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro de uma vez, nada no Terminal.app.
- **Aberta:** **D233, D234 e D235** (a U7 partida em U7a, U7b e U7c; onde se abre o `configurar`; as regras de segurança).

## Round 218 — U6j: boas-vindas e arranque em duas colunas (v2.0.218)

- **Pedido do dono:** `podes avançar` (sem decisões abertas: a tarefa de «Next up», a **U6j**; a D231 tinha sido aceite na R216). **Com esta ronda a U6 fica toda feita** (U6a a U6j, R209 a R218).
- **D194 (U6j, D229, D231):** a 100×30 ou mais as boas-vindas e o arranque passam a duas colunas, com o painel fixo de 28 à direita. **Boas-vindas:** a barra e os passos (com as descrições) à esquerda; o painel **NOTA** à direita com «Nenhum destes passos grava inscrições. Podes saltar e voltar com --arranque.» (por baixo da lista no estreito, como estava). **Arranque:** as credenciais («preenchido» ou «em falta», nunca valores, D106) à esquerda; o painel **ONDE FICA** à direita com onde ficam no `.env` (e «ainda não existe» quando é o caso) e, se faltar algo, o que fazer (`c` com o fluxo, ou copiar o `.env.example`). Abaixo de 100×30 uma coluna, como estava.
- **Código:** `cli/src/ecra-tatico-arranque.js` (um ficheiro; `DIREITA`, `MIN_COLUNAS` e `MIN_LINHAS` de `pecas-taticas.js`; `BarraDePassos`, `Rodape`, `branco`, `secao` e `linha` continuam exportados como estavam). Só desenho.
- **Testes:** 7 novos em `cli/test/u6j-boas-vindas-arranque-largo.test.js` (4 vistos a falhar antes; os outros guardam o estreito, a altura e a largura, e os cinco passos com a automação); quatro mutantes (sempre largo, nota perdida no estreito, painel sem o «copiar», nunca mandar copiar) deram vermelho. **Testes antigos mudados (só onde se lê):** três em `ecra-tatico-arranque.test.js` passaram a ler a coluna da esquerda e o painel com os espaços colapsados (`lido`), porque as frases quebram linha dentro das colunas; as regras que verificam não mudaram.
- **Corrido:** `cli` 758/758, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro de uma vez, nada no Terminal.app (G-11 e G-12 a repetir no Mac).
- **Aberta:** **D232** (o que fazer a seguir à U6).

## Round 217 — U6i: paleta em duas colunas (v2.0.217)

- **Pedido do dono:** `ok avança` (sem decisões abertas: a tarefa de «Next up», a **U6i**; a D231 tinha sido aceite na R216).
- **D194 (U6i, D229, D231):** a 100×30 ou mais a paleta passa a duas colunas. À esquerda a pesquisa e a lista, agora só com os comandos (a descrição já não é cortada na linha); à direita o painel **SELECIONADO n/N** (fixo, 28) com o comando escolhido e a descrição inteira a quebrar linha, e a nota de que o Enter mostra o comando e quem o corre és tu. Sem resultados fica uma coluna só (sem painel); abaixo de 100×30 uma coluna, com a descrição em cada linha, como estava. A paleta continua a nunca correr nada (D103).
- **Código:** `cli/src/ecra-tatico-paleta.js` (um ficheiro; `DIREITA`, `MIN_COLUNAS` e `MIN_LINHAS` de `pecas-taticas.js`). Só desenho.
- **Testes:** 6 novos em `cli/test/u6i-paleta-largo.test.js` (3 vistos a falhar antes; os outros guardam o estreito, a altura e a largura, e o caso sem resultados); três mutantes (sempre larga, painel sem resultados, painel preso ao primeiro comando) deram vermelho. Um teste antigo mudou: `u6a-fundo-da-linha.test.js` (a lista da paleta a 100×30 tem 68 colunas, como as turmas, as configurações e os detalhes).
- **Corrido:** `cli` 751/751, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro de uma vez, nada no Terminal.app (G-11 e G-12 a repetir no Mac).
- **Aberta:** nenhuma. A próxima tarefa é a **U6j** (boas-vindas e arranque), a última fatia da U6.

## Round 216 — U6h: ajuda e detalhes em duas colunas (v2.0.216)

- **Pedido do dono:** `ok` (D231 aceite com a sugestão: U6h ajuda e detalhes, U6i paleta, U6j boas-vindas e arranque).
- **D194 (U6h, D229, D231):** a 100×30 ou mais a ajuda e os detalhes passam a duas colunas, com o painel fixo de 28 à direita. **Ajuda:** o painel da direita é **TECLAS** (as mesmas teclas vivas e a mesma ordem do rodapé, mais «Esc fecha a ajuda»); à esquerda ficam AJUDA, ALVOS e HORA H E PRONTIDÃO, e o texto comprido (por exemplo «confirma à mão no InforEstudante») quebra linha em vez de ser cortado. **Detalhes:** o painel da direita é **ALVO n/N**, com o símbolo, o nome, o estado e o detalhe inteiro a quebrar linha (antes só cabiam duas linhas por baixo da lista); a lista de alvos ganha as linhas que o bloco tinha por baixo. Sem alvo escolhido (sem alvos) fica uma coluna só. Abaixo de 100×30 uma só coluna, como estava.
- **Código:** `cli/src/ecra-tatico-ajuda.js` e `cli/src/ecra-tatico-detalhes.js` (dois ficheiros; `DIREITA`, `MIN_COLUNAS` e `MIN_LINHAS` de `pecas-taticas.js`). Só desenho: não lê nem lança nada (regra 2).
- **Testes:** 8 novos em `cli/test/ecra-tatico-ajuda-detalhes-largo.test.js` (2 vistos a falhar antes do código: as teclas e o alvo na coluna da direita; os outros guardam o texto que quebra linha, o estreito, a altura e a largura, os detalhes sem alvos e a incerta sempre à vista com a lista cortada); quatro mutantes (ajuda sempre larga, detalhes sempre largos, sem a proteção da incerta, detalhes sem painel) deram vermelho. **Testes antigos mudados (só onde se lê):** `ecra-tatico-ajuda.test.js` (três testes leem a coluna de que falam, porque a 100×30 as duas colunas já não são texto contínuo; as regras que verificam não mudaram) e `u6a-fundo-da-linha.test.js` (a lista dos detalhes a 100×30 tem 68 colunas, como as turmas e as configurações).
- **Corrido:** `cli` 745/745, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** o `npm run check` inteiro de uma vez, nada no Terminal.app (G-11 e G-12 a repetir no Mac).
- **Aberta:** nenhuma. A próxima tarefa é a **U6i** (paleta), depois a **U6j** (boas-vindas e arranque).

## Round 215 — U6g: ensaio e automação em duas colunas (v2.0.215)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa de «Next up», a **U6g**; a D230 tinha sido aceite na R214).
- **D194 (U6g, D229, D230):** a 100×30 ou mais o ensaio e a automação passam a duas colunas, com um painel de texto fixo de 28 à direita. **Ensaio:** no aviso o painel **DEPOIS DO «SIM»** diz o que o ensaio faz (abre o browser e entra, marca e restaura as checkboxes, nunca clica em Gravar, o Esc cancela e fecha o browser); no resumo, só quando há totais, o painel **LEGENDA** explica `✓ ensaiada`, `○ já inscrita` e `✗ falhou`. **Automação:** no plano o painel **JÁ NO COMPUTADOR** mostra os três sinais do estado (agente instalado, agente carregado, despertar agendado), um por linha, e só fala do `remover` quando há algo instalado; a linha «Já no computador:» passa para o painel no largo e fica onde estava no estreito. A correr, no fim, nos erros e no bloqueio o ecrã fica numa coluna (o registo e as frases de erro precisam da largura). Abaixo de 100×30 uma só coluna, como estava.
- **Código:** `cli/src/ecra-tatico-ensaio.js` e `cli/src/ecra-tatico-automacao.js` (dois ficheiros; `DIREITA` e `Titulo` de `pecas-taticas.js`). O painel só lê o que o ecrã já recebe; não lança, não lê e não instala nada (regra 2); o que se escreve («sim», «remover») não vai para o painel.
- **Testes:** 11 novos em `cli/test/u6g-paineis-ensaio-automacao.test.js` (6 vistos a falhar antes do código; os outros guardam o pedido à esquerda, o estreito, as fases sem painel, a altura e a largura); seis mutantes (painel também a correr, resumo sem verificar totais, painel abaixo de 100×30, painel da automação em todas as fases, linha duplicada no largo, `remover` sempre prometido) deram vermelho. Nenhum teste antigo mudou. Um teste meu ficava pendurado quando falhava (não desmontava o relógio da ação); passou a desmontar num `finally`.
- **Corrido:** `cli` 737/737 (em duas fatias, por causa dos 300 s do sandbox), `tsc --noEmit` limpo. **Não corrido:** a raiz (sem mudanças no núcleo), o `npm run check` inteiro de uma vez, nada no Terminal.app.
- **Aberta:** **D231** (as fatias que faltam: ajuda e detalhes, paleta, boas-vindas e arranque).

## Round 214 — U6f: configurações e credenciais em duas colunas (v2.0.214)

- **Pedido do dono:** `instala npm chicla e avança` e, depois da lista, `ok` (**D230 aceite**: a ordem dos painéis é U6f configurações e credenciais, depois ensaio e automação, por fim ajuda, detalhes, paleta, boas-vindas e arranque).
- **D194 (U6f, D229, D230):** as Configurações e as Credenciais passam a duas colunas a 100×30 ou mais: o ecrã à esquerda (71 colunas) e à direita um painel de texto fixo de 28. Nas Configurações o painel **SELECIONADO n/4** acompanha a linha escolhida (credenciais e automação dizem o que o Enter abre e só prometem o Enter quando a linha o tem; o modo e a hora H dizem «não se muda aqui», e em gravação real o modo avisa «Grava no site a sério»). Nas Credenciais o painel **ONDE FICA** muda com o passo (onde ficam os valores, que a palavra-passe não aparece, o que o Esc mantém, «Nada foi alterado» no erro). Abaixo de 100×30 uma só coluna, como estava.
- **Código:** `cli/src/ecra-tatico-configuracoes.js` e `cli/src/ecra-tatico-credenciais.js` (dois ficheiros, `DIREITA` e `Titulo` de `pecas-taticas.js`). O painel das Credenciais não diz o que se escreve nem quanto (D107) e não nomeia o `config.json` (regra 2).
- **Testes:** 12 novos em `cli/test/u6f-paineis-configuracoes-credenciais.test.js` (5 vistos a falhar antes do código; os outros guardam a lista e a nota à esquerda, «só leitura» só nas duas linhas, o estreito, a altura e a largura em todos os passos); cinco mutantes (painel que ignora a linha escolhida, credenciais indisponíveis a prometer o Enter, painel abaixo de 100×30 nos dois ecrãs, painel das credenciais a nomear o `config.json`) deram vermelho. Um teste de R209 mudou por causa do desenho: o `u6a` mede as Configurações pela coluna da lista, como já fazia com as turmas.
- **Corrido:** `cli` 726/726, `tsc --noEmit` limpo. **Não corrido:** a raiz (sem mudanças no núcleo), o `npm run check` inteiro de uma vez, nada no Terminal.app.
- **Notado fora da tarefa:** o texto do painel das Configurações repete o que a nota debaixo da lista já diz sobre `DRY_RUN` e o `config.json`; fica assim para os dois ecrãs estreitos e largos dizerem o mesmo.

## Round 213 — U6e: o fim das turmas em duas colunas e a Snapshot da R211 (v2.0.213)

- **Pedido do dono:** `corrige o que notaste fora da tarefa` (o que a R212 notou: o fim das turmas em coluna única e a linha em falta da R211 na «Snapshot»). Sem decisões aceites nesta ronda; a **D230** (as fatias seguintes dos painéis) continua aberta para o resto.
- **D194 (U6e, F18):** o fim das turmas («ORDEM ESCOLHIDA») passa a duas colunas a 100×30 ou mais: a ordem escolhida e as notas à esquerda (68 colunas) e à direita o painel **GRAVAR**, que diz o que o `g` faz («g grava a ordem em config.proposto.json»), que a configuração real não é tocada e que a ordem se copia à mão; sem poder gravar diz «Agora não se grava.» e não promete o `g`; depois de gravar diz «Já está gravado». Só texto fixo. Abaixo de 100×30 uma só coluna, como estava. O ecrã sem grupos (um aviso de uma linha) fica em coluna única: não há nada a pôr num painel.
- **Código:** só `cli/src/ecra-tatico-turmas.js` (`PainelDeGravar`, `Fim` com `margem`, a vista larga). O painel não nomeia o `config.json` (o teste da regra 2 só deixa a frase «O config.json não foi tocado» no ficheiro, e não se mexeu nele).
- **Testes:** 10 novos em `cli/test/u6e-fim-das-turmas.test.js` (3 vistos a falhar antes do código; os outros guardam a ordem à esquerda, a altura e a largura com poucos e muitos grupos e com um erro de gravação, o estreito e o sem grupos); quatro mutantes (g sempre prometido, sem o estado gravado, painel também em estreito, fim sempre estreito) deram vermelho. Nos testes de R212 só mudou o título de um e o comentário. **Corrido:** `cli` 714/714, `tsc --noEmit` limpo; a raiz não foi tocada. **Não corrido:** nada no Terminal.app (G-11 e G-12 a repetir); o `npm run check` inteiro de uma vez; a raiz (508 da R212, sem mudanças aqui).
- **Snapshot:** a linha da R211 que faltava ficou posta e o arquivo moveu a mais antiga.
- **Fora:** configurações, credenciais, ensaio, automação, ajuda, detalhes, paleta, boas-vindas e arranque (painéis, D230).

## Round 212 — U6d: o painel da ordem escolhida nas turmas (v2.0.212)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa em «Next up», a U6d da D228 e D229, turmas primeiro).
- **D194 (U6d, F18):** o ecrã das turmas, enquanto se escolhe, passa a ocupar a largura a 100×30 ou mais, como o estado: a lista à esquerda (68 colunas a 100) e à direita o painel **ORDEM ESCOLHIDA n/N** com um grupo por linha e o sinal do estado (`✔` com a ordem, `–` saltado, `▸` o aberto, `○` por responder; nunca só a cor), numa fatia em torno do grupo aberto com `… +n acima/abaixo` quando não cabem, e três linhas de ajuda («A ordem das marcas é a tua ordem de preferência.»). Com um só grupo não há nada para resumir (regra da R206): o painel chama-se **PREFERÊNCIA** e traz só a ajuda. O fundo de realce da linha selecionada passa a acabar na coluna da lista, sem entrar no painel. Abaixo de 100×30 fica uma só coluna, como estava.
- **Código:** `cli/src/ecra-tatico-turmas.js` (`PainelDaOrdem`, `Escolha` com `margem`, a vista larga) e `cli/src/pecas-taticas.js` (`DIREITA = 28`, a largura da coluna da direita, que o estado passa a importar de lá em vez de a ter à parte em `cli/src/ecra-tatico.js`). Três ficheiros de código, uma linha no terceiro.
- **Testes:** 14 novos em `cli/test/u6d-paineis-das-turmas.test.js` (6 vistos a falhar antes do código; os outros guardam o que não pode mudar: a altura, a largura, a lista no mesmo sítio, o fim e o ecrã sem grupos como estavam). Sete mutantes (nunca largo, painel também em estreito, janela sempre no início, sem a guarda de um só grupo, `✔` na cor errada, lista a toda a largura, sem o `▸`) deram todos vermelho. **Dois testes antigos mudaram por causa do desenho novo e não por um erro:** `u6a-fundo-da-linha` passou a medir as turmas a 100×30 pela coluna da lista (68), como já media o estado; e `ecra-tatico-turmas-orientar` («com um só grupo não há sinais») ficou como estava e obrigou à regra do painel «PREFERÊNCIA». **Corrido:** `cli` 704/704, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono: G-11 e G-12 a repetir, agora também as turmas em duas colunas); o `npm run check` inteiro de uma vez.
- **Notado fora da tarefa:** o fim das turmas («ORDEM ESCOLHIDA» à largura toda) e o ecrã sem grupos continuam em coluna única e ocupam um terço do ecrã; ficam para a fatia seguinte (D230). A «Snapshot» do ficheiro de estado não tinha a linha da R211.
- **Fora:** o fim das turmas, as configurações, as credenciais, o ensaio, a automação, a ajuda, os detalhes, a paleta, as boas-vindas e o arranque (painéis, D230).

## Round 211 — U6c: o resumo ao sair com cor e a próxima ação (v2.0.211)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa em «Next up», a U6c da D228).
- **D194 (U6c, F19):** o resumo que se escreve ao sair da interface passa a ir a cor, com as cores do tema (nome em cor de marca e negrito; `GRAVAÇÃO REAL` a vermelho e negrito, `SIMULAÇÃO` na cor dos dados, como no ecrã; um símbolo e uma cor por estado: feito verde, incerto âmbar, falhou vermelho, por fazer cinzento de apoio; o registo no cinzento de apoio) e ganha uma linha **Próxima ação**, que diz o que fazer a seguir pela ordem do perigo: uma incerta primeiro («confirmar à mão no InforEstudante: <UCs>. Não gravar outra vez antes de ver a lista», regra 4), depois uma falha (com o caminho do registo), depois o que falta resolver; «nenhuma, está tudo confirmado» só com tudo confirmado; uma simulação diz «nada foi gravado»; um estado ilegível diz para o corrigir e abrir o Sniper de novo. A linha das incertas deixou de levar o «confirmar à mão» no fim (passou para a próxima ação). Fora de um terminal interativo (saída redirecionada, CI) o resumo continua em texto simples, sem escapes, com as mesmas palavras e a próxima ação.
- **Código:** módulo novo `cli/src/resumo-ao-sair.js` (as linhas escrevem-se uma só vez, em segmentos, e saem em texto simples ou a cor; o que vem do estado, do motivo e do erro perde os controlos antes de chegar ao terminal); `cli/src/entrada.js` passa a usá-lo (`resumoNormal` ficou, a delegar) e escreve a cor só depois de sair da interface, que já só corre com 24 bits garantidos (D167). Dois ficheiros de código.
- **Testes:** 9 novos em `cli/test/u6c-resumo-ao-sair.test.js` (o módulo em falta fê-los falhar todos antes do código; a regra «o resumo a cor diz o mesmo que o texto simples, palavra por palavra» corre os sete casos nos dois modos). Seis mutantes (sem reposição das cores, nome sem limpar, incerta sem prioridade, gravação real sem vermelho, resumo ao sair sem cor, nome sem negrito) deram todos vermelho. O teste antigo `nome-no-cabecalho` lia o texto do código de `entrada.js` à procura da linha do nome; a linha mudou de sítio e o teste passou a ver o resultado (a 1.ª linha diz `Sniper · SIMULAÇÃO` e `Sniper · GRAVAÇÃO REAL`), com a mesma garantia. **Corrido:** `cli` 690/690, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono; G-12 passa a incluir ver o resumo a cor ao sair).
- **Notado fora da tarefa:** `npm run estado` (`src/estado-cli.js`, no núcleo) tem o seu próprio texto simples («Ainda não há progresso guardado em estado.json.») e não diz a próxima ação; não foi mexido.
- **Arquivo:** o CHANGELOG passou o limite de 21 rondas; `chicla archive` moveu as rondas 190 a 201 para `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md` (nada apagado) e ficaram as 10 mais recentes.
- **Fora:** U6d em diante (painéis, turmas primeiro, D229).

## Round 210 — U6b: teclas do rodapé em cor própria (v2.0.210)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa em «Next up», a U6b da D228).
- **D194 (U6b, F18):** em todos os rodapés a tecla passa a ir na cor de marca e o nome dela fica no cinzento de apoio (antes a tecla era branca e o nome cinzento, igual em tudo). Só a cor mudou: o texto, a ordem e a largura dos rodapés ficam como estavam. Cobre o estado (também o compacto), a ajuda, os detalhes, as turmas (e o aviso de sair com respostas por gravar), as configurações, as credenciais, o arranque, as boas-vindas, o ensaio, a automação e a paleta (`Esc` e `Ctrl+C`). A cor de marca tem 4,8:1 com o fundo do ecrã (D163).
- **Código:** só a cor da tecla, em `pecas-taticas.js` (`RodapeDeLeitura`), `ecra-tatico.js` (`Rodape` do estado), `ecra-tatico-arranque.js` (`Rodape`, que as configurações e as credenciais usam também), `ecra-tatico-ensaio.js` e `ecra-tatico-turmas.js` (`Tecla`, a da automação vem do ensaio) e `ecra-tatico-paleta.js`: seis ficheiros, uma linha cada (a regra pede «cerca de três»; o corte seria um componente comum, que fica para a U6 se o dono o pedir).
- **Testes:** 10 novos em `cli/test/u6b-teclas-do-rodape.test.js`, todos vistos a falhar antes do código, pelo motivo certo (a cor da tecla). Cinco mutantes (turmas e aviso, ensaio e automação, arranque e configurações e credenciais, paleta, nome também em cor de marca) deram vermelho. **Corrido:** `cli` 681/681, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono; G-12 passa a incluir ver as teclas a cor).
- **Fora:** U6c (resumo ao sair com cor e próxima ação), U6d em diante (painéis, turmas primeiro).

## Round 209 — U6a: fundo na linha selecionada (v2.0.209)

- **Pedido do dono:** `ok` (aceitou **D228**, partir a U6 em U6a fundo, U6b teclas do rodapé, U6c resumo ao sair, U6d em diante painéis; e **D229**, os painéis começam pelas turmas). `avança` na ronda anterior.
- **D194 (U6a, F18):** a linha selecionada de todas as listas (estado, detalhes, turmas, configurações, paleta) leva um fundo de realce, `selecao` `#2C1220` (um vinho escuro), da margem esquerda ao fim da largura da lista (no estado largo é a coluna da esquerda); as outras linhas ficam como estavam e só uma está pintada de cada vez. A `▌`, o `❯` e a turma continuam na cor de marca. O fundo foi escolhido para o texto do tema manter 4,5:1 (D163): a cor de marca, a mais justa, fica com 4,52.
- **Código:** `selecao` em `tema-tatico.js`; `realce(selecionada, naColuna)` em `pecas-taticas.js` (a lista do estado é uma coluna, onde o `flexGrow` esticaria a altura e deixava uma linha a mais pintada: apanhado pelo teste); aplicado em `ecra-tatico.js`, `ecra-tatico-turmas.js`, `ecra-tatico-configuracoes.js`, `ecra-tatico-paleta.js` e `ecra-tatico-detalhes.js`.
- **Testes:** 14 novos em `cli/test/u6a-fundo-da-linha.test.js` (12 vistos a falhar antes; os outros 2, sem alvos e o contraste, só garantem ausências ou limites). Seis mutantes (tudo pintado, sem `flexGrow`, `flexGrow` na coluna do estado, realce claro demais, detalhes sem realce, paleta sempre a primeira) deram vermelho; o último só depois de acrescentar o caso com outro índice. **Corrido:** `cli` 671/671, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono; G-12 passa a incluir ver se o vinho se distingue do fundo no Mac).
- **Fora:** U6b (teclas do rodapé em cor própria), U6c (resumo ao sair), U6d (painéis, turmas primeiro). A tabela de cores do `DESIGN-CLI.md` é do tema antigo (D142) e não foi mexida.

## Round 208 — U5c: o trilho «ESTADO › TURMAS» (v2.0.208)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas, `avança` = a tarefa em «Next up», a U5c).
- **D192 (U5c, F15):** todos os ecrãs abertos por cima do estado dizem onde se está no cabeçalho, depois do modo e antes da hora: `ESTADO › TURMAS`, `ESTADO › AJUDA`, `ESTADO › DETALHES`, `ESTADO › PALETA`, `ESTADO › ENSAIO`, `ESTADO › AUTOMAÇÃO`, `ESTADO › CONFIGURAÇÕES`. As Credenciais e a Automação abertas das Configurações passam por elas (`ESTADO › CONFIGURAÇÕES › CREDENCIAIS`), e o Esc volta lá; as Credenciais do arranque dizem `ARRANQUE › CREDENCIAIS`. O estado, as boas-vindas e o arranque não levam trilho. Os nomes vêm só do quadro `mapa-ecras.js`. Se o terminal for estreito o trilho corta-se, nunca a hora nem o modo, e o cabeçalho continua com duas linhas.
- **Código:** `cli/src/trilho.js` (novo, `trilhoDoEcra`, puro), `TrilhoContext` e `Trilho` em `pecas-taticas.js` (o `Cabecalho` não mudou de assinatura), e o `AppTatico` põe o contexto. Nenhum dos ecrãs foi tocado.
- **Testes:** 8 novos em `cli/test/trilho-onde-estou.test.js`, vistos a falhar antes do código (o módulo nem existia). Dois mutantes (credenciais com a origem trocada; tirar o corte do cabeçalho) deram vermelho, o segundo só depois de acrescentar um caso a 56 colunas, porque a 80 o pior caso cabe. **Corrido:** `cli` 657/657, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono).
- **Fora (U6):** aspeto e cor em todos os ecrãs (D194). A U5 fica toda feita.

## Round 207 — U5b: escolher o alvo no estado (v2.0.207)

- **Pedido do dono:** `ok` (aceitou a D227).
- **D192 (U5b, F12):** no estado a `▌` deixa de prometer o que não fazia: ↑↓ escolhem o alvo (um de cada vez, sem dar a volta, seguido pelo nome porque a lista relê-se) e o Enter abre os detalhes com esse alvo (só leitura, nada se lê de novo). Nos detalhes ↑↓ mudam o alvo, a `▌` marca-o na lista e um bloco `ALVO n/N` mostra o seu nome, o estado e o detalhe inteiro; o Esc volta ao estado com a mesma escolha. Sem alvos, ↑↓ e Enter não fazem nada. O rodapé diz `↑↓ alvo` só quando há alvos, fora do compacto e se houver lugar (a saída nunca se corta por causa dele); a ajuda `?` diz as ↑↓ e o Enter. `acaoDaTecla` ganhou `alvo-anterior`, `alvo-seguinte` e `abrir-detalhes`; `escolherAlvo` é puro.
- **Testes:** 9 novos em `cli/test/estado-escolher-alvo.test.js` (7 vistos a falhar antes do código; os outros 2 só garantem ausências); o teste da ajuda passou a esperar `↑↓` entre as teclas vivas. Cinco mutantes (Enter não abre, escolha ignorada, dá a volta, `▌` dos detalhes, sem queda por falta de lugar) deram vermelho; o último só depois de acrescentar o teste a 100×30 com tudo vivo. **Corrido:** `cli` 649/649, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono).
- **Fora (U5c):** o trilho «ESTADO › TURMAS» (F15).

## Round 206 — U5a: as turmas dizem onde se está e o que se pode fazer (v2.0.206)

- **Pedido do dono:** `avança` (a tarefa era a U5; parte-se em U5a turmas, U5b estado com ↑↓ e detalhe, U5c trilho, **D227**, por confirmar).
- **D192 (U5a, F13 e F14):** (1) o título das turmas leva um sinal por grupo, `✔` respondido, `–` saltado, `▸` o aberto, `○` por responder (sem sinais com um só grupo); (2) o rodapé diz `↑↓ move` enquanto se escolhe (só se o grupo tem mais de uma turma) e cabe sempre inteiro, a saída incluída, a 80 colunas (`ajustarRodape`: folga de três espaços, senão dois, senão `Enter ok`); (3) quando uma tecla não faz nada o rodapé diz porquê até à tecla seguinte: Enter sem marcas, → num grupo por responder, ← no primeiro grupo (`notaDaTecla`).
- **Testes:** 8 novos em `cli/test/ecra-tatico-turmas-orientar.test.js`, 6 vistos a falhar antes do código (os outros 2 só garantem ausências); quatro mutantes (Enter calado, por responder = aberto, sem ajuste a 80, sem `↑↓`) deram vermelho. **Corrido:** `cli` 640/640, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono).
- **Fora (notado, não feito):** U5b (estado: ↑↓ escolhem o alvo, Enter abre o detalhe só de leitura, F12) e U5c (trilho «ESTADO › TURMAS», F15).

## Round 205 — U4b: perguntar ao sair das turmas com respostas por gravar (v2.0.205)

- **Pedido do dono:** `ok` (aceitou D224 e D225; no fim, D226).
- **D191 (U4b, F11 da auditoria):** nas turmas, `q` e Esc perguntam antes de sair quando há respostas por gravar (as que o `g` gravaria: alguma turma escolhida, gravador ligado, fora da janela da hora H, ainda não gravadas). O rodapé diz `Respostas por gravar!   s sair sem gravar   n ficar`; só o `s` sai, qualquer outra tecla fica. Sem respostas, com tudo saltado ou já gravado, sai logo. O `q` das turmas passou do anfitrião para o ecrã (`aoSair`); `acaoDaTecla` devolve `null` nas turmas. Quadro do `mapa-ecras.js` e `docs/DESIGN-CLI.md` ao dia.
- **D226 (aceite):** sair das turmas nunca grava sozinho; só o `s` sai sem gravar e a gravação continua só no `g` (regra 4).
- **Testes:** 10 novos em `cli/test/ecra-tatico-turmas-sair.test.js`, vistos a falhar antes do código; 2 testes antigos (`turmas-gravar`, `turmas-navegar`) saíam com Esc a meio e passaram a confirmar com `s`; o do `acaoDaTecla` das turmas passou a esperar `null`. Três mutantes (nunca pergunta, qualquer tecla sai, ignora o «já gravado») deram vermelho. **Corrido:** `cli` 632/632, raiz 508/508, `tsc --noEmit` sem erros. **Não corrido:** nada no Terminal.app (gate do dono).

## Round 204 — U4a: uma só regra de saída (v2.0.204)

- **Pedido do dono:** `avança` (a tarefa era a U4; parte-se em U4a e U4b, D224).
- **D191 (U4a):** uma só palavra, `sair`. Onde o `q` sai (estado, ajuda, detalhes, turmas, Configurações, boas-vindas, arranque) o rodapé diz `q sair` e não fala de Ctrl+C; onde se escreve texto (ensaio, automação, paleta, credenciais) diz `Ctrl+C sair` e não promete o `q`. O Esc já não é ignorado nas boas-vindas (fecha a app) nem no arranque (volta às boas-vindas; com `--arranque` fecha), D225. `mapa-ecras.js` (`escAcao`) e `docs/DESIGN-CLI.md` ao dia.
- **Testes:** `rodape-navegacao.test.js` (a regra, ecrã a ecrã), `ecra-tatico-arranque.test.js`, `mapa-ecras.test.js` e os que diziam `q fechar` ou `Ctrl+C sai`; quatro mutantes vermelhos.
- **Corrido:** `cli` 622/622. **Não corrido:** o mock end-to-end, o `tsc --noEmit` e o `npm run check` inteiro; o núcleo não foi mexido (508/508 na R201).
- **Fora:** o aviso ao sair das turmas com respostas por gravar (U4b); ver num Mac a sério.

## Round 203 — U3c: colar e editar na pesquisa da paleta (v2.0.203)

- **Pedido do dono:** `Continua` (aceita a D223; a tarefa era a U3c).
- **D193 (U3c):** a pesquisa da paleta usa o `usePaste` do Ink 8: colado limpo, no cursor, o Enter do colado não mostra comando; cursor com ← →, `Ctrl+U` e `Ctrl+W`; escrever, apagar ou colar repõem a escolha no início da lista, mexer o cursor não. `reduzirPaleta` e `colarNaPaleta` em `ecra-tatico-paleta.js`. Com a U3c a **U3 fica toda feita**.
- **Testes:** `cli/test/ecra-tatico-detalhes-paleta.test.js` (3 novos); quatro mutantes vermelhos.
- **Corrido:** `cli` 611/611. **Não corrido:** o mock end-to-end, o `tsc --noEmit` e o `npm run check` inteiro; o núcleo não foi mexido (508/508 na R201).
- **Fora:** ver num Mac a sério (G-11). Próxima: a U4.

## Round 202 — U3b: colar e editar o «sim» e o rato nos ecrãs de texto (v2.0.202)

- **Pedido do dono:** `avança` (aceita a D221 e a D222; a tarefa era a U3b).
- **D193 (U3b):** o «sim» do ensaio e o «sim» ou «remover» da automação usam o `usePaste` do Ink 8: colado limpo, no cursor, no máximo 20 carateres, o Enter do colado não lança nem instala; cursor, ← →, `Ctrl+U` e `Ctrl+W`. `cli/src/campo-texto.js` ganhou `editarComTecla` e `colarVisivel`. O `AppTatico` desliga o rato nas credenciais, no ensaio, na automação e na paleta, e liga-o ao voltar ao estado.
- **Testes:** `cli/test/campo-texto.test.js`, `ecra-tatico-ensaio-fluxo.test.js` e `ecra-tatico-automacao.test.js`; cinco mutantes vermelhos.
- **Corrido:** `cli` 608/608. **Não corrido:** o mock end-to-end e o `npm run check` inteiro; o núcleo não foi mexido (508/508 na R201).
- **Fora:** a pesquisa da paleta (U3c, D223); ver num Mac a sério (G-11).

