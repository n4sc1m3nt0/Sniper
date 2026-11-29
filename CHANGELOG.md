<!-- CHANGELOG_FINGERPRINT: seq=129 file=INFORESTUDANTE_BOT_PROJECT_STATUS-129.md app_sha256_12=4f98c7e289e0 changelog_sha256_12=46ef2aa8addf (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`

## Round 129 — limpeza: o spinner de pontos deixa de existir (v2.0.129)

- **Pedido do dono:** `avança`, que aceitou a **D131** com a sugestão (dia D = modo de gravação real para o ritmo do movimento) e mandou fazer a tarefa seguinte do «Next up»: a limpeza sugerida na R128.
- **Feito:** `SIMBOLOS.aTrabalhar` (o spinner de pontos `⠋⠙…`) sai de `cli/src/tema.js`; nada o usava desde a R128 (a rotação é o arco de `movimento.js`). `docs/DESIGN-CLI.md` diz agora que a rotação é o arco. Um ficheiro de código, uma linha apagada.
- **Teste:** `cli/test/sem-spinner-de-pontos.test.js` (2 novos): nenhum ficheiro de `cli/src/` tem os pontos do spinner nem a barra `░`, `SIMBOLOS` não tem `aTrabalhar`, e os outros símbolos ficam como estavam; escrito primeiro e visto falhar (1 vermelho; o outro era um controlo); posto o spinner de volta de propósito, ficou vermelho. CLI 228 → 230; núcleo 493; `tsc` limpo (não cobre `cli/`, D98).
- **Não feito:** a medição do total de redesenhos no ensaio a correr (notado na R128; cada temporizador cumpre o limite); nada visto num Mac nem no JetBrains (G-10, do dono); não corri `ensaio`, nem macOS, nem o site real; não li ficheiros secretos.

## Round 128 — animações: o arco e o brilho no «a trabalhar» (v2.0.128)

- **Pedido do dono:** `ok`. Sem decisões em aberto, `ok` foi a tarefa de «Next up»: a R128, as animações (D128).
- **Feito:** `cli/src/movimento.js` (novo): o arco `◜◝◞◟`, o brilho (3 letras em negrito que entram pela esquerda, atravessam o texto e saem, com uma pausa; o texto nunca muda) e o componente `ATrabalhar`. O ecrã do ensaio a correr usa-o no lugar do título parado («A ensaiar: UC»). Ritmo: 10 por segundo em simulação e 1 por segundo na gravação real (dia D); modo desconhecido, o lento. `--no-motion` (opção sem valor) deixa o arco e o brilho parados; `entrada.js` e `app-estado.js` passam-no ao ecrã. Fora de um terminal interativo a CLI nem desenha (já era assim). Quatro ficheiros de código (um novo de cerca de 55 linhas e três com edições de uma a quatro linhas), nenhuma dependência nova.
- **Escolha minha a confirmar (D131):** «dia D» = modo de gravação real; é a regra do ritmo de 1 por segundo.
- **Testes:** `cli/test/movimento.test.js` (9 novos), escritos primeiro e vistos falhar; 8 estragos de propósito, todos vistos vermelhos depois de fechar 2 que sobreviviam (o brilho sem negrito e o `AppEstado` sem passar `semMovimento`). Um teste meu falhava por contar uma volta completa do arco (4 passos): passou a contar símbolos distintos. O teste `lerArgumentos` ganhou `semMovimento: false`. CLI 219 → 228; núcleo 493; `tsc` limpo (não cobre `cli/`, D98).
- **Notado, não feito:** no ensaio a correr, os redesenhos das linhas do registo (no máximo 10 por segundo) e os do arco (10 por segundo) são temporizadores independentes, por isso juntos podem passar de 10 por segundo; cada um cumpre o limite, o total não está medido nem limitado. O spinner de pontos `SIMBOLOS.aTrabalhar` (`⠋⠙…`) já não é usado em lado nenhum e podia sair. Só o ensaio tem «a trabalhar»: o resto dos ecrãs não tem nada a mexer.
- **Não feito:** nada visto num Mac nem no JetBrains (G-10, do dono), onde a leitura do arco e do brilho só se confirma; não corri `ensaio`, nem macOS, nem o site real; não li ficheiros secretos.

## Round 127 — onboarding guiado: das boas-vindas às turmas e ao ensaio (v2.0.127)

- **Pedido do dono:** `avança`, que aceitou a **D130** com a sugestão (a R127 guia «Turmas» e «Ensaio» em sequência, antes das animações).
- **Feito:** em `cli/src/app-estado.js`, no primeiro arranque (o mesmo pedido das boas-vindas, D121) a sequência passa a ser: boas-vindas, credenciais, turmas (só se há grupos por escolher), ensaio, estado. Enter nas credenciais abre o passo seguinte; Esc nas turmas segue para o ensaio; Esc no ensaio acaba a sequência. `s` nas boas-vindas salta tudo e desliga a sequência (depois, `t` e Esc voltam ao estado). Sem `--arranque` e sem primeiro arranque nada muda. Um só ficheiro de código, cerca de 14 linhas.
- **Sem ações novas no site real:** o ensaio continua a pedir o «sim» escrito e a correr só contra o mock; a gravação continua só a pedido do dono.
- **Testes:** `cli/test/onboarding-guiado.test.js` (6 novos), escritos primeiro (2 vermelhos; os outros 4 eram controlos do comportamento atual); 7 estragos de propósito, todos vistos vermelhos depois de fechar 1 que sobrevivia («s» sem desligar a sequência, com uma asserção nova) e de retirar 1 linha equivalente. CLI 213 → 219; núcleo 493; `tsc` limpo (não cobre `cli/`, D98).
- **Não feito:** as animações (R128); o onboarding em fluxo no terminal normal (D122): continua no ecrã inteiro; os ecrãs de turmas e de ensaio não mostram «Passo n de 4» na sequência guiada; nada visto num Mac nem no JetBrains (G-10, do dono); não corri `ensaio`, nem macOS, nem o site real; não li ficheiros secretos.

## Round 126 — onboarding: ecrã de boas-vindas no primeiro arranque (v2.0.126)

- **Pedido do dono:** `instala npm chicla e avança`. Sem decisões em aberto, `avança` foi a tarefa de «Next up»: a R126, o onboarding (D121, D122).
- **Feito (1.ª fatia):** `cli/src/onboarding.js` (puro: os quatro passos «Conta · Turmas · Ensaio · Pronto» e `precisaDeBoasVindas`: sem `.env` completo ou com turmas por escolher), `cli/src/ecra-boas-vindas.js` («Passo n de 4», uma linha por passo, «Enter começa · s salta · q sai», sem fundo pintado) e a ligação em `app-estado.js` e `entrada.js`: as boas-vindas vêm antes do arranque só no primeiro arranque; Enter segue para as credenciais, `s` salta tudo para o ecrã de estado. Só mostra; não escreve nada nem acrescenta ações no site real.
- **O que a CLI não afirma:** «Ensaio» e «Pronto» nunca contam como feitos aqui (a CLI não guarda se o ensaio correu).
- **Testes:** `cli/test/boas-vindas.test.js` (7 novos), escritos primeiro e vistos falhar; 6 estragos de propósito, todos vistos vermelhos depois de fechar 2 que sobreviviam (a regra D121 sempre verdadeira, `s` sem saltar o arranque, a entrada sem boas-vindas, o aviso «Nada disto grava no site real» trocado; a guarda `!args.arranque` tirada por ser equivalente e sem sentido). Um teste antigo (`fluxo-credenciais`, de ponta a ponta) ganhou um Enter para passar as boas-vindas. CLI 206 → 213; núcleo 493; `tsc` limpo.
- **Decisão nova: D130** (ver «Next up»): os passos «Turmas» e «Ensaio» ainda não são guiados em sequência.
- **Não feito:** as animações (R127); o onboarding em fluxo no terminal normal (D122): as boas-vindas correm no ecrã inteiro como o resto; nada visto num Mac nem no JetBrains (G-10); não corri `ensaio`, nem macOS, nem o site real; não li ficheiros secretos.

## Round 125 — barra verde no ecrã de estado e CLI em fluxo no JetBrains (v2.0.125)

- **Pedido do dono:** `ok` à **D129** (aceite com a sugestão). Com a D129 resolvida e sem mais decisões, o `ok` manda fazer a tarefa de «Next up»: a **D124** (scroll e ecrã no JetBrains).
- **D129 feita:** `BarraProgresso` ganha `confirmado`; o ecrã de estado pinta a barra de verde com ou sem incertas (já não muda de cor quando aparece uma incerta); os passos de «Escolher turmas» ficam lilás.
- **D124 feita (só a parte de código):** `emFluxo(env)` em `cli/src/entrada.js` (`TERMINAL_EMULATOR=JetBrains-JediTerm`); nesse terminal a CLI não pede o ecrã alternativo e o ecrã fica uma linha mais baixo do que o terminal, para o Ink não limpar o terminal a cada desenho. Noutros terminais nada muda. `entrada.js`, `app-estado.js`, `componentes.js`, `ecra-estado.js`: quatro ficheiros de código, edições pequenas.
- **Testes:** `cli/test/barra-verde-e-fluxo.test.js` (4 novos), escritos primeiro e vistos falhar (4 vermelhos); 4 estragos de propósito, todos vistos vermelhos (ecrã de estado sem `confirmado`, JetBrains com ecrã alternativo, sem a linha de folga, `emFluxo` invertido). Um erro meu no teste (a linha do título também tem «1/3») corrigido no teste. CLI 202 → 206.
- **Não feito:** **a hipótese da D124 não está provada**: não consegui reproduzir o scroll e nada foi visto no JetBrains nem no Mac (G-10, do dono); se o scroll continuar, o fluxo não era a causa. Não há opção de linha de comandos para forçar o fluxo ou o ecrã inteiro (para comparar no G-10: `TERMINAL_EMULATOR=JetBrains-JediTerm npm run cli` num terminal normal força o fluxo). Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 124 — `▎` nos avisos, barra de progresso partida e hora ao lado do modo (v2.0.124)

- **Pedido do dono:** `instala npm chicla e avança`. Sem decisões em aberto, `avança` foi a tarefa de «Next up»: a segunda parte da **D128** (R124).
- **Feito:** (1) `AvisoCurto` em `cli/src/componentes.js`: uma barra `▎` à esquerda na cor do tom (amarelo por omissão, rosa no erro), sem moldura, cortada numa linha; o aviso das incertas do ecrã de estado usa-a no lugar do `▲` e mantém o texto. (2) `BarraProgresso` ganha `incertas`: parte-se em verde (confirmadas), amarelo (incertas) e vazio, com a nota «· 1 incerta» ao lado do número (não depende só da cor, por causa de `NO_COLOR`); uma incerta nunca desaparece por arredondamento (pelo menos uma célula, mesmo com 1 em 50 ou numa barra cheia). Sem incertas a barra fica como era (lilás). O painel «Por UC» passa as incertas à barra. (3) `Ecra` ganha `hora`: à esquerda nome, versão e contexto (o contexto corta-se se faltar largura); à direita o modo, o ponto e a hora a azul, que nunca se cortam. O ecrã de estado passa a hora do último registo (já não vai dentro do contexto).
- **Ficheiros:** `cli/src/componentes.js`, `ecra.js`, `ecra-estado.js` e uma linha em `tema.js` (`SIMBOLOS.barraAviso`): quatro ficheiros de código, nenhum acima do limite de linhas (26, 15, 8 e 1 linhas alteradas); o `Painel` não foi tocado.
- **Testes:** `cli/test/barra-partida.test.js`, `aviso-barra.test.js` e `cabecalho-hora.test.js` (15 novos), escritos primeiro e vistos falhar (13 vermelhos; os 2 que passavam eram controlos). Estragos de propósito, todos vistos vermelhos: sem o mínimo de uma célula amarela, sem cortar o verde numa barra cheia, sem a nota do número, aviso sempre rosa, parte amarela pintada de verde, painel sem passar as incertas, hora de volta dentro do contexto, lado direito do cabeçalho a encolher, sem desenhar a hora, contexto sem cortar. Na escrita dos testes, dois erros meus (espaço final que o Ink corta; «incerta» já presente no texto de ajuda) corrigidos nos testes, sem mexer no código. CLI 187 → 202, núcleo 493, mock 36, `npm run check` passou.
- **Decisão nova: D129** (ver «Next up»): a cor da barra sem incertas.
- **Notado, não feito:** o título do painel «Registo» a 100 colunas mostra um espaço antes do `╮` (visto num render de teste; o `Painel` é da R123 e não foi tocado); a hora ao lado do modo é a do último registo do ficheiro de estado, não o relógio (um relógio a andar pede um temporizador, que fica com as animações); o `tsc` não cobre `cli/` (D98).
- **Não feito:** nada visto num Mac nem no JetBrains (G-10); não corri `ensaio`, nem macOS, nem o site real; não li ficheiros secretos.

## Round 123 — painéis com o título na linha de cima, contador e borda por estado (v2.0.123)

- **Pedido do dono:** `ok` à **D128** (aceite e registada no ROADMAP). A D128 fica feita em duas partes: esta ronda faz a primeira; a R124 faz `▎`, a barra partida e a hora ao lado do modo.
- **Feito:** o `Painel` desenha a linha de cima à mão (o Ink não põe títulos na borda): `╭─ Por UC · 1/4 ───╮`, com o título e o contador (a azul) dentro dela. A borda diz o estado: cinzenta por omissão, lilás em foco, amarela no aviso (`tom: 'aviso'`), rosa na ação ou no erro (`tom: 'erro'`); o aviso e o erro ganham ao foco e um tom desconhecido nunca se desenha. Usado em «Por UC» (contador `confirmadas/total`; rosa se o estado não se lê), «Site real: lê isto antes de correr» e «O ensaio falhou» (rosa) e «Escolher turmas» sem proposta (amarelo). `cli/src/componentes.js`, mais edições de uma linha em `ecra-estado.js`, `ecra-ensaio.js` e `ecra-turmas.js` (quatro ficheiros de código, um acima do limite).
- **Efeito:** o título já não gasta uma linha por painel; a conta do ecrã de estado passou de 3 para 2 linhas de excesso por painel e, em 80×24 com muitas UCs, a lista mostra 11 em vez de 9.
- **Pormenor técnico:** o fio `─` é um texto comprido sem quebra, cortado pelo Box (`overflow: hidden`); com quebra de linha, os painéis lado a lado (larguras fracionárias) ficavam com um espaço antes do `╮`.
- **Testes:** `cli/test/painel-linha.test.js` (3) e um em `ecra-estado.test.js`, escritos primeiro e vistos falhar; estrago de propósito (trocar o tom do erro, tirar o contador) visto vermelho. CLI 183 → 187, núcleo 493, `npm run check` e `typecheck` limpos.
- **Não feito (R124):** `▎` nos avisos curtos, barra de progresso partida em verde e amarelo com uma incerta, hora ao lado do modo; depois o scroll no JetBrains, o onboarding e as animações.
- **Não corri:** nada no Mac nem no JetBrains (G-10).

## Round 122 — o aspeto novo: linha do cabeçalho, barra `━╌` e o modo como ponto (v2.0.122)

- **Pedido do dono:** «instala npm chicla e avança». Chicla instalado com `npm ci` (já estava nas dependências de desenvolvimento, `^0.4.0`); `chicla bump-round --verify` e `chicla check-manifest` limpos no arranque. O `avança` aceita a **D127** (R122 = o aspeto novo, visível) e a tarefa foi a R122.
- **Feito (D127, parte 1 da R122):** a etiqueta do modo deixa de ser um bloco de cor e passa a texto com um ponto (`simulação ●` com o ponto amarelo, `gravação real ●` com o ponto rosa); por baixo do cabeçalho há uma linha fina (`━━━━` lilás e `─` cinzenta até ao fim); a barra de progresso passa a `━` (cheia) e `╌` (vazia). `cli/src/tema.js`, `cli/src/componentes.js`, `cli/src/ecra.js`.
- **Efeito do cabeçalho com duas linhas:** o ecrã de estado perdia uma linha à lista de UCs. Para o desenho se manter («os limites atuais mantêm-se»), a conta do corpo passou a descontar 3 linhas e o registo empilhado (80 colunas) mostra 4 linhas em vez de 5 (`cli/src/ecra-estado.js`). Em 80×24 a lista de UCs fica com a mesma capacidade de antes e o registo com menos uma linha.
- **Testes:** primeiro escritos e vistos falhar (13 vermelhos). Estrago de propósito visto vermelho: trocar a cor do ponto da gravação real e tirar a linha do cabeçalho. CLI 183 → 183 (testes reescritos, nenhum novo), núcleo 493, `npm run check` e `typecheck` limpos.
- **Não feito (fica para a R123, D128):** o título dentro da linha de cima do painel (o Ink não desenha títulos na borda; é um painel desenhado à mão), a cor da borda por estado, a barra `▎` dos avisos, a hora ao lado do modo, a barra partida em verde e amarelo com uma incerta, e o arco `◜◝◞◟` (animações são a R125). O `NO_COLOR` e os terminais sem cor continuam a mostrar o modo por escrito.
- **Não corri:** nada no Mac nem no JetBrains (as cores e os símbolos reais só se veem no G-10). A causa de o dono ver a CLI «igual» na R120 continua por esclarecer.

## Round 121 — as cores dos estados seguem o tema (v2.0.121)

- **Pedido do dono:** correr a CLI com a R120 e dizer que «está igual ao que estava antes». Confirmado na pasta dele: versão certa, a CLI escolhe 24 bits e escuro, a cor de identidade é `#B9B4F2` e o `ecra.js` já não tem `backgroundColor`. A causa de ele ver o mesmo aspeto ficou por esclarecer; a R120 só mudou cores e fundo (painéis, símbolos e etiqueta do modo são da R122).
- **Defeito meu encontrado ao procurar:** `componentes.js` guardava as cores dos estados (`✔ ✖ ▲ ○`) ao carregar o módulo, antes de a paleta ser escolhida; com `--tema claro` ou 256 e 16 cores esses símbolos ficavam com as cores do tema escuro. No Mac dele (24 bits, escuro) a paleta por omissão coincide, por isso não explica o que ele viu.
- **Feito:** os estados passam a ler o tema ao desenhar (como a etiqueta do modo já fazia). Teste `cli/test/tema-estados.test.js`, visto falhar primeiro. CLI 182 → 183, núcleo 493.
- **Por decidir:** D127 (trocar a ordem para ver primeiro o aspeto novo).
- **Não corri:** nada no Mac nem no JetBrains.

## Round 120 — cores por profundidade e por terminal (v2.0.120)

- **Pedido do dono:** `ok` às D120, D121, D124 e D125 (sugestões aceites); começa a revisão visual da CLI.
- **Feito (D119, D122):** `cli/src/tema.js` escolhe a profundidade (24 bits, 256, 16 ou sem cor) e o tema (escuro ou claro) e tem um tom escolhido à mão para cada papel e profundidade, em vez de o chalk arredondar sozinho (que juntava papéis diferentes no mesmo tom); `principal.js` escolhe-as antes de carregar o Ink e alinha o `FORCE_COLOR`; `entrada.js` aceita `--tema claro|escuro` e `--cores 24|256|16|0` e recusa o resto com uma frase clara; o ecrã deixou de pintar o fundo e a etiqueta do modo lê o tema ao desenhar.
- **Ordem de prioridade da profundidade:** `--cores`, `NO_COLOR`, `FORCE_COLOR`, `COLORTERM` ou Windows Terminal, `TERM`.
- **Testes** (CLI 174 → 182; núcleo 493 sem mudança): `cli/test/tema.test.js` (8, vistos falhar primeiro) e as do aspeto antigo atualizadas (`etiqueta-cor`, `ecra`, `componentes`, `entrada`). Estrago de propósito: ignorar o `NO_COLOR` deixa o teste da profundidade vermelho. As asserções «a linha é tão larga como o terminal» passaram a «não passa da largura», porque sem fundo pintado o Ink corta o espaço à direita (o número de linhas continua a ser verificado). Verificado num pseudo-terminal (Linux): 24 bits com `COLORTERM=truecolor`, 256 sem ele, 24 com `--cores 24`, 16 com `TERM=xterm`, sem cor com `NO_COLOR`, paleta clara com `--tema claro`.
- **Fora do âmbito (seguem nas rondas seguintes):** a etiqueta do modo ainda é um bloco de cor (R122), os símbolos e as animações (R122, R124), o scroll e o ecrã (R121).
- **Não corri:** nada no Mac nem no JetBrains; as cores reais só se veem no G-10. Cinco ficheiros de código tocados (`tema.js`, `principal.js`, `entrada.js`, `ecra.js`, `componentes.js`), dois acima do limite de três, mas com edições pequenas fora do `tema.js`.

## Round 119 — a direção visual da CLI (v2.0.119)

- **Pedido do dono:** a CLI «está horrível de aspeto»: cores diferentes entre o Terminal e o JetBrains, pouco polida, scroll com a CLI aberta no JetBrains; pediu boas-vindas com onboarding, animações e um tema para a app toda. Debate com mockups no chat; o dono escolheu uma direção sóbria, pastel e amigável, com mais cor e painéis com linhas.
- **Medido:** Terminal do macOS com `COLORTERM=truecolor`; JetBrains com `COLORTERM` vazio e `TERMINAL_EMULATOR=JetBrains-JediTerm`. Num pseudo-terminal Linux a CLI emite 24 bits, 256 ou 16 cores conforme `COLORTERM` e `TERM`, e entra no ecrã alternativo.
- **Feito:** só documentação (`docs/DESIGN-CLI.md`, ROADMAP, CHANGELOG, ficheiro de estado e `version.mjs`). Decisões aceites: D118, D119, D122, D123. Por confirmar: D120, D121, D124, D125. Nenhum código mudou.
- **Não corri:** nada no Mac além do que o dono mostrou; o scroll no JetBrains não está explicado.

## Round 118 — acentos no título do push (v2.0.118)

- **Pedido do dono:** a notificação chegou com «?» em vez de «ã» (visto no Mac ao testar o launchd, G-8).
- **Causa:** `enviarNtfy` punha o título direto no cabeçalho `Title`. Um cabeçalho HTTP só leva ASCII; o `ã` saía como byte Latin-1 e o ntfy lia-o como UTF-8 inválido. O corpo da mensagem não era afetado.
- **Feito:** `src/notificacoes.js` codifica o título em RFC 2047 (`=?UTF-8?B?…?=`) quando tem caracteres fora de ASCII; só ASCII segue como estava.
- **Testes:** `test/ntfy-titulo-utf8.test.js` (3 testes; 490 → 493 no núcleo), escritos primeiro e visto falhar o de acentos; um estrago de propósito (voltar ao título cru) deixa-o vermelho outra vez.
- **Não corri:** nenhum push real (o tópico é privado); confirmar com `npm run preflight -- --ntfy`. Não vi o ntfy decodificar o cabeçalho, só que o teste o decodifica da forma que a documentação do ntfy descreve.

## Round 117 — D117 aceite: a CLI vai ao terminal real antes de mais ecrãs (v2.0.117)

- **Pedido do dono:** `ok` à D117 (opção 1).
- **Feito:** só documentação (`version.mjs`, ROADMAP, CHANGELOG e o ficheiro de estado). Nenhum código mudou. A D117 fica registada como aceite; a C3.8 pára até o dono devolver o **G-10**.
- **Estado verificado no arranque:** `bump-round --verify` e `check-manifest` passavam; testes do núcleo 490 de 490 e da CLI 174 de 174 (a CLI precisa de `npm --prefix cli ci`); `typecheck` e `npm run check` limpos.
- **Não corri:** nada num terminal real (G-10), `ensaio`, macOS, Windows nem o site real.

## Round 116 — o ecrã do ensaio (v2.0.116)

- **Pedido do dono:** `ok` à D116 (opção 1).
- **Feito:** a tecla `e` no ecrã de estado abre o ecrã do ensaio. Diz em claro que o ensaio **entra no site real com a conta do dono**, abre um browser, não clica em «Gravar», marca e restaura checkboxes de «Ver Horário», escreve `auth.json`, `teste-fluxo-….log` e capturas de ecrã e lê o `config.json`; pede «sim» escrito e Enter, e só então lança `src/testarFluxoSemelhante.js` (o mesmo de `npm run ensaio`) como processo filho. Mostra a UC em curso e as últimas linhas do registo (no máximo 10 redesenhos por segundo) e, no fim, o «Resumo do ensaio» com os totais. `Esc` cancela e volta: o processo recebe `SIGTERM` e, se o ignorar, `SIGKILL` ao fim de 5 s; sair da CLI com o ensaio a correr também o pára. Com grupos de turmas por escolher na proposta o ecrã não deixa arrancar (D116). As linhas vêm do site, por isso limpam-se de escapes e controlos e cortam-se aos 300 caracteres antes de se desenhar.
- **Cinco ficheiros de código**, três acima do limite da regra (dito na D116 só como «mexe no estado e na entrada»): `ensaio.js`, `ecra-ensaio.js`, `app-estado.js`, `ecra-estado.js` e `entrada.js`.
- **Verificação por fora:** (1) um teste de contrato lê o `src/testarFluxoSemelhante.js` e falha se as frases que a CLI lê («Resumo do ensaio:», «Ensaiadas: …», «JÁ INSCRITO (…)», «FALHOU (…)») mudarem; (2) o lançamento corre scripts de verdade (cwd, ambiente, stdout e stderr, linha sem fim, código de saída, cancelar com `SIGTERM` e com `SIGKILL`, arranque que falha); (3) corri o ensaio real numa pasta vazia, sem browser e sem site: arrancou, o `config.json` em falta fê-lo parar com código 1 e a CLI mostrou o erro.
- **Testes:** `cli/test/ensaio.test.js` (32 testes; 142 → 174 na CLI com a ronda 114), escritos primeiro e vistos falhar (módulo em falta); 30 estragos de propósito, 28 apanhados à primeira e 2 equivalentes (repetir o `cancelar` e ler a proposta com erro não mudam nada observável). Um estrago deixou um processo órfão que travou a minha própria corrida: o teste passou a matá-lo e a corrida passou a ter limite de tempo.
- **Não corri:** o ensaio contra o site real (precisa de browser, de sessão e da conta), nada num terminal real (G-10), macOS, Windows. **Limite que fica:** a CLI só sabe que há grupos por escolher na **proposta**; o `config.json` que o ensaio lê pode estar por preencher na mesma, e então o ensaio falha sozinho com o seu próprio erro.

## Round 115 — a D115 não se executou: o ensaio não é uma simulação (v2.0.115)

- **Pedido do dono:** `ok` à D115 (o ecrã do ensaio, só em simulação).
- **Feito:** só documentação. Antes de construir li `src/testarFluxoSemelhante.js` (`npm run ensaio`) e a premissa da D115 estava errada: o ensaio não lê o `DRY_RUN`, entra no **site real** com a conta do dono, lê o `config.json`, marca e restaura checkboxes de «Ver Horário» (nunca clica em «Gravar»), escreve `auth.json`, `teste-fluxo-*.log` e capturas de ecrã, e não tem saída estruturada (só linhas de registo e, no fim, as de «Resumo do ensaio»). A guarda «recusa em GRAVAÇÃO REAL» não faria sentido, e seria a primeira vez que a CLI arranca um processo do bot com a conta real. Em vez de reinterpretar o `ok`, a ronda registou a D115 no ROADMAP como «aceite, não executada» e pôs a decisão refeita (D116) no ficheiro de estado.
- **Nenhum código mudou** (só `version.mjs`, ROADMAP, CHANGELOG e o ficheiro de estado); os testes não foram corridos de novo além do `npm run check`.
- **Não corri:** o ensaio (precisa de browser, de sessão e da conta real), nada num terminal real (G-10), macOS, Windows nem o site real.

## Round 114 — a gravação da escolha das turmas (v2.0.114)

- **Pedido do dono:** `ok` à D114.
- **Feito:** no fim do ecrã «Escolher turmas», a tecla `g` grava a ordem escolhida em `config.proposto.json`, trocando cada marcador `PREENCHER` pela ordem; os grupos saltados ficam como estavam. `cli/src/gravar-escolhas.js` recusa qualquer outro nome de ficheiro (por isso nunca toca no `config.json`, regra 2), relê a proposta na hora de gravar e recusa se a oferta ou a UC mudaram (`proposta-mudou`) ou se a escolha sai da oferta, e escreve num temporário novo (modo 600) com `rename` (se falha, o ficheiro fica byte a byte igual e não sobra temporário). Os erros trazem só um código fixo e o ecrã diz em claro o que fazer, deixando tentar outra vez; depois de gravar, `g` não grava de novo. Ao reabrir com `t`, só aparecem os grupos que faltam.
- **Quatro ficheiros de código**, um acima do limite da regra: `gravar-escolhas.js`, `ecra-turmas.js` (acrescentou o `indice` da UC a cada grupo), `app-estado.js` e `entrada.js`.
- **Verificação por fora:** o `validarConfig` do núcleo aceita a configuração com as UCs todas escolhidas e continua a recusá-la (`PREENCHER`) se um grupo ficou por escolher; o ficheiro gravado tem o mesmo formato com que o `configurar` escreve a proposta.
- **Testes:** `cli/test/gravar-escolhas.test.js` (12 testes; 142 → 154 na CLI), escritos primeiro e vistos falhar (módulo em falta); 17 estragos de propósito, todos apanhados (os de formato e de nome da UC só depois de acrescentar duas verificações). Um teste meu falhou à primeira por eu supor que o `validarConfig` devolvia a lista de erros (ele lança), e corrigi o teste.
- **Não corri:** nada num terminal real (G-10), nem a gravação sobre uma proposta real do `configurar` (só ficheiros de teste), `ensaio`, macOS, Windows nem o site real.

## Round 113 — o ecrã «Escolher turmas» (v2.0.113)

- **Pedido do dono:** `instala npm chicla e avança` e, à D113, `ok`.
- **Feito:** a tecla `t` no ecrã de estado abre o ecrã «Escolher turmas» (ecrã 2 de `docs/DESIGN-CLI.md`): uma UC e um tipo de turma de cada vez, o dono marca por ordem as turmas que quer (a ordem das marcas é a ordem das opções), `s` salta o grupo e `Esc` volta ao estado. No fim mostra a ordem escolhida e diz que **nada foi gravado**. `cli/src/ecra-turmas.js` lê **só** `config.proposto.json` (a proposta do `npm run configurar`) e recusa qualquer outro nome, por isso nunca lê o `config.json` (regra 2); o `app-estado.js` abre o ecrã, o `ecra-estado.js` anuncia a tecla e o `entrada.js` liga o leitor.
- **Quatro ficheiros de código** (um acima do limite da regra): `ecra-turmas.js`, `app-estado.js`, `ecra-estado.js` e `entrada.js`.
- **Fora desta ronda:** vagas e sobreposições (a proposta não traz esses dados) e gravar a escolha (D114).
- **Testes:** `cli/test/ecra-turmas.test.js` (12 testes; 130 → 142 na CLI), escritos primeiro e vistos falhar (módulo em falta); 12 estragos de propósito, 11 apanhados à primeira e um escapou (a deduplicação e o limite de 30 turmas), já coberto por teste. 490 testes na raiz, `tsc` limpo e `npm run check` passou.
- **Não corri:** nada num terminal real (G-10), `ensaio`, macOS, Windows nem o site real; não li ficheiros secretos.

## Round 112 — o fluxo que escreve as credenciais (v2.0.112)

- **Pedido do dono:** `avança` e, às D109 a D112, `ok`.
- **Feito:** a tecla `c` no ecrã de arranque abre o fluxo: confirmação se já há valores (D110), utilizador (campo visível), palavra-passe (campo escondido) e escrita. `cli/src/escrever-env.js` muda só as linhas `INFORESTUDANTE_USER` e `INFORESTUDANTE_PASS` (o resto fica byte a byte igual, CRLF incluído), cria o `.env` a partir do `.env.example` se faltar, escreve num temporário novo com modo 600 e troca por `rename`, recusa valores vazios ou com quebras de linha, escolhe aspas que o `dotenv` do bot e o `parseEnv` do Node leem de volta e **nunca põe o valor numa mensagem de erro** (só um código fixo, que a interface também só mostra se for seguro). `cli/src/fluxo-credenciais.js` guarda a palavra-passe apenas como argumento da chamada de escrita, nunca no estado nem no ecrã. **Não testa o login no site real.**
- **Cinco ficheiros de código**, dois acima do limite (dito na D111): `escrever-env.js`, `fluxo-credenciais.js`, `ecra-arranque.js`, `app-estado.js` e `entrada.js`.
- **Verificação por fora (D112):** `cli/test/escrever-env.test.js` e `cli/test/fluxo-credenciais.test.js` (15 testes; 115 → 130 na CLI) leem de volta com o `dotenv` do bot e com o `parseEnv`, em dez valores difíceis, e conferem permissões, resto do ficheiro, a falha do `rename` (sem temporário e original intacto) e que um segredo inventado nunca aparece em nenhum quadro nem na saída, também de ponta a ponta.
- **Estragos de propósito:** 15; 13 apanhados à primeira; o do `chmod` **escapou por ser equivalente** (a máscara do sistema só retira permissões, por isso o `chmod` saiu) e um estrago ao campo escondido não tinha efeito (o campo não se volta a desenhar ao escrever), trocado por um que põe o segredo no ecrã de sucesso, apanhado.
- **Atenção:** uma execução dos testes da raiz deu 1 falha em 490 que não consegui identificar (a saída não foi guardada); as quatro seguintes deram 490/490. A vigiar.
- **README:** a linha do `npm run cli` descreve o fluxo e o que ele escreve.
- **Não corri:** `ensaio`, macOS, Windows (o modo 600 não se aplica), nada num terminal real (G-10), nem o site real.

## Round 111 — o ecrã de arranque e credenciais (v2.0.111)

- **Pedido do dono:** `avança` e, às D106 a D108, `ok`.
- **Feito:** `cli/src/credenciais.js` (do `.env` e do ambiente saem só dois booleanos, `utilizador` e `palavraPasse`, mais `existe`; os valores nunca saem da função), `cli/src/ecra-arranque.js` (painel «Credenciais»: preenchido ou em falta, onde ficam guardadas e como preencher), `cli/src/app-estado.js` (o arranque vem antes do estado; Enter segue, `q` sai, as outras teclas não fazem nada) e `cli/src/entrada.js` (`--arranque`; sem a opção só abre o arranque se faltam credenciais). **Só lê; não escreve nada no `.env`** (D107). A D106 altera a D100: a CLI passa a ler o `.env`, só para saber se as duas variáveis estão preenchidas; o modo continua a não vir do `.env`.
- **Quatro ficheiros de código**, um acima do limite da regra: o ecrã e a ligação à aplicação e à entrada não se separavam sem deixar código morto.
- **Testes:** `cli/test/arranque.test.js` (11; 104 → 115 na CLI); ajustados dois pontos de `entrada.test.js`. A primeira corrida vermelha foi só por faltar o módulo. Nove estragos de propósito: oito apanhados (o de «abrir sempre o arranque» pendura o teste em vez de o fazer falhar) e **um escapou por ser equivalente** (tirar o `trim`: o `parseEnv` do Node já tira os espaços). Um caso não testado, o ficheiro vazio completado pelo ambiente, foi reforçado.
- **README:** a linha do `npm run cli` já não diz que o `.env` não é lido; diz o que se lê e o que não.
- **Não corri:** `ensaio`, macOS, nada num terminal real (G-10), nem o site real. Ainda sem o campo escondido que escreve a palavra-passe.

## Round 110 — a tecla «:» e a paleta de comandos (v2.0.110)

- **Pedido do dono:** `avança` e, às D103 a D105, `ok`.
- **Feito:** `:` abre a paleta de comandos no lugar da lista (`cli/src/paleta.js`, `ecra-estado.js`, `app-estado.js`): pesquisa sem maiúsculas nem acentos no nome e na descrição, setas, Enter mostra «Corre noutro terminal: npm run …» e Esc fecha. Com a paleta aberta, `q`, `?` e `d` escrevem na pesquisa. **Nunca executa** o comando (D103). Só lê.
- **D104 corrigida por mim:** a lista tem cinco comandos (`estado`, `relatorio`, `diagnostico`, `diagnostico-host`, `ics`). Eu tinha proposto sete «de leitura», mas `verificar` e `deriva` abrem o site real com login e quatro escrevem em `outputs/`; os dois primeiros ficam nos excluídos. Um teste obriga a classificar cada script novo do `package.json` (na paleta ou nos excluídos) e falha se um perigoso entrar.
- **Testes:** `cli/test/paleta.test.js` (8; 96 → 104 na CLI). A primeira corrida vermelha foi só por faltar o módulo, e as dependências da `cli/` só se instalaram a seguir; o vermelho pelas razões certas veio dos estragos. Seis estragos de propósito: cinco apanhados à primeira e **um escapou** (tirar os acentos da pesquisa passava, porque a descrição já tinha o acento); reforçado com `calendario` sem acento.
- **Não corri:** `ensaio`, macOS, nada num terminal real (G-10), nem o site real. Ainda sem ecrã de arranque e credenciais.

## Round 109 — a tecla «d» e os detalhes técnicos (v2.0.109)

- **Pedido do dono:** `ok` à D102 (registada como aceite) e, com nenhuma decisão aberta, a tarefa de «Next up»: a tecla `d` da D95.
- **Feito:** `d` troca a lista «Por UC» pelo painel «Detalhes técnicos» no mesmo lugar e em todos os tamanhos: caminhos do estado e do registo, hora da última atualização e, por UC, uma linha técnica (`fase`, `categoria`, `turma(s)`, `faltam`, marcas `simulado`/`parcial`/`desistir`/`reconciliada`, gravações sem confirmação e o motivo inteiro). `cli/src/dados-estado.js` (`tecnicoDe`: só campos conhecidos, sem caracteres de controlo), `cli/src/ecra-estado.js`, `cli/src/app-estado.js` e `cli/src/entrada.js` (passa os caminhos). Só lê. O `d` não mexe no painel «Porquê isto?» e o `?` não fecha os detalhes.
- **Fica de fora, de propósito:** «pedidos» e «códigos» da D95 não existem no estado nem no registo que a CLI lê (o núcleo não os guarda); entram quando o núcleo os registar. Não os inventei.
- **Testes:** `cli/test/detalhes.test.js` (11), dois testes novos em `dados-estado.test.js` e um em `entrada.test.js` (84 → 96 na CLI). Vistos falhar primeiro. Estraguei o código de propósito 10 vezes: 8 apanhadas à primeira e **duas escaparam** (a reserva das duas linhas do cabeçalho dos detalhes, só visível em duas colunas, onde o estrago empurra os títulos dos painéis para fora; e a ligação dos caminhos na `executar`); os testes novos apanham-nas.
- **Terminal a sério:** pseudo-terminal Linux com dados inventados em `/tmp`: sem `d` não há detalhes, com `d` há; saída 0 com `q`.
- **Medido:** raiz 490, CLI 96, `tsc` limpo (não cobre `cli/`, D98). **Não corri:** `ensaio`, `npm run check` completo, nada num Mac ou Windows, nada no site real; não li ficheiros secretos.
- **Por fazer na 2.ª fatia:** a tecla `:` (paleta de comandos), o ecrã de arranque e credenciais; o G-10 continua por pedir ao dono.

## Round 108 — o painel «Porquê isto?» e a tecla «?» (v2.0.108)

- **Pedido do dono:** `ok avança`: a tarefa de «Next up», 2.ª fatia da C3.8, primeira peça da D95.
- **Feito:** o ecrã de estado mostra o painel «Porquê isto?» (`textoDaAjuda` em `cli/src/ecra-estado.js`: legenda dos símbolos e uma frase honesta sobre o modo: «nada é gravado» em simulação, «ficam gravadas na tua conta» em gravação real); reserva a altura que ele ocupa para o quadro não crescer nem esconder UCs incertas; no tamanho compacto não há painel nem altura reservada. `--compact` (opção sem valor) começa sem o painel; a tecla `?` mostra e esconde (`cli/src/app-estado.js`, `cli/src/entrada.js`). Só lê.
- **Testes:** `cli/test/painel-porque.test.js` (10) e um teste novo em `entrada.test.js` (74 → 84 na CLI); dois testes antigos ajustados (o formato de `lerArgumentos` ganhou `compacto`; o teste das 40 UCs mede sem painel). Vistos falhar primeiro. Estraguei o código de propósito 9 vezes: 8 apanhadas à primeira e **uma escapou** (reservar altura no tamanho compacto, onde o painel não aparece); o teste novo apanha-a.
- **Terminal a sério:** pseudo-terminal Linux com dados inventados em `/tmp`: painel por omissão, `--compact` sem ele, saída 0 com `q`. O alternar com `?` está provado nos testes e não no pseudo-terminal (o texto acumulado não distingue quadros).
- **Medido:** raiz 490, CLI 84, `tsc` limpo (não cobre `cli/`, D98). **Não corri:** `ensaio`, `npm run check` completo, nada num Mac ou Windows, nada no site real; não li ficheiros secretos.
- **Decisão nova: D102** (ver ROADMAP).
- **Por fazer na 2.ª fatia:** a tecla `d` (detalhes técnicos), a `:` (paleta de comandos), o ecrã de arranque e credenciais; o G-10 continua por pedir ao dono.

## Round 107 — o modo vem do registo (v2.0.107)

- **Pedido do dono:** `ok` à D100 e depois `ok` à D101. D100 registada como aceite (estado e ROADMAP).
- **Feito:** `cli/src/modo-do-registo.js` (`modoDoRegisto`, `lerModoDoRegisto`): lê a última linha «Início da execução. Modo: …» do registo (só os últimos 16 KB, via `lerFim`, agora exportado de `dados-estado.js`); `modoEscolhido` em `cli/src/entrada.js` ganha `doRegisto`; a `executar` lê o modo do registo (`lerModo` injetável) e só o ignora com `--modo`. Só lê: não toca no `.env`.
- **Regra (D101):** `--modo` manda; sem ele, GRAVAÇÃO REAL se o registo ou o `DRY_RUN` disserem gravação, SIMULAÇÃO só quando nenhum diz o contrário.
- **Testes:** `cli/test/modo-do-registo.test.js` (7) e um teste novo em `entrada.test.js` (66 → 74 na CLI), vistos falhar primeiro (módulo em falta). Estraguei o código de propósito 6 vezes: 5 apanhadas à primeira e **uma escapou** (a `executar` não usava o modo do registo); o teste de integração novo apanha-a.
- **Medido:** raiz 490, CLI 74, `tsc` limpo. **Não corri:** `ensaio`, `npm run check` completo, nada num Mac ou Windows, nada no site real; não li ficheiros secretos.
- **Limite a saber:** se a linha de arranque estiver para lá dos últimos 16 KB do registo, a CLI usa só o ambiente.
- **Notado fora da tarefa, não mexi:** o painel «Porquê isto?», as teclas `? d :`, o ecrã de arranque e credenciais continuam por fazer (2.ª fatia da C3.8); o G-10 continua por pedir ao dono.

