<!-- CHANGELOG_FINGERPRINT: seq=144 file=SNIPER_PROJECT_STATUS-144.md app_sha256_12=8fadb9e8116a changelog_sha256_12=4ac737e9f24b (bump-round.mjs: app hash CHANGED, changelog hash recomputed; R144: mudança de direção, modelo novo em Ink (D157)) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`

## Round 144 — mudança de direção: modelo novo em React Ink de raiz (v2.0.144)

- **Pedido do dono:** «instala npm chicla e faz uma ronda rápida de docs para registar uma mudança de direção na cli. Vamos deixar de seguir o mockup html antigo e vamos optar por um novo modelo feito em react ink de raiz»; deu o ficheiro `Sniper · linguagem tática (Ink)` e o zip da R143.
- **Feito (D157):** `docs/modelo/LEIA-ME.md` (a linguagem tática: alvos, hora H, prontidão, situação, vermelho só na estrutura, erro pela forma) e `docs/modelo/SNIPER-LINGUAGEM-TATICA-INK.html` (o ficheiro do dono, sem alterações). `docs/mockup/LEIA-ME.md`: nota de arquivo; os HTML antigos e os testes que os prendem não foram tocados. `docs/PLANO-CLI-NOVA.md`: nota de histórico e a regra de ouro «o mockup manda» riscada. `docs/DESIGN-CLI.md`: nota de que manda o modelo novo. ROADMAP: D157 (nova, aceite), D158 (por confirmar), D153 e D156 superadas, D151 suspensa.
- **Não feito:** nenhum código nem teste novo (a galeria `--mockup`, `cli/src/ecra-mockup.js`, `cli/src/mockup-catalogo.js` e os testes `mockup*` ficam como estão até à D158); as D140, D142, D146 e D148 por rever; nada visto num Terminal.app real (o próprio ficheiro pede ao dono que confirme símbolos, vermelho e âmbar).
- **Testes:** núcleo 498, CLI 307 (todos a passar; só documentação, nada de código mexido). **Decisão nova: D158.**

## Round 143 — a galeria do mockup em Ink (v2.0.143)

- **Pedido do dono:** `avança` (R143, base do mockup em Ink, D153) e «o projeto passou a chamar-se apenas sniper».
- **Feito:** `npm run cli -- --mockup`: índice dos 20 ecrãs da 2.ª versão do mockup (↑↓ e Enter), cada ecrã com ← → e `i` para o índice, `q` sai. `cli/src/mockup-catalogo.js` (catálogo, dados fixos e janela do índice) e `cli/src/ecra-mockup.js` (índice, ecrã e app). Desenhados com os componentes reais: 6 (ensaio, pedido do «sim», que nunca arranca no mockup), 18 (ensaio bloqueado) e 19 (estado vazio); os outros 17 são fichas com o que o mockup mostra e as decisões de que dependem. `--mockup` entra em `lerArgumentos` e em `executar` (`criarElementoMockup`); `bloqueioDoEnsaio` passou a ser exportado. 15 testes novos em `cli/test/ecra-mockup.test.js` (vistos a falhar antes do código); o de `lerArgumentos` em `entrada.test.js` ganhou `mockup: false`.
- **Não feito:** os outros 17 ecrãs (D156, por confirmar); 15, 16 e 17 já batem com o mockup mas os componentes ainda não aceitam um estado inicial; o rodapé mostra `? d :` na galeria, onde não fazem nada; nada corrido no site real, no Mac nem em gravação real.
- **Testes:** núcleo 498, CLI 307; `npm run check` e `npm run typecheck` limpos. **Decisão nova: D156.**
- **Nome:** o zip chama-se `sniper-round143-…` (o da R142 saiu com `uc-sniper-` por engano; o desta ronda é cumulativo).

## Round 142 — o JetBrains deixa de ser suportado (v2.0.142)

- **Pedido do dono:** esquecer por completo o suporte do JetBrains, focar-se só no terminal do Mac (Windows e Linux depois de a CLI estar terminada no Mac) e fazer o mockup já em React Ink; respondeu `ok` às decisões D150, D151, D153, D154 e D155.
- **Feito (D154):** `emFluxo` saiu de `cli/src/entrada.js` e de `cli/src/app-estado.js`; a CLI pede sempre o ecrã alternativo, mesmo com `TERMINAL_EMULATOR=JetBrains-JediTerm`. Os três testes da D124 passaram a testes da D154, vistos a falhar antes do código. Textos acertados em `DESIGN-CLI.md`, `PLANO-CLI-NOVA.md`, `docs/mockup/LEIA-ME.md`, comentário de `ecra-fundos.js` e do teste da faixa. ROADMAP e ficheiro de estado com as decisões e os gates G-7, G-9 e G-10.
- **Não feito:** o mockup em Ink (R143) e o fundo geral (D151); o histórico (changelog, arquivos) fica como foi escrito; `.idea` fica em `chicla.policy.json` (só exclui ficheiros dos zips). Nada corrido no site real, no Mac nem em gravação real.

## Round 141 — prefixo do ficheiro de estado: SNIPER (v2.0.141)

- **Pedido do dono:** «faz o rename que falta sim por favor» (aceita a D152).
- **Feito:** `chicla rename-status SNIPER`: `UC_SNIPER_PROJECT_STATUS-N.md` passa a `SNIPER_PROJECT_STATUS-N.md`, com as linhas do fingerprint, `status-prefix: SNIPER`, `CLAUDE.md`, `AGENTS.md` e o manifesto; `test/nome-do-projeto.test.js` ignora o ficheiro de estado com o nome novo; D152 aceite no ROADMAP.
- **Não feito:** o histórico (changelog, roadmap, arquivos) fica como foi escrito; nada corrido no site real, no Mac nem em gravação real.
- **Testes:** núcleo 498, CLI 292; `npm run check` e `npm run typecheck` limpos. **Sem decisões novas.**

## Round 140 — o projeto passa a chamar-se Sniper (v2.0.140)

- **Pedido do dono:** `instala npm chicla e renomeia o projeto para apenas Sniper`; depois, `termina a ronda, atualiza os documentos e faz a entrega completa`.
- **Base:** `npm install` na raiz e em `cli/` (o Chicla `^0.4.0` já estava nas dependências de desenvolvimento); núcleo 498 e CLI 292 testes, `bump-round --verify` e `check-manifest` limpos.
- **Feito (D152):** «UC-Sniper» passa a «Sniper» e `uc-sniper` a `sniper` nos ficheiros vivos: `package.json` e `cli/package.json` (`sniper`, `sniper-cli`) e os dois `package-lock.json`; código, testes, README, `CLAUDE.md`, `AGENTS.md` e docs; os prefixos dos ficheiros temporários; `docs/pt.uc-sniper.agendar.plist` passa a `docs/pt.sniper.agendar.plist` (label `pt.sniper.agendar`); o cabeçalho dos 20 ecrãs de `docs/mockup/ASPETO-DA-CLI-v2.html` (o bloco embutido foi regenerado; a 1.ª versão não foi tocada, o teste prende-a por hash) e o `LEIA-ME.md` do mockup. Testes ajustados: `esqueleto-cabecalho` (a primeira letra do degradé é `S`) e `nome-do-projeto` (os pacotes e o plist com o nome novo).
- **Não mexido:** `CHANGELOG.md`, `ROADMAP.md` (exceto a D152), `docs/archive`, as auditorias e os ficheiros de estado antigos (histórico, como a R135 manda); o sufixo `@inforestudante-bot` dos UID do `.ics` (D145); o prefixo `UC_SNIPER` do ficheiro de estado (D152, aberta).
- **Não feito:** nada corrido no site real, no Mac nem em gravação real. Quem já instalou o LaunchAgent com a label antiga `pt.uc-sniper.agendar` tem de o recarregar com a nova.
- **Notado:** as entradas «Last updated» das rondas 135 a 138 continuam por escrever (já dito na R139). Testes: núcleo 498, CLI 292; `npm run check` e `npm run typecheck` limpos.
- **Aberta:** D152 (D150 e D151 continuam por confirmar).

## Round 139 — fidelidade ao mockup depois da captura do Mac: modo a cores, barra da faixa, cabeçalho (v2.0.139)

- **Pedido do dono:** a captura do `--fundos` no Terminal do Mac mostrou o «simulação» sem cor, as linhas coloridas mais finas e mais escuras, «entre outros pormenores», e pediu que o mockup seja seguido à risca.
- **Medido (captura do dono, pixéis; estilos do mockup 2.ª versão, ecrã 2):** no mockup o «simulação ●» é todo da cor do aviso, peso 400; a barra da faixa tem 3 px (3/8 da célula de 8,83 px); o título da faixa é negrito na cor do estado e a contagem é secundária; o cabeçalho tem `✦` e `v2.0.x`. No Mac a `▎` (1/4 de célula) deu cerca de 2,25 pt. Os tons das faixas chegaram certos (dentro do perfil de cor do Terminal), mas o fundo do Terminal do dono é `#2A2E3A` e o do mockup `#16161C`, por isso as faixas (`#1D2A20`, `#25242E`…) ficam **mais escuras** do que o fundo em vez de mais claras. Isto não se corrige sem pintar o fundo geral: decisão do dono (abaixo).
- **Feito:** `cli/src/componentes.js`: `EtiquetaModo` com o texto e o ponto na cor do modo, sem negrito; `FaixaVeredicto` com `▍` (novo `SIMBOLOS.barraFaixa`, em `tema.js`), título opcional a negrito na cor do estado e contagem em secundário. `cli/src/ecra.js`: `✦` na identidade e `v` antes da versão. `cli/src/ecra-fundos.js`: a demonstração usa o título. A `▎` dos avisos curtos (`AvisoCurto`) fica como estava. `docs/PLANO-CLI-NOVA.md`: a linha da faixa diz `▍`. `cli/test/fidelidade-mockup.test.js` (7 testes, vistos falhar antes; estrago de propósito, o modo a negrito e a barra `▎`, visto vermelho); `faixa-e-selecao`, `cabecalho-hora` e `esqueleto-cabecalho` passam a prender o desenho novo.
- **Não feito:** o fundo geral (decisão aberta); o contexto do ecrã no cabeçalho (o mockup não o tem, mas os ecrãs ainda não têm o que o substitui, por isso fica até à R136 e seguintes); a hora em todos os ecrãs (a de hoje é a do ficheiro de estado, não o relógio); o rodapé do mockup (`? porquê` sem separadores, só as teclas do ecrã); os cantos direitos arredondados e a altura da faixa (um terminal não os faz). Não vi nada no Mac nem no JetBrains (G-10, do dono); o render de conferência usou xterm.js com DejaVu Sans Mono.
- **Notado:** no ficheiro de estado, a «Current version» e as entradas «Last updated» pararam na ronda 134 (o Snapshot tem as linhas «Done» das rondas 135 a 138); `bump-round --verify` não o apanha porque só compara números. Esta ronda acrescenta a sua entrada e põe a versão certa; não escreve as entradas que faltam.
- **Aberta:** D151, o fundo geral. Testes: núcleo 498, CLI 292; `npm run check` e `npm run typecheck` limpos.

## Round 138 — esqueleto da CLI, 2.ª parte: faixa de veredicto, linha selecionada e ecrã de fundos (v2.0.138)

- **Pedido do dono:** `avança`, sem decisões abertas: a tarefa em «Next up» (2.ª parte da R135 do plano, D148).
- **Feito:** `cli/src/componentes.js` com `FaixaVeredicto` (`▎` na cor do estado, fundo `faixaSucesso`/`faixaAviso`/`faixaErro`/`faixaInfo` na linha inteira, texto à esquerda, contagem à direita que nunca se corta; tom desconhecido lança erro) e `LinhaSelecionada` (`›` e fundo `selecao` na linha inteira; as outras no mesmo sítio sem marca nem fundo). `cli/src/ecra-fundos.js` (novo) com `EcraFundos` e `AppFundos`: o ecrã de demonstração, que diz que nada é estado real, não usa a palavra «confirmada» nem contagens com ar de real. `cli/src/entrada.js`: opção `--fundos` (sem valor) e `criarElementoFundos` injetável. `cli/test/faixa-e-selecao.test.js` (18 testes, vistos falhar antes): os quatro tons a 24 bits, 256 cores (escuro sem fundo, claro com 194), sem cor sem nenhum código, cortes, largura, o ecrã em 60x20, 95x30 e 120x30, a opção e a entrada. `entrada.test.js` com `fundos: false` no resultado por omissão. Partido de propósito (a contagem deixa de ser protegida do corte do texto): 1 teste vermelho; reposta, verde.
- **Não feito:** ver os fundos no Mac e no JetBrains é do dono (G-10); o plano manda esperar por isso (D150, por confirmar). Nenhum ecrã de hoje usa ainda a faixa nem a linha selecionada novas (a `ListaEscolha` mantém o `❯`): entram nas rondas seguintes do plano. Nada corrido em gravação real; nenhum ficheiro com segredos lido.
- **Notado:** `--fundos` não passa por `primeiroArranque` nem pelas credenciais (só desenha). O `ink-testing-library` engole os erros do render, por isso o teste do tom desconhecido chama a função diretamente. Testes: núcleo 498, CLI 285; `npm run check` (saída 0) e `npm run typecheck` (saída 0) limpos.

## Round 137 — esqueleto da CLI, 1.ª parte: cabeçalho, linha e rodapé (v2.0.137)

- **Pedido do dono:** `ok` (aceita D148 e D149, abertas na mesma ronda a seguir a `instala npm chicla e avança`).
- **D148 e D149:** a R135 do plano parte-se em duas rondas (ver ROADMAP); esta é a 1.ª parte.
- **Feito (R135 do plano, 1.ª parte):** `cli/src/tema.js` ganha `PROFUNDIDADE` e `degradeDe(n)` (do lilás `#C4B5FD` ao azul `#8CC8F0`, só a 24 bits; nas outras profundidades e sem cor, o tom liso da identidade). `cli/src/ecra.js`: o nome no cabeçalho em degradé letra a letra; a linha por baixo do cabeçalho com o troço de 9 colunas em `━` com o degradé e o resto em `─` na cor `linha`; o rodapé com uma linha `─` por cima e a tecla de cada grupo a destaque, a descrição em secundário (o modo compacto fica com o rodapé numa linha só, sem a linha por cima). `cli/test/esqueleto-cabecalho.test.js` (9 testes, vistos falhar antes); `ecra.test.js` e `cabecalho-hora.test.js` passam de 4 a 9 colunas no troço e `ecra.test.js` lê o rodapé sem cor. Partido de propósito (a guarda das profundidades em `degradeDe` desligada): 3 testes ficaram vermelhos; reposta, verde.
- **Não feito:** a faixa de veredicto, a linha selecionada e o ecrã de demonstração com fundos (2.ª parte). Ver o aspeto no Mac e no JetBrains é do dono (G-10, só no fim da 2.ª parte). Não corri nada em gravação real nem li ficheiros com segredos.
- **Notado:** a primeira tentativa de correr `typecheck`, `check` e os testes num só comando passou o limite de tempo da sessão; repetiram-se por partes. Testes: núcleo 498, CLI 267; `npm run check` (saída 0) e `npm run typecheck` limpos.

## Round 136 — tema: tons do mockup e fundos de realce (v2.0.136)

- **Pedido do dono:** `instala npm chicla e avança`; o `avança` aceita as sugestões das D144, D145 e D146 (R135).
- **Feito (R134 do plano):** `cli/src/tema.js` com os sete tons claros do mockup e os sete fundos (`linha`, `selecao`, `blocoConsola` e as quatro faixas) em 24, 256 e 16 cores e sem cor (`FUNDOS`); os três tons claros que o mockup não tem (`faixaSucesso`, `faixaErro`, `faixaInfo`) propostos (D147); a 256 cores o escuro não pinta as faixas e a 16 cores só a linha tem cor. `cli/test/tema-fundos.test.js` (10 testes, vistos falhar antes) mede o contraste (WCAG) de cada papel e fundo; os testes do mockup passam a comparar **todos** os tons com `tema.js` (`mockup.test.js`, `mockup-v2.test.js`); `tema.test.js` e `tema-estados.test.js` com os valores novos do claro. Partido de propósito (um fundo escuro e um papel claro mudados em `tema.js`): cinco testes ficaram vermelhos e voltaram a verde ao repor.
- **D146:** o cabeçalho da 2.ª versão do mockup diz `UC-Sniper` em todos os ecrãs (20); a 1.ª fica intacta (a D141 prende-a por hash). `docs/DESIGN-CLI.md`, `docs/PLANO-CLI-NOVA.md`, `docs/mockup/LEIA-ME.md` e o ROADMAP (D144 a D146 aceites, D147 nova) atualizados.
- **Não feito:** o esqueleto da CLI (R135 do plano, ronda 137); nenhum código de `src/`. Ver o aspeto no Mac e no JetBrains é do dono (G-10). O mínimo de contraste «medido na R120» não existe escrito no repo: usou-se o WCAG 4,5 (4,4 a 256 cores e para o secundário sobre os fundos), registado na D147.
- **Notado:** o degradé do nome nos ecrãs claros do mockup 2.ª versão usa tons claros de antes (`#6B5FC7`, `#2F6BB0`); a primeira corrida do `npm run check` não arrancou e repetiu-se. Testes: núcleo 498, CLI 258.

## Round 135 — renomeação para UC-Sniper (v2.0.135)

- **Pedido do dono:** mudar o nome do projeto de InforEstudante Bot para UC-Sniper (para não usar o nome da plataforma e porque «Sniper» remete para velocidade e precisão); escolheu o hífen e pediu «renomeia tudo em todo lado. Força» (D143).
- **Feito:** `chicla rename-status UC_SNIPER` (ficheiro de estado, impressões digitais, `CLAUDE.md`, `AGENTS.md`, manifesto); `package.json` e `cli/package.json` e os dois `package-lock.json`; cabeçalho da CLI (`UC-Sniper`, cinco ecrãs e a linha do modo em fluxo); títulos das notificações e do pacote de diagnóstico; `PRODID` do `.ics`; modelo do `launchd` renomeado para `docs/pt.uc-sniper.agendar.plist` (Label e logs em `~/Library/Logs/uc-sniper/`); prefixos das pastas temporárias; README, ROADMAP, `CLAUDE.md` (regra 5) e os documentos de macOS, sistemas e CLI. Testes primeiro: os de `launchd`, `checkpoints` e `diagnostico-host` mudaram antes do código e falharam; `test/nome-do-projeto.test.js` (5) e `cli/test/nome-no-cabecalho.test.js` (2) novos, vermelhos antes e verdes depois.
- **Fica como estava, de propósito:** o nome da plataforma onde é a plataforma (URLs, mock, fixtures, mensagens «verifica à mão no InforEstudante», `INFORESTUDANTE_USER` e `INFORESTUDANTE_PASS`); as outras `INFORESTUDANTE_*` do `.env` (D144); o sufixo dos UID do `.ics` e o `X-WR-CALNAME` (D145); o histórico (CHANGELOG, ROADMAP, arquivos, auditorias).
- **Notado:** os mockups `ASPETO-DA-CLI*.html` mostram o nome antigo em todos os ecrãs e não se podem mudar à mão (D146); a pasta do projeto e o repositório no Mac do dono continuam com o nome antigo até ele os mudar (ver a resposta). Esta ronda passa as 200 linhas por ser uma troca mecânica de nome; a lógica não mudou. Testes: núcleo 498, CLI 245.

## Round 134 — D136 no mockup 2.ª versão (v2.0.134)

- **Pedido do dono:** `avança`, depois de eu sugerir tratar a D136 no mockup antes do tema.
- **Feito:** o mockup 2.ª versão só mostra linhas que o núcleo escreve (fora `REQ`, `T-120`, «Faltam 90.0…», «Lista lida», «Ronda concluída», «ntfy enviado»; dentro as frases reais do agendador, do `inscrever.js` e do ensaio); «Registo» dos ecrãs 2, 2b e 3 e alturas ajustados; `cli/test/mockup-v2.test.js` com 9 testes. É a R133b do plano (ronda 134 do Chicla).
- **Não feito:** nenhum código de `cli/src/` nem de `src/`. Testes: núcleo 493, CLI 243.

## Round 133 — mockup 2.ª versão (v2.0.133)

- **Pedido do dono:** `instala npm chicla e avança`, depois `next`.
- **Feito:** `docs/mockup/ASPETO-DA-CLI-v2.html` (20 ecrãs, gerado a partir da 1.ª, que não mudou): D132 (simulação sem «confirmadas»; novo ecrã 2b em gravação real), D133 (ecrã «terminou»), D135 (seis verificações reais, latência à parte), D137 (sem «tentativas», texto da incerta, ecrã 7) e D141 (`: rel`, `agendador.log`, frase da corrente). `cli/test/mockup-v2.test.js` (7 testes; falham contra a 1.ª versão, passam na 2.ª). `docs/mockup/LEIA-ME.md` e o plano atualizados.
- **Não feito:** os pontos da D136 no mockup; nenhum código de `cli/src/` nem de `src/`. Testes: núcleo 493, CLI 241.

## Round 132 — plano de design revisto contra o mockup; D142 (v2.0.132)

- **Pedido do dono:** perguntou porque ficavam os fundos de fora («era suposto a CLI ser exatamente igual ao mockup dentro do possível»), confirmou que a D122 sai e pediu que o plano esteja estritamente de acordo com o mockup.
- **Feito:** D142 (fundos de realce do mockup entram; revoga o «sem fundo pintado» da D122, o híbrido mantém-se). `docs/PLANO-CLI-NOVA.md` refeito: regra de ouro (o mockup manda), todos os tons do mockup nos dois temas, tabela de peças traduzidas para células, tabela dos únicos desvios com a razão do núcleo; rondas renumeradas (R132 a R142, com o mockup 2.ª versão na R133). ROADMAP, LEIA-ME e DESIGN-CLI atualizados.
- **Notado:** o mockup só tem um ecrã claro e esse não usa as faixas verde, vermelha e azul: faltam esses três tons claros (a R134 propõe-nos ao dono).
- **Não feito:** nenhum código nem teste novo (só documentação); o mockup 2.ª versão. Testes como antes: CLI 234, núcleo 493.

## Round 131 — plano de design da CLI nova; D132 a D141 aceites (v2.0.131)

- **Pedido do dono:** «ok» às dez decisões da R130, o que aceita todas as sugestões.
- **Feito:** as D132 a D141 passam a «aceite na R131» no ROADMAP. `docs/PLANO-CLI-NOVA.md`: as decisões aplicadas, dez rondas (R132 a R141) com tipo, tarefa e dependências, o que cada parte tem de provar, o que fica de fora. `DESIGN-CLI.md` e `docs/mockup/LEIA-ME.md` apontam para o plano.
- **Não feito:** nenhum código nem teste novo (só documentação); o mockup 2.ª versão fica para a R132. Testes como na R130: CLI 234, núcleo 493.

## Round 130 — mockup do novo aspeto da CLI no repo, confrontado com o núcleo (v2.0.130)

- **Pedido do dono:** «instala npm chicla e prepara-te para trabalhar»; a CLI vai ser reescrita de raiz com um aspeto novo, e o dono deu o mockup (`Aspeto da CLI InforEstudante Bot`, 19 ecrãs) para confirmar que bate com o código do núcleo, antes de se documentar um plano de design novo, e para o guardar no repo como referência.
- **Arranque:** `npm install` na raiz e em `cli/` (o Chicla `^0.4.0` já estava nas dependências; `package.json` e `package-lock.json` iguais aos do zip), `bump-round --verify` e `check-manifest` limpos; CLI 230 testes na base.
- **Feito:** `docs/mockup/ASPETO-DA-CLI.html` (o ficheiro do dono, sem alterações; abre num Chromium sem erros, 19 ecrãs) e `docs/mockup/LEIA-ME.md`: o índice dos 19 ecrãs, o que já bate com o código e o que não bate. `docs/DESIGN-CLI.md` ganha uma linha a apontar para o mockup. Nenhuma linha de `cli/src/` nem de `src/` mudou.
- **Bate:** a paleta escura (os sete papéis são os de `tema.js`), a versão, T-60, T-10 e T-2, o modo, os estados por UC, a paleta de comandos, o resumo do ensaio e os textos dos ecrãs do ensaio, das turmas, das credenciais e do estado vazio.
- **Não bate (D132 a D141, todas por confirmar, no ROADMAP):** simulação mostrada como «confirmada»; estado «ao vivo» depois de o bot acabar; painéis sem fonte de dados no núcleo (precisam de um ficheiro de estado do agendador); verificações que não são as do go/no-go; registo com níveis, pedidos e máscara que não existem; «tentativas» e «o bot não volta a gravar sozinho»; ensaio que não fica guardado e boas-vindas que dizem «mock»; horário por turma; tons claros, fundos pintados e degradé contra a D122 e a D123; pequenos acertos.
- **Testes:** `cli/test/mockup.test.js` (4 novos), escritos primeiro e vistos falhar; três estragos de propósito vistos vermelhos (um tom escuro de `tema.js`, os tons claros postos como os do mockup, o LEIA-ME sem a D137 e sem um título). CLI 230 → 234; núcleo 493.
- **Não feito:** o plano de design novo (espera pelas decisões); pixels contra a CLI de hoje; nada visto num Mac nem no JetBrains (G-10, do dono); não corri `ensaio`, nem macOS, nem o site real; não li ficheiros secretos.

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

