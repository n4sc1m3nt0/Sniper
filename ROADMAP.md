# ROADMAP — Bot InforEstudante

Estado e próxima tarefa: ver `INFORESTUDANTE_BOT_PROJECT_STATUS-N.md`. Este ficheiro guarda o plano, os cartões (C), as decisões (D), os marcos (M) e os gates (G).

## Objetivo

Passar de «funciona no mock» para «aguenta o dia real»: inscrever nas turmas certas, sem sobreposições, sem gravações duplicadas, com evidência de cada passo crítico, e a avisar sempre que algo falha ou fica incerto.

## Princípios

1. Na dúvida, parar e avisar. «Incerto» não é «falhou».
2. Evidência real vence suposição (os 3 bugs mais graves vieram de comparar o mock com HTML e JSON reais).
3. Cada correção traz um teste que falhava antes.
4. Tudo deixa rasto: screenshot, HTML e estado em cada passo crítico.
5. Ritmo moderado, uma aba, uma sessão; sem contornar limites ou proteções do site.
6. Os segredos nunca saem da máquina.
7. (Cumprido nas rondas 53 e 54.) O núcleo não escreve no terminal nem lê argumentos da linha de comandos: recebe dados e devolve resultados e eventos («UC aberta», «gravei», «incerto»). A linha de comandos de hoje e a interface interativa de amanhã (C3.8) são camadas finas por cima do mesmo núcleo. No dia D o bot corre sempre sem interface (como hoje); a interface nunca pode ser necessária para inscrever.

## Riscos (por ordem de gravidade)

- R1 Falso sucesso ou falso falhanço na confirmação → C0.1, C1.1, C1.2, C1.3
- R2 O mock diverge do site real → C0.2, C0.3, C2.1
- R3 Turmas alteradas horas antes da abertura → C1.5
- R4 Falha do host no dia (suspensão, rede, bateria) → C1.6, C1.7
- R5 O site muda a meio da época → C2.3
- R6 Mensagens de erro desconhecidas → C1.3, C1.4
- R7 Fuga de credenciais → C0.4, G-3
- R8 Latência no momento da abertura → C1.8

## M0 — Pronto para ensaio real

**Urgente:** o período do 1.º semestre fecha a 30-11-2026 às 10:00. Até lá as páginas reais têm a coluna «Inscrever» aberta; as capturas têm de estar feitas até essa data.

- **C0.1** Validar no site real a leitura da coluna «Turmas» da lista (`npm run preflight -- --login`, só leitura). Gate G-1. Esforço S.
- **C0.2** Fixtures reais: lista, página de UC aberta (com vagas, sem vagas, já inscrito) e fechada, e feed JSON, anonimizados, em `test/fixtures/real/`. Fatias: **a = `npm run capturar` (só leitura, feita na ronda 2)**, **b = `npm run anonimizar` (`capturas/` → `test/fixtures/real/`, feita na ronda 3)**, c = guardar e documentar (feita na ronda 6); as mensagens de erro do «Gravar» só se apanham numa gravação real (ver C1.3). Esforço M. Gate G-2.
- **C0.3** ✅ Concluído na ronda 52 (`test/contrato-fixtures.test.js`). Testes de contrato contra as fixtures (seletores, parsing do feed, leitura da lista); falham se o site mudar. Depende de C0.2. Esforço M. **Nota (ronda 48):** `linhasDaTurma` já tem um teste contra a fixture real da UC 03 (`test/notas-rodape.test.js`): a nota de rodapé vem em `<sup>` colada ao código («TP101)» para o TP10) e a célula lê-se sem os `<sup>`.
- **C0.4** Higiene de segredos. `chicla.policy.json` e `make-delivery` / `verify-delivery` já cobrem o «empacotar sem segredos» (ronda 1); falta mudar a palavra-passe (G-3). Esforço S.
- **C0.6** Anonimizador automático (pedido do dono a 2026-11-24, depois de o usar a sério). **Fatia 1 feita na ronda 50**: ponto (1) (`descobrirDocentes`: coluna «Docente(s)», «Docente Responsável» e tooltips no HTML; «Docente(s):» no feed; `--docente` passa a ser opcional e junta-se aos descobertos) e a parte «palavras inteiras» do ponto (3) (a verificação final já não dispara «Alves» em «Gonçalves»). **Fatia 2 feita na ronda 51**: ponto (2) (o nome e o número do aluno lêem-se do cabeçalho «Nome - número» de cada página; `--nome` e `--numero` só valem se o cabeçalho faltar e recusam se não baterem; alunos diferentes na pasta recusam; o `.env` não se lê, porque não traz o nome) e a parte do (3) que diz qual o docente que ficou. **Fatia 3 feita na ronda 70**: `listaDocentesAula` e os outros campos do feed que podiam trazer pessoas (`listaPessoas`, `siglasDocentes`, `numAluno`, `matrId`) vêm vazios ou a 0 em todos os 1152 eventos reais; o anonimizador recusa se algum vier preenchido, em vez de adivinhar a forma. C0.6 concluído. Texto original: Hoje é preciso escrever à mão o nome, o número e um `--docente` por cada docente (37 numa só UC), e uma lista mal copiada (dois docentes colados num só) fez o anonimizador recusar. Objetivo: `npm run anonimizar -- <pasta>` sem mais nada. (1) Descobrir os docentes sozinho a partir das páginas reais: «Docente(s):» no feed (separados por « e »), a coluna «Docente / Horário» do HTML (separados por `<br>`) e os títulos dos tooltips. (2) Ler o nome e o número do aluno de um sítio que não seja a linha de comandos (`.env` ou o próprio cabeçalho das páginas capturadas), sem os imprimir. (3) A verificação final passa a comparar palavras inteiras («Alves» não deve disparar em «Gonçalves») e a dizer qual o docente que ficou (os docentes não são dados sensíveis; o nome do aluno continua a não ser impresso). (4) Continua a falhar fechado (D11). Faz-se com testes contra as fixtures reais já capturadas (G-2), anonimizadas. Esforço M. Depende de C0.2 fatia b.
- **C0.5** ✅ Concluído na ronda 47: auditoria dos módulos `vigia`, `relatorio`, `diagnostico`, `limpar`, `telemetria`, `lock`, `shutdown`, `ensaioCaos`. Corrigido com teste (visto falhar antes): `vigia`, `capturar` e `listar` recusam correr com o agendador ativo (regra 5: uma sessão); `relatorio` aguenta logs enormes; `diagnostico` com regex de emails limitada e aviso de que nomes não são mascarados. D35 (shutdown, 2.º sinal) e D36 (`limpar` e as evidências de gravação) confirmadas na ronda 48 (ver Decisões); D36 feita na ronda 49. Por corrigir (nota): o `ensaioCaos` fica pendurado se o mock morrer antes de arrancar. Esforço M.

## M1 — Pronto para o dia D

Pelo menos uma semana antes da abertura do 2.º semestre (a data aparece na lista, coluna «Data Início Inscrições»).

- **C1.1** Máquina de estados por UC, persistida: pendente → selecionada → gravada → confirmada | incerta | falhada. Uma UC «incerta» nunca regrava sem reconciliar. M. **Feita na ronda 10** (`src/maquinaEstados.js`, `registarFase`, `reconciliarIncerta`; `gravada` escrita antes do clique; parcial e contador das 3 gravações em `estado.json`). D20 a D22 confirmadas pelo dono (ronda 11).
- **C1.2** Reconciliação com o servidor antes de qualquer gravação: ler a lista e, se já está na turma alvo, dar a UC por concluída (em vez de depender só do `estado.json`). M. **Feita na ronda 12**: leitura antes da primeira gravação; turmas alvo já inscritas são confirmadas sem nova gravação; lista ilegível ou turma já inscrita fora das opções falha fechado. **Corrigida na ronda 25**: a lista lê-se uma vez por UC (não a cada ronda); lista ilegível já não faz desistir (D25); turma fora das opções continua a travar (D26).
- **C1.3** Evidência por gravação: screenshot, HTML e resposta HTTP (estado, URL final, mensagens) antes e depois de cada «Gravar», sempre ativa em modo real. M. **Feita na ronda 13**: `debug/evidencias-gravacao/` recebe HTML, screenshot e JSON por gravação nas rotas de `opcoes` e `perfis`; DRY_RUN não cria evidências.
- **C1.4** Classificação das mensagens reais de erro (vaga esgotada → próxima opção já; sessão; conflito; indisponibilidade). Depende de C0.2 e C1.3. M. **Feita na ronda 14**: resposta explícita de vaga permite tentar a próxima `opcao` na mesma ronda; sessão expirada e conflito interrompem a UC; 5xx ou resposta ambígua continuam incertas. Um formulário de vários perfis só pára com aviso quando a resposta de vaga não identifica qual turma falhou.
- **C1.5** ✅ Concluído na ronda 15: go/no-go automático a T-60, T-10 e T-2 minutos: preflight + `verificar` + deriva, com push em semáforo. A deriva da primeira fatia compara o estado da UC com a classificação das fixtures; não faz comparação completa do HTML.
- **C1.6** ✅ Concluído na ronda 16: `agendar` exige `caffeinate`, corrente, rede e disco; deteta salto do relógio; modelo de LaunchAgent reinicia saídas com erro. Falta ao dono instalar e ensaiar no Mac alvo.
- **C1.7** ✅ Concluído na ronda 17: heartbeat a cada 60 s durante a execução, dead-man alert via Healthchecks.io e ntfy. O check pausa após sucesso; exige setup externo do dono (G-6).
- **C1.8** ✅ Concluído na ronda 18: mede, por UC, o tempo da deteção aberta ao primeiro POST de gravação; limita os pedidos do browser a 2/s por omissão (configurável até 10/s); **ronda 25**: só os de tipo `document`, `xhr` e `fetch` (D27). Métricas guardadas em `debug/latencias/`.
- **C1.9** UCs com mais de uma turma (por exemplo TP1 + PL9 na mesma UC). Achado a 2026-11-24: `opcoes` são alternativas por ordem de preferência e o `inscrever` pára na primeira que resulta (`executarInscricao`), logo hoje o bot inscreve numa só turma por UC; a coluna «Turmas» da lista já mostra várias («PL9 e TP1»). Com `["TP1", "PL9"]` o bot tentaria só a TP1 e nunca a PL9 (e, se a TP1 não tivesse vagas, trataria a PL9 como substituta, o que seria errado). Precisa de: ver nas fixtures reais como a página deixa escolher turmas de tipos diferentes (as duas na mesma gravação ou uma de cada vez), um formato de config para combinações (por exemplo cada opção a ser uma lista de turmas) e a confirmação a exigir todas as turmas da combinação. Alto risco no dia D (R1); fazer antes do C1.1. Esforço M a L. **Fatia 1 feita na ronda 8** (D15 a D19): `perfis` na config, uma turma por tipo marcada no mesmo formulário e uma só gravação, testado no mock. **Fatia 2 feita na ronda 9**: gravação parcial (a UC fica pendente com `parcial` e `faltam`), reconciliação com a coluna «Turmas» antes de gravar o tipo em falta, sem trocar turmas já inscritas, e recusa de gravar se uma turma já inscrita não aparecer marcada. **Por provar no site real** (só numa gravação real, G-4): o que o site devolve a uma gravação com duas turmas, e se as turmas já inscritas aparecem pré-marcadas (o mock assume que sim; se não, o bot desiste e avisa em vez de gravar). **Limite (resolvido na ronda 10, C1.1)**: o parcial já vive em `estado.json` e sobrevive a um reinício.
- **C2.1** ✅ Concluído na ronda 19: modo replay isolado para fixtures reais anonimizadas; mock suporta atraso e ambiguidade ao gravar, variações de HTML/colunas/feed/`className`, duplo clique, expiração de sessão durante gravação e salto do relógio.
- **C2.2** ✅ Concluído na ronda 20: `npm run check` executa testes, mock end-to-end, verificações Chicla e validação de sintaxe em sequência, parando na primeira falha.
- **C2.3** ✅ Concluído na ronda 21: `npm run deriva` compara classificação e estrutura das tabelas com fixtures anonimizadas, sem gravar dados; correr diariamente na semana antes do dia.
- **C2.4** ✅ Concluído na ronda 22: fuzz determinístico e propriedades para `regexTextoIsolado`, `interpretarEvento` e `turmasNaLista`; corrigidos campos malformados e compatibilidade da regex com Playwright.
- **C2.5** Tipos: JSDoc com `tsc --checkJs` (ver D2). M. **Fatia inicial na ronda 23**: verificação ativa no parser de horários, otimizador e máquina de estados; cobertura do restante `src/` continua pendente porque revelou erros em vários módulos. **Ronda 27**: também `latencia.js`, `limitePedidos.js` e `hostGuard.js`. **Ronda 28**: `deriva.js` e `nucleo.js`. **Ronda 29**: `preflight.js`, `diagnostico.js`, `pontosControlo.js` e `notificacoes.js`. **Ronda 30**: `shutdown.js`, `heartbeat.js` e `listarTurmas.js`. **Ronda 31**: `warmup.js`, `ensaioCaos.js` e `inscrever.js`; `src/` inteiro coberto (`include` `src/**/*.js`). **Ronda 32 (D29)**: `mock/` e `scripts/` no `include`. **Ronda 33**: `heartbeat`, `agendar` e `evidencia` em `test/`. **Ronda 34**: `test/` inteiro no `tsc`; `tsc` limpo em todo o projeto. Falta só o `strict`, por flags (ver D30): `noImplicitAny` 672, `strictNullChecks` 121, `useUnknownInCatchVariables` 37, `strictFunctionTypes` 3.

**Go/no-go do dia D** (tudo verde): `preflight --login` sem falhas; `verificar` sem sobreposições nas 1.ªs opções; `deriva` sem diferenças; testes e mock end-to-end a passar; host ligado à corrente, sem suspensão, rede estável; alertas testados (push recebido no telemóvel). Gate G-5.

## M2 — Pós-D

- **C3.1** ✅ Concluído na ronda 24: planeador considera dias livres, janelas horárias e a ordem de preferência, mantém conflitos como prioridade superior, explica cada opção e só propõe o bloco `preferenciasHorario` em `config.example.json`; não altera o `config.json` do aluno.
- **C3.2** `npm run configurar`: assistente que lê a lista real e propõe UCs e turmas com os nomes exatos.
- **C3.3** Vigia de vagas: rever o `vigia`; avisa quando abre vaga numa turma desejada, com ritmo mínimo (ver D3).
- **C3.4** Troca segura de turma: só com vagas, com confirmação; precisa de evidência sobre o que o site faz ao substituir.
- **C3.5** ✅ Concluído na ronda 80 (D76): relatório (`npm run relatorio`) e exportação `.ics` (`npm run ics`, ronda 79); o dashboard (D6) passa para a CLI (C3.8), que mostra o estado por UC, a linha do tempo e as latências. Texto original: Relatório e dashboard local (ver D6): estado por UC, linha do tempo, evidências, latências; exportar o horário final em `.ics`. **Fatia 1 feita na ronda 79 (D75):** `npm run ics` exporta o horário das turmas inscritas para `.ics` a partir de feeds capturados (`src/calendario.js`, `src/ics-cli.js`); falta o dashboard HTML (D6) e o relatório por UC.
- **C3.6** ✅ Concluído na ronda 84 (D78): `INFORESTUDANTE_PERFIL=<nome>` faz todos os comandos lerem `configs/<nome>.json` em vez de `config.json`; sem perfil nada muda. O estado segue o perfil desde a ronda 87 (B2); o bloqueio e o `auth.json` ficam comuns de propósito (mesma conta, regra 5).
- **C3.7** ✅ Concluído na ronda 83 (D4, D77): alerta por email além do ntfy (`src/email.js`, ronda 81) e `npm run preflight -- --email` para um envio de teste (ronda 83). Falta só o dono provar a entrega real (conta e chave no Resend). Outros canais só se o dono os pedir.
- **C3.8** Interface de terminal interativa (pedido do dono a 2026-11-24; só depois de o núcleo estar sólido e terminado, ou seja, depois dos marcos M0 e M1). Objetivo: uma experiência polida e interativa que dispense escrever à mão em ficheiros de config e em linhas de comandos compridas: assistente de configuração (escolher UCs e turmas a partir da lista real, incluindo TP + PL da mesma UC, ver C1.9; escolher a data e a hora; ligar alertas), assistente da captura e anonimização (sem escrever nomes de docentes, ver C0.6), ecrã de preparação do dia D (estado de cada UC, go/no-go de C1.5, contagem decrescente, alertas) e ecrã de acompanhamento ao vivo. Em Node, com React Ink (React para o terminal) ou, para os assistentes, uma biblioteca de perguntas mais leve (por exemplo `@clack/prompts`); **Decidido na R99 (D86 a D89): React Ink, em ESM, numa pasta e num `package.json` próprios; Node 22 como mínimo; o instalador instala tudo dentro da pasta. Aspeto fechado na R100 (D90 a D94, `docs/DESIGN-CLI.md`; D95 aceite na R102), revisto na R101 (D96: fundo pintado e terminais atuais).** Absorve C3.2 (`configurar`) e a parte interativa de C0.6 e C3.5. Depende do princípio 7. Esforço L.
- **C4.1** Runbook de D-7 a D+1; pós-mortem automático; rotação de logs e `limpar`; README para outro aluno.

## Plano acordado (ronda 64)

O dono pediu para terminar o que falta com urgência, fazer um audit final para apanhar pontas soltas e só depois começar o bot inteligente, a CLI e a distribuição ao público. As inscrições do 2.º semestre ainda não têm data de início (2026-11-25), por isso há tempo.

- **Fase 0, fechar o núcleo.** Rondas do Claude: R64 nota (3) (feita), R65 `ensaioCaos` pendurado e D59 (feita), R66 D60, o clique de 20 s depois de um 503 e o orçamento do `ensaio-caos` (feita), R67 D61, verificar a página depois de reentrar na UC (feita), R68 a mesma guarda depois de uma recusa por falta de vaga (feita), R69 nota (6) com uma lista real (feita), R70 resto do C0.6 (feita: recusa dos campos do feed que não se sabem ler). Passos do dono, em paralelo: D46, correr `npm run check`, `ensaio`, `ensaio-caos` e o LaunchAgent no Mac, medir a abertura de uma página com o limite de 2 pedidos/s, G-3 e G-6 (feitas a 26-11); D50 e D54 suspensas.
- **Fase 1, audit final** (D56): ronda só de leitura, sem código, com relatório de achados agrupados para uma única ronda de correção. Cobre as notas «notado fora da tarefa», o que nunca foi corrido, docs contra código, segredos no histórico do git, `npm audit` e os caminhos que gravam. **Feito na ronda 71:** relatório em `docs/AUDIT-RONDA-71.md` (5 achados; A1 e A2 são altos). A correção passa a rondas pequenas (D69); R72 (A1), R73 (A2), R74 (A3) e R75 (D72) feitas.
- **Fase 2, bot inteligente:** C3.2, C3.4, C3.5, C3.6, C3.7 (C3.3 já está fechado). Entrada do audit R71 (A1, A2; ver `docs/AUDIT-RONDA-71.md`): o bot inteligente não pode assumir como foi lançado nem sair em silêncio. Deve verificar a asserção de sono no macOS (`pmset -g assertions`, «on behalf of» o próprio pid) ou segurar a sua (`caffeinate -i -w <pid>`), e uma falha de host à partida espera e avisa em vez de terminar.
- **Fase 3, CLI interativa (C3.8):** absorve o C3.2 e as partes interativas do C0.6 e do C3.5; biblioteca: React Ink, em ESM numa pasta própria (D86, R99). **D85 (R96): sobe na ordem** (logo a seguir à S2 e à S3 da Fase 5) e passa a ser a CLI guiada que faz a configuração com o utilizador: credenciais, UCs e turmas, ensaio, automação com um «sim», inscrição a sério com um passo explícito (`docs/PLANO-VARIOS-SISTEMAS.md`).
- **Fase 4, distribuição** (D57, superada pela D80 na R93: release privada, não repositório aberto; o resto desta linha vale só se o repositório abrir): repositório aberto para correr localmente. Antes de abrir (R91: a varredura por valores reais de segredos deu 0; R92: árvore e fixtures limpas, `docs/AUDIT-RONDA-92.md`; falta, do dono, dados pessoais e padrões genéricos no histórico, a licença e os avisos): varrer o histórico por segredos e dados pessoais, escolher a licença e escrever os avisos de responsabilidade; ensaiar o `docs/OUTRO-ALUNO.md` (D54). Serviço alojado continua fora de âmbito.
- **Fase 5, vários sistemas (C3.9):** macOS, Windows e Linux com as mesmas garantias da guarda do computador; plano em `docs/PLANO-VARIOS-SISTEMAS.md` (S1 a S8, G-7 a G-10). D81 a D84 aceites na R95; S1 feita na R95; D85 (instalador mínimo e CLI guiada) aceite na R96.

## Decisões

Confirmadas a 2026-11-24 (`ok` a todas as sugestões):

- **D1** Sem gravação real de teste às cegas: primeiro C0.1 a C0.3; só depois, e só com uma UC de baixo risco, com a evidência de C1.3 ligada.
- **D2** JSDoc com `checkJs` (C2.5), não TypeScript.
- **D30** `strict` por flags, só as baratas primeiro; `noImplicitAny` fica fora. Ronda 35: `strictFunctionTypes`, `strictBindCallApply`, `noImplicitThis`, `alwaysStrict` ligadas.
- **D3** O vigia de vagas só avisa na v1 (C3.3).
- **D4** Canal de alerta extra: email (C3.7).
- **D5** Repositório no GitHub privado, com CI sem segredos.
- **D6** Dashboard em HTML estático gerado pelo `relatorio` (C3.5). **Superada na ronda 80 (D76):** o ecrã de estado, linha do tempo e latências faz-se na CLI (C3.8); não há dashboard HTML.
- **D7** Conteúdo do projeto em português; ficheiros-modelo do Chicla em inglês.
- **D8** `APP_VERSION` segue as rondas a partir de 2.0.1 (ronda 2: 2.0.2); o `package.json` fica em 2.0.0 e só marca a raiz.

Confirmadas a 2026-11-24 (ronda 3, `ok` a todas; anonimizador, C0.2 fatia b):

- **D9** O anonimizador substitui os identificadores pessoais: nome do aluno, número de aluno, URL da fotografia e os parâmetros `args` das URLs.
- **D10** Os nomes dos docentes passam a «Docente 1», «Docente 2», … (o mesmo nome dá sempre o mesmo marcador). Como ainda não há HTML real para ver onde o docente aparece, os nomes são dados com `--docente`; a deteção automática fica para depois da primeira captura real, com teste contra fixture real.
- **D11** O anonimizador «falha fechado»: se depois de anonimizar ainda houver o nome ou o número do aluno, ou algo com forma de email ou de número de 10 dígitos, não escreve nada em `test/fixtures/real/` e diz porquê (sem imprimir o valor).
- **D12** Os ids numéricos das turmas e das UCs (por exemplo o `value` das checkboxes e o `id` dos eventos) ficam como estão: não são pessoais e são precisos para ligar o HTML ao feed.

Confirmadas a 2026-11-24 (ronda 5, `confirmo tudo`):

- **D13** Tarefa seguinte: C0.2 fatia c (guardar as 21 fixtures anonimizadas em `test/fixtures/real/`, sem `.DS_Store` nem `__MACOSX/`, documentá-las e olhar para as 5 UCs «desconhecido»); depois C1.9 (UCs com mais de uma turma), antes do C1.1.
- **D14** A interface de terminal interativa (C3.8) só se faz depois de o núcleo estar sólido e terminado (M0 e M1); até lá vale o princípio 7 (o núcleo não escreve no terminal nem lê argumentos).

Confirmadas a 2026-11-24 (ronda 8, `ok` a todas; C1.9 fatia 1):

- **D15** Formato da config: `perfis`, um objeto tipo → turmas por ordem de preferência (`{"TP": ["TP1"], "PL": ["PL9", "PL7"]}`); `opcoes` continua a valer para UCs com um só tipo; os dois não se misturam. Evidência: fixture real 04 (checkboxes com `alt="TP"`/`"PL"` e o JS da página só deixa uma marcada por tipo).
- **D16** Marcar uma turma de cada tipo e gravar uma só vez (um só formulário e um só «Gravar» na página real).
- **D17** Se um tipo não tiver turma disponível: o objetivo é gravar o que houver e marcar a UC como parcial (a reconciliar). Feito na ronda 9 (fatia 2).
- **D18** Sucesso só quando a coluna «Turmas» da lista mostrar todas as turmas escolhidas.
- **D19** Âmbito da ronda 8: só o formato da config com validação e a escolha de várias turmas no mesmo formulário, no mock; a gravação parcial e a reconciliação ficam para a fatia 2.

Decisões da ronda 10 (C1.1), **confirmadas pelo dono a 2026-11-24** (`ok` às três sugestões, ronda 11):

- **D20** Depois de uma gravação que não se confirma, a UC fica «incerta» e a chamada acaba aí; a opção seguinte só se tenta na ronda seguinte (cerca de 1,5 s depois), depois de reconciliar com a lista. Mais seguro se a lista demorar a atualizar (por provar, G-4). Alternativa: reconciliar logo na mesma chamada.
- **D21** Quando a reconciliação mostra que nada foi gravado, o bot recomeça pela 1.ª opção (um erro passageiro justifica repetir); o limite de 3 gravações sem confirmação continua a valer por UC e passa a sobreviver a reinícios. Um reinício depois do clique conta como uma dessas 3.
- **D22** Um registo antigo de `estado.json` com `desistir` (sem fase nem turmas) passa a «incerta» e o bot não grava essa UC enquanto o dono não verificar à mão e apagar o registo (ou a UC) de `estado.json`.

Decisões da ronda 25 (revisão do trabalho das rondas 12 a 24), **confirmadas pelo dono a 2026-11-24** («corrige tu tudo como achares melhor»; as sugestões seguidas foram as do Claude):

- **D25** Lista ilegível antes da primeira gravação: o bot avisa e grava na mesma (tenta ler outra vez nas rondas seguintes, no máximo 2 leituras falhadas por UC e execução), em vez de desistir da UC. Razão: uma leitura falhada não deve custar a vaga no dia D; a confirmação depois de gravar continua a valer.
- **D26** Turma já inscrita fora das opções configuradas: o bot continua a não gravar e a desistir da UC com alerta (não substitui o que o dono tem). Mantém o comportamento da ronda 12.
- **D27** O limite de pedidos (C1.8, 2 por segundo por omissão) só trava `document`, `xhr` e `fetch` (e o que não se sabe classificar); scripts, folhas de estilo, imagens, letras e media passam. Razão: uma página real tem 55 a 68 recursos e, a 2 por segundo, abriria em cerca de 30 s com o «Gravar» na mesma fila. A estimativa não foi medida no site real.

Decisão pedida à parte, **confirmada pelo dono a 2026-11-24** (resposta: «confirmo a decisão em aberto»; sugestão do Claude seguida):

- **D28** `DRY_RUN`: o bot simula por omissão e só grava a sério com `DRY_RUN=false` escrito (sem distinguir maiúsculas nem espaços); qualquer outro valor, ou a falta dele, simula e o arranque avisa no registo e no push. Feito na ronda 26 (`src/modo.js`). **Consequência para o dono:** no dia D tem de estar `DRY_RUN=false` no `.env` (ou no ambiente), senão o bot só simula; o registo do arranque diz «GRAVAÇÃO REAL» ou «SIMULAÇÃO».

Decisões da ronda 47 (C0.5), **confirmadas pelo dono a 2026-11-25** («podes já confirmar»; sugestões do Claude seguidas):

- **D35** `shutdown`: um 2.º Ctrl-C/SIGTERM durante o fecho continua a ser ignorado; fica como está até depois do dia D. Razão: sair à força a meio de uma escrita de `estado.json` pode estragar o ficheiro que o bot usa para não regravar.
- **D36** `limpar --confirmar` deixa de tocar em `debug/evidencias-gravacao/` sem `--incluir-evidencias`. Razão: são o rasto de uma inscrição real (G-4) e 30 dias é pouco para uma disputa com os serviços. Feita na ronda 49 (`src/limpar.js`; a constante `PASTA_EVIDENCIAS` vive em `src/evidencia.js` e o `limpar` importa-a).

Decisões da ronda 50, **confirmadas pelo dono a 2026-11-25** (`ok` às três sugestões):

- **D37** Ordem do trabalho: C0.6, depois C0.3, e só então M2 (interface e «mais inteligente»). Razão: o C0.6 é pedido do dono e base do assistente de captura; o roadmap põe o C3.8 depois de M0 e M1.
- **D38** Primeiro passo da interface, sem dependência nova: auditar se o núcleo cumpre o princípio 7 (não escreve no terminal nem lê argumentos). A escolha entre Ink e uma biblioteca mais leve fica para o início do C3.8, com pergunta à parte (o Ink é só ESM e o projeto é CommonJS).
- **D39** «Mais inteligente» começa pelo C3.2 (`configurar`), porque alimenta a interface; o vigia de vagas (C3.3) vem depois.

Decisão da ronda 67, **confirmada pelo dono a 2026-11-26** (`ok`):

- **D61** Depois de reentrar na página da UC numa reconciliação (primeira leitura, parcial, «incerta»), um 5xx faz a ronda falhar logo («servidor indisponível ao reentrar na UC») em vez de tentar as turmas na página de erro. Razão: evita uma ronda perdida e um registo enganador no dia D.

Decisão da ronda 66, **confirmada pelo dono a 2026-11-25** (`ok`):

- **D60** Se o `npm run ensaio-caos` falhasse também no Mac, investigava-se o clique que esperava 20 s depois de um 503 antes de mexer no orçamento do ensaio. Falhou igual; o clique foi corrigido (falha logo com 5xx ao reconstruir o caminho) e o orçamento do ensaio subiu de 30 s para 90 s. Razão: 30 s davam para cerca de 5 rondas e uma UC precisa de 3 a 4 com 30% de 503.
- **D65** O audit (ronda 71, só leitura) começa depois de o dono ter corrido `npm run check`, `ensaio` e `ensaio-caos` no Mac e feito a D46. Aceite na ronda 71 (`ok`). Feita: os quatro correram a 2026-11-26.
- **D66** O `ensaio` dizer «FALHOU» quando a 1.ª opção já é a turma inscrita fica como achado do audit (A4); o ensaio não muda nesta ronda. Aceite na ronda 71 (`ok`).
- **D67** O defeito do Caffeinate (o `hostGuard` procura o pai errado num Mac real) entra no audit como achado (A1) e a correção vai na ronda de correção. Aceite na ronda 71 (`ok`).
- **D68** O teste da corrente repete-se em casa, ligado à corrente, depois de o A1 estar corrigido. Aceite na ronda 71 (`ok`); é do dono.
- **D69** A correção do audit faz-se em rondas pequenas, por esta ordem: R72 A1 (Caffeinate), R73 A2 (NO-GO silencioso), R74 A3 (plist e documento), depois A4 e A5. Aceite na ronda 71 (`ok`). Razão: o D56 previa uma só ronda, que não cabe na regra de cerca de 3 ficheiros e 200 linhas. **R72 (A1), R73 (A2), R74 (A3) e R75 (D72) feitas.**
- **D70** No A2, à partida o agendador espera e repete a verificação do host até T-60, com um único push, em vez de sair. Aceite na ronda 71 (`ok`). **R73 (A2) feita.**
- **D71** `*.zip` no `.gitignore` (A5). Aceite na ronda 71 (`ok`); feita na ronda 77. O `chicla.policy.json` não muda sem outro `ok` do dono.
- **D72** Um 2.º push quando o agendador desiste no prazo T-60 (hoje só há o da 1.ª falha). Aceite na ronda 74 (`ok`); entra na R75. **R75 feita.**
- **D73** O que o `ensaio` faz quando a 1.ª opção de uma UC já é a turma inscrita (A4): só dizer «já inscrito» em vez de «FALHOU»; não ensaia a opção seguinte (mudaria o que o ensaio faz no site real). Aceite na ronda 76 (`ok`); feita na ronda 76.
- **D74** Pôr também `*.zip` no `chicla.policy.json` (fim do A5/D71): não, por agora; aceite na ronda 78 (`ok`); razão: o `.gitignore` já cobre o git, a regra do projeto só muda com `ok` do dono e o teste novo garante que não há zips dentro do projeto.
- **D75** A R79 faz só a exportação `.ics` (C3.5, fatia 1), um comando novo e sem dependências novas; o dashboard HTML e os alertas ficam para rondas à parte. Aceite na ronda 79 (`ok`); feita na ronda 79.
- **D76** Dar a D6 por superada pela CLI (C3.8) e fechar o C3.5 com o relatório e o `.ics` já feitos; a CLI lê esses dados em vez de os refazer. Aceite na ronda 80 (`ok`, por sugestão do dono); só documentação.

Decisão da ronda 65, **confirmada pelo dono a 2026-11-25** (`ok`):

- **D59** Numa UC em parcial (rota `perfis`) com a lista de inscrições ilegível, o bot não marca nem grava nada nessa ronda e tenta outra vez na seguinte. Razão: regra 4, nunca gravar sem saber o que lá está inscrito; ler a lista falhada como «nada inscrito» podia trocar turmas já inscritas.

Decisões da ronda 64, **confirmadas pelo dono a 2026-11-25** (`ok` às três sugestões):

- **D56** O audit final (fase 1) só começa depois das rondas R64 a R67 e dos passos do dono (D46, D48, D50, D54), com G-3 e G-6 fechados. G-4 e G-5 ficam abertos, porque são do dia D. Razão: um audit com a fase 0 a meio apanha pontas que já estão em curso.
- **D57** A distribuição ao público é um repositório aberto para correr localmente, sem serviço alojado nem credenciais de terceiros; `DRY_RUN` continua a simular por omissão (D28). Razão: é a única forma que respeita a «Fora de âmbito» e a regra de uma sessão por utilizador; qualquer outra mudava uma regra.
- **D58** Ordem das fases 2 e 3: bot inteligente, depois a CLI, com o C3.2 feito dentro da CLI e não à parte. Razão: evita fazer o assistente de configuração duas vezes.

## Gates (só o dono)

- **G-1** Correr `npm run preflight -- --login` com um config do 1.º semestre e confirmar que a coluna «Turmas» é lida bem (até 30-11). **Fechado pelo dono a 2026-11-24** (instrução do dono).
- **G-2** Correr `npm run capturar` nas páginas reais, com a coluna «Inscrever» ainda aberta (até 30-11 às 10:00). Guarda a pasta `capturas/` em segurança: tem dados pessoais. **Fechado pelo dono a 2026-11-24** (instrução do dono; 10 UCs, 0 erros). Fica por cobrir uma UC «sem vagas» e uma fechada (ver C0.2).
- **G-3** Mudar a palavra-passe do InforEstudante; deixar de enviar `.env` e `auth.json` em zips.
- **G-4** Rever a primeira evidência de uma gravação real (se D1 vier a permitir uma).
- **G-5** Go/no-go do dia D.

## Fora de âmbito

Contornar captchas, limites de pedidos ou outras proteções; várias sessões ou abas em paralelo; correr com as tuas credenciais em servidores externos; qualquer ação que grave sem haver forma de confirmar o resultado.

## Como medimos o sucesso

0 gravações duplicadas; 100% das UCs concluídas com evidência guardada; 0 divergências entre fixtures reais e seletores no dia D; tempo entre a deteção da abertura e o primeiro «Gravar» medido e com limite; todos os cenários de falha do mock passam sem intervenção manual.
- **D77** Canal de alerta por email (C3.7, D4) pela API HTTP do Resend, sem dependência nova; a chave só no `.env` (`INFORESTUDANTE_EMAIL_API_KEY`); `notificacao.email` = `{ativo, para, de}`; cada canal falha sem afetar o outro. Aceite na ronda 81 (`ok` à escolha do C3.7); o dono disse `ok` na ronda 82: Resend por HTTP, sem dependência nova (SMTP com `nodemailer` fica de parte).
- **D78** Perfis por ficheiro (C3.6): escolhidos pelo dono (`ok`, ronda 84) como `config.<perfil>.json` com a policy a proteger; como a policy só aceita nomes exatos e pastas (não padrões), o agente pôs os perfis em `configs/<perfil>.json` e `configs/` em `chicla.policy.json` e no `.gitignore` (pedido do dono: «sim, acrescenta»). Aceite pelo dono na ronda 85 (`ok`).
- **D79** O audit de seguimento (ronda 85, só leitura, `docs/AUDIT-RONDA-85.md`: B1 a B5, nenhum alto) corrige-se em rondas pequenas, por esta ordem: R86 B1 (email em silêncio; o `preflight` falha sem a chave), R87 B2 (estado e lock por perfil), R88 B3 (`.ics`, relatório e otimização em `outputs/`), R89 B4 e B5 (documentação). Aceite pelo dono na ronda 86 (`ok`). **R86 (B1), R87 (B2), R88 (B3) e R89 (B4 e B5) feitas: o audit R85 está fechado.** **R90:** os outros três ficheiros pessoais (`resultado-*`, `pedidos-*`, `execucao-*`) também em `outputs/`; o `limpar` varre-a; o `agendador.log` fica na raiz. Razão: B1 pode deixar um canal de alerta morto no dia D; B3 pode pôr o horário pessoal num zip.
- **D80** A D57 fica superada: a distribuição passa a ser uma release privada (o zip verificado pelo `chicla make-delivery`), para uso do dono em mais computadores e, se ele quiser, partilhada com um colega; não um repositório aberto. Licença, avisos de responsabilidade, varredura do histórico (C3 do audit R92) e ensaio do `docs/OUTRO-ALUNO.md` deixam de ser pré-requisitos; se um dia o repositório abrir, refaz-se o audit. Quem tiver o link descarrega a release: o dono decide como o protege. O bloqueio do agendador é local: duas máquinas na mesma conta não se bloqueiam (`docs/INSTALAR-NOUTRO-COMPUTADOR.md`). Aceite pelo dono na ronda 93 (`ok`).
- **D81** Suportar macOS, Windows 10 e 11 e Linux com `systemd`; ficam fora o WSL, os BSD e o Linux sem `systemd`. Razão: são os que têm uma forma documentada de ler a corrente e segurar o sono. Aceite na ronda 95 (`ok`).
- **D82** O plano de vários sistemas avança por fatias (`docs/PLANO-VARIOS-SISTEMAS.md`); da S2 em diante, nada entra na versão com que o dono se vai inscrever sem ele repetir no Mac o ensaio e o arranque pelo `launchd` com a corrente desligada (G-8); sem o G-8, fica na versão da R93. Razão: a guarda decide a inscrição. Aceite na ronda 95 (`ok`).
- **D83** Manter o Windows acordado sem dependência nova: um processo auxiliar de PowerShell com `SetThreadExecutionState`, provado primeiro num *spike* numa máquina real; se não der, pergunta-se de novo. Aceite na ronda 95 (`ok`).
- **D84** Acordar o computador antes da abertura: documentado no macOS; em Linux e Windows só documentado, o bot não mexe na configuração de energia. Aceite na ronda 95 (`ok`).
- **D85** O instalador (uma linha para colar no terminal, numa página escondida do site do dono) só instala e arranca a CLI guiada; a CLI (C3.8) faz tudo com o utilizador: credenciais (palavra-passe escondida, só no `.env` local), configuração, ensaio, automação com um «sim», e a inscrição a sério só com um passo explícito. **A C3.8 sobe na ordem** (logo a seguir à S2 e à S3, antes do instalador): isto muda a parte «só depois dos marcos M0 e M1» da D14, por decisão do dono; o princípio 7 da D14 (o núcleo não escreve no terminal) mantém-se. Aceite na ronda 96 (`ok`).
- **D86** A CLI guiada (C3.8) usa React Ink (Ink 8, só ESM), numa pasta e num `package.json` próprios, com versões fixadas exatamente e lockfile; o `agendar` e o `inscrever` nunca carregam o Ink (princípio 7: a interface nunca pode ser necessária para inscrever). Node 22 como mínimo (o Ink 8 pede-o; o `engines` sobe na 1.ª fatia). Razão: o aspeto polido que o dono quer, como o Claude Code, e o ecrã de estado ao vivo da D76; o isolamento protege o dia D e limita a cadeia de dependências a quem usa a CLI. Resolve a pergunta deixada pela D38. Aceite na ronda 99 (`confirmo tudo`).
- **D87** O instalador (S8) descarrega um Node 22 ou superior fixado para dentro da pasta da instalação, sem administrador e sem mexer no sistema, e confere-o pelo `SHASUMS256.txt` oficial; a CLI, o `agendar`, o `launchd`, o `systemd` e o Agendador de Tarefas usam esse Node, por caminho explícito. Altera a S8 e a D85 (que dizia «não o instala»). Razão: uma versão exata e igual em todas as máquinas, sem passos à mão. Aceite na ronda 99 (`confirmo tudo`).
- **D88** A 1.ª fatia da C3.8 é a base real e não um *spike* descartável: tema, componentes comuns (campo escondido, lista de escolha, painel de estado, progresso), o ecrã de estado ao vivo da D76, recuo para texto simples sem terminal interativo, `NO_COLOR` e terminais estreitos; testes com `ink-testing-library`, vistos falhar primeiro. Portão G-10 do dono no Mac e num Windows (`cmd.exe` e Windows Terminal); se falhar, pergunta-se de novo. Razão: com o Ink escolhido, um *spike* gastava uma ronda a provar o que a base já prova. Aceite na ronda 99 (`confirmo tudo`).
- **D89** O instalador instala logo tudo o que o bot possa precisar, dentro da pasta da instalação, sem administrador e sem trabalho do utilizador: o Node fixado (D87), as dependências da raiz e da CLI com `npm ci` pelo lockfile, e o Chromium do Playwright na própria pasta (`PLAYWRIGHT_BROWSERS_PATH`). Proposta do dono, aceite na ronda 99. **Exceção minha, aceite na ronda 102 (`ok`):** no Linux, as bibliotecas do sistema que o Chromium usa só se instalam com administrador; o instalador deteta o que falta, escreve o comando exato e não usa `sudo`. Consequência: os arranques automáticos (S4 e S5) apontam para o Node e para a pasta da instalação.
- **D90** Em todos os ecrãs da CLI, o cabeçalho mostra o modo: **SIMULAÇÃO** (amarelo) ou **GRAVAÇÃO REAL** (vermelho); o vermelho só existe aí e nos erros. Razão: a D28 aplicada à interface. Aceite na ronda 100 (`ok`).
- **D91** Cores fixas em 24 bits, com o tema escuro por omissão e um tema claro (`--tema claro` ou na configuração); o Ink (`chalk`) recua sozinho para 256 cores, 16 cores ou nenhuma, e `NO_COLOR` e um terminal sem interatividade desligam a cor; o fundo do terminal nunca é pintado. **Alterada pelo dono:** a sugestão era só as 16 cores ANSI; ele quer as cores fixas por serem mais profissionais (visão «no-compromise»). Aceite na ronda 100. **Alterada pela D96 (R101): fundo pintado, sem recuo de cores, sem `NO_COLOR` e sem tema claro.**
- **D92** Símbolos Unicode (`✔ ✖ ▲ ○ ◉ ❯` e o indicador de progresso) com alternativa ASCII (`[ok] [x] [!] [ ] [*] >`), automática em consolas que não os mostram bem e com `--ascii`. Aceite na ronda 100 (`ok`). **Alterada pela D96 (R101): só Unicode.**
- **D93** O painel do dia D é completo mas hierárquico: contagem, go/no-go e estado por UC em destaque, o resto (computador, pedidos, latência, registo ao vivo) em painéis secundários; só o indicador de progresso se move, e a mesma informação vai sempre para o registo em ficheiro. **Nota:** a sugestão dizia «calmo, só o essencial»; como o dono quer a interface bem preenchida, a calma passou a ser sobre movimento e hierarquia, não sobre quantidade de informação. Aceite na ronda 100 (`ok`).
- **D94** Uma cor de identidade (verde-azulado `#5DCAA5` no escuro) para o nome, as perguntas e a seleção; verde, amarelo e vermelho só para estados; paleta completa em `docs/DESIGN-CLI.md`. Aceite na ronda 100 (`ok`).
- **D95** Dois públicos na mesma CLI: modo guiado por omissão (explicações curtas por passo e um painel «Porquê isto?»), e para quem sabe `?` ajuda, `d` detalhes técnicos, `:` paleta de comandos com pesquisa e `--compact`; cada ação tem o seu comando sem interface e nada existe só na CLI. Razão: o dono quer fácil para quem começa e envolvente para quem sabe. Aceite na ronda 102 (`ok`).
- **D96** Pressupõe-se um terminal atual (24 bits de cor e UTF-8: Windows Terminal, iTerm2, o Terminal do macOS atual, GNOME Terminal, Kitty, WezTerm, VS Code); não há recuo para 256 ou 16 cores, nem alternativa em ASCII, nem `NO_COLOR` na interface, e o que não for assim não é suportado. A CLI corre no ecrã alternativo do Ink (`alternateScreen`), ocupa o terminal inteiro e **pinta o fundo todo em `#16181D`** (o escuro-azulado da maqueta), para o aspeto ser o mesmo em qualquer máquina; ao sair o terminal volta ao que era e a CLI escreve no ecrã normal um resumo final. Como o fundo é próprio, o tema claro deixa de ser necessário e sai do âmbito (volta se o dono o pedir). Fora de um terminal interativo (launchd, redirecionamento) a interface não arranca e há texto simples, como hoje. Altera a D91 e a D92. Razão: o dono quer o aspeto profissional e uniforme, sem edge cases de terminais antigos. Verificado: o Ink 8.0.0 tem `backgroundColor` no `Box` e a opção `alternateScreen`. Aceite na ronda 101 (pedido do dono).
- **D97** A 1.ª fatia da C3.8 (D88) vai em quatro rondas, pela regra de uma tarefa por ronda (cerca de três ficheiros de código e 200 linhas): **R102** base (tema, etiqueta do modo, painel, barra de progresso, lista de estados, esqueleto do ecrã com o fundo pintado e os três tamanhos, isolamento do núcleo, `engines` a 22); **R103** campo escondido (palavra-passe sem eco) e lista de escolha; **R104** ecrã de estado ao vivo (D76), a ler o `estado.json` e o registo; **R105** entrada: ecrã alternativo, saída limpa com Ctrl+C e resumo no ecrã normal, texto simples sem terminal interativo. O G-10 só se pede depois da R105. Razão: a D88 junta tudo numa fatia, mas o CLAUDE.md limita cada ronda a cerca de três ficheiros e 200 linhas. Aceite na ronda 103 (`ok`).
- **D98** O `npm run check` da raiz não inclui ainda os testes da CLI: correm à parte com `npm run cli:test`, depois de `cd cli && npm ci`. Entram no `check` quando o instalador (S8) fizer o `npm ci` da CLI. Até lá o Claude corre-os em cada ronda e diz o resultado; o `tsc` também ainda não cobre `cli/` (fica num cartão para depois da R105). Razão: assim o `npm run check` do dia D no Mac não depende de instalar o Ink. Aceite na ronda 103 (`ok`).
- **D99** (R104; aceite na ronda 105, `ok`) A classificação das UCs (confirmada, simulada, incerta, parcial, falhada, pendente) não fica em duas cópias: a `categoria` de `src/posmortem.js` passa a ser exportada e a CLI (`cli/src/dados-estado.js`) usa-a em vez da cópia que a R104 escreveu. Feito na ronda 105, com teste. Razão: se uma regra mudar (por exemplo, o que conta como simulação), não pode ficar numa das cópias; a regra de que uma simulação nunca conta como inscrição é a regra 4 do projeto.
- **D100** (R106, por confirmar) O modo que a CLI mostra vem de `--modo` ou, sem ele, do `DRY_RUN` do ambiente do processo (a regra do núcleo, D28), e a CLI **não lê o `.env`** (regra 2 do projeto). Consequência a saber: se `DRY_RUN=false` estiver só no `.env`, o bot grava a sério mas a CLI mostra SIMULAÇÃO. Sugestão: na 2.ª fatia, a CLI lê o modo da linha «Modo: …» que o próprio bot escreve no registo ao arrancar (`src/inscrever.js`), sem tocar no `.env`; até lá, quem quiser ver «GRAVAÇÃO REAL» usa `--modo gravacao`. Razão: o registo diz o que o bot de facto fez e não obriga a ler segredos.
