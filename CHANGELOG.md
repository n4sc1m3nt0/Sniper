<!-- CHANGELOG_FINGERPRINT: seq=309 file=SNIPER_PROJECT_STATUS-309.md app_sha256_12=f5c8abcb4a94 changelog_sha256_12=9414a1614718 (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`

## Round 309 — U11b-2: Enter numa linha só de leitura diz «só para ver» (v2.0.309)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas; a tarefa de «Next up», a U11b-2). `npm ci` na raiz e na `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (590/590).
- **Feito (achado A4 da auditoria da R306):** nas Configurações, o Enter no modo ou na hora H já não é mudo: a nota por baixo da lista passa a dizer `Modo: só para ver. Muda-se à mão: DRY_RUN no .env.` ou `Hora H: só para ver. O dia e a hora mudam-se à mão no config.json.`, na cor do aviso, até à tecla seguinte (qualquer tecla a tira). Nada abre e nada grava; as credenciais e a automação abrem como antes (`cli/src/ecra-configuracoes.js`, só este ficheiro de código; `docs/DESIGN-CLI.md` ao dia).
- **Testes:** 5 novos (`cli/test/u11b2-so-para-ver.test.js`; 4 vistos a falhar antes do código, o 5.º é um controlo do ecrã puro); quatro mutantes vermelhos (aviso que não se limpa, aviso também nas credenciais, aviso nunca desenhado, hora H sem aviso). `cli` 940/940 e `tsc` limpos.
- **Não corrido:** a CLI num Terminal.app (gate do dono: nas Configurações, Enter no modo e na hora H mostra o aviso e a tecla seguinte tira-o), o mock, o macOS, o CI.
- **Notado, não mexido:** nas linhas indisponíveis (credenciais sem leitor, automação sem agente) o Enter continua mudo; e o rodapé continua a dizer `Enter abre` em todas as linhas. A auditoria só pedia o aviso nas linhas só de leitura.
- **Open decisions (R309): nenhuma.** **Próxima:** a D304 (vocabulário dos rodapés como regra e teste), depois a U12 e a C6.3.

## Round 308 — U11b-1: `q` sai onde não há campo de texto (v2.0.308)

- **Pedido do dono:** `avança` (a **D304** aceite com a sugestão escrita, por fazer; a tarefa de «Next up», a U11b). `bump-round --verify` e `check-manifest` limpos à chegada (ronda 307 fechada).
- **Feito (achado A2 da auditoria):** no assistente (escolha das UCs, proposta sem mudanças, fim, bloqueio), no ensaio e no `configurar` (fim, bloqueio) o `q` sai da app e o rodapé diz `q sair` (no lugar de `Ctrl+C sair`); com o campo do «sim» ou com o processo a correr nada mudou (`q` escreve no campo; só o Esc cancela). `src/app.js` passa `aoSair` aos três ecrãs; o quadro `src/mapa-ecras.js` e `docs/DESIGN-CLI.md` dizem-no.
- **Testes:** 7 novos (`cli/test/u11b-q-sai-sem-campo.test.js`; 4 vistos a falhar antes do código; os 3 de «no campo e a correr o `q` não sai» protegem o que não pode mudar). `cli` 935/935, `tsc` e `npm run check` limpos; a raiz não foi mexida (970/970 na R307).
- **Partido de propósito:** a **U11b-2** (A4, o Enter mudo nas linhas só de leitura das Configurações) fica para a ronda seguinte, para não passar o limite de ficheiros (esta tocou quatro, de poucas linhas). A **D304** (vocabulário dos rodapés como regra e teste) também.
- **Não corrido:** a CLI num Terminal.app (gate do dono: sair com `q` no fim do assistente, do ensaio e do configurar), o mock, o macOS, o CI. **Open decisions (R308): nenhuma** (D304 aceite). **Próxima:** a U11b-2, depois a D304 (U11a-2), a U12 e a C6.3.

## Round 307 — U11a: a pergunta das turmas sai com Enter (v2.0.307)

- **Pedido do dono:** `ok` (**D303** aceite com a sugestão escrita). `bump-round --verify` e `check-manifest` limpos à chegada (ronda 306 fechada).
- **Feito (achado A1 da auditoria):** na pergunta das turmas («Respostas por gravar!»), sair sem gravar passa de `s` a **Enter**; `n`, Esc, `q`, `s` e qualquer outra tecla ficam. O `s` volta a querer dizer só «salta». O rodapé diz `Enter sair sem gravar · n ficar`. Ajustados `src/ecra-escolher-turmas.js`, o quadro `src/mapa-ecras.js` e a tabela de `docs/DESIGN-CLI.md` (o teste do mapa compara as duas).
- **Testes:** os 5 que descreviam o `s` ajustados à nova regra (vistos a falhar antes do código; o teste da pergunta agora prova que o `s` fica). `cli` 928/928, raiz 970/970, `tsc` e `npm run check` limpos.
- **Fora desta fatia (de propósito):** o resto da A5 (as palavras «volta», «cancela», «mantém», «fecha» nos rodapés) e o teste que as compara com o modelo: a D303 só cobre a A1, e mudar o vocabulário dos rodapés é uma escolha que fica para ti.
- **Não corrido:** a CLI num Terminal.app (gate do dono: ver a pergunta e o rodapé), o mock, o macOS, o CI. **Open decisions (R307): D304** (A5: uniformizar as palavras dos rodapés; sugestão: Esc diz «volta» em todo o ecrã que volta, «cancela» só onde deita fora o que se escreveu, e a ajuda e a paleta dizem «fecha»; ou seja, o que já está, escrito como regra e com o teste; razão: o vocabulário atual está certo ecrã a ecrã, falta só fixá-lo). **Próxima:** a U11b (A2 e A4), depois a U12 e a C6.3.

## Round 306 — U11: auditoria da navegação e dos controlos (v2.0.306)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa de «Next up», a **U11**). `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito, só docs (D267):** `docs/AUDIT-NAVEGACAO-RONDA-306.md`: um modelo de cinco regras, o que já o cumpre, oito achados (A1 a A8, com linha) e três fatias propostas (U11a, U11b, U11c). Os mais graves: o `s` das turmas quer dizer «salta» e, na pergunta ao sair, «sai sem gravar» (A1); sem campo de texto o assistente não sai com `q` (A2); o Enter numa linha de só leitura das Configurações é mudo (A4). **Nenhum código nem teste mudou.**
- **Não corrido:** a CLI num terminal (a auditoria é só de leitura do código), os testes (nada de código mudou), o mock, o macOS, o CI. **Em falta do dono:** os casos «carrego X em Y e esperava Z» que a D267 pedia; e a gate de ver os achados no Terminal.app.
- **Open decisions (R306):** **D303** (U11a: a tecla de sair da pergunta das turmas passa a ser Enter; sugestão: sim; razão: o `s` já quer dizer «salta» no mesmo ecrã).
- **Próxima:** a U11a, depois da D303 e dos casos do dono; depois a U11b, a U12 e a C6.3.

## Round 305 — D302: o otimizar leva os docentes (v2.0.305)

- **Pedido do dono:** `ok` (**D302** aceite com a sugestão escrita). `bump-round --verify` e `check-manifest` limpos à chegada (ronda 304 fechada).
- **Feito:** `obterEventos` (`src/horarios.js`) aceita `{ comDocentes }` (só a pedido: os nomes são dados de terceiros, D299) e `docentesDasAulas` (`src/otimizar.js`) junta os docentes de cada turma; `obterDadosReais` leva-os às opções, tira-os dos eventos e o `npm run otimizar` já não ignora `preferenciasHorario.docentes`.
- **Testes:** 3 novos (`test/d302-otimizar-docentes.test.js`; 2 vistos a falhar antes; um mutante vermelho). Raiz 970/970, `tsc` e `npm run check` limpos.
- **Não corrido:** `obterDadosReais` contra o mock ou o site (precisa de browser: a ligação ao `main` só tem teste unitário nas partes puras), a `cli/` (não mexida), o macOS, o CI. **Próxima:** a U11, a U12 e a C6.3.

## Round 304 — P2e-3: edifícios e docentes no assistente e na CLI (v2.0.304)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa de «Next up»).
- **Feito, sem código novo:** a P2e-1 e a P2e-2b já chegam ao texto por caminhos que existiam: as linhas «Horário: mudança de edifício …» e «Horário: Aviso: …» (`motivosDoHorario`, P2d-2) e os motivos de docentes na linha de cada turma. Faltava o teste que o garante. **Correção minha:** na R303 escrevi que o assistente «não mostra» os docentes; mostra os motivos («docente a evitar», «sem docente preferido»), sem o nome; o que não faz é perguntar as preferências, que só se escrevem no `config.json`.
- **Testes:** 4 na raiz (`test/p2e3-edificios-e-docentes-no-assistente.test.js`) e 1 na `cli/` (`cli/test/p2e3-edificios-e-docentes-na-cli.test.js`); um mutante vermelho (a linha «Horário:» do assistente apagada). Raiz 967/967, `cli` 928/928, `tsc` limpo.
- **Lacuna notada e não mexida:** o `npm run otimizar` (`obterDadosReais`, `src/otimizar.js`) não leva os docentes às opções, porque `interpretarEvento` não os lê; com `docentes` no `config.json` esse comando ignora-os em silêncio (a proposta do assistente não). Pede mexer em `src/horarios.js` e no formato dos eventos; fica para decidir (ver «Open decisions»).
- **Não corrido:** o mock end-to-end, o site real, o macOS, o CI. **Próxima:** a U11, a U12 e a C6.3.

## Round 303 — P2e-2b: docentes preferidos ou a evitar (v2.0.303)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up»). `npm ci` na raiz e na `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `preferenciasHorario.docentes: { preferidos, evitar }` (D300). Custo por turma, não por aula: `docenteEvitar` (6) se algum docente da turma está a evitar; `docentePreferido` (2) se há preferidos, a turma tem docentes conhecidos e nenhum é preferido; turma sem docentes conhecidos não pesa. Nome inteiro, sem maiúsculas, acentos nem espaços a mais (`normalizarNome`, `src/custosDoDia.js`). Os motivos («docente a evitar», «sem docente preferido») nunca levam o nome (D299). A proposta passa os docentes da turma ao planeador (`src/proposta.js`); o `config` aceita a chave e os dois pesos novos (`src/config.js`).
- **Testes:** 9 novos (`test/p2e2b-docentes-preferidos.test.js`; 7 vistos a falhar antes; dois mutantes vermelhos: docentes não passados na proposta, peso `docenteEvitar` a 0). Raiz 963/963 (antes de fechar), `cli` 927/927, `tsc` limpo, `npm run check` inteiro.
- **Escolha minha (sem decisão aberta):** o custo de «preferido» conta quando a turma tem docentes conhecidos e nenhum é preferido (os custos nunca são negativos, o que a poda precisa). Se o dono quiser outra regra, diz-se.
- **Não corrido:** o mock end-to-end, o site real, o macOS, o CI. **Notado e não mexido:** a CLI e o assistente ainda não perguntam nem mostram as preferências de docentes (só o `config.json`). **Próxima:** a P2e-3, depois a U11, a U12 e a C6.3.

## Round 302 — P2e-2a: os docentes no retrato (v2.0.302)

- **Pedido do dono:** `avança`, e `ok` às D298 a D301. `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `docentesDoEvento` (`src/horarios.js`) e `docentes` por turma no retrato (`src/retrato.js`); mudança de regra aceite (o retrato já não diz que nunca leva docentes). Os nomes ficam em `retratos/`; a proposta e a diferença de retratos não os mostram.
- **Testes:** 4 novos (`test/p2e2a-docentes-no-retrato.test.js`) e dois antigos ajustados; um mutante vermelho. Raiz 954/954, `tsc` limpo.
- **Não corrido:** a `cli/`, o mock end-to-end, o site real, o macOS, o CI. **Próxima:** a P2e-2b (custo dos docentes), depois a P2e-3, a U11, a U12 e a C6.3.

## Round 301 — P2e-1: custo de mudança de edifício (v2.0.301)

- **Pedido do dono:** `avança`, e `ok` às D294 a D297. `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `edificioDoTitulo` e o custo `mudancaEdificioMax` / `pesos.edificio` (3) em `src/custosDoDia.js`; peso em `src/otimizador.js` e `src/config.js`; docs e ROADMAP. Preferência ligada só com `mudancaEdificioMax` escrita (desvio das D295/D297, por confirmar).
- **Testes:** 6 novos (`test/p2e1-mudanca-de-edificio.test.js`), vistos a falhar antes; três mutantes vermelhos. Raiz 950/950, `tsc` limpo, `npm run check` inteiro.
- **Não corrido:** a `cli/`, o mock end-to-end, o site real, o macOS, o CI. **Próxima:** a P2e-2 (docentes), depois a P2e-3, a U11, a U12 e a C6.3.

## Round 300 — P2d-3: os motivos do horário na CLI (v2.0.300)

- **Pedido do dono:** `avança` (sem decisões abertas). `npm ci` na `cli/`; `bump-round --verify` e `check-manifest` limpos.
- **Feito:** nenhum código novo: a CLI já mostra as linhas `Horário: …` (fazem parte do texto da proposta). Teste novo `cli/test/p2d3-motivos-do-horario-na-cli.test.js` (2), visto vermelho com um mutante; passou logo ao escrever (nada mudou no código).
- **Corrido:** `cli` 927/927, `tsc` limpo. **Não corrido:** a CLI num Terminal.app, o mock end-to-end, o site real, o macOS, o CI. **Próxima:** a P2e, depois a U11, a U12 e a C6.3.

## Round 299 — P2d-2: os motivos do horário na proposta, no assistente e no otimizar (v2.0.299)

- **Pedido do dono:** `instala npm chicla e avança` (D292 e D293 aceites com as sugestões escritas). `npm install` na raiz (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `propostaDeTurmas` devolve `motivosDoHorario` quando algum custo do conjunto pesa; o assistente escreve uma linha `Horário: …` por motivo; o `otimizar` escreve as mesmas linhas. A proposta «vazia» ganhou `procuraCompleta`, `pontuacao` e `calendario` (só para o `tsc`).
- **Testes:** 3 novos (`test/p2d2-motivos-do-horario.test.js`), dois vistos a falhar antes. Raiz 944/944, `tsc` limpo, `npm run check` inteiro.
- **Não corrido:** mutantes de propósito, a `cli/`, o mock end-to-end, o site real, o macOS, o CI. **Próxima:** a P2d-3 (CLI), depois a P2e, a U11, a U12 e a C6.3.

## Round 298 — P2d-1: buracos, máximo por dia e almoço no otimizador (v2.0.298)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a P2d). `npm install` na raiz (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `src/custosDoDia.js` (`custosDoDia`, `validarCustosDoDia`): três preferências novas de `preferenciasHorario`, `buracoMaximo` (minutos), `maxHorasPorDia` (horas) e `almocoLivre` (`{ inicio, fim, minutos }`), com os pesos `buraco` (3), `diaCarregado` (5) e `almoco` (4). Dependem do horário inteiro de um dia (não de uma turma nem de um par), por isso a pesquisa exaustiva (`otimizarOpcoesExaustivo`, o oráculo) e a com poda só os contam nas folhas; o limite inferior deles é 0 e a poda continua exata. As horas indisponíveis não contam como aulas. O resultado traz `motivosDoHorario` só quando algum custo pesa (sem as preferências a saída é a de sempre). `src/config.js` valida os campos e os pesos novos; README e `docs/DESIGN-iA.md` ao dia. **Decisões novas:** D292 (partir a P2d) e D293 (o que cada custo quer dizer), por aceitar, com a sugestão escrita no ROADMAP.
- **Testes:** 14 na raiz (`test/p2d-custos-do-dia.test.js`, vistos a falhar antes, com o módulo por escrever); a equivalência com a exaustiva em 600 pedidos aleatórios (pesos fracionários, aulas inscritas e horas indisponíveis incluídos); sete mutantes vermelhos (buraco, dia e almoço no limite, indisponíveis a contar, a poda sem o custo do conjunto, a poda a cortar empates, a validação). Raiz 941/941, `tsc` limpo.
- **Não corrido:** a `cli/` (não mexida), o mock end-to-end, o site real, o macOS, o CI. **Limite:** os custos já mudam a escolha, mas nada os mostra ainda (P2d-2). **Próxima:** a P2d-2, depois a P2e (edifícios e docentes), a U11, a U12 e a C6.3.

## Round 297 — D291: o assistente mostra os avisos do leitor de .ics (v2.0.297)

- **Pedido do dono:** `ok` (D291 aceite).
- **Feito:** `linhasDeAvisosIcs` (`src/calendarioIcs.js`): uma linha «AVISO: calendário …» por aviso, sem quebras de linha e até 200 caracteres. O assistente escreve-as no fim da proposta (também recusada); o `otimizar` passou a usar a mesma função. A CLI guarda-as como texto da proposta (contrato fixado em `cli/test/assistente.test.js`).
- **Testes:** 5 na raiz (`test/d291-assistente-avisos-ics.test.js`, vistos a falhar antes) e 1 na `cli/`; 4 mutantes vermelhos. Raiz 927/927, `cli` 925/925, `tsc` limpo, `npm run check` inteiro.
- **Não corrido:** o site real, um `.ics` real, o ecrã da CLI em terminal real, o mock end-to-end, o macOS, o CI. **Próxima:** a P2d.

## Round 296 — D290: o otimizar mostra os avisos do leitor de .ics (v2.0.296)

- **Pedido do dono:** `ok` (D290 aceite). Corrigi a premissa: o assistente também não mostrava estes avisos.
- **Feito:** `sugerirOpcoes` devolve `calendarioAvisos` (só com calendário); o `main` do `otimizar` escreve `AVISO: calendário …` por cada evento que o leitor não contou (livre, dia inteiro, sem fim).
- **Testes:** 2 novos em `test/d289-otimizar-calendario.test.js` (vistos a falhar antes); 3 mutantes vermelhos. Raiz 922/922, `cli` 924/924, `tsc` limpo, `npm run check` inteiro.
- **Não corrido:** o site real, um `.ics` real, o mock end-to-end, o macOS, o CI. **Notado:** o assistente continua a não mostrar os avisos (**D291**).

## Round 295 — D289: o otimizar vê o calendarioIcs; README com as chaves (v2.0.295)

- **Pedido do dono:** `ok`, sem decisões abertas: a tarefa seguinte, a D289.
- **Feito:** `sugerirOpcoes` (`src/otimizar.js`) junta as horas ocupadas de um `.ics` (4.º argumento) às aulas fixas; um evento recusado pelo leitor lança, nomeando-o. O `main` lê `calendarios/<nome>` antes das credenciais e do browser e recusa com a razão; aceita `{ obter }` para os testes. README: `preferenciasHorario.indisponiveis` e `preferenciasHorario.calendarioIcs`, a linha do `otimizar` e a pasta `calendarios/` no aviso do `.gitignore`.
- **Testes:** `test/d289-otimizar-calendario.test.js`, 4 (vistos a falhar antes); 4 mutantes vermelhos (um só sobreviveu à primeira versão e levou ao `{ obter }`). Raiz 920/920, `cli` 924/924, `tsc` limpo, `npm run check` inteiro.
- **Não corrido:** o site real, um `.ics` real, o mock end-to-end, o macOS, o CI. **Notado:** o `otimizar` não mostra os avisos do leitor (**D290**); a CLI ainda não escolhe o `calendarioIcs`.

## Round 294 — D288: o assistente recusa um config.json inválido (v2.0.294)

- **Pedido do dono:** `instala npm chicla e avança`: D288 e D289 aceites com as sugestões; esta ronda faz a D288.
- **Feito:** `preferenciasDoConfig` (`src/assistente-cli.js`, exportada): sem `config.json` devolve `{}`; com o ficheiro presente e ilegível ou inválido recusa com o caminho e a razão, antes das credenciais e do browser. Antes devolvia `{}` em silêncio e a proposta saía sem as horas indisponíveis nem o calendário. `--listar` não usa preferências.
- **Testes:** `test/d288-assistente-config-invalido.test.js`, 5 (vistos a falhar antes); 2 mutantes vermelhos (engolir o erro; `main` sem a verificação). Raiz 916/916, `cli` 924/924 (depois de `npm ci --prefix cli`), `tsc` limpo, `npm run check` inteiro.
- **Não corrido:** o site real, o mock end-to-end, o macOS, o CI. **Próxima:** a **D289** (o `otimizar` e a documentação do `calendarioIcs`).

## Round 293 — P2c-2b-2: o assistente lê o calendário de calendarios/ (v2.0.293)

- **Pedido do dono:** `avança`, com a D286 e a D287 abertas: ambas aceites (a D286 sem mudança: o `.ics` solto fica só no `.gitignore`).
- **Feito:** `src/calendarioIcs.js` (novo): `validarCalendarioIcs` e `lerCalendario` (só o nome de um `.ics` de `calendarios/`; ficheiro normal, nunca ligação simbólica, até 1 MiB; falha com a razão). `src/config.js` valida `preferenciasHorario.calendarioIcs`; `config.example.json` mostra-a vazia; `prepararProposta` lê o ficheiro antes de abrir a plataforma e, se não puder, devolve `leitura-incompleta` («calendário: …») sem escrever nada; senão passa o texto à proposta (P2c-2b-1). Sem a chave nada muda. **A P2c-2b fica feita.**
- **Testes:** `test/p2c2b2-calendario-no-assistente.test.js`, 7 (vistos a falhar antes); 9 mutantes vermelhos (ligação simbólica, tamanho, não-ficheiro, `..` no nome, validação em falta, config sem validar, recusa ignorada, texto não passado à proposta, raiz errada). De ponta a ponta com as fixtures reais e `.ics` inventados.
- **Não corrido:** um `.ics` real, o site real, o mock end-to-end, o macOS, o CI. **Notado:** o `preferenciasDoConfig` do `assistente-cli` engole um config inválido (**D288**); `otimizar` e a documentação da chave (**D289**).

## Round 292 — P2c-2b-1: a proposta lê o .ics (v2.0.292)

- **Pedido do dono:** `ok` (aceita a D286 e avança para a P2c-2b). **D286 não é exequível:** a policy do chicla só aceita nomes exatos, não `*.ics`; experimentei, os dois `.ics` soltos entraram no zip, e desfiz. A P2c-2b parte-se em **P2c-2b-1** (esta) e **P2c-2b-2** (**D287**).
- **Feito:** `propostaDeTurmas` aceita `calendarioIcs` (texto): `lerIcs` na janela das datas das aulas, `eventosDeHoras` (`src/indisponiveis.js`) transforma as horas ocupadas em aulas fixas «Indisponível: nome», juntas às inscritas e às horas escritas à mão. Se o leitor recusar algum evento a proposta é `recusada`, sem escolhas nem config, e `calendario.recusados` diz porquê; `src/assistente.js` mostra a razão de cada um. Sem `calendarioIcs` nada muda.
- **Testes:** `test/p2c2b-proposta-calendario.test.js`, 5 (4 vistos a falhar antes). **Mutantes (6 vermelhos, 1 equivalente):** sem juntar o `.ics`, sem recusar, sem o nome, sem a mensagem do assistente, hora deslocada; o equivalente é a janela (só limita a expansão).
- **Não corrido:** o leitor com um `.ics` real, o assistente a sério, o mock end-to-end, o macOS, o CI. **Ainda não está ligado:** ninguém lê o ficheiro e o `config.json` não tem a chave (P2c-2b-2).

## Round 291 — a pasta calendarios/ fora do git e das entregas (v2.0.291)

- **Pedido do dono:** `ok` à **D285** (mudança de regra, pedida à parte na R290).
- **Feito:** `calendarios/` no `.gitignore` e em `paths` da `chicla.policy.json`; `test/calendarios-fora-da-entrega.test.js` (3 testes, como o dos `retratos/` e o da `release/`). **Verificado por fora:** com um `.ics` inventado em `calendarios/`, o `make-delivery` do chicla deixa-o fora do zip; sem a linha na policy entra.
- **Não corrido:** a `cli/` (não mexida), o mock end-to-end, o macOS, o CI. **Notado:** a policy não cobre `*.ics` soltos (**D286**, por responder).

## Round 290 — FREQ=DAILY no leitor de iCalendar (v2.0.290)

- **Pedido do dono:** `ok avança`, com a D283 e a D284 abertas: aceites com as sugestões, menos a pasta `calendarios/` na `.gitignore` e na `chicla.policy.json` (mudança de regra, pergunta à parte: **D285**). A P2c-2b fica à espera dela.
- **Feito:** `src/leitorIcs.js` expande `FREQ=DAILY` com `INTERVAL`, `UNTIL` (data, instante ou hora local) e `COUNT`, mais `EXDATE`; conta-se na hora de parede do fuso do evento (e no instante, em UTC), como o semanal. `FREQ=DAILY` com `BYDAY` continua recusado, com a razão. O teste que recusava `FREQ=DAILY` passou a recusar só `FREQ=MONTHLY` e o diário com `BYDAY`.
- **Testes:** 4 novos em `test/p2c2-leitor-ics.test.js` (vistos a falhar antes). **Mutantes (6 de 6 vermelhos, um fechado com teste):** `COUNT` com um a mais, `INTERVAL` ignorado, `UNTIL` ignorado, `BYDAY` aceite, `DAILY` não aceite, `UNTIL` só com data exclusivo.
- **Não corrido:** a `cli/` (não mexida), o leitor com um `.ics` real, o mock end-to-end, o macOS, o CI. **Notado:** duas cópias da regra do `UNTIL` no leitor.

## Round 289 — as notas fora da tarefa das rondas 287 e 288 (v2.0.289)

- **Pedido do dono:** `instala npm chicla e corrige as coisas notadas fora da tarefa na ronda anterior`; à lista numerada respondeu `ok` (pontos 1 a 3). `npm ci` na raiz e em `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `src/otimizar.js` ganha `sugerirOpcoes`, que junta as horas indisponíveis às aulas já inscritas como a proposta faz (P2c-1); o `main` usa-a e uma lista inválida lança. `src/assistente.js`: quando o nome da outra aula já tem «:» («Indisponível: Emprego»), a linha usa « — » em vez de um segundo «:». O ficheiro de estado perdeu os blocos «## Snapshot» e «## Next up» repetidos, arquivados em `docs/archive/status/status-archive-snapshot-next-up-duplicados-288.md`.
- **Testes:** `test/r289-notas-fora-da-tarefa.test.js`, 4 (3 vistos a falhar antes; o 4.º guarda que a linha sem «:» não mudou). **Mutantes (3 de 3 vermelhos):** sem juntar as indisponíveis, sem validar a lista, sempre «:».
- **Não feito (pontos 4 e 5 da lista):** `FREQ=DAILY`, fusos do Windows e `X-WR-TIMEZONE` no leitor de `.ics`: **D284**, por responder. **Não corrido:** `npm run otimizar` no site real, o mock end-to-end, o macOS, o CI no GitHub.

