# Changelog archive — rounds 240-258

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 258 — C5.2b: a CLI trabalha sempre na raiz do projeto (C2) (v2.0.258)

- **Pedido do dono:** `ok` (a C5.2b, a tarefa do «Next up»).
- **C2 (`cli/src/raiz-do-projeto.js` novo, `cli/src/principal.js`):** o `principal.js` muda para a raiz do projeto (a pasta do `package.json` do Sniper, uma acima da `cli/`) antes de arrancar; os caminhos de `--estado` e `--registo` resolvem-se primeiro pela pasta de onde se correu o comando. O `.env`, a proposta, o registo, o estado e a pasta dos filhos (ensaio, assistente, configurar) passam a ser sempre os da raiz; já não nasce um `.env` com a palavra-passe noutra pasta. Sem conseguir entrar na raiz a CLI não arranca (sai com 1). README atualizado.
- **Testes herméticos (o limite que a R257 deixou):** o `npm test` da CLI passa `--import test/ajudas/cwd-isolado.js`: cada ficheiro de teste corre numa pasta temporária vazia, por isso os leitores de `.env`, registo e proposta nunca veem os ficheiros do dono. Um teste guarda isto (falha se a pasta atual tem um `.env` ou um `package.json`; corre com `npm test`).
- **Testes:** `cli/test/c2-raiz-do-projeto.test.js` (5), vistos a falhar antes (módulo em falta; o guarda vermelho sem o `--import`); cinco mutantes vermelhos (sem `chdir`, sem resolver, resolver pela raiz, o `principal.js` sem fixar, o `npm test` sem isolar).
- **Verificado de fora:** a CLI verdadeira corrida de outra pasta, com `.env` de teste nas duas: lê o `.env` da raiz e não o da pasta atual (raiz `false` e pasta `true` dá GRAVAÇÃO REAL; raiz `true` e pasta `false` dá SIMULAÇÃO); `--registo ./prova.log` aparece como o caminho absoluto. O `.env` de teste da raiz foi apagado a seguir.
- **Corrido:** `cli` 889/889 e `tsc` limpo. **Não corrido:** a raiz (nada mudou lá), o mock, o site real, o macOS, o Windows (`chdir` e `resolve` são do Node, mas o caminho de uma raiz com letra de unidade não se viu).
- **Decisões abertas:** D263. Próxima: C5.2c-1 (o C3).

## Round 257 — C5.2a: o modo da CLI conta o `DRY_RUN` do `.env` (C1) (v2.0.257)

- **Pedido do dono:** `avança` (aceita **D260** a **D262**: ordem C5.2a = C1, C5.2b = C2, C5.2c = C3 e C4; o `--modo` só vale com `--demo`; o C5 só fica anotado). Tarefa: C5.2a.
- **C1 (`cli/src/entrada.js`, `cli/src/dry-run-do-env.js` novo):** o modo mostrado é o pior caso entre o registo da última corrida, o `DRY_RUN` do ambiente e o do `.env` (só essa chave, pelo `parseEnv`; a regra do núcleo, `modoDeGravacao`, decide cada valor); basta uma dizer gravação. O `--modo` só vale com `--demo` (D261); com dados reais é ignorado. README atualizado.
- **Testes:** `cli/test/modo-do-env.test.js` (5), vistos a falhar antes (3 vermelhos mais o módulo em falta); 3 testes antigos ajustados à D261 (`entrada.test.js` ×2, `modo-do-registo.test.js`); o `ambiente()` de `entrada.test.js` passa `lerDryRun` para não ler um `.env` verdadeiro. Cinco mutantes vermelhos (sem o `.env`, `--modo` sem `--demo`, o `.env` não passado na chamada, o leitor sempre vazio, o registo a deixar de contar).
- **Verificado de fora:** a CLI verdadeira numa pasta temporária com um `.env` de teste: `DRY_RUN=false` sem registo dá GRAVAÇÃO REAL (antes: SIMULAÇÃO); `true` dá SIMULAÇÃO; registo velho em SIMULAÇÃO com `.env` em `false` dá GRAVAÇÃO REAL; `--modo simulacao` sem `--demo` é ignorado.
- **Corrido:** `cli` 884/884, `tsc` limpo. **Não corrido:** a raiz (nada mudou lá), o mock, o site real, o macOS. **Limite:** o leitor usa o `.env` da pasta atual (o C2 muda-o para a raiz do projeto); só os testes de `entrada.test.js` e do ficheiro novo injetam `lerDryRun`, os outros que chamam `executar` ainda leem o `.env` da pasta atual (a `cli/`, onde não há) e a C5.2b tem de os tornar herméticos.
- **Decisões abertas:** nenhuma. Próxima: C5.2b (o C2).

## Round 256 — C5.2: a auditoria à CLI, só leitura (v2.0.256)

- **Pedido do dono:** `ok` (aceita a C5.2 como próxima tarefa e a **D200**: as auditorias são rondas só de leitura, com relatório e correção em rondas pequenas; a **D207** continua por decidir).
- **Feito:** `docs/AUDIT-CLI-RONDA-256.md`. Nenhum ficheiro de código nem de teste foi alterado. Achados: **C1 (alta)** o modo que a CLI mostra não lê o `.env`: com `DRY_RUN=false` só no `.env` e sem registo, `principal.js` escreve SIMULAÇÃO (reproduzido numa pasta temporária; com a variável no ambiente escreve GRAVAÇÃO REAL); **C2 (média)** os caminhos da CLI (`.env`, proposta, registo, `cwd` dos filhos) são relativos à pasta de onde se corre; **C3 (baixa)** um PID reutilizado dá o agendador por vivo; **C4 (baixa)** `rename` sem `fsync` no `.env`, na proposta e no plist; **C5 (informação)** `lerDadosEstado` devolve o registo sem limpar escapes (nenhum ecrã o desenha assim hoje, reproduzido na camada de dados).
- **Está bem:** o isolamento (só cinco módulos de leitura do núcleo e o `version.mjs`; o que grava corre em processos filhos), a validação do comando de administrador, o plist, a escrita das credenciais e da proposta, a paleta só de leitura e a limpeza do texto do site na CONSOLA, no ensaio e no ecrã tático.
- **Corrido:** `cli` 879/879 e raiz 722/722 (só o ponto de partida), mais as reproduções do C1 e do C5 numa pasta temporária fora do projeto. **Não corrido:** `npm audit`, o mock, o site real, o macOS (`osascript`, `pmset`, `launchctl`), Windows e Linux; **não lidos** os ecrãs (`ecra-tatico-*.js`, `pecas-taticas.js`, `mapa-ecras.js`, `onboarding.js`), o tema, o movimento, o título da janela e o `fundo-terminal.js`.
- **Decisões abertas:** D260 a D262 (no ficheiro de estado e no ROADMAP). Próxima: C5.2a (o C1).

## Round 255 — C5.1d: o PNG da evidência com 0600 (N5) e o PID reutilizado no bloqueio (N4) (v2.0.255)

- **Pedido do dono:** `avança` (N5 e N4). Fecham as correções da auditoria C5.1, menos a N7 (D259: fica como está) e a N8 (informação).
- **N5 (`src/evidencia.js`):** a pasta das evidências cria-se com 0700 e o PNG da captura fica 0600 depois do `screenshot`, como o HTML. Uma pasta que já existia com outro modo não se muda.
- **N4 (`src/lock.js`):** `donoVivo` e `inicioDoProcesso`. Um PID vivo que arrancou **depois** de o lock ter sido criado (`iniciadoEm`, com folga de 2 s por o `ps` truncar ao segundo) é outro processo que herdou o número: o lock está preso e recupera-se. Vale para o `agendador.lock` e para o `sessao.lock`. Falha fechado: sem `ps` (Windows), sem `iniciadoEm` ou com datas ilegíveis, um PID vivo continua dono.
- **Testes:** `test/lock-pid-reutilizado.test.js` (7) e 1 em `test/evidencia.test.js`, vistos a falhar antes (8 vermelhos); seis mutantes vermelhos (sem comparar horas, comparação invertida, `agendadorAtivo` sem `donoVivo`, `iniciadoEm` ilegível a recuperar, sem `chmod`, pasta sem 0700). Os testes do PID reutilizado usam o `ps` verdadeiro sobre o processo pai; sem `ps` saltam-se.
- **Limites:** só visto onde há `ps` (aqui, Linux); no Mac a leitura de `lstart` com `LC_ALL=C` não foi corrida. Num sistema sem `ps` o N4 continua como antes.
- **Corrido:** raiz 722/722, mock end-to-end 36/36, `cli` 879/879, `tsc` limpo. **Não corrido:** o `ps` no Mac; nada com o browser nem no site real.

## Round 254 — C5.1c: os retratos por perfil e pela raiz do projeto (N6) (v2.0.254)

- **Pedido do dono:** `avança` (a N6, erro meu das rondas 247 e 248).
- **O que mudou:** `src/retratosGuardados.js`: `pastaDosRetratos()` dá `<raiz do projeto>/retratos/<perfil ou «padrao»>/`; é a pasta por omissão de `guardarRetrato`, `lerUltimoRetrato` e do `vigiarLeituras` (`src/vigiaLeituras.js`). O nome do perfil é validado como no resto do projeto (não escapa de `retratos/`). Cada perfil tem a sua base de comparação e a pasta já não depende de onde se corre. Textos de `src/vigia-plataforma-cli.js` ajustados.
- **Verificado por fora:** com `retratos/padrao/` e `retratos/2s-lei/` com ficheiros na árvore, o `chicla make-delivery` deixou 0 deles no zip (a policy `retratos/` cobre as subpastas).
- **Para o dono (G-22):** se já correste o `vigia-plataforma` antes, a base ficou em `retratos/ultimo.json` (e os datados) na pasta onde correste; a próxima corrida não a encontra e trata-se como primeira leitura. Para a manter, move esses ficheiros para `retratos/padrao/` (ou `retratos/<perfil>/`) na raiz do projeto. Não apaguei nada.
- **Testes:** `test/retratos-por-perfil.test.js`, 5 testes vistos a falhar antes; três mutantes vermelhos (pasta fixa, sem perfil, sem validar o nome).
- **Corrido:** raiz 714/714, mock end-to-end 36/36, `cli` 879/879, `tsc` limpo. **Não corrido:** nada com o browser nem no site real.

## Round 253 — C5.1b: o `fsync` do estado (N3) (v2.0.253)

- **Pedido do dono:** `avança` (a N3).
- **O que mudou:** `src/estado.js`, `guardarResultado`: o ficheiro temporário é escrito e sincronizado com o disco (`fsync`) antes do `rename`, e a pasta é sincronizada depois. Se o `fsync` do ficheiro falha, o erro sobe, o temporário apaga-se e o estado antigo fica (falha fechado). O `fsync` da pasta é o melhor possível: onde o sistema não o admite (Windows) só se perde essa garantia. Vale para todas as escritas do estado, não só para «gravada»: são poucas.
- **Testes:** `test/estado-fsync.test.js`, 2 testes vistos a falhar antes; três mutantes vermelhos (sem `fsync` do ficheiro, sem `fsync` da pasta, pasta antes do `rename`). A ordem das chamadas ao sistema vê-se com um espião sobre `fs`; **não se simulou uma falha de energia** e nada se viu no Mac.
- **Limite:** no macOS o `fsync` do Node não força a cache do próprio disco (isso pede `F_FULLFSYNC`, que o Node não expõe); o ganho é contra o sistema reiniciar ou o processo morrer, não contra todo o corte de corrente. Fica anotado, sem decisão.
- **Corrido:** raiz 709/709, mock end-to-end 36/36, `cli` 879/879, `tsc` limpo. **Não corrido:** uma falha de energia, nada no Mac, com o browser nem no site real.

## Round 252 — C5.1a-3: as quatro ferramentas que faltam na sessão da conta (N2) (v2.0.252)

- **Pedido do dono:** `avança` (a C5.1a-3). Fecha a **C5.1a** (N1 e N2).
- **O que mudou:** `src/verificar.js`, `src/deriva.js`, `src/preflight.js` e `src/testarFluxoSemelhante.js` (o `ensaio`) chamam `recusarSeAgendadorAtivo` no arranque, depois do `dotenv` e só quando corridos à mão. Quatro ficheiros em vez dos três habituais, de propósito: são as mesmas duas linhas em cada um.
- **Visto no código:** o `ensaio` vai sempre ao site real (o endereço está fixo no ficheiro); os outros três só vão ao mock com `MOCK_BASE_URL`. Todos ficam com a guarda mesmo assim: com o mock a sessão é só um ficheiro local.
- **Testes:** `test/sessao-exportar-otimizar.test.js` passa de 4 a 12 testes (as seis ferramentas, cada uma com a sessão ocupada e com o agendador ativo), vistos a falhar antes; um mutante por ferramenta vermelho.
- **Corrido:** raiz 707/707, mock end-to-end 36/36, `cli` 879/879, `tsc` limpo. **Não corrido:** nada com o browser nem no site real.

## Round 251 — C5.1a-2: `exportar` e `otimizar` na sessão da conta (N2) (v2.0.251)

- **Pedido do dono:** `avança` (a C5.1a-2).
- **O que mudou:** `src/exportarPagina.js` e `src/otimizar.js` chamam `recusarSeAgendadorAtivo` no arranque (só quando corridos à mão): recusam-se com o agendador ativo e com a sessão da conta ocupada, antes de abrir o browser. Duas linhas em cada ficheiro.
- **Confirmado (só por leitura do código):** `verificar`, `deriva`, `preflight` e `testarFluxoSemelhante` também abrem o site real com a conta (o endereço por omissão é o real; só o `MOCK_BASE_URL` os leva ao mock). Ficam sem guarda: **C5.1a-3**.
- **Testes:** `test/sessao-exportar-otimizar.test.js`, 4 testes com processos reais (sessão ocupada e agendador ativo, para cada ferramenta), vistos a falhar antes; um mutante por ferramenta vermelho.
- **Corrido:** raiz 699/699, mock end-to-end 36/36, `tsc` limpo. **Não corrido:** nada com o browser nem no site real.

## Round 250 — C5.1a-1: a sessão da conta (N1 e N2) (v2.0.250)

- **Pedido do dono:** `ok`. Aceita a **D258** (a ordem das correções) e a **D259** (os pushes antigos mantêm o nome da UC; nada muda nos pushes). A tarefa foi a **C5.1a**, que a regra dos três ficheiros parte em **C5.1a-1** (esta) e **C5.1a-2**.
- **O que mudou:** `sessao.lock`, um bloqueio por conta, ao lado do `agendador.lock` (ou em `SESSAO_LOCK_PATH`). `src/lock.js`: `tomarSessao` (recusa um segundo processo, deixa passar o mesmo processo e o filho do agendador, que traz o `SESSAO_TOKEN` do dono do ficheiro), `libertarNaSaida`, e `recusarSeAgendadorAtivo` passa a tomar a sessão (as sete ferramentas que já o chamam protegem-se umas das outras sem mexer em cada uma). `src/agendar.js`: toma a sessão depois do `agendador.lock` e passa o token ao `inscrever`. `src/inscrever.js`: ao arrancar solto, toma a sessão antes de ler a config; recusado, sai com 1 sem registo e sem o push de «erro fatal». `adquirirLock` aceita um rótulo nas mensagens e devolve o `token`.
- **Corrido:** raiz 695/695, mock end-to-end 36/36, `tsc` limpo.
- **Testes:** `test/sessao.test.js`, 11 testes, vistos a falhar antes (10/10 vermelhos) e a passar depois; dois com processos reais (outro processo segura a sessão; uma ferramenta acaba e liberta). Quatro mutantes vermelhos: `inscrever` sem a guarda, agendador sem token, `recusarSeAgendadorAtivo` sem tomar a sessão, filho a passar sempre. Dois testes antigos ajustados de propósito: o do `ciclos` (o texto do `env` do filho) e o `vigia-mock` (o vigia passa a escrever `sessao.lock`).
- **Fora desta ronda (C5.1a-2):** `exportarPagina.js` e `otimizar.js` ainda não tomam a sessão (N2); por confirmar `verificar`, `deriva`, `preflight` e `testarFluxoSemelhante`.
- **Limites:** com Ctrl+C a ferramenta não liberta à saída, mas o PID morto deixa o ficheiro recuperável; um PID reutilizado ainda prende a sessão (N4). Nada foi corrido no Mac, com o browser nem no site real; o `cli/` (que lança as ferramentas) não foi lido nesta ronda.

## Round 249 — C5.1: auditoria ao núcleo (v2.0.249)

- **Pedido do dono:** `avança`. Aceita a **D257** (sugestão: sim) e a ronda foi a **C5.1**, só de leitura e sem código: `docs/AUDIT-NUCLEO-RONDA-249.md`.
- **Achados:** **N1 (alta)** o `inscrever`, que grava, não tem guarda de «uma só sessão» (o bloqueio é só do agendador): com o agendador ativo, ou dois `inscrever-agora`, há duas sessões e dois «Gravar» possíveis. **N2 (média)** `exportar` e `otimizar` abrem o site real sem guarda e as ferramentas não se protegem umas das outras. **N3 (média)** o estado «gravada» escreve-se sem `fsync`: depois de uma falha de energia pode faltar, e a UC regravava às cegas (regra 4). **N4 (baixa)** PID reutilizado prende o bloqueio. **N5 (baixa)** o PNG da evidência sem 0600. **N6 (média, meu)** os retratos não seguem o perfil nem a raiz do projeto (R247). **N7 (baixa, do dono)** os pushes já existentes levam o nome da UC. **N8** a guarda do host só existe para macOS.
- **O que está bem:** simula por omissão, «gravada» antes do clique, «incerta» só se resolve lendo a lista, segredos com 0600, lock do agendador sólido.
- **Corrido:** nada de novo (só leitura; sem código, os testes não mudaram: raiz 684/684 e `cli` 879/879 na R248). **Não lido:** o resto do `inscrever.js`, `ciclos.js`, `resiliencia.js`, `relogio.js`, `heartbeat.js`, `email.js`, `anonimizar.js`, `telemetria.js`, `rotacaoLog.js`, `mock/`; nada visto no Windows, no Linux nem no git.
- **Decisões:** **D257 aceite.** **D258** (a ordem das correções) e **D259** (os pushes antigos e o nome da UC), por aceitar.

## Round 248 — I6d: o vigia das leituras (v2.0.248)

- **Pedido do dono:** `avançar`. Aceita a **D256** (sugestão: sim) e a tarefa foi a **I6d**; a **I6 fica toda feita**.
- **O que mudou:** `src/vigiaLeituras.js` (`vigiarLeituras`, tudo injetável): lê a plataforma (`lerPlataforma`, só leitura), compara com `retratos/ultimo.json`, classifica (`alertasDoVigia`), avisa por push e guarda a leitura nova. O push leva o código da UC, a turma e o motivo, **nunca o nome da UC** (D256); o nome só aparece na saída local. `src/vigia-plataforma-cli.js` + `npm run vigia-plataforma`: a camada fina com o browser (uma sessão, uma aba, só leitura, recusa com o agendador ativo). `cli/src/paleta.js`: o script novo fica nos excluídos (abre o site real), como o `ler-plataforma`. **Falha fechado:** só se guarda a leitura nova se for completa; com o push ligado e o aviso não entregue não se guarda (o alerta volta); `ultimo.json` estragado não dá alertas nem «primeira leitura» (diz-se e a leitura nova repõe a base); leitura recusada ou falhada não compara, não guarda, não avisa.
- **Nome:** o `npm run vigia` já existia (vigia vagas, `src/vigia.js`); o novo chama-se `vigia-plataforma` para não os confundir.
- **Testes:** 10 novos em `test/vigia-plataforma.test.js` (vistos a falhar antes, o módulo nem existia); seis mutantes vermelhos (nome da UC no push, guardar sem aviso entregue, guardar leitura parcial, base estragada como primeira, avisar com push desligado). Um sétimo (tirar a guarda «sem retrato») não deu vermelho porque `compararRetratos` e `guardarRetrato` já recusam um retrato nulo: a guarda é redundante, fica como segunda defesa.
- **Corrido:** raiz 684/684, `cli` 879/879, `tsc` limpo. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, e **nada com o browser nem no site real** (a camada `vigia-plataforma-cli.js` não tem teste: só liga peças testadas); nada num Mac.
- **Gate novo (do dono), G-22:** com a conta real e o agendador parado, correr `npm run vigia-plataforma` duas vezes (a 1.ª guarda a base, a 2.ª compara); confirmar que não grava nada, que `retratos/` fica fora do zip e, com o push ligado, que o aviso chega sem o nome da UC.
- **Decisões:** **D256 aceite.** **D257 nova, por aceitar** (ver a «Last updated»).

## Round 247 — I6c: guardar e ler as leituras (v2.0.247)

- **Pedido do dono:** `avança`. Aceita a **D255** (sugestão: sim) e a tarefa foi a **I6c** (D254).
- **O que mudou:** (1) `src/retratosGuardados.js`: `guardarRetrato` escreve `retratos/AAAA-MM-DD.json` e `retratos/ultimo.json` (atómico, confirmado relendo, 0600), guarda os últimos 14 dias e só apaga ficheiros `AAAA-MM-DD.json` mais velhos; retrato sem a forma certa não se guarda. `lerUltimoRetrato` devolve o retrato ou `inexistente`/`ilegivel`/`invalido` (nunca confunde um ficheiro estragado com «primeira leitura»). Ordem certa no vigia: ler o último, comparar, só depois guardar. (2) `src/alertasDoVigia.js`: **D255**, uma UC do config que desaparece da lista é alerta `uc-desapareceu`.
- **Testes:** 9 novos (8 em `test/retratos-guardados.test.js`, 1 em `test/vigia-alertas.test.js`), vistos a falhar antes; sete mutantes vermelhos (apagar tudo, apagar outros nomes, 15 dias, guardar inválido, ilegível como primeira, sem 0600, D255 desligada).
- **Corrido:** raiz 674/674, `tsc` limpo. **Não corrido:** a `cli/`, o `npm run check` inteiro, nada num Mac nem no site real; nada escrito na `retratos/` verdadeira (só pastas temporárias).
- **Decisões:** **D255 aceite.** **D256 nova, por aceitar** (ver a «Last updated»).

## Round 246 — I6b: o que é alerta (v2.0.246)

- **Pedido do dono:** `instala npm chicla e avança`. Havia duas decisões abertas (D253, D254); `avança` aceita as sugestões (CLAUDE.md 1b), por isso ficam aceites e a tarefa foi a **I6b**.
- **O que mudou:** `src/alertasDoVigia.js` (`classificarAlteracoes`, puro, sem browser nem ficheiros): cruza a diferença da I6a com as escolhas do `config.json` (a UC liga-se pelo nome exato; a 1.ª opção, ou a 1.ª de cada tipo num `perfis`, é a escolhida, as seguintes são alternativas) e devolve `{ primeira, alertas, registo, naoVerificadas, avisos }`. **Alerta (D253):** abre vaga na escolhida ou numa alternativa; a escolhida fecha, desaparece ou muda de horário; as datas da UC mudam (início e fim são um só alerta). **Só registo:** vagas que mudam de n para m, alternativas que fecham ou desaparecem, turmas e UCs novas, estados, e tudo o que for de UCs fora do config. **Falha fechado (regra 4):** UC do config com a página não lida fica em `naoVerificadas`, nunca «sem alterações»; retrato inválido ou config ilegível dão aviso e nenhum alerta. Nunca altera o config.
- **Testes:** 14 novos em `test/vigia-alertas.test.js` (vistos a falhar antes, o módulo nem existia); cinco mutantes deram vermelho (alternativa tratada como escolhida, alternativa que fecha vira alerta, UC fora do config dá alerta, não verificadas ignoradas, todas as opções escolhidas).
- **Corrido:** raiz 665/665, `tsc` limpo. **Não corrido:** a `cli/` (não mexi nela), o `npm run check` inteiro, nada num Mac nem no site real.
- **Decisões:** **D253 e D254 aceites** (`avança`). **D255 nova, por aceitar** (ver a «Last updated»).
- **Notado fora da tarefa:** os alertas levam o nome da UC (vem do config do dono, não do retrato); a I6d decide se o push o leva (o tópico do ntfy é privado, mas o nome é dado pessoal).

## Round 245 — I6a: a diferença entre duas leituras da plataforma (v2.0.245)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa de «Next up», a I6). A I6 era grande e vaga; parti-a em I6a a I6d (`docs/PLANO-iA-E-LANCAMENTO.md`) e fiz só a primeira.
- **O que mudou:** `src/diferencaDeRetratos.js` (`compararRetratos`, puro, sem browser nem ficheiros): dado o retrato de antes e o de agora (`src/retrato.js`), devolve `{ primeira, alteracoes, avisos }`. Alterações: `uc-nova`/`uc-removida`, `data` (início e fim, incluindo «ainda sem data» → data), `turma-nova`/`turma-removida`, `vagas` (com `sentido`: abriu, fechou ou mudou), `estado` (só quando envolve «escolhida» ou «sem-coluna»; livre ↔ sem-vagas já é a mudança de vagas) e `horario` (só quando os dois lados o têm). Falha fechado: uma página não lida num dos lados não faz as turmas «desaparecer» (aviso `pagina-nao-lida`); vagas ilegíveis, horário só de um lado, código de turma repetido e retrato inválido ficam em avisos, sem afirmar nada. A diferença só leva códigos, números, estados, horários e datas (nunca nomes).
- **Testes:** 13 novos em `test/vigia-diferenca.test.js` (vistos a falhar antes, o módulo nem existia), incluindo um contra as fixtures reais (regra 3: o retrato real comparado consigo próprio não dá nada, e uma vaga alterada à mão dá exatamente essa alteração); seis mutantes deram vermelho (sem a guarda da página não lida, estado sem filtro, horário «mudou» com um lado vazio, `abriu`/`fechou` trocados, nome da UC na diferença, vagas ilegíveis tratadas como números).
- **Corrido:** raiz 651/651, `tsc` limpo. **Não corrido:** a `cli/` (não mexi nela; 879/879 na R244), o `npm run check` inteiro, nada num Mac nem no site real.
- **Decisões novas:** **D253** (o que conta como alerta, para a I6b) e **D254** (onde se guarda a leitura anterior, para a I6c).
- **Notado fora da tarefa:** o `src/vigia.js` de hoje (vagas por turma, em CommonJS, com browser) não usa o retrato; a I6d decide se o substitui ou se convive com ele. O `chicla bump-round` continua a avisar que o CHANGELOG tem mais rondas do que o limite (`chicla archive`).

## Round 244 — I5b-2: um só diálogo de administrador e o ecrã da automação com todos os despertares (v2.0.244)

- **Pedido do dono:** `ok` à **D252** (um só diálogo de administrador para todos os despertares) depois de `instala npm chicla e avança`; a tarefa foi a I5b-2.
- **O que mudou:** `cli/src/automacao.js`: `comandosAdministrador` junta os `pmset` num só `osascript` (ligados por `&&`; cada um validado por inteiro como antes; lista vazia, com mais de 8 ou com um comando fora da lista recusa tudo), `criarPrivilegiadoEmLote` e `privilegiadoEmLote` no pedido do sistema; `instalar` e `remover` pedem ao administrador uma só vez; se o pedido falha, `instalar` lê o `pmset` para dizer o que ficou mesmo agendado (não adivinha). `cli/src/ecra-tatico-automacao.js`: com mais de uma abertura mostra todas as horas H, diz que o macOS pede a palavra-passe uma só vez, conta os despertares no estado («despertares agendados 1/2») e lista-os no fim; se só alguns ficaram, diz quais. O `privilegiado` de um comando continua a existir (compatibilidade e teste do administrador real).
- **Testes:** 14 novos em `cli/test/i5b2-um-so-dialogo.test.js` (10 vistos a falhar antes; os outros 4 protegem o que já era verdade); seis mutantes deram vermelho (um pedido por despertar, só o primeiro validado, adivinhar o que ficou agendado, cancelar sem ler o `pmset`, sem o aviso no ecrã, `;` em vez de `&&`); um teste da R243 (recusa a meio) mudou de sentido por causa da D252 e os fakes dos testes antigos ganharam o `privilegiadoEmLote`.
- **Corrido:** `cli` 879/879, raiz 638/638, `tsc` limpo. **Não corrido:** o `npm run check` inteiro, nada num Mac (o `pmset` e o `osascript` são sempre falsos nos testes), o Terminal.app.
- **Notado fora da tarefa:** com `&&`, se o segundo `pmset` falhar o primeiro já ficou agendado (por isso se lê o `pmset` depois de uma falha); o `cli/node_modules` e o da raiz não vêm no zip (é o esperado: `npm ci` nas duas pastas antes de correr os testes).

## Round 243 — I5b-1: a automação do Mac acorda para cada abertura (v2.0.243)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa de «Next up», a I5b; partida em I5b-1, o núcleo da automação, e I5b-2, o ecrã).
- **O que mudou:** `cli/src/automacao.js`: `alvosDoTexto` e `lerAlvos` (um momento por abertura, por ordem e sem repetidos: o de cada UC, e o par global só para as UCs que o herdam; só dia e hora, D173); `planoDeInstalacao` leva `alvos` e devolve `despertares` (90 minutos antes de cada um; os que já passaram ficam de fora com aviso; no máximo 8); `instalar` pede um despertar por abertura ao administrador e, se um falhar, devolve os que ficaram agendados; `remover` cancela cada um que está agendado; `estadoDaAutomacao` ganhou `despertaresAgendados` e só dá `despertarAgendado` com todos. `alvo` e `despertar` continuam a existir (o primeiro), por isso o ecrã não mudou.
- **Testes:** 15 novos em `cli/test/i5b1-automacao-varios-despertares.test.js` (14 vistos a falhar antes); seis mutantes deram vermelho; dois testes antigos do estado passaram a ter o campo novo.
- **Corrido:** `cli` 865/865, raiz 638/638 (não repetida), `tsc` limpo. **Não corrido:** o `npm run check` inteiro, nada num Mac (o `pmset` e o `osascript` são sempre falsos nos testes), o Terminal.app.
- **Notado fora da tarefa:** o ecrã da automação ainda só mostra o primeiro despertar (I5b-2); cada despertar pede um diálogo de administrador (D252).

## Round 242 — I5a-3: as datas por UC na proposta e no diff do assistente (v2.0.242)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a I5a-3).
- **O que mudou:** `src/proposta.js`: cada UC da proposta leva `diaExecucao` e `horaExecucao` (a data de início da lista), mas só quando as UCs da proposta abrem em momentos diferentes; com um só momento, ou nenhum, a config fica como estava e as UCs herdam o par global; uma UC sem data na lista não leva campos. `src/aplicarProposta.js`: a descrição de cada UC no diff acrescenta «· abre AAAA-MM-DD HH:MM» (ou só o dia ou só a hora, o que lá estiver), por isso uma data nova ou perdida é uma alteração no diff. `src/assistente.js`: linhas «Abre <UC>: AAAA-MM-DD HH:MM» na saída do assistente, só com datas por UC. O «sim» é o mesmo (D205); nada novo escreve sem ele.
- **Testes:** 12 novos em `test/i5a3-datas-na-proposta.test.js` (8 vistos a falhar antes do código, 4 guardas que já passavam), incluindo o `validarConfig` e o `momentosPorUC` sobre a config proposta, o «sim» ponta a ponta em ficheiros temporários e um contrato com a lista real (um só momento: nenhuma data por UC). Cinco mutantes (escrever sempre, contar UCs de fora, diff sem momento, sem linhas «Abre», escrever sem data) deram vermelho.
- **Corrido:** raiz 638/638, `cli` 850/850, `tsc` limpo. **Não corrido:** o `npm run check` inteiro, o mock end-to-end, nada no Terminal.app, nada contra o site real (a lista real do 2.º semestre ainda vem sem datas).
- **Notado fora da tarefa:** (1) se só algumas UCs da proposta têm data na lista e todas a mesma, as outras herdam o par global, que pode ser outro; o assistente não o diz. (2) Datas por UC escritas à mão no `config.json` perdem-se com o «sim» se a proposta não as trouxer (o diff mostra-o como alteração, mas a proposta continua a substituir as `unidadesCurriculares` por inteiro). (3) A linha «Current version» do ficheiro de estado estava em v2.0.221 desde a R221; corrigida.

## Round 241 — I5a-2b: o agendador faz um ciclo por abertura (v2.0.241)

- **Pedido do dono:** `avança` (a I5a-2b, desenho já escolhido na R240: um ciclo por abertura).
- **O que mudou:** novo `src/ciclos.js` (puro): `planearCiclos` (agrupa as UCs pelo instante de abertura, por ordem crescente, nomes pela ordem do config; sem datas por UC um só ciclo, com o alvo do par global e sem lista: o comportamento de sempre; uma UC sem dia ou hora, ou com data impossível, recusa o plano com o nome da UC), `envDoCiclo` (o ambiente do `inscrever`; só leva `INFORESTUDANTE_UCS` quando o ciclo tem lista) e `executarCiclos` (um de cada vez; um ciclo que falha ou lança não impede os seguintes mas o conjunto não é ok; com vários ciclos, um que já passou além da janela salta-se, diz-se no registo e conta como não feito). `src/agendar.js`: `calcularAlvo` devolve o alvo do primeiro ciclo (deixa de recusar datas por UC); o `main` planeia os ciclos depois de validar o config e antes do lock, e o corpo de antes passou para `correrCiclo`: cada ciclo tem o seu heartbeat, os seus pontos T-60/T-10/T-2, o aquecimento e o `inscrever` só com as UCs do ciclo; os ciclos a seguir ao primeiro esperam até 65 minutos antes da abertura (relógio e computador verificados de novo perto da hora); o lock e o estado (`fase`, `horaH` do ciclo) continuam no `main`; o `NO-GO` sai do ciclo com `false`.
- **Testes:** `test/ciclos.test.js` (12: plano, grupos, ordem, env, orquestrador, e o `main` por leitura do código, como os outros testes do agendador, que o `main` não é injetável); dois testes antigos adaptados porque guardavam o comportamento velho (`agendar.test.js`: o `NO-GO` agora é `return false;`, com os dois NO-GO de host e semáforo conferidos à parte; `datas-por-uc.test.js`: o agendador já não recusa). Seis mutantes vermelhos (as UCs do ciclo não passam ao `inscrever`, o heartbeat termina sempre com sucesso, os pontos não se limpam entre ciclos, o ciclo passado corre sempre, a ordem dos ciclos, o conjunto sempre ok).
- **Corrido:** raiz 626/626, `tsc` limpo.
- **Não corrido:** a `cli`, o `npm run check` inteiro, o **mock end-to-end** (o `main` do agendador só foi verificado por leitura do código e pelas partes puras; nenhum ciclo correu de ponta a ponta nem com mais de um grupo), nada no Terminal.app, nada no site real. **Gate nova (do dono), G-19:** com o mock e `DRY_RUN=true`, um config com duas UCs em dias ou horas diferentes (por exemplo com minutos de diferença): ver os dois ciclos no `agendador.log`, cada um só com a sua UC, e o estado final.
- **Achados fora da tarefa:** (1) os pontos T-60/T-10/T-2 correm as verificações (`preflight`, `verificar`, `deriva`) sobre o config todo, por isso uma UC de um ciclo posterior com problema faz NO-GO no ciclo anterior (conservador). (2) O offset do relógio do servidor é medido no arranque de cada ciclo, não é actualizado enquanto se espera. (3) A CLI mostra a hora H do ciclo em curso (`horaH`), sem saber quantos ciclos há; um ecrã de ciclos é trabalho futuro.

## Round 240 — I5a-2a: o `inscrever` aceita uma lista de UCs (v2.0.240)

- **Pedido do dono:** `avança` (a I5a-2). Respondeu às duas perguntas de desenho: **um ciclo por abertura** (o agendador agrupa as UCs pelo instante de abertura e, para cada grupo, espera, faz os pontos T-60/T-10/T-2, aquece e corre o `inscrever` só com as UCs desse grupo) e **duas rondas** (esta, 2a, é o `inscrever`; a 2b é o agendador).
- **O que mudou:** novo `src/selecaoDeUCs.js` (`selecionarUCs`, `VARIAVEL_DAS_UCS`): com `INFORESTUDANTE_UCS` (lista JSON de nomes) o `inscrever` só trata essas UCs, pela ordem do config; sem a variável nada muda. Falha fechado antes do browser: lista que não se entende, vazia, com itens que não são texto, repetidos, ou com um nome que o config não tem. `src/inscrever.js`: o `main` passa o config por `selecionarUCs` (uma linha e o import). README: a variável, como interna.
- **Testes:** `test/selecao-de-ucs.test.js` (5), um deles corre o `inscrever` como processo (com um nome que o config não tem sai com erro, sem browser e sem escrever nada na pasta); quatro mutantes vermelhos (o `main` ignora a variável, o nome desconhecido aceite, a ordem da lista em vez da do config, repetidos aceites).
- **Corrido:** raiz 614/614, `tsc` limpo. A `cli` não foi tocada e não foi corrida.
- **Não corrido:** o `npm run check` inteiro, o mock end-to-end com a variável (só o caminho de erro foi corrido; o caminho feliz com o browser não), nada no Terminal.app, nada no site real.
- **Para a I5a-2b (a registar já):** o estado (`estado.json`, por nome de UC) e a idempotência já servem para ciclos sucessivos; o `timeoutEsperaMinutos` global conta desde o arranque de cada `inscrever`, por isso passa a ser por ciclo; o `heartbeat` e o `estado-agendador` precisam de saber em que grupo estão.

