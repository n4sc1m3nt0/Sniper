<!-- CHANGELOG_FINGERPRINT: seq=197 file=SNIPER_PROJECT_STATUS-197.md app_sha256_12=2f3eac19e767 changelog_sha256_12=1e2e92046efd (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`

## Round 197 — D210 feita, Nível 2b aprovado (v2.0.197)

- **Pedido do dono:** `ok a todas` (D210, D217, D218, D219).
- **Config e testes (D220):** `retratos/` em `chicla.policy.json` e no `.gitignore`; novo `test/retratos-fora-da-entrega.test.js`. D217 a D219 registadas como aceites. Nenhum código da aplicação mudou.

## Round 196 — iA imparável: Nível 2b no plano, só docs (v2.0.196)

- **Pedido do dono:** o iA tem de ser imparável e o Sniper o melhor gestor de horários; acrescentar ao plano todas as funcionalidades que se me lembrarem.
- **Docs:** `docs/DESIGN-iA.md` com o Nível 2b (P11 a P37 em cinco blocos), ordem de construção (3b) e o que fica fora; ROADMAP C3.12; D217 a D219 propostas. Nenhum código nem teste mudou.

## Round 195 — sem limite de pedidos, uma conta só (v2.0.195)

- **Pedido do dono:** instalar o chicla e continuar as decisões do iA: várias contas não é permitido (o Sniper é para a pessoa se inscrever a si própria), tirar o limite de pedidos (o sniper tem de ser o mais rápido possível) e, de resto, tudo certo.
- **Código (D216):** removidos `src/limitePedidos.js`, o seu uso em `src/inscrever.js` e os testes do limitador; novo `test/sem-limite-de-pedidos.test.js`; `.env.example` e README sem `INFORESTUDANTE_MAX_PEDIDOS_POR_SEGUNDO`. As medições de latência mantêm-se.
- **Docs:** regra 5 do `CLAUDE.md`, princípio 5 e «Fora de âmbito» do ROADMAP e `docs/DESIGN-iA.md` voltam a «uma conta»; D27 superada; D197 a D208, D211, D212 e D214 aceites; D210 por responder (mudança de regra).

## Round 194 — só os limites do dono, só docs (v2.0.194)

- **Pedido do dono:** não escreveu as regras que eu listei; os únicos limites que impôs são várias abas (o Nónio não suporta), servidor (o Sniper é local) e modelo de linguagem; de resto, permitir tudo e remover essas restrições das regras do projeto.
- **Docs (D215):** princípio 5 e «Fora de âmbito» do ROADMAP, regra 5 do `CLAUDE.md` e secção 2 de `docs/DESIGN-iA.md` reescritos; D209 (o iA pode armar a gravação real) e D213 (o iA pode fazer a troca) reescritas e aceites; D3 e D187 superadas; D214 (autonomia) proposta.
- **Não levantado:** a regra 1 do `CLAUDE.md` (do agente de programação), a regra 4 (limite técnico) e o teto de 10 pedidos por segundo (código).
- **Sem código nem testes novos.**

## Round 193 — o iA poderoso, desenho, só docs (v2.0.193)

- **Pedido do dono:** `Quero que o assistente iA seja verdadeiramente poderoso. É isto que vai elevar o Sniper de projeto de hobby a produto de ponta. Dá-lhe tudo.`
- **Docs:** `docs/DESIGN-iA.md` (novo) com a promessa, o que «tudo» não inclui, os três níveis, as capacidades P1 a P10, a arquitetura, a segurança dos dados, a medida de sucesso e a ordem; C3.11 no ROADMAP; D208 a D213 (por aceitar); ligação a partir de `docs/PLANO-iA-E-LANCAMENTO.md`.
- **Achado:** `npm run verificar` só compara as opções seguintes com as 1.ªs opções das outras UCs; as cadeias de recurso nunca foram verificadas (P3, D212).
- **Sem código nem testes novos.**

## Round 192 — o iA definido (Intelligent Auto), só docs (v2.0.192)

- **Pedido do dono:** `É iA e não IA. iA quer dizer Intelligent Auto e IA é inteligência artificial. Vamos aproveitar e definir ao certo no que vai consistir o modo iA.`
- **Docs:** o nome corrigido em todos os docs; `docs/PLANO-IA-E-LANCAMENTO.md` passa a `docs/PLANO-iA-E-LANCAMENTO.md` com a secção do iA reescrita (quatro etapas: ler, propor, agendar, vigiar; três formas de ler; o que nunca faz; fatias I1 a I6); D198 reescrita; **D204 aceite** (prepara, agenda e vigia; o iA propõe e o utilizador confirma; lê quando pede, ao abrir a CLI e sozinho nos dias antes; assistente, não modo persistente); D205 a D207 propostas.
- **Sem código nem testes novos.**

## Round 191 — modo iA, auditorias e CI/release/site no roadmap, só docs (v2.0.191)

- **Pedido do dono:** `instala npm chicla e prepara-te para trabalhar`; acrescentar ao roadmap, para depois da correção de bugs, o modo iA (escrito «IA» na R191; é *Intelligent Auto*, corrigido na R192), uma auditoria ao núcleo e outra à CLI, e o CI, a release e o site com as releases do GitHub a alimentar o `curl`; `faz uma ronda de docs agora`.
- **Docs:** `docs/PLANO-iA-E-LANCAMENTO.md` (novo); ROADMAP com C3.10, C5.1, C5.2, C6.1 a C6.3, as fases 6 a 8, os riscos R9 e R10 e D197 a D203 (por aceitar); nota na S8 de `docs/PLANO-VARIOS-SISTEMAS.md`; G-13 e G-14 no status.
- **Achados:** nenhum módulo lê as colunas «Data Início/Fim Inscrições» da lista; a D80 (release privada) não se junta a um `curl` sem credenciais (D199); não há `.github/`.
- **Sem código nem testes novos.** A próxima tarefa continua a ser a U1 (bugs).

## Round 190 — D196 aceite, só docs (v2.0.190)

- **Pedido do dono:** `Ok a todas` e uma ronda de docs a registar as decisões.
- **Docs:** D196 (título da janela `Sniper - <Ecrã>`) aceite no ROADMAP, em `docs/DESIGN-CLI.md`, em `docs/AUDIT-UX-CLI-RONDA-188.md` e no status; D190 a D196 todas aceites, nenhuma decisão aberta. A próxima tarefa é a U1 (os bugs).
- **Sem código nem testes novos.** A reposição do título no Terminal.app continua por confirmar no G-12.

## Round 189 — decisões aceites, cor em todos os ecrãs e título da janela, só docs (v2.0.189)

- **Pedido do dono:** `ok` (D190 a D195 aceites); «todos os ecrãs parecem crus, falta cor em todos»; quer o nome da janela do terminal mais bonito e igual ao ecrã em que está («Sniper - Turmas»); `aponta isso noutra ronda de docs`.
- **Docs:** D196 (título da janela) no ROADMAP, por aceitar; D194 e a ronda U6 alargadas a todos os ecrãs; ronda U2b no plano; F21 e a secção «Resposta do dono» em `docs/AUDIT-UX-CLI-RONDA-188.md`; secção «Título da janela» em `docs/DESIGN-CLI.md`; G-12 no status.
- **Achado:** a CLI não escreve nenhum título de janela (nenhuma sequência `OSC 0` ou `OSC 2` no código; só o `ensaio.js` as filtra do texto do site).
- **Sem código nem testes novos.** Não visto num Terminal.app: a reposição do título à saída é hipótese até ao G-12.

## Round 188 — auditoria da experiência da CLI, só docs (v2.0.188)

- **Pedido do dono:** `instala npm chicla e prepara-te para trabalhar`; a CLI parece crua e primitiva (falta cor, a navegação não é clara nem fácil, não deixa colar o utilizador, `q` e `Ctrl+C` confusos); `Investiga e regista numa ronda de docs`.
- **Chegada:** `npm install` na raiz e `npm ci` em `cli/` (o Chicla `^0.4.0` já estava nas dependências de desenvolvimento); `bump-round --verify` e `check-manifest` limpos.
- **Investigação:** a CLI a sério (`node cli/src/principal.js`) num pseudo-terminal de 100×30, 24 bits, Ink 8.0.0, com teclas, texto colado, sequências de rato e `Ctrl+C`; pasta vazia e fora do repositório, proposta de turmas inventada, credenciais inventadas. Nada real foi lido nem escrito.
- **Docs:** `docs/AUDIT-UX-CLI-RONDA-188.md` (novo; 20 achados F1 a F20, a tabela de saída por ecrã, o que não se viu, as decisões e as rondas U1 a U6); **D190 a D195** (por aceitar) e o plano C3.8c no ROADMAP; secção «Experiência da CLI: achados e regras propostas» em `docs/DESIGN-CLI.md` (o mapa de ecrãs e teclas não mudou); G-11 no status.
- **Achados principais:** o ecrã do ensaio escreve um aviso do React (chave `sp` repetida) por cima do ecrã (bug, sem teste); colar uma palavra-passe com mudança de linha no fim dá `valor-invalido` e o fluxo acaba (bug); `q` sai ou escreve uma letra conforme o ecrã, com três palavras para sair; o Esc é ignorado nas boas-vindas e no arranque; em Terminal.app a CLI não arranca sem `--cores 24`; as listas não têm fundo de realce.
- **Sem código nem testes novos.** **Verificado no fecho:** `npm run check` completo passa (núcleo 513, mock end-to-end 36, tipos, consistência da ronda, manifesto, sintaxe) e `npm --prefix cli test` dá 552, 0 falhas. Isto só mostra que os docs não partiram nada: não prova nenhum dos achados, que se viram à mão no terminal simulado.
- **Não visto:** nada num Terminal.app, Mac ou Windows. «Não deixa colar» no Mac é uma hipótese (o modo de rato da D168): uma linha limpa colada no utilizador funcionou no terminal simulado. Gate G-11 do dono.

## Round 187 — verificação e documentos em dia (v2.0.187)

- **Pedido do dono:** `Vê se falta alguma coisa do teu lado`.
- **Verificado:** `npm run check` completo passa (testes do núcleo e da integração, mock end-to-end, tipos, consistência da ronda, manifesto, sintaxe de todos os ficheiros). Era o que as rondas 177 a 186 diziam «não feito».
- **Corrigido (só docs):** o «Next up» do status dizia D187 a D189 por aceitar e a N6 por fazer; agora diz que não há decisões abertas. Nenhum ficheiro de código mudou.
- **Por fazer, do dono:** os gates do Terminal.app (R181 a R186), em especial medir a margem (R185, deve dar `20 20 22`) e ver a cor de marca (R186); G-4 e G-5.

## Round 186 — D185: a cor de marca na paleta, nas turmas e nos títulos (v2.0.186)

- **Pedido do dono:** `Podes usar o framboesa, avança`: o `#F0386B` fica; a segunda metade da D185.
- **CLI:** `Titulo` (as 18 secções de todos os ecrãs) passa a pôr o nome na cor de marca, com a contagem na cor do texto; a `▌` da paleta e a turma selecionada (com o `❯`) nas turmas passam do vermelho de erro à marca. Ficheiros: `pecas-taticas.js`, `ecra-tatico-paleta.js`, `ecra-tatico-turmas.js`.
- **Testes:** em `cli/test/cor-de-marca.test.js` +3 (paleta e turmas; títulos no estado, ajuda e Configurações com o texto corrente no texto; a contagem do título). Os dois primeiros escritos antes e vistos falhar; o terceiro foi acrescentado depois de um estrago que escapou. Quatro estragos de propósito: três apanhados; o quarto (a contagem na marca) escapou, deu o teste da contagem e passou a ser apanhado. CLI 549 → 552; núcleo 513 (não corrido de novo); `typecheck` limpo.
- **Não feito:** o aspeto num Terminal.app (gate); a moldura continua por confirmar (R185); `npm run check` completo.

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

