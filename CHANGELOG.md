<!-- CHANGELOG_FINGERPRINT: seq=185 file=SNIPER_PROJECT_STATUS-185.md app_sha256_12=0a6d3a80d25e changelog_sha256_12=3bd2080ad9f5 (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`

## Round 185 — D186: a moldura (v2.0.185)

- **Pedido do dono:** deu a cor medida: a margem vê-se `26 26 29` em sRGB, contra `20 20 22` do ecrã do Sniper.
- **Causa:** o `background color` do Terminal.app lê-se no perfil Generic RGB (gama 1,8) e o ecrã mostra-se em sRGB; os escapes de 24 bits são sRGB. Com a gama 1,8, o `#141416` mandado «cru» vê-se exatamente `26 26 29` (os dois canais batem: 20→26 e 22→29); com 2,0, 2,2 ou 2,4 não bate.
- **CLI:** nova `corParaOTerminal(hex)` em `fundo-terminal.js` (o valor de 16 bits que se vê com a cor sRGB pedida; `#141416` → `4161, 4161, 4490`). O AppleScript recebe-a em vez da cor «crua». A reposição escreve a cor original tal como foi lida (já está no perfil do Terminal). Um só ficheiro de código.
- **Testes:** em `fundo-terminal.test.js`: o modelo reproduz a medida do dono (26 26 29; passou logo, é o teste que prova o modelo); a cor corrigida vê-se `20 20 22`; a correção vale para sete cores (±1 por canal) e o preto e o branco ficam onde estão; repor não corrige a original; dois testes antigos que fixavam o valor «cru» passaram a fixar o corrigido (a regra mudou). 4 dos novos falhavam antes. Três estragos de propósito (voltar ao valor cru, gama 2,2, corrigir também a reposição), os três apanhados. CLI 545 → 549; `typecheck` limpo; núcleo 513 não corrido de novo (nenhum ficheiro dele mudou).
- **Não feito / por confirmar:** só o dono vê o resultado no Terminal.app (gate): a margem deve medir `20 20 22`. O modelo vem de uma só medida em dois canais e do perfil Generic RGB; não corri nada num Mac.

## Round 184 — D185: a cor de marca (v2.0.184)

- **Pedido do dono:** `Vamos às rondas da cor`. Começou-se pela D185, que não depende da cor da moldura; a D186 espera o valor que o dono medir no Mac.
- **CLI:** nova cor `TATICO.marca` = `#F0386B` (4,8:1 com o fundo `#141416`; ΔE 21 do vermelho de erro `#FF5F5F`, escolhida entre vários candidatos medidos: os que ficavam mais perto do vermelho de erro, ΔE 12 a 14, ou abaixo dos 4,5:1, foram postos de lado). Marca o nome «SNIPER» (antes a cor do texto), a linha `━` do cabeçalho (antes o vermelho de erro) e a marca da linha selecionada (`▌` do estado e `❯` das Configurações; antes o vermelho de erro). O vermelho de erro fica só para «falhou» e perigo (`✗`, «GRAVAÇÃO REAL»). Ficheiros: `tema-tatico.js`, `pecas-taticas.js`, `ecra-tatico.js`, `ecra-tatico-configuracoes.js`.
- **Testes:** `cli/test/cor-de-marca.test.js` (4; 3 falhavam antes; o 4.º, «o vermelho de erro não se mistura», era uma garantia que já passava) e a lista do contraste D163 em `ecra-tatico.test.js` ganhou a `marca`. Cinco estragos de propósito, os cinco apanhados (marca quase igual ao erro; marca escura demais; linha `━` outra vez no vermelho de erro; o `✗` passado para a marca; a `▌` outra vez no vermelho de erro). CLI 541 → 545; núcleo 513 (não corrido de novo: nenhum ficheiro do núcleo mudou); `typecheck` limpo.
- **Não feito:** a `▌` da paleta, a turma selecionada nas turmas e os títulos de secção ainda não usam a marca (ficam para a ronda seguinte da cor, para esta ficar pequena); a D186 (moldura); nada visto num Terminal.app; `npm run check` completo. **Notado:** 4 ficheiros de código mais o tema, ao limite das «cerca de três».

## Round 183 — N6: o mapa único de ecrãs e teclas (v2.0.183)

- **Pedido do dono:** `ok`: aceitou D187, D188 e D189 como sugeridas; com nenhuma decisão aberta, a tarefa do «Next up», a N6 da D184.
- **CLI:** novo `cli/src/mapa-ecras.js`, o quadro de dados com os onze ecrãs (como se abre, de onde, que opção pede, se se esconde perto da hora H, quem trata do Esc, como se sai). O `AppTatico` não o lê. `docs/DESIGN-CLI.md` ganha a tabela atualizada (as teclas abrem-se também da ajuda e dos detalhes desde a R179; «Boas-vindas» e «Arranque» em linhas separadas).
- **Testes:** `cli/test/mapa-ecras.test.js` (5): todo o ecrã que o `ecra-tatico.js` sabe abrir tem entrada; cada tecla abre o que o quadro diz, desde os ecrãs que diz e de mais nenhum; sem a opção que pede, ou perto da hora H onde o quadro o diz, não abre; o Esc faz o que o quadro diz; a tabela dos docs é a mesma (ecrãs, ordem, teclas). Escritos antes (falhavam por o módulo não existir; os de comportamento passaram logo ao existir o quadro, porque descrevem o código atual e protegem-no). Cinco estragos de propósito, os cinco apanhados (`e` aberto perto da hora H; um `definirEcra` novo sem entrada; a tecla `a` mudada no código; a linha «Arranque» tirada dos docs; o Esc das Configurações ignorado). CLI 536 → 541; núcleo 513.
- **Decisões:** D187, D188 e D189 aceites (ROADMAP).
- **Não feito:** nada visto num Terminal.app; `npm run check` completo; a ronda da moldura e da cor de marca (D185, D186) espera a cor real da moldura.

## Round 182 — duas correções pequenas antes da N6 (v2.0.182)

- **Pedido do dono:** `instala npm chicla e prepara-te para trabalhar`; antes das tarefas, numa ronda pequena: a ajuda não lista a `e` nem a `a`, e ao voltar às Configurações o cursor recomeça na primeira linha.
- **CLI:** a secção TECLAS da ajuda (`?`) lista a `e` (ensaio) e a `a` (automação), na ordem do rodapé, quando as teclas estão vivas. O cursor das Configurações passa a viver no anfitrião (`cursorInicial` e `aoMover` no `FluxoConfiguracoesTatico`): o ecrã desmonta-se ao abrir as credenciais ou a automação, por isso o estado local perdia-se; o Esc volta à linha de onde se saiu e `c` abre sempre na primeira. Ficheiros: `ecra-tatico-ajuda.js`, `ecra-tatico-configuracoes.js`, `ecra-tatico.js`.
- **Testes:** 3 novos (`ecra-tatico-ajuda.test.js` 2, `ecra-tatico-configuracoes.test.js` 1), escritos antes; 2 vistos falhar e 1 era uma garantia que já passava. Um estrago de propósito (tirar o reinício do cursor numa abertura nova): apanhado. CLI 533 → 536; núcleo 513; `typecheck` limpo.
- **Não feito:** N6; nada visto num Terminal.app; `npm run check` completo.

## Round 181 — N5: o ecrã de Configurações (v2.0.181)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa do «Next up», a N5 da D184).
- **CLI:** nova tecla `c` no estado, na ajuda e nos detalhes abre as Configurações, com quatro linhas: credenciais (utilizador e palavra-passe, ✓ ou ✗, relidos ao abrir), modo, hora H e automação. Enter nas credenciais e na automação abre o ecrã que já existe e o Esc volta às Configurações (um nível; a escrita das credenciais relê o estado ao voltar). O modo e a hora H só se mostram, com a nota de onde se mudam à mão. Sem leitor das credenciais (o `--demo`) a `c` não existe; sem agente ou sem leitor as linhas dizem «indisponível». Ficheiros: `ecra-tatico-configuracoes.js` (novo), `ecra-tatico.js`, `ecra-tatico-ajuda.js`.
- **Decisões novas, propostas por aceitar:** D187 (modo e hora H só de leitura), D188 (a `c` fora do rodapé de 80×24 e dos rodapés da ajuda e dos detalhes) e D189 (nas Configurações nada abre por cima, só Enter nas linhas).
- **Testes:** `cli/test/ecra-tatico-configuracoes.test.js` (15, escritos antes e vistos falhar: 11 de 15 falhavam; os 4 que passavam eram garantias de «não fazer nada»). Cinco estragos de propósito, os cinco apanhados (Enter que abre o modo: 2 vermelhos; o Esc das credenciais que volta ao arranque: 3; as Configurações «livres»: 2; a `c` no compacto: 1; o estado das credenciais não relido: 3); um sexto era equivalente (tirar o ramo específico não muda nada porque a regra geral já o cobre) e foi trocado por este último. CLI 518 → 533; núcleo 513; `typecheck` limpo.
- **Não feito:** N6; nada visto num Terminal.app; `npm run check` completo; `npm run ensaio`.
- **Notado fora da tarefa:** a ajuda (`?`) não lista a `e` nem a `a` (só as teclas de `TECLAS`); ao voltar às Configurações o cursor recomeça na primeira linha; a ronda tocou em três ficheiros de código (o novo, o anfitrião e a ajuda, uma linha).

## Round 180 — N4: nas turmas, ← → entre grupos e sair a meio sem gravar (v2.0.180)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa do «Next up», a N4 da D184).
- **CLI:** no ecrã de turmas, ← volta ao grupo anterior (do fim, ao último) e → passa ao seguinte, mas só por grupos já respondidos; um grupo já respondido abre com a ordem que lá ficou e o Enter ou o `s` trocam-na. Assim a lista de escolhas nunca tem buracos e quem chega ao fim passou por todos os grupos. As marcas por confirmar perdem-se ao sair do grupo com as setas. Um grupo saltado diz «· saltado». O rodapé oferece `←→ grupos` só quando fazem alguma coisa (no fim, `← rever`) e a 80×24 continua a dizer `Ctrl+C sai`. Se se muda uma escolha depois de gravar, o resultado «Gravado» deixa de valer e o `g` volta a existir ao chegar ao fim; andar sem mudar nada não deixa gravar duas vezes o mesmo. O Esc a meio já voltava ao estado sem gravar; agora está fixado por teste. Ficheiro: `ecra-tatico-turmas.js` (só ele).
- **Testes:** `cli/test/ecra-tatico-turmas-navegar.test.js` (12, escritos antes e vistos falhar: 9 de 12 falhavam; os 3 que passavam eram garantias que já valiam, «não fazer nada» no primeiro grupo e a invariante sem buracos). Um teste de propriedade (200 sequências de 40 teclas, semente fixa) verifica que a escolha nunca tem buracos e que o estado recebido nunca é alterado. Três estragos de propósito, os três apanhados: → sem resposta (4 vermelhos), ← sem carregar a resposta (4 vermelhos), resultado «Gravado» que não se repõe (1 vermelho). Núcleo 513 e CLI 506 → 518; `typecheck` limpo.
- **Não feito:** N5 e N6; nada visto num Terminal.app; `npm run check` completo; o `npm run ensaio` e o resto do núcleo para além dos 513 testes.
- **Notado fora da tarefa:** a nota de rodapé do fim das turmas agora tem até quatro teclas; a 80 colunas cabe, mas sem margem para uma quinta.

## Round 179 — N3: da ajuda e dos detalhes abrem-se os outros ecrãs sem fechar primeiro (v2.0.179)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa do «Next up», a N3 da D184).
- **CLI:** com a ajuda ou os detalhes abertos, `?`, `d`, `:`, `t`, `e` e `a` abrem o ecrã respetivo sem fechar primeiro (`e` e `t` continuam fechados perto da hora H, D160; sem leitor ou sem agente continuam sem fazer nada); a ajuda e os detalhes passam de um ao outro e cada um fecha-se com a sua tecla. O rodapé dos dois (`RodapeDeLeitura`, em `pecas-taticas.js`) diz `Esc fechar`, as teclas que abrem os outros ecrãs (só as vivas, nunca a do próprio) e `q sai`. Ficheiros: `ecra-tatico.js`, `ecra-tatico-ajuda.js`, `ecra-tatico-detalhes.js`, `pecas-taticas.js`.
- **Fica como estava:** a paleta, o ensaio, a automação e as credenciais (têm campo de texto) e as turmas (sair a meio perde as escolhas: N4) continuam donos das suas teclas; nada abre por cima.
- **Testes:** `cli/test/navegacao-ecras.test.js` (18, escritos antes e vistos falhar: 16 de 18 falhavam; os 2 que passavam eram a garantia de que os ecrãs com campo não mudam); 5 estragos de propósito, 4 apanhados e 1 equivalente (o `return` antecipado das turmas já o impede). Quatro testes antigos (`ecra-tatico-ajuda`, `-automacao`, `-ensaio-fluxo`, `-turmas-teclado`) afirmavam «um ecrã aberto não deixa abrir outro por cima» e foram reescritos para a D184, regra 5. CLI 488 → 506; `typecheck` limpo.
- **Não feito:** N4 a N6; nada visto num Terminal.app; `npm run check` completo; o núcleo (513) não foi corrido de novo.

## Round 178 — N2: o rodapé diz como voltar, como sair e porque `e` e `t` não abrem (v2.0.178)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa do «Next up», a N2 da D184).
- **CLI:** os rodapés do ensaio, das turmas, da automação, da paleta e de todos os passos das credenciais dizem `Ctrl+C sai` (nestes ecrãs o `q` escreve no campo ou não sai); no estado, perto da hora H, o rodapé diz «e t só fora da hora H» em vez de só esconder as teclas. Ficheiros: `ecra-tatico.js`, `ecra-tatico-ensaio.js`, `ecra-tatico-turmas.js`, `ecra-tatico-automacao.js`, `ecra-tatico-credenciais.js`, `ecra-tatico-paleta.js`.
- **Testes:** `cli/test/rodape-navegacao.test.js` (7, escritos antes e vistos falhar: 6 de 6 falhavam); 4 estragos de propósito; 2 escaparam à primeira (a nota sempre visível, que o `truncate-end` escondia a 100 e 80 colunas, e o passo da palavra-passe sem teste) e ganharam teste (largura 140 e os três passos das credenciais), e passaram a ser apanhados. CLI 481 → 488; `typecheck` limpo.
- **Não feito:** N3 a N6; nada visto num Terminal.app; `npm run check` completo; o núcleo (513) não foi corrido de novo (nada do núcleo mudou).
- **Notado fora da tarefa:** a nota da hora H só se vê quando há largura (a 100 colunas, com todas as teclas vivas, o rodapé do modelo já a cortaria; perto da hora H não, porque `e` e `t` saem e sobra espaço); a ronda mexeu em 6 ficheiros de código, acima das «cerca de três», por ser a mesma frase em cada rodapé.

## Round 177 — N1: o `Ctrl+C` sai de todos os ecrãs, fixado por teste (v2.0.177)

- **Pedido do dono:** `instala npm chicla e avança`; o `avança` aceitou a sugestão da D184 que faltava (Configurações = credenciais, modo, hora H e automação).
- **Achado:** o Ink já sai com `Ctrl+C` de todos os ecrãs (`exitOnCtrlC: true` em `entrada.js`); não havia nada a corrigir, só a fixar.
- **Testes:** `cli/test/navegacao-ctrl-c.test.js` (9, com o `executar` e o Ink a sério e leitores falsos): `Ctrl+C` no estado, ajuda, detalhes, paleta, turmas, ensaio, automação e credenciais (os quatro últimos com texto escrito no campo), e com o ensaio a correr (o processo pára uma só vez); em todos o terminal fica reposto, o rato desligado e nada grava nem instala. Dois estragos de propósito, os dois apanhados (`exitOnCtrlC: false`: 9 vermelhos; desmontar a correr sem parar o ensaio: 1 vermelho).
- **Plano:** a navegação divide-se em fatias N1 a N6 (ROADMAP, D184); esta é a N1. Nenhum código de `src/` mudou.
- **Não feito:** N2 a N6; nada visto num Terminal.app; `npm run check` completo; os testes do núcleo (513) não foram corridos de novo (nada do núcleo mudou).

## Round 176 — Decisões de navegação e cor, só docs (v2.0.176)

- **Pedido do dono:** depois de ver a CLI tática, disse que não dá para navegar pelas turmas e pelas configurações, que a moldura não tem a cor do fundo e que a UI parece por terminar; pediu decidir antes de trabalhar e uma ronda de docs antes da de código; respondeu `ok` às propostas.
- **Docs:** D184 (navegação), D185 (cor de marca) e D186 (moldura) no ROADMAP; nova secção em `docs/DESIGN-CLI.md` com o mapa de ecrãs e teclas lido do código (`acaoDaTecla`), as cinco falhas de hoje e as regras.
- **Sem código nem testes novos.** Por decidir: o conteúdo de Configurações. O `ok` foi tomado como aceitar a opção A do vermelho.

## Round 175 — T9: o que sobrava do estilo antigo apagado (v2.0.175)

- **Pedido do dono:** `instala npm chicla e termina a limpeza do estilo antigo`.
- **CLI:** apagados `ecra.js`, `lista-escolha.js`, `componentes.js` e `ecra-turmas.js`; a leitura da proposta passou para `proposta.js` (sem Ink), `etiquetaDoModo` para `modo-do-registo.js` (sem cores). `tema.js` ficou só com a profundidade de cor, `--cores`, o `FORCE_COLOR` e os 4 símbolos do texto simples (sem tema claro, paletas, fundos nem degradé; `aplicarTema` saiu de `principal.js`). `paleta.js` sem `PainelPaleta`; `movimento.js` sem `ATrabalhar`. `ensaio.js` já estava limpo.
- **Testes:** `cli/test/sem-estilo-antigo.test.js` (6, escritos antes e vistos falhar); 7 estragos de propósito, todos apanhados. O teto de 10 redesenhos por segundo passou a ser testado no `useFotograma`. Saíram 14 ficheiros de testes que só guardavam o código apagado e os testes da paleta antiga contra o mockup. Núcleo 513, CLI 555 → 472; `typecheck` limpo.
- **Docs:** README, `docs/mockup/LEIA-ME.md`, ROADMAP.
- **Não feito:** nada visto num Terminal.app (gates R171 a R174 abertos). A ronda passou do limite de tamanho (apagar é o âmbito).

## Round 174 — T8: o estilo antigo da CLI apagado (v2.0.174)

- **Pedido do dono:** `avança`, e depois `podes avançar` à pergunta sobre apagar (D183, opção 1). O gate R173 continua aberto.
- **CLI:** apagados `app-estado`, `ecra-estado`, `ecra-arranque`, `ecra-boas-vindas`, `ecra-ensaio`, `ecra-automacao`, `fluxo-credenciais`, `campo-escondido`, `ecra-mockup`, `ecra-fundos` e `mockup-catalogo` (a galeria dependia dos ecrãs antigos, por isso `--mockup` e `--fundos` saem, como a D182 dizia). `entrada.js`: sem a costura `estiloAntigo` nem os criadores antigos; 24 bits sempre exigidos.
- **Testes:** CLI 702 → 555, núcleo 513; saíram os do estilo antigo, e a restauração do terminal (q, Ctrl+C, SIGTERM, SIGINT, SIGHUP, erro, só leitura) passou para o tático a sério. `typecheck` limpo.
- **Docs:** README, `docs/mockup/LEIA-ME.md` e ROADMAP (D181 a D183).
- **Não feito:** nada visto num Terminal.app; limpeza do que ainda é alcançável do estilo antigo (`tema.js`, `componentes.js`, `ecra.js`, `paleta.js`, `lista-escolha.js`).

## Round 173 — T7: `npm run cli` arranca o tático (v2.0.173)

- **Pedido do dono:** `avança` com a D181 e a D182 abertas: aceitas as sugestões (opção 1 em ambas), foi a T7.
- **CLI:** `entrada.js`: o ecrã tático é o ecrã por omissão (`tatico` verdadeiro sem `--mockup` nem `--fundos`); sem 24 bits avisa e sai com 1 (D181); `--tema` e `--compact` dão «já não existe» (código 2) e saem da lista de opções (D182); `--mockup` e `--fundos` ficam até à T8. Costura só de testes `estiloAntigo` em `executar`, a apagar na T8.
- **Testes:** `cli/test/entrada-tatico-por-omissao.test.js` (11: 7 dos 9 primeiros falhavam antes do código; dois com o Ink a sério); testes antigos reescritos (`ecra-tatico`, `fundo-terminal`, `painel-porque`, `faixa-e-selecao`, `movimento`, `entrada`) e os do estilo antigo passam `estiloAntigo`. 4 estragos de propósito, os 4 apanhados. Núcleo 513, CLI 702; `typecheck` limpo.
- **Não feito:** nada visto num Terminal.app; T8. **Aberta:** D183 (T8, só com o `ok` do dono).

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

