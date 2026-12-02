<!-- CHANGELOG_FINGERPRINT: seq=172 file=SNIPER_PROJECT_STATUS-172.md app_sha256_12=c265d7534bf9 changelog_sha256_12=d9c0fa90af40 (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`

## Round 172 — D180: o rodapé tático a 80×24 (v2.0.172)

- **Pedido do dono:** aceitou a sugestão da D180 (opção 1) e disse `avança`. A T7 não arrancou: muda o que `npm run cli` faz por omissão e há duas decisões do dono (D181, D182), por isso fez-se só a D180 e deixaram-se as duas decisões por escrito.
- **CLI:** `ecra-tatico.js`: o `Rodape` do compacto escreve `q fechar` quando a `a` está viva; sem a `a`, e no ecrã completo, fica «q fechar (o bot continua)». A frase fica na ajuda `?`.
- **Testes:** 1 novo em `cli/test/ecra-tatico-automacao.test.js` (escrito antes e visto falhar); 2 estragos de propósito, os 2 apanhados. Núcleo 513, CLI 691; `typecheck` limpo.
- **Não feito:** a T7; nada visto num Terminal.app. **Abertas:** D181 e D182.

## Round 171 — migração da CLI para o estilo tático, T6: a automação (v2.0.171)

- **Pedido do dono:** `avança`; sem decisões abertas, foi a tarefa do «Next up» (T6). Instalado o que faltava no início da sessão; `bump-round --verify` e `check-manifest` limpos.
- **CLI:** `cli/src/ecra-tatico-automacao.js` (novo): `FluxoAutomacaoTatico` com o plano (o que muda no computador, a hora H, o aviso, o modo, o estado já instalado numa linha), o «sim» que instala e o «remover» (só com algo instalado), a ação a correr com o contador e o Esc desligado, e o fim (pronto, removida, falha por passo com frases fixas, o despertar com frase própria); o motivo vem limpo de escapes. `ecra-tatico.js`: tecla `a` (`abrir-automacao`), ecrã `automacao` todo do fluxo, `a automação` no rodapé só quando está viva. `entrada.js`: só passa a automação onde o plano é ok e nunca no `--demo`. `ecra-tatico-ensaio.js` exporta `Tecla`, `linha` e `titulo`.
- **Testes:** 22 novos em `cli/test/ecra-tatico-automacao.test.js` (escritos antes e vistos falhar; `ler` e `acao` sempre falsos); 15 estragos de propósito, 4 escaparam à primeira e levaram a testes novos ou reforçados. Núcleo 513, CLI 690; `typecheck` limpo. Um teste antigo do rodapé (D160) falhou por o `a` o encher: o modelo puro (sem `vivas`) não mostra o `a`.
- **Não feito:** nada visto num Terminal.app; a automação nunca correu a sério; a sequência guiada do onboarding no tático; T7 e T8. **Aberta:** D180 (o rodapé a 80×24).

## Round 170 — migração da CLI para o estilo tático, T5b: o fluxo do ensaio e a tecla `e` (v2.0.170)

- **Pedido do dono:** `instala npm chicla e avança`; sem decisões abertas, foi a tarefa do «Next up» (T5b). Instalados o `chicla` 0.4.0 (global) e as dependências da raiz e de `cli/` (`npm ci`); `bump-round --verify` e `check-manifest` passaram no início.
- **CLI:** `FluxoEnsaioTatico` (em `cli/src/ecra-tatico-ensaio.js`): o «sim» escrito (máx. 20 caracteres), o lançamento único do processo, o relógio do spinner (ou o redesenho do registo a 10 por segundo com `--no-motion`), o registo limitado a 500 linhas, o Esc que pára o processo e volta (desmontar a correr também o pára, só uma vez) e o erro ao lançar sem a mensagem. `ecra-tatico.js`: ação `abrir-ensaio` (tecla `e`, só no estado, com `lancarEnsaio` e fora da janela da hora H), o ecrã `ensaio` fica todo para o fluxo, e o rodapé só mostra `e ensaio` quando há lançador. `bloqueioDoEnsaio` passou para `ensaio.js` (o `app-estado.js` reexporta-o até à T8). `entrada.js` passa `lancarEnsaio` e `semMovimento` ao tático.
- **Testes:** 18 novos em `cli/test/ecra-tatico-ensaio-fluxo.test.js` (escritos antes e vistos falhar; lançador sempre falso, nada de rede nem de processos); 6 estragos de propósito, o do limite de 500 linhas só foi apanhado depois de reforçar o teste. Núcleo 513, CLI 668; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; o ensaio real não correu; a sequência guiada do onboarding no tático; T6 a T8.

## Round 169 — migração da CLI para o estilo tático, T5a: a vista do ensaio (v2.0.169)

- **Pedido do dono:** `avança`; sem decisões abertas, foi a tarefa do «Next up» (T5). Para caber numa ronda, a T5 partiu-se em T5a (a vista) e T5b (o fluxo e a ligação ao anfitrião); só se fez a T5a, como na T4a.
- **CLI:** `cli/src/ecra-tatico-ensaio.js` (novo): o `EcraEnsaioTatico` desenha o aviso do site real com o «sim» escrito e o cursor, o bloqueio (só o motivo e o Esc), o ensaio a correr (a UC em curso, o spinner de pontos, as últimas linhas do registo sem a hora) e o fim (resumo por UC com ✓ ○ ✗, totais e «Nada foi inscrito»; o erro ao arrancar, o sinal, o código ≠ 0 com o registo e o fim sem resumo), sempre com o fundo todo pintado e a lista a caber com «… +N abaixo». Recebe tudo por propriedades: não lança o processo, não lê ficheiros (regra 2), não trata do teclado e ainda não está ligado ao anfitrião, por isso nada muda na CLI que o dono vê. Reaproveita as funções puras de `ensaio.js` e `movimento.js`.
- **Testes:** 28 novos em `cli/test/ecra-tatico-ensaio.test.js` (escritos antes do código e vistos falhar); 8 estragos de propósito (spinner que não pára com `--no-motion`, a hora à vista, o bloqueio a prometer Enter, «Há falhas» sempre, o registo do princípio em vez do fim, um `import` de `child_process`, a lista sem janela, o sinal ignorado), os 8 apanhados. Núcleo 513, CLI 650; `typecheck` limpo.
- **Não feito:** o «sim» escrito, o lançamento e a paragem do processo, o relógio do spinner, a tecla `e` no anfitrião e o bloqueio por grupos por escolher (T5b); nada visto num Terminal.app; T6 a T8.
- **Notado fora da tarefa:** `bloqueioDoEnsaio` vive no `app-estado.js` antigo; a T5b reaproveita-o e só no T8 se decide onde fica.

## Round 168 — migração da CLI para o estilo tático, T4c: a gravação das turmas (v2.0.168)

- **Pedido do dono:** `avança`; sem decisões abertas, foi a tarefa do «Next up» (T4c). Fecha a T4.
- **CLI:** `cli/src/ecra-tatico-turmas.js` (`g` no fim, com alguma escolha, chama o gravador uma só vez; depois de um erro deixa tentar outra vez; a vista mostra «Gravado em config.proposto.json (N grupo(s))» e «O config.json não foi tocado», ou só uma mensagem fixa do erro, nunca a do erro verdadeiro), `cli/src/ecra-tatico.js` (passa `gravarTurmas` e a `janela`), `cli/src/entrada.js` (passa `gravarTurmas` ao `--tatico`, nunca ao `--demo`). Grava com o `gravar-escolhas.js` de sempre (D114): só `config.proposto.json`, nunca o `config.json` (regra 2). Dentro da janela da hora H (D160) o `g` não grava nem é prometido, mesmo com o ecrã já aberto.
- **Testes:** 8 novos em `cli/test/ecra-tatico-turmas-gravar.test.js` (escritos antes do código e vistos falhar; um deles corre o gravador verdadeiro numa pasta temporária); 1 ajuste em `ecra-tatico-turmas.test.js` (a vista pode dizer «O config.json não foi tocado»). 6 estragos de propósito; 1 escapou (gravar antes do fim) e deu um teste novo, e os 6 passaram a ser apanhados. Núcleo 513, CLI 622; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; nada gravado num `config.proposto.json` real; o `ecra-turmas.js` antigo continua a ser quem lê a proposta até ao T8; T5 a T8.

## Round 167 — migração da CLI para o estilo tático, T4b: o teclado das turmas e a tecla `t` (v2.0.167)

- **Pedido do dono:** `instala npm chicla e avança`; sem decisões abertas, `avança` foi a tarefa do «Next up» (T4b). Para caber numa ronda, a T4b partiu-se em T4b (o estado, o teclado e a tecla `t`) e T4c (a gravação, `g`); só se fez a T4b.
- **CLI:** `cli/src/ecra-tatico-turmas.js` (`reduzirTurmas`, o estado puro: ↑↓, Espaço, Enter só com marcas, `s` salta; e o `FluxoTurmasTatico`, que guarda o estado numa referência e trata do Esc), `cli/src/ecra-tatico.js` (`t` abre as turmas e lê a proposta de cada vez; só vive com leitor e fora da janela da hora H, D160; com as turmas abertas só o `q` é do anfitrião; uma leitura que rebenta mostra «Não consegui ler a proposta.», nunca a mensagem), `cli/src/entrada.js` (passa `lerTurmas` ao `--tatico`, nunca ao `--demo`), `cli/src/ecra-tatico-ajuda.js` (linha `t turmas`, só quando a tecla é viva). O rodapé e a ajuda só prometem `t` quando funciona. Nada grava: o ecrã antigo continua a ser o que grava.
- **Testes:** 14 novos em `cli/test/ecra-tatico-turmas-teclado.test.js` (escritos antes do código e vistos a falhar); 6 estragos de propósito (sem a guarda da janela, Enter sem marcas, `q` nas turmas, mensagem do erro à vista, `t` sempre viva, não reler a proposta), os 6 apanhados. Núcleo 513, CLI 614; `typecheck` limpo.
- **Não feito:** a gravação `g` em `config.proposto.json` (T4c); nada visto num Terminal.app; T5 a T8.
- **Notado fora da tarefa:** se a janela da hora H abrir com as turmas já abertas, o ecrã não fecha sozinho; é inofensivo enquanto nada grava, mas a T4c tem de recusar gravar dentro da janela.

## Round 166 — migração da CLI para o estilo tático, T4a: a vista das turmas (v2.0.166)

- **Pedido do dono:** `instala npm chicla. Não faças a t4 toda, começa apenas a trabalhar e entrega só uma pequena parte.` Sem decisões abertas; a T4 partiu-se em T4a (a vista) e T4b (a ligação ao anfitrião e ao teclado), e só se fez a T4a.
- **CLI:** `cli/src/ecra-tatico-turmas.js` (novo): o `EcraTurmasTatico` desenha a escolha de um grupo (cursor, ordem das marcas, janela em torno do cursor com «… +N acima/abaixo»), o fim («ORDEM ESCOLHIDA», os por escolher, as já preenchidas) e o aviso de erro ou de proposta vazia, sempre com o fundo todo pintado. Recebe tudo por propriedades: não lê nem grava ficheiros (regra 2), não trata do teclado e ainda não está ligado ao anfitrião, por isso nada muda na CLI que o dono vê.
- **Testes:** 17 novos em `cli/test/ecra-tatico-turmas.test.js` (escritos antes do código e vistos a falhar); 3 estragos de propósito (a tecla `g` sempre visível, a janela que não segue o cursor, um `import` de `fs`), os 3 apanhados. Núcleo 513, CLI 600; `typecheck` limpo.
- **Não feito:** o estado da escolha e o teclado, a tecla `t` no anfitrião, a gravação (T4b); nada visto num Terminal.app; T5 a T8.
- **Notado fora da tarefa:** o `ecra-turmas.js` antigo continua a ser quem lê a proposta (`lerProposta`); a T4b reaproveita-o e só no T8 se decide onde essa leitura fica.

## Round 165 — migração da CLI para o estilo tático, T3b: o fluxo das credenciais (v2.0.165)

- **Pedido do dono:** `instala npm chicla e avança`; sem decisões abertas, `avança` foi a tarefa do «Next up» (T3b).
- **CLI:** `cli/src/ecra-tatico-credenciais.js` (novo: o ecrã de cada passo, confirmar, utilizador, palavra-passe sem eco, feito e erro, e o fluxo que trata das teclas), `cli/src/ecra-tatico.js` (`c` no arranque abre o fluxo; `acaoDaTecla` ganha `comFluxo`; relê as credenciais ao terminar), `cli/src/ecra-tatico-arranque.js` (o rodapé só promete `c credenciais` se há como escrever; exporta as peças comuns), `cli/src/entrada.js` (passa o escritor e o leitor ao `--tatico`, nunca ao `--demo`). Escreve com o `escrever-env.js` de sempre (D107, D109 a D112); o fluxo antigo (`fluxo-credenciais.js`, `campo-escondido.js`) fica até ao T8.
- **Testes:** 14 novos em `cli/test/ecra-tatico-credenciais.test.js`; 15 estragos de propósito, 13 apanhados; os 2 que escapam são equivalentes (o apagar explícito da palavra-passe ao entregar e ao cancelar não se vê por fora: a referência morre com o componente). Dois estragos escaparam primeiro e deram testes (Enter com campo vazio, Backspace). Núcleo 513, CLI 583; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; nada corrido contra o `.env` real (os testes usam escritores de mentira); a consola `l` com máscara, as vagas e sobreposições (opção 3 da D117); a sequência guiada depois do arranque (T4 a T6); T4 a T8.
- **Notado fora da tarefa:** o Enter do arranque continua a ir direto ao estado (a sequência guiada vem com T4 a T6); o `ecra-boas-vindas.js` antigo ainda diz «contra o mock» (D138) e sai em T8.

## Round 164 — migração da CLI para o estilo tático, T3a: primeiro arranque (v2.0.164)

- **Pedido do dono:** `avança` (o T3, partido em T3a e T3b por ser grande demais para uma ronda).
- **CLI:** `cli/src/ecra-tatico-arranque.js` (boas-vindas, barra de passos, arranque), `cli/src/ecra-tatico.js` (ecrãs `boas-vindas` e `arranque` no encaminhamento; props `arranque`, `boasVindas`, `comAutomacao`), `cli/src/entrada.js` (passa-os ao `--tatico`, nunca ao `--demo`).
- **Testes:** 27 novos em `cli/test/ecra-tatico-arranque.test.js`; 11 estragos de propósito, todos apanhados. Núcleo 513, CLI 569; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; a tecla `c` das credenciais (T3b); a sequência guiada (T4 a T6); T4 a T8.

## Round 163 — migração da CLI para o estilo tático, T2: detalhes e paleta (v2.0.163)

- **Pedido do dono:** `ok` (D179 aceite; avançar para o T2).
- **CLI:** `cli/src/ecra-tatico-detalhes.js` (detalhes `d`), `cli/src/ecra-tatico-paleta.js` (paleta `:` e `reduzirPaleta`), `cli/src/ecra-tatico.js` (encaminhamento por `ecra`; `TECLAS_VIVAS` = `? d : q`), `cli/src/ecra-tatico-ajuda.js` (lista `d` e `:`), `cli/src/pecas-taticas.js` (`COR_DO_ESTADO`), `cli/src/entrada.js` (passa os caminhos lidos).
- **Testes:** 18 novos em `cli/test/ecra-tatico-detalhes-paleta.test.js` e os de encaminhamento reescritos; 10 estragos de propósito, todos apanhados. Núcleo 513, CLI 542; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; a consola `l` (precisa de máscara, D136) fica para uma ronda própria; T3 a T8.

## Round 162 — migração da CLI para o estilo tático, T1: a ajuda e o encaminhamento (v2.0.162)

- **Pedido do dono:** `instala npm chicla`; a CLI ainda não foi migrada por inteiro para o estilo tático, que substitui por completo o antigo: pôr isso no roadmap e começar.
- **Roadmap:** **D178** (decidida pelo dono) e **D179** (sugestão por confirmar), e o plano «Migração da CLI para o estilo tático (C3.8b)» com os passos T1 a T8 (T7 troca a entrada, T8 apaga o antigo só com o `ok` do dono).
- **T1 (CLI):** `cli/src/pecas-taticas.js` (Titulo, Selo, EtiquetaDoModo, Cabecalho e o aviso de tamanho, tirados do `ecra-tatico.js`); `cli/src/ecra-tatico-ajuda.js` (a ajuda `?` em tático: modo honesto, os cinco estados dos alvos, hora H e prontidão, teclas); `cli/src/ecra-tatico.js` (`acaoDaTecla`, `TECLAS_VIVAS`, a ajuda por cima do estado; o rodapé do `AppTatico` só mostra `?` e `q`).
- **Testes:** 17 novos em `cli/test/ecra-tatico-ajuda.test.js`; 8 estragos de propósito, todos apanhados. Testes: núcleo 513, CLI 524; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; T2 a T8; `npm run cli` sem `--tatico` continua no estilo antigo (D179, a).
- **Notado fora da tarefa:** a `cli/` precisa de `npm --prefix cli ci` antes dos testes da CLI; o `textoDaAjuda` antigo sai em T8.

## Round 161 — limpeza e organização dos docs (v2.0.161)

- **Pedido do dono:** uma ronda de limpeza e organização dos docs e, a seguir, passar aos gates dele.
- **Feito (só docs; nada apagado):** `README.md` (a linha do `npm run cli` descreve a CLI de hoje, com as teclas e as opções; a estrutura ganhou a `cli/` e os 25 ficheiros de `src/` que faltavam); `docs/DESIGN-CLI.md` (o movimento passa de arco a pontos nas três linhas que ainda diziam arco); `ROADMAP.md` (D176 acrescentada, que só estava no CHANGELOG e no estado; D131 marcada como substituída pela D176; D123 anotada com a D177); `docs/NOTAS-DE-DESENVOLVIMENTO.md` (aviso de que é um diário histórico); ficheiro de estado (gates por ordem de ronda, sem perder nenhum; a «Próxima tarefa» deixa de propor o que saiu na R129; o gate da R158 já diz «spinner»); `chicla archive`: as rondas 150 e 151 do CHANGELOG foram para `docs/archive/changelog/` e a linha «Done» da R151 para `docs/archive/status/`.
- **Ficheiros de código: zero.**
- **Verificado:** `chicla bump-round --verify`, `chicla check-manifest`, `chicla doctor`; testes sem alteração (núcleo 513, CLI 507); as teclas e opções do README conferidas com `app-estado.js` e `entrada.js`.
- **Não corri:** nada que prove que as descrições novas do README (feitas a partir do cabeçalho de cada ficheiro) estão certas em todos os pormenores; o dono pode apontar o que não bate.
- **Nota:** o `chicla doctor` avisa que o `CLAUDE.md` difere dos modelos do kit; são edições do projeto, permitidas, e não lhe toquei.

## Round 160 — o spinner de pontos no lugar do arco (D177) (v2.0.160)

- **Pedido do dono:** preferiu o spinner de pontos «em todo lado» por se enquadrar melhor com a nova estética, e pediu a troca já, sem esperar pelo gate da R159. Mudança de uma decisão dele (D128/D129: o arco), por isso a D177.
- **D177 (decidida pelo dono):** a rotação de «a trabalhar» passa do arco `◜◝◞◟` para `⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏`. O brilho, o ritmo (D176) e o `--no-motion` ficam. Só o ensaio a correr tem «a trabalhar», por isso é o único sítio onde se vê.
- **Feito:** em `movimento.js`, `ARCO` passa a `PONTOS` e `fotogramaDoArco` a `fotogramaDosPontos`; comentários corrigidos em `entrada.js` e `ecra-ensaio.js`; três linhas de `docs/DESIGN-CLI.md` (inclui tirar a D131, já caída na D176).
- **Ficheiros de código: três** (`movimento.js`, `entrada.js`, `ecra-ensaio.js`; os dois últimos só em comentários).
- **Testes:** nenhum novo; os que fixavam o arco foram reescritos (`movimento.test.js`, `sem-spinner-de-pontos.test.js`, este agora guarda que o arco e a barra `░` não voltam) e vistos falhar (5) antes da mudança. Não fiz estrago de propósito. Núcleo 513, CLI 507; `typecheck` limpo.
- **Não corri:** nada num Terminal.app; o dono ver como os pontos se desenham e se não soluçam.
- **Nota:** a D176 (R159) não está escrita no `ROADMAP.md` (só no CHANGELOG e no ficheiro de estado); não a acrescentei. O `SIMBOLOS.aTrabalhar` já não existe (tirado na R129); a nota da R158 está desatualizada.

## Round 159 — o movimento a 10 por segundo em qualquer modo (D176) (v2.0.159)

- **Pedido do dono:** perguntou porque é que o arco não está sempre a 10 por segundo; disse que o computador tem potência de sobra e que a 1 por segundo a aplicação parece «soluçar». Mudança de uma regra da D128 (1 por segundo no dia D), decidida por ele.
- **D176 (aceite pelo dono):** o arco, o brilho e o redesenho do registo do ensaio correm a 10 por segundo, na simulação e na gravação real. O limite de 10 por segundo mantém-se; só cai o ritmo lento do dia D. `--no-motion` continua a parar tudo.
- **Feito:** `intervaloDeMovimento` devolve sempre 100 ms (o parâmetro `modo` fica no contrato, sem efeito); comentário e `docs/DESIGN-CLI.md` (duas linhas) corrigidos.
- **Ficheiros de código: um** (`movimento.js`).
- **Testes:** os quatro que fixavam o ritmo lento passaram a fixar o novo (nenhum teste novo: reescritos), vistos falhar antes da mudança; um estrago de propósito (voltar ao 1 s fora da simulação) apanhado. Núcleo 513, CLI 507.
- **Não corri:** nada num Terminal.app; o dono ver se deixa de soluçar.

## Round 158 — o ensaio a correr redesenha no máximo 10 vezes por segundo, no total (v2.0.158)

- **Pedido do dono:** `ok avança`: aceita a D173 e a tarefa sugerida, limitar o total de redesenhos do ensaio (notado na R128).
- **Medido antes de mexer:** com o arco a andar e o registo a encher, os dois temporizadores (o do arco e o das linhas, 100 ms cada) somavam-se; o teste novo ficou vermelho em simulação e no dia D (o registo redesenhava a 10 por segundo mesmo com o ritmo lento).
- **Feito:** um só ritmo. O `EcraEnsaio` tem o único relógio (`useFotograma`, 100 ms em simulação, 1 s no dia D) e passa o fotograma ao `ATrabalhar` (prop nova `fotograma`; sem ela o `ATrabalhar` continua com o relógio próprio, como nos outros usos). Com o arco a andar, o relógio redesenha também o registo; com `--no-motion` o registo agenda o seu próprio redesenho ao mesmo ritmo (antes fixo em 100 ms, agora `intervaloDeMovimento(modo)`). A linha mais recente aparece dentro de um tique.
- **Ficheiros de código: dois** (`ecra-ensaio.js`, `movimento.js`).
- **Testes:** 6 novos (CLI 507, núcleo 513), escritos antes e vistos falhar os que medem o total. 5 estragos de propósito: 4 apanhados; o que escapou (não passar `fotograma` ao arco) é praticamente equivalente, porque os dois relógios de 100 ms disparam juntos e o React junta-os num redesenho; o teste do `ATrabalhar` com `fotograma` de fora guarda o contrato.
- **Não corri:** o `ensaio` real (site real, Mac); a contagem é a do `ink-testing-library`, não a de um Terminal.app.
- **Nota:** o spinner de pontos `SIMBOLOS.aTrabalhar`, notado na R128 como sem uso, continua por tirar.

## Round 157 — o passo «Automação» na barra do onboarding (v2.0.157)

- **Pedido do dono:** `avança para a barra` (a candidata da R157 que a R156 deixou notada).
- **Feito:** a barra «Conta · Turmas · Ensaio · Pronto» ganha «Automação» antes de «Pronto» quando a automação existe, com «Passo n de 5». Decide-o o `app-estado.js` uma só vez (`lerAutomacao().plano.ok`, isto é, macOS; uma leitura que lança conta como «não existe»); é o mesmo critério que já abria o ecrã na sequência guiada (R156), agora com uma só fonte. Fora do macOS a barra fica nos quatro passos de sempre. O passo nunca conta como feito (o onboarding não lê o computador). A linha do passo cabe inteira em 80 colunas.
- **Ficheiros de código: três** (`onboarding.js`, `ecra-boas-vindas.js`, `app-estado.js`).
- **Testes:** 5 novos (CLI 501, núcleo 513), escritos antes e vistos falhar. 7 estragos de propósito, todos apanhados. Os testes que contavam «de 4» passam a fixar a leitura da automação (`lerAutomacao` falso em `boas-vindas.test.js`), para não dependerem do sistema onde correm: num Mac a barra teria cinco passos.
- **Não corri:** nada num Mac real.

## Round 156 — a automação sem o ecrã parado, na sequência guiada e sem o segundo arranque (v2.0.156)

- **Pedido do dono:** `instala npm chicla` e corrigir as três limitações da R155: (1) o ecrã fica parado enquanto a janela de administrador está aberta, até 2 minutos; (2) a automação não está na sequência guiada do primeiro arranque; (3) o `kickstart -k` logo a seguir ao `bootstrap` reinicia o agendador uma segunda vez.
- **1, ecrã vivo:** o `pmset` por `osascript` corria com `execFileSync`, que pára o processo todo (relógio, teclas, redesenho). Passa a `execFile` com promessa (`criarPrivilegiado`, a validação de `comandoAdministrador` mantém-se antes de correr); `instalar` e `remover` passam a `async`. O ecrã mostra «À espera há N s» a avançar sozinho, e o Esc fica desligado enquanto a janela do macOS está aberta (`aoOcupar` → `app-estado.js`), para a ação não acabar sem ninguém a ver. Uma ação que rejeita mostra a falha; uma promessa que cumpre depois de o ecrã fechar não desenha nada.
- **2, sequência guiada:** depois do ensaio, o Esc abre a automação (só se `lerAutomacao().plano.ok`, isto é, no macOS; noutros sistemas, ou se a leitura lançar, a sequência acaba no ensaio como na D130). O Esc na automação acaba o onboarding; `s` nas boas-vindas salta-a também. A barra «Conta · Turmas · Ensaio · Pronto» não mudou.
- **3, um só arranque:** o `kickstart -k` saiu de `instalar`: o plist tem `RunAtLoad`, por isso o `bootstrap` já arranca o agendador. Um teste garante que o modelo do plist mantém `RunAtLoad` (é isso que torna a remoção segura). `docs/AUTOMACAO-MACOS.md` perdeu a mesma linha.
- **Ficheiros de código: três** (`automacao.js`, `ecra-automacao.js`, `app-estado.js`).
- **Testes:** 14 novos (núcleo 513, CLI 496), escritos antes e vistos falhar. Dois testes correm um `osascript` falso (um script `sleep`/`exit 1` no `PATH`) para provar que o ciclo de eventos fica livre e que o cancelamento da janela chega ao ecrã. 14 estragos de propósito: 13 apanhados; o que escapou (`if (!vivo.current) return`) é equivalente, porque o React 19 ignora um `setState` depois de desmontar; a guarda fica por defesa.
- **Não corri:** nada num Mac real (o `osascript` verdadeiro, o `launchctl` e o diálogo do macOS só existem lá); `agendar.js` de ponta a ponta. O que o `lock` faz quando se reinstala com o agente já a correr (o `bootout` de antes do `bootstrap` mata o agendador antigo) continua por ver num Mac.

## Round 155 — o ecrã de automação: a CLI instala o agente e agenda o despertar do Mac (v2.0.155)

- **Pedido do dono:** escolheu o ecrã de automação (opção 2 da D117) e disse que o utilizador não tem de copiar comandos: a CLI faz tudo, com `sudo` ou o que for preciso.
- **Feito (D173, D174, D175):** tecla `a` no ecrã de estado abre o ecrã de automação (`cli/src/ecra-automacao.js`). Mostra a hora H, os passos e o que já está no computador; com «sim» + Enter faz tudo: cria a pasta dos registos, escreve o plist a partir do modelo `docs/pt.sniper.agendar.plist` (caminhos escapados em XML, 0644, atómico), valida com `plutil`, descarrega o que lá estivesse, carrega com `launchctl bootstrap`, arranca com `kickstart -k` e agenda o despertar com `pmset`. «remover» descarrega, apaga o plist e cancela o despertar (só se existir, para não pedir a palavra-passe à toa). `cli/src/automacao.js` tem a lógica, com `executar` e `privilegiado` injetados.
- **Administrador sem `sudo` na CLI:** o `pmset` corre por `osascript … with administrator privileges`, que abre a janela do macOS; a CLI nunca vê a palavra-passe. `comandoAdministrador` só aceita `pmset schedule [cancel] wakeorpoweron <data>` com a data validada.
- **Corrigido:** o despertar é 90 minutos antes da hora H, não 5–10 (o agendador só dá o arranque por bom até T-60); `docs/AUTOMACAO-MACOS.md` corrigido e com uma secção nova «Pela CLI».
- **Decisão a confirmar:** D173 (a CLI lê o dia e a hora do `config.json`, e só isso).
- **Ficheiros de código: sete** (`automacao.js`, `ecra-automacao.js` novos; `app-estado.js`, `ecra-estado.js`, `entrada.js` com edições pequenas), acima do limite de três: o ecrã e a lógica não se separavam sem deixar código morto.
- **Testes:** 43 novos (`cli/test/automacao.test.js`, `cli/test/ecra-automacao.test.js`), escritos antes e vistos falhar (módulo inexistente). 17 estragos de propósito: 16 apanhados; seis escaparam à primeira (quatro eram testes cegos meus: um `findIndex` a dar -1 passava qualquer `<`, e o `semCor` tirava o escape que o teste devia ver) e foram reforçados; **um escapou por ser equivalente** (tirar `limparLinha` do motivo: o Ink já tira os escapes, visto a desenhar o quadro). O plist gerado com um caminho com `&` e `<` foi lido por fora com o `plistlib` do Python.
- **Não feito:** **nada correu num Mac real** (`launchctl`, `plutil`, `pmset` e `osascript` não existem neste sandbox, só os testes com executor falso): o dono tem de abrir `npm run cli`, carregar em `a` e ver o fluxo; os comandos do sistema são síncronos, por isso o ecrã não se redesenha enquanto a janela de administrador está aberta (máximo 2 minutos); a automação não entra na sequência guiada do primeiro arranque; o `agendar.js` não correu de ponta a ponta.
- **Notado fora da tarefa (não mexido):** o `kickstart -k` logo a seguir ao `bootstrap` (que já arranca por `RunAtLoad`) reinicia o agendador uma segunda vez, como o documento já mandava; fica por ver num Mac se o `lock` aguenta bem esse reinício.

## Round 154 — as três verificações correm todas e guardam o resultado (v2.0.154)

- **Pedido do dono:** `instala npm chicla e avança`; sem decisões abertas, a R154 de «Next up» pedia o `ok` do dono (mexe no caminho do dia D) e o dono disse `ok`.
- **Feito (D135):** `executarVerificacoesDetalhe` em `src/pontosControlo.js` corre `preflight --login` (Sessão), `verificar` (Horários) e `deriva` (Página) **todas**, sem parar à primeira falha, e devolve `{ ok, verificacoes: [{ nome, ok }] }`; um comando que lança ou não arranca conta como falha dessa verificação e as seguintes correm na mesma. `executarVerificacoes` continua a existir e devolve só o booleano (`.ok`). No `agendar.js` o `verificar` de cada ponto de controlo chama o detalhe e marca cada resultado com o `marcarProntidao` que já existia (`Sessão`, `Horários`, `Página`), por isso o `agendador.estado.json` ganha essas três entradas em `prontidao` sem campo novo e sem mudar a lista branca; a CLI já lia esses nomes (`VERIFICACOES` em `cli/src/dados-tatico-real.js`).
- **Mudança de comportamento no dia D:** quando uma verificação falha, as outras duas passam a correr na mesma (antes paravam). O resultado do ponto continua a ser o mesmo: vermelho se alguma falhar, e o push continua a ser enviado uma vez por ponto. O custo é, no pior caso, duas verificações a mais por ponto.
- **Ligado:** se o monitor ou o computador já falharam, as três verificações não correm e não são marcadas (como antes: o ponto fica vermelho sem as correr).
- **Testes:** 4 testes novos em `test/checkpoints.test.js` (o antigo «para na primeira falha» foi trocado), 1 em `test/agendar.test.js` (a ligação); falharam antes do código e o teste de «não para» ficou vermelho ao voltar a parar à primeira falha de propósito; o da ligação ficou vermelho ao tirar a linha do `marcarProntidao`.
- **Não feito:** `agendar.js` não correu de ponta a ponta; `npm run ensaio` não foi corrido; nada visto num Terminal.app, por isso o «EM POSIÇÃO» com dados reais é gate do dono.
- **Notado fora da tarefa (não mexido):** nada novo.
- **Testes:** núcleo 509 → 513, CLI 439, `typecheck` e `npm run check` limpos.

## Round 153 — os pontos de controlo passam a minutos (v2.0.153)

- **Pedido do dono:** `ok` à R152 e, à pergunta sobre a **D172**, «Eu escolheria minutos». A **D171** fica aceite pelo `ok`.
- **Feito (D172):** `PONTOS` em `src/pontosControlo.js` passa de 60, 10 e 2 **segundos** para 60, 10 e 2 **minutos** antes da hora H (3 600 000, 600 000 e 120 000 ms). Com isto o T-60 do `agendar.js` (heartbeat, `esperarCondicoesDeArranque` até T-60 = 60 minutos) e o das docs e do modelo dizem a mesma coisa. O ecrã tático lê `PONTOS` do núcleo e passa sozinho a mostrar, para H 11:00, `10:00:00`, `10:50:00` e `10:58:00`. `test/checkpoints.test.js`: o tempo de zero passou a uma hora H a 3 horas (o `alvo: 100_000` fixava os segundos); 2 testes novos (os valores de `PONTOS`; com a hora H a 90 minutos o T-60 já passou e o controlo recusa-se a começar), vistos falhar antes da mudança; o teste do ecrã tático ajustado (`15:46:00`, `16:36:00`, `16:44:00` para H 16:46).
- **Consequências a ver (não mexidas):** (1) com os pontos em minutos, o `agendar` só aceita arrancar com mais de 60 minutos de folga: arrancado depois do T-60 recusa o controlo («ponto de controlo ultrapassado»), como já era a regra do prazo de arranque; (2) `warmupMinutos` do `config.json` maior que 2 faz o aquecimento começar logo a seguir ao T-2; (3) o runbook diz «Em T-60, T-10 e T-2 chega um push»: agora é verdade em minutos.
- **Não feito:** `Sessão`, `Horários` e `Página` (D135) continuam por escrever (R154: o `executarVerificacoes` para à primeira falha e só devolve um resultado conjunto); `agendar.js` não correu de ponta a ponta; nada visto num Terminal.app.
- **Testes:** núcleo 507 → 509, CLI 439 (um ajustado), `typecheck` limpo.

## Round 152 — o ecrã tático lê dados reais (v2.0.152)

- **Pedido do dono:** `instala npm chicla e avança`; sem decisões abertas, `avança` foi a R152 de «Next up».
- **Feito (D134):** `cli/src/dados-tatico-real.js` (`lerDadosTatico`, `estadoTaticoReal`, `VERIFICACOES`): só leitura de `agendador.estado.json`, `estado.json` e do fim do `agendador.log`; valida de novo a lista branca e a versão; nunca lança. `npm run cli -- --tatico` passa a mostrar estes dados, lidos a cada segundo; os dez estados fixos do modelo ficam em `--tatico --demo` (**D171**). Mapa: `fase` dá o veredicto (A ARRANCAR, A AGUARDAR, NÃO PRONTO, A INSCREVER, ATENÇÃO, FALHA, SIMULADO, CONCLUÍDO, INCOMPLETO, PARADO, SEM DADOS); os alvos vêm do `estado.json` com a classificação do núcleo (uma simulação nunca é «inscrita»; falhado ganha a incerto); `PARADO` também quando o PID do ficheiro já não existe a meio da corrida (`kill(pid, 0)`, sem sinal; PID desconhecido não acusa nada); sem modo no ficheiro mostra GRAVAÇÃO REAL. Honesto antes de bonito: as verificações Sessão, Horários e Página (D135) aparecem como «sem dados» (`·`, `3/6`), por isso hoje o ecrã nunca diz «EM POSIÇÃO»; sem alvos ou com o `estado.json` ilegível nunca diz «CONCLUÍDO». `ecra-tatico.js`: `null` = sem dados, dia da hora H (`15/02`) em vez de «hoje», `AppTatico` com `ler`; `entrada.js`: `--demo`.
- **Defeito apanhado pelo teste:** `resumoDaProntidao` (na minha primeira versão) contava uma verificação sem dados como falhada (`!p.ok`).
- **Notado, não mexido (D172):** no núcleo os pontos T-60, T-10 e T-2 são **segundos** antes da hora H (`PONTOS` em `src/pontosControlo.js`: 60 000, 10 000, 2 000 ms), mas o ROADMAP (C1.5), o modelo e o prazo do arranque (`esperarCondicoesDeArranque`, «T-60» = 60 minutos) tratam-nos como minutos. O ecrã mostra os instantes reais (`10:59:00`, `10:59:50`, `10:59:58` para H 11:00).
- **Não feito:** nada visto num Terminal.app real (um redesenho por segundo pode piscar); `agendar.js` não correu de ponta a ponta (o contrato foi testado com o escritor real); sem `proximaRondaEm` nem `motivo` do núcleo; o 80×24 com dados reais só foi visto em testes.
- **Testes:** núcleo 507 (inalterado), CLI 408 → 439 (31 novos, escritos antes e vistos falhar); 21 estragos de propósito vistos vermelhos (5 sobreviveram à primeira e reforcei os testes; um era equivalente e a linha saiu); contrato com o `criarEstadoAgendador` real, visto vermelho ao renomear um campo do escritor. `typecheck` limpo.

