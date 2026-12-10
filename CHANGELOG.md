<!-- CHANGELOG_FINGERPRINT: seq=389 file=SNIPER_PROJECT_STATUS-389.md app_sha256_12=9c41e6da4ebd changelog_sha256_12=358b6c1f5ce8 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-289-300.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-301-315.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-316-327.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-328-339.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-340-351.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-352-365.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-366-366.md`

## Round 389 — C5.5i-1: os caminhos dos detalhes relativos à raiz (v2.0.389)
- O dono disse `ordena as tarefas pela ordem que quiseres e avança` (sem decisões abertas; CLAUDE.md §1b; nenhum gate marcado). **A ordem que escolhi:** C5.5i (em duas: i-1 e i-2), C5.5l, C5.5m, C5.5j (várias rondas pequenas), D201 (por ver); a C5.5h (mexe no `chicla.policy.json`) e a R5a (D353 e D354) esperam o `ok` à parte do dono. A C5.5i tem duas correções que não cabem nos três ficheiros: fiz a **i-1** (AC-U11, os caminhos) e fica a **i-2** (AC-U8, as linhas quebradas sem recuo).
- **Feito (AC-U11):** os detalhes mostravam `estado.json` e `agendador.log` relativos e o ficheiro do agendador absoluto (e cortado), o que expunha a pasta pessoal numa captura de ecrã. Agora os três saem relativos à raiz; um caminho fora da raiz mostra só «…/nome» (nunca a pasta pessoal nem um `../..`). `cli/src/raiz-do-projeto.js` (`caminhoParaMostrar`), `cli/src/entrada.js` (os três caminhos passam por ela; parâmetro injetável `raiz`, por omissão a pasta atual, que é a raiz do projeto desde a C2). O ecrã dos detalhes não mudou.
- **Testes:** `cli/test/c55i1-caminhos-relativos-a-raiz.test.js` (4; todos vistos a falhar antes); quatro mutantes, todos vermelhos (fora da raiz devolve o caminho, relativo não resolvido, agendador sem a função, registo sem a função). Nenhum teste antigo mexido.
- **Corrido:** `npm test` na `cli` 1326/1326 e `tsc` limpo. **Não corrido:** o ecrã dos detalhes num terminal a sério (só os caminhos que lhe chegam), a raiz, o mock end-to-end, `npm run check` num só comando, o CI. **Só em macOS/Linux:** os testes usam caminhos com `/`; o Windows não foi corrido.
- **Texto meu:** nenhum.

## Round 388 — C5.5k: sem movimento pela variável de ambiente e pela preferência do sistema (v2.0.388)
- O dono disse `podes fechar os gates, já confirmei e está tudo bem. avança para o c5.5k` (sem decisões abertas; CLAUDE.md §1b). **Gates G-24 e G-31 registados como confirmados pelo dono**, nas palavras dele (o G-31 pedia a C5.5k feita; a confirmação dele veio antes dela e não cobre o que a C5.5k acrescenta, que é a variável e a leitura da preferência).
- **Feito (AC-U12):** o que o `--no-motion` faz (sem spinner nem brilho) pede-se também com a variável `SNIPER_NO_MOTION` (qualquer valor que não seja vazio, 0, false ou no) e, no macOS, com «Reduzir movimento» ligado nas Definições (`defaults read com.apple.universalaccess reduceMotion`, só leitura, meio segundo no máximo; qualquer falha conta como «não pedida»). Somam-se, e a preferência só se lê se o ecrã vai desenhar-se e nada pediu já o silêncio. `cli/src/movimento.js` (`semMovimentoPedido`, `movimentoReduzidoDoSistema`), `cli/src/entrada.js` (uma chamada e o parâmetro injetável `lerMovimentoReduzido`), `cli/src/ajuda-da-linha.js` (a linha do `--no-motion`), `README.md` (uma linha).
- **Testes:** `cli/test/c55k-sem-movimento-por-ambiente.test.js` (6; todos vistos a falhar antes); cinco mutantes, todos vermelhos (a opção ignorada, a leitura fora do macOS, `0`/`false` a pedir silêncio, a variável ignorada na entrada, a leitura que falha a pedir silêncio). Nenhum teste antigo mexido.
- **Corrido:** `npm test` na `cli` 1322/1322 e `tsc` limpo. **Não corrido:** a leitura da preferência num macOS a sério (nos testes o `defaults` é sempre um falso; a chave `reduceMotion` e o seu valor `1` seguem o que sei do macOS e **não os vi**), a raiz, o mock end-to-end, `npm run check` num só comando, o CI, a prova com um leitor de ecrã (do dono).
- **Notado, não corrigido:** o ecrã alternativo e o refresco a 1 Hz, que o AC-U12 também apontava para quem usa um leitor de ecrã, não mudam com esta ronda; para um leitor de ecrã o caminho certo continua a ser `--texto`.
- **Texto meu:** a linha do `--no-motion` no `--help`.

## Round 387 — C5.5d: o ecrã desenha-se em 256 cores, 16 cores e sem cor (v2.0.387)
- O dono disse `mostra-me a d374`, `faz isso` e `faz já`: a D374 (aceite com `ok` na R370; revoga em parte a D96) estava aceite, e as notas das rondas 380 a 385 repetiam por inércia «a C5.5d espera pela D374». Fiz a **C5.5d** (AC-U1 parte 2). Nenhum gate marcado. `chicla` 0.4.0 já instalado; sem decisões abertas.
- **Feito:** sem 24 bits a CLI já não escreve só o resumo em texto: desenha o ecrã em 256 cores, 16 cores e sem cor (`NO_COLOR`, `--cores 0`). O Ink pinta com o chalk, que arredonda as cores hex à profundidade que o `principal.js` fixa em `FORCE_COLOR` (D119), e os símbolos que já existem (▌ ❯ ✓ ▲ ✗ ◇ ○) dizem o que a cor dizia; por isso quase tudo estava feito e a mudança foi tirar a recusa. Só `--texto` pede o resumo em texto simples, e `TERM=dumb` (ou fora de um terminal) já o dava antes. Os 24 bits continuam o aspeto principal. `cli/src/entrada.js` (a condição), `cli/src/aspeto.js` (a nota de aviso saiu: já não tem caso; comentário), `cli/src/ajuda-da-linha.js` (dois textos do `--help`).
- **Testes:** `cli/test/c55d-degradar-as-cores.test.js` (5): três vistos a falhar antes (256 e 16 cores, NO_COLOR e `--cores`, e o texto só em dumb e `--texto`); os outros dois (o chalk arredonda a 256, 16 e 0 cores num processo à parte; sem cor o ecrã mantém `▌` e os símbolos) **já passavam**, por isso são guardas e não vi-os falhar. Três mutantes: a condição de 24 bits de volta (5 testes vermelhos), `FORCE_COLOR` de 256 cores a '3' (1 vermelho), `--texto` ignorado (a suite ficou pendurada, não vermelha, o que também o apanha). **Cinco testes antigos ajustados** porque fixavam a recusa (a C5.5c e a D181): `c55c-texto-simples-sem-24-bits` (a sem 24 bits passa a dumb; saem o NO_COLOR e a nota), `app` (D167 e a da entrada), `u2-terminal-app-24-bits`, `entrada-por-omissao`.
- **Corrido:** `npm test` na `cli` 1316/1316 e `tsc` limpo. **Não corrido:** a raiz (não mexida), o mock end-to-end, `npm run check` num só comando, a CLI num Terminal.app, num `tmux` sem `COLORTERM` e com `NO_COLOR=1` (é o **G-31**, do dono, depois da C5.5k), o macOS, o CI.
- **Não medido:** os contrastes de 4,5:1 (D163) só se medem nos 24 bits; em 256 e 16 cores o arredondamento do chalk pode aproximar o fundo, o vinho da linha selecionada e o texto secundário, e em 16 cores o fundo `#191A1C` vira o preto do terminal. Fica para o G-31 e para a C5.5k.
- **Texto meu:** as duas frases do `--help` sobre as cores.

## Round 386 — C5.5g-2d: a ajuda `?` acompanha o Enter de «SEM DADOS» (v2.0.386)
- O dono disse `instala npm chicla e avança` (sem decisões abertas; CLAUDE.md §1b; nenhum gate marcado). `chicla` 0.4.0 instalado; `bump-round --verify` e `check-manifest` limpos à chegada (709/709). O «Próxima tarefa» da R385 era a g-2d, o G-24, a D201 ou a R5a à escolha; fiz a **g-2d**, a primeira da lista (a última peça da g-2).
- **Visto e corrigido (AC-U10, AC-U2):** desde a g-1 (R382) o Enter em «SEM DADOS», com as Configurações à mão (a tecla `c` viva), abre os passos por fazer; a ajuda `?` continuava a dizer «no estado o Enter abre o iA» (notado na R382 e na R383). Agora diz «no estado o Enter abre os passos por fazer» nesse caso, na hora H ou fora dela (como `acaoDaTecla`). Com dados, sem `c`, ou sem o iA, o texto é o de antes. `cli/src/ecra-ajuda.js` (`teclasDaAjuda` com `semDados`, passado ao painel largo), `cli/src/app.js` (uma propriedade: `semDados: estado.id === 'sem-dados'`).
- **Testes:** `cli/test/c55g2d-ajuda-sem-dados.test.js` (4; os quatro vistos a falhar antes); cinco mutantes, todos vermelhos (sem a condição `semDados`, sem a condição `c`, a app sem passar `semDados`, o painel largo sem `semDados`, e o iA na hora H). Nenhum teste antigo mexido.
- **Corrido:** `npm test` na `cli` (1313/1313, incluído o teste da pasta vazia, que só passa com `npm test`) e `tsc` limpo. **Não corrido:** a raiz (não mexida), o mock end-to-end, `npm run check` num só comando, a CLI num Terminal.app, o macOS, o CI.
- **Texto meu:** «no estado o Enter abre os passos por fazer» na ajuda.

## Round 385 — C5.5g-2c: o trilho diz de onde se veio, também a partir do iA (v2.0.385)
- O dono disse `avança` (aceita a **D384**, a sugestão escrita; CLAUDE.md §1b; nenhum gate marcado). `bump-round --verify` limpo à chegada. O «Próxima tarefa» da R384 era a g-2c ou a g-2d à escolha; fiz a **g-2c**, a primeira da lista.
- **Visto e corrigido (AC-U2, D375):** Configurações, Turmas e Automação abertas pelo controlo manual do aviso do iA voltam ao iA com o Esc (R337), mas o trilho dizia «ESTADO › TURMAS». Agora diz «ESTADO › AUTOPILOTO › TURMAS» (e, mais fundo, «… › AUTOPILOTO › CONFIGURAÇÕES › CREDENCIAIS» e «… › TURMAS › CONFIGURAR»). Abertos do Estado, ou depois de sair do iA, o trilho fica como era. O iA aberto a partir do arranque já dizia a verdade (o Esc leva ao Estado), por isso não mudou. `cli/src/trilho.js` (`trilhoDoEcra` com `veioDoIA`), `cli/src/app.js` (uma palavra).
- **Testes:** `cli/test/c55g2c-trilho-do-ia.test.js` (3; dois vistos a falhar antes, um guarda); cinco mutantes, todos vermelhos. Nenhum teste antigo mexido.
- **Corrido:** `cli` em 8 lotes paralelos (1216 testes): 3 falhas só com a carga (a5, app, a roda) que passam isoladas; `tsc` limpo. **Não corrido:** a raiz (não mexida nesta ronda), o mock end-to-end, `npm run check` num só comando, a `cli` numa só corrida, a CLI num Terminal.app, o macOS, o CI.
- **Texto meu:** nenhum texto novo; o nome «AUTOPILOTO» vem do quadro `mapa-ecras.js`.

## Round 384 — C5.5g-2b: o aviso do iA em três linhas, com «mais detalhes» (v2.0.384)
- O dono disse `instala npm chicla e avança` (aceita a **D383**, a sugestão escrita; CLAUDE.md §1b; nenhum gate marcado). `npm ci` na raiz e em `cli/` (chicla 0.4.0, sem vulnerabilidades); `bump-round --verify` e `check-manifest` limpos à chegada (707/707). O «Próxima tarefa» da R383 era a **g-2b**, e foi essa.
- **Feito (AC-U2, D375):** o aviso do iA (`AUTOPILOTO · SITE REAL`) abre em três linhas (entra no InforEstudante a sério; só lê a lista de UCs, não clica em Gravar e não inscreve em nada; cada escrita que vier depois pede um «sim» próprio). O resto (o auth.json da sessão, o agendador, o controlo manual `c`/`t`/`a`) passa para «mais detalhes»: a tecla `d`, só com o campo do «sim» vazio (nenhuma resposta começa por `d`), abre e fecha; o rodapé diz «d mais detalhes» / «d menos detalhes» e some com texto no campo. O controlo manual continua a abrir-se com `c`, `t` e `a` sem os detalhes à vista. O texto continua a dizer a verdade (D325). `cli/src/ecra-autopiloto.js` (`Aviso`, `EcraAutopiloto` com a prop `detalhes`, estado `detalhes` e a tecla no `FluxoAutopiloto`).
- **Testes:** `cli/test/c55g2b-aviso-em-tres-linhas.test.js` (6; cinco vistos a falhar antes, uma guarda a 80×24); cinco mutantes, todos vermelhos (`d` com texto no campo, detalhes sempre à vista, `d` que não alterna, rodapé com `d` com texto, `c` só com detalhes). Quatro testes antigos ajustados para abrirem os detalhes primeiro: `d325-aviso-do-ia-diz-a-verdade`, `ecra-autopiloto` (o do aviso), `a6d-resultado-de-armar-e-textos` e `a7-controlo-manual-avancado` (este passa a exigir também que o controlo manual NÃO apareça nas três linhas).
- **Corrido:** raiz 1047/1047 (em 6 lotes paralelos), `tsc` limpo, `cli` em 8 lotes paralelos (1211 testes): 4 falhas só com a carga (a5, app, ecra-automacao-fluxo e a roda do rato; mudam de corrida para corrida) que passam isoladas. **Não corrido:** a `cli` toda numa só corrida, o mock end-to-end, `npm run check` num só comando (corri as suas partes à mão: raiz, `tsc`, `--check` dos seis ficheiros mexidos, consistência e manifesto), a CLI num Terminal.app, o macOS, o CI.
- **Texto meu:** as três linhas do aviso e «mais detalhes» / «menos detalhes» no rodapé (**D384**, abaixo).

## Round 383 — C5.5g-2a: o indicador «Conta · iA · Pronto» (v2.0.383)
- O dono disse `instala npm chicla e avança` (sem decisões abertas; CLAUDE.md §1b; nenhum gate marcado); o «Next up» era a C5.5g-2, que tem cinco peças e não cabe numa ronda, por isso fiz só a primeira (**D383**, abaixo).
- **Feito (AC-U2, D375, D316):** com o iA disponível (lançador presente e fora da hora H, a mesma condição que decide para onde vai o Enter, `comIAnoOnboarding` em `cli/src/app.js`) `passosDoOnboarding` devolve «Conta · iA · Pronto» (só a conta conta como feita; turmas e automação são do iA) e a quarta página das boas-vindas e o arranque deixam de dizer «PASSO n DE m» (título «OS TEUS PASSOS», `tituloDosPassos`). Sem o iA tudo fica como era. `cli/src/onboarding.js`, `cli/src/ecra-arranque.js`, `cli/src/app.js`.
- **Testes:** `cli/test/c55g2a-indicador-com-ia.test.js` (7; 4 vistos a falhar antes, 3 guardas); seis mutantes, todos vermelhos. Um teste antigo ajustado: `u16b-ia-no-onboarding-e-nas-configuracoes` dizia que nenhuma página das boas-vindas nomeia o iA (D313); as três páginas de texto continuam sem o nome e a dos passos passa a tê-lo, como a D375 pede.

## Round 382 — C5.5g-1: o Enter em «SEM DADOS» abre os passos por fazer (v2.0.382)
- O dono disse `avança`; perguntei três decisões (a C5.5g é M e o «lista de passos por fazer» não existia como ecrã) e ele disse `ok`: **partir a C5.5g em g-1 (AC-U10) e g-2 (AC-U2)**; o Enter abre as Configurações no primeiro passo por fazer; o indicador «Conta · iA · Pronto» fica para a g-2.
- `cli/src/app.js`: `acaoDaTecla` ganha `semDados` e a ação `abrir-passos` (só com as Configurações à mão; senão fica como estava); abre as Configurações com o cursor onde manda `linhaDoPrimeiroPasso` (`cli/src/onboarding.js`: credenciais se faltam, turmas se há grupos por escolher, senão a primeira). O `i` continua a abrir o iA.
- `cli/test/c55g1-enter-sem-dados.test.js` (5 testes; três vistos a falhar antes, os outros dois guardam o `i` e os outros ecrãs; dois mutantes vermelhos).
- Corrido: `cli` 1293/1293, `tsc` limpo, `npm run check` inteiro. Não corrido: a CLI num Terminal.app, o macOS, o CI no GitHub, a raiz à parte.
- Notado, não corrigido: a ajuda (`?`) continua a dizer «no estado o Enter abre o iA» também em SEM DADOS (`ecra-ajuda.js` não sabe o estado); fica para a g-2, que mexe nos textos.

## Round 381 — C5.5f: o ecrã pequeno demais diz como sair (v2.0.381)
- O dono disse `instala npm chicla e avança` (sem decisões abertas): a **C5.5f** (AC-U6).
- `cli/src/pecas.js`: `PequenoDemais` diz, além do tamanho, «q sai · Ctrl+C sai»; abaixo de 40 colunas (`LARGURA_DO_TEXTO_SIMPLES`) é texto simples, sem cores, fundo nem recuo. Onde o `q` não sai (a paleta, as Turmas, o autopiloto, a Automação e o `configurar`, que têm campo de texto ou perguntam antes) passam `q: false` e a linha diz só «Ctrl+C sai», para não prometer o que não faz (uma linha em cada um desses cinco ecrãs).
- `cli/test/c55f-ecra-pequeno-demais.test.js` (5 testes, todos vistos a falhar antes; dois mutantes vermelhos: o limiar `<=` e a linha sem `q: false`).
- Corrido: `cli` 1288/1288, `tsc` limpo, `npm run check` inteiro. Não corrido: a CLI num Terminal.app, o macOS, o CI no GitHub; a raiz (`npm test`) não foi mexida e não foi corrida à parte.
- Notado: a ronda passou das três fontes que a regra pede (seis ficheiros de código, mas cinco com uma linha só).

## Round 380 — C5.5e: `--help` e `--version` (v2.0.380)
- O dono disse `avança` (sem decisões abertas): a **C5.5e** (AC-U7).
- `cli/src/ajuda-da-linha.js` (novo): o texto de `--help`, com as opções e as teclas (as teclas vêm de `TECLAS`, agora exportada por `ecra-ajuda.js`, para não haver duas listas). `cli/src/entrada.js`: `--help`/`-h` e `--version`/`-v` escrevem no stdout e saem com 0, antes de ler dados ou desenhar, com ou sem terminal interativo; a mensagem de argumento desconhecido manda para `--help`. `--version` usa a `APP_VERSION` que a `principal.js` já passava.
- `cli/test/c55e-ajuda-e-versao.test.js` (5 testes; vistos a falhar antes; um mutante vermelho). Visto também a correr: `node cli/src/principal.js --version`.
- Corrido: `cli` 1283/1283, `tsc` limpo, `npm run check` inteiro. Não corrido: a CLI num Terminal.app, o macOS, o CI no GitHub.

## Round 379 — C5.5c: sem 24 bits ou com NO_COLOR, o resumo em texto simples (v2.0.379)
- O dono disse `ok` (sem decisões abertas): a **C5.5c** (AC-U1, parte 1, e AC-U12), sem mudar a D96.
- `cli/src/entrada.js` e `cli/src/aspeto.js`: sem 24 bits ou com `NO_COLOR` a CLI já não recusa com o código 1; escreve o resumo em texto simples (sem escapes) e sai com 0, com uma nota curta no stderr (`NOTA_TEXTO_SIMPLES`, no lugar de `AVISO_SEM_24_BITS`). Nova opção `--texto`: o mesmo dentro de um terminal de 24 bits. `--cores 24` continua a desenhar o ecrã.
- `cli/test/c55c-texto-simples-sem-24-bits.test.js` (5 testes; quatro vistos a falhar antes; um mutante vermelho); três testes antigos (`app`, `entrada-por-omissao`, `u2-terminal-app-24-bits`) e o de `lerArgumentos` ajustados ao código 0.
- Corrido: `cli` 1278/1278, `tsc` limpo, `npm run check` inteiro. Não corrido: a CLI num Terminal.app, o macOS, o CI no GitHub.

## Round 378 — C5.5b: as marcas por confirmar contam como por gravar (v2.0.378)
- O dono disse `avança` (sem decisões abertas): a **C5.5b** (AC-U4). **Reproduzido primeiro:** com uma turma marcada com o espaço e sem o Enter, o Esc e o `q` saíam das Turmas sem avisar (só as escolhas já confirmadas contavam como «por gravar»).
- `cli/src/ecra-escolher-turmas.js`: `marcasPorConfirmar` (marcas do grupo atual diferentes das já confirmadas) entra em `porGravar`; o fim das Turmas (painel e nota) já não diz «copia a ordem à mão» e diz que o iA aplica a ordem ao `config.json` com o «sim» (D316, D377), pela peça `comIA`.
- `cli/test/c55b-marcas-por-confirmar.test.js` (6 testes; dois vistos a falhar antes; dois mutantes vermelhos).
- Corrido: `cli` 1273/1273, `tsc` limpo, `npm run check` inteiro. Não corrido: a CLI num Terminal.app, o macOS, o CI no GitHub.

## Round 377 — C5.5a: o cabeçalho lê sempre o relógio (v2.0.377)
- O dono disse `instala npm chicla e avança` e depois `fecha já`; sem decisões abertas, a tarefa foi a **C5.5a** (AC-U3).
- `cli/src/app.js`: a `App` recebe `agora` (vindo de `entrada.js`) e, sem leitura real (sem dados, boas-vindas e arranque, Estado em demonstração), o cabeçalho e a linha única do «sem dados» usam a hora do relógio, que avança a cada intervalo. Com dados reais a hora é a da leitura; a hora fixa do modelo só vale com `--demo`. `cli/src/dados-reais.js`: `horasDoRelogio`.
- `cli/test/c55a-relogio-no-cabecalho.test.js` (6 testes; quatro vistos a falhar antes; um mutante vermelho).
- Corrido: `cli` 1267/1267, `tsc` limpo, `npm run check` inteiro. Não corrido: a CLI num Terminal.app, o macOS, o CI no GitHub.

## Round 376 — C5.4c-2: o resto dos dados pessoais a 0600 e o varrimento dos caminhos (v2.0.376)

O dono disse `ok` (**D382 aceite**; CLAUDE.md §1b; nenhum gate marcado). Fecha a C5.4c e a AN-M2 da auditoria da R369.

- **`src/inscrever.js`:** `resultado-*.json`, `pedidos-*.json` e `debug/latencias/latencias-*.json` por `escreverPrivado`; `debug/` e `debug/latencias/` a 0700.
- **`src/diagnostico.js`:** o `diagnostico-*.zip` fecha-se a 0600 depois de feito (o `zip` cria-o com a máscara do sistema; um antigo a 644 também).
- **`src/testarFluxoSemelhante.js`:** o log do ensaio por `anexarPrivado`.
- **`test/escrita-privada-varrimento.test.js` (novo, 3):** vistos a falhar antes (3 vermelhos); mutantes vermelhos: sem o `chmod` do zip (3), latências à antiga (1), `resultado` à antiga (1), ensaio à antiga (1).
- **Corrido:** `npm run check` inteiro verde; raiz 1047/1047, mock 36/36, `tsc` limpo. **Não corrido:** os testes da `cli/` (não mexida), o macOS, uma corrida do `inscrever` com o browser e o modo dos ficheiros no Mac (G-29, do dono), o CI.

## Round 375 — C5.4c-1: os registos do agendador e da execução a 0600 (v2.0.375)

O dono disse `instala npm chicla e avança` (sem decisões abertas; tarefa do «Next up»; nenhum gate marcado). AN-M2, parte 2a, da auditoria da R369.

- **`src/escritaPrivada.js`:** `anexarPrivado(ficheiro, texto)`: continua a ser um `appendFileSync` por linha (a velocidade é objetivo do produto, regra 5), com `mode: 0o600` na criação; um registo que já existia a 644 fecha-se uma vez por ficheiro; um rodado ou apagado a meio nasce outra vez a 0600.
- **`src/agendar.js`:** `criarLog` e o que o filho `inscrever` diz (`encaminharFluxo`) escrevem o `agendador.log` por `anexarPrivado`.
- **`src/inscrever.js`:** `outputs/execucao-*.log` por `anexarPrivado`; `outputs/` fechada a 0700 por `garantirPastaPrivada`.
- **`test/escrita-privada-registos.test.js` (novo, 6):** vistos a falhar antes (6 vermelhos); mutantes vermelhos: sem o `chmod` de um registo antigo (2), `append` sem `mode` (1), `encaminharFluxo` de volta ao `appendFileSync` (2), `inscrever.js` sem a pasta privada (1).
- **Corrido:** `npm run check` inteiro verde; raiz 1044/1044; `tsc` limpo. **Não corrido:** os testes da `cli/` (não mexida), o macOS, uma corrida do `inscrever` com o browser e o modo dos registos no Mac (G-29, do dono), o CI.
- **Notado, não mexido (C5.4c-2):** `debug/latencias/` (`inscrever.js`), `diagnostico-*.zip` (`diagnostico.js`), o `teste-fluxo-*.log` do ensaio na raiz (`testarFluxoSemelhante.js`), e `resultado-*.json` e `pedidos-*.json` (escritos a 644, mas dentro de `outputs/`, que passa a 0700 depois de uma corrida do `inscrever`).

## Round 374 — C5.4b: o HTML de depuração e as capturas de ecrã a 0600, em pastas a 0700 (v2.0.374)

O dono disse `ok` (a tarefa seguinte; CLAUDE.md §1b; nenhum gate marcado). AN-M2, parte 1, da auditoria da R369.

- **`src/escritaPrivada.js`:** `garantirPastaPrivada(pasta)` (cria a 0700 e fecha uma pasta antiga a 755); `escreverPrivado` aceita texto ou bytes.
- **`src/nucleo.js`:** `guardarHtml` e `guardarScreenshot` usam o ajudante; o PNG vem de `page.screenshot({ fullPage: true })` **sem `path`**; uma captura falhada continua a não derrubar a inscrição.
- **`test/escrita-privada-nucleo.test.js` (novo, 6):** vistos a falhar antes; mutantes vermelhos: HTML com `writeFileSync`, `screenshot` com `path`, pasta criada à antiga.
- **Corrido:** `npm run check` inteiro (raiz 1038/1038, mock 36/36, `tsc` limpo). **Não corrido:** os testes da `cli/` (não mexida), o macOS, um login real (G-29, do dono), o CI.
- **Notado, não mexido:** `debug/latencias/` (`inscrever.js:575`) e os restantes registos ficam na C5.4c.

## Round 373 — C5.4a-2: os cinco sítios que faltavam guardam o `auth.json` a 0600 (v2.0.373)

O dono disse `ok` (**D381 aceite**; CLAUDE.md §1b; nenhum gate marcado). Fecha a C5.4a e a AN-M1.

- **`src/capturar.js`, `exportarPagina.js`, `listarTurmas.js`, `testarFluxoSemelhante.js`, `verificar.js`:** `guardarSessao(contexto)` em vez de `storageState({ path: 'auth.json' })` (uma linha e um `require` cada, sem mudar mais nada).
- **`test/escrita-privada.test.js` (7):** a lista de ficheiros com `storageState({ path })` passa a ser vazia e cada um dos cinco tem de chamar `guardarSessao`; visto a falhar antes (2 vermelhos) e um mutante vermelho (`verificar.js` de volta ao código antigo).
- **Corrido:** `npm run check` inteiro (raiz 1032/1032, mock 36/36, `tsc` limpo). **Não corrido:** os testes da `cli/` (não mexida), o macOS, um login real (G-29, do dono), o CI.

## Round 372 — C5.4a-1: o `auth.json` passa a 0600 no `inscrever` e nasce o ajudante de escrita privada (v2.0.372)

O dono disse `ok` (a tarefa seguinte, CLAUDE.md §1b; nenhum gate marcado). Primeira fatia da C5.4 (AN-M1 da auditoria da R369).

- **`src/escritaPrivada.js` (novo):** `escreverPrivado(destino, texto)` (temporário `wx` a 0600, `fsync`, `rename`, `fsync` da pasta; um ficheiro que já existia a 644 fica a 0600) e `guardarSessao(contexto, destino)`, que pede `storageState()` **sem `path`** (o Playwright escreve com a máscara do sistema) e grava pelo ajudante.
- **`src/inscrever.js`:** guarda a sessão com `guardarSessao(context)`.
- **`test/escrita-privada.test.js` (novo, 6):** vistos a falhar antes (módulo em falta); mutantes vermelhos: temporário a 644, `guardarSessao` com `path`, `inscrever.js` de volta ao `storageState({ path })`. O último teste fixa a lista dos cinco ficheiros que ainda chamam `storageState({ path })`.
- **Achado fora do relatório:** são seis os sítios com o defeito, não um. Os outros cinco ficam na C5.4a-2 (D381, por aceitar).
- **Corrido:** `npm run check` inteiro (raiz 1031/1031, mock 36/36, `tsc` limpo). **Não corrido:** os testes da `cli/` (não mexida), o macOS, um login real (o modo 0600 viu-se só com ficheiros de teste), a CLI num Terminal.app (G-24), o CI.

## Round 371 — só docs: D373 e D376 respondidas (v2.0.371)

Perguntadas à parte (mudam regras do projeto, CLAUDE.md §1b), o dono disse `ok`: **D373 aceite** (arquivar o ficheiro de estado com `chicla archive --keep N`, fatia C5.4l) e **D376 aceite** (ficheiro «já vi as boas-vindas» em `chicla.policy.json`, fatia C5.5h). Registadas no `ROADMAP.md` e no estado. Só docs: nenhum código mexido; sem decisões abertas.

## Round 370 — só docs: o plano de correção das duas auditorias da R369 (v2.0.370)

O dono entregou as duas auditorias à 2.0.369 (núcleo e CLI/UX; só leitura, contra o mock e as fixtures) e pediu o plano no roadmap; depois disse `ok` às onze decisões. Nenhum código mexido.

- **`ROADMAP.md`:** cartões C5.4 (núcleo, C5.4a a C5.4l), C5.5 (CLI e UX, C5.5a a C5.5m) e C5.6 (auditoria de seguimento); riscos R11 a R13; Fase 9 com a ordem das rondas; gates G-29 a G-32 (do dono, por fazer); entrada R370. Siglas dos achados: AN-M1... e AC-U1... (para não colidirem com as B, N e U antigas).
- **`docs/AUDIT-NUCLEO-RONDA-369.md` e `docs/AUDIT-CLI-UX-RONDA-369.md` (novos):** os dois relatórios, tal como foram entregues.
- **Decisões:** D370 a D372, D374, D375, D377 a D380 aceites com `ok`; **D373 e D376 por perguntar à parte** (mudam regras do projeto). A D374 revoga em parte a D96.
- **Achados com decisão antiga contra:** AC-U1 (D96; parte-se em C5.5c e C5.5d), AC-U4 (D191, D303; reproduzir primeiro), AC-U2 (D316), AN-B3 (a validação do tópico não pode impedir o arranque).
- **Corrido:** `npm run check` inteiro (raiz 1025/1025, mock end-to-end, `tsc`, coerência). **Não corrido:** os testes da `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI.

## Round 369 — só docs: D369 respondida (v2.0.369)

O dono disse `ok` (CLAUDE.md §1b; nenhum gate marcado). **D369 aceite (não por agora):** o bloco «gravar, ler a resposta, decidir» fica repetido nas duas rotas; só se junta mais tarde, com um teste que compare as duas, e só se o dono o pedir. Registada no `ROADMAP.md` e no estado. Só docs: nenhum código mexido; a suite da raiz (1025) e o `npm run check` correm no fecho.

## Round 368 — a rota das `opcoes` sai de `executarInscricao` para `src/inscricaoPorOpcoes.js` (v2.0.368)

O dono disse `ordena a lista de melhorias e avança` (sem decisões abertas; nenhum gate marcado). Lista ordenada na entrada R368 do `ROADMAP.md`; a tarefa foi a primeira, a rota das `opcoes`, a que fecha a divisão de `inscrever.js`. Sessão seguida à R367 (`chicla bump-round --verify` e `check-manifest` já limpos).

- **`src/inscricaoPorOpcoes.js` (novo):** `executarInscricaoPorOpcoes` movida sem mudar a lógica (o corpo é o mesmo; só ganhou `deps` como primeiro argumento e a desestruturação no início). `criarRotaPorOpcoes({...})` recebe de `inscrever.js` o que só ele sabe fazer, como `criarRotaPorPerfis` (R367), sem dependência circular.
- **`src/inscrever.js`:** 674 → 601 linhas. `executarInscricao` fica só com as duas reconciliações e a escolha da rota (`perfis` ou `opcoes`). Saíram três imports que deixaram de ser usados (`criarEvidenciaGravacao`, `decidirRespostaDoGravar`, `linhaDaRespostaDoServidor`).
- **Testes:** `test/inscricao-por-opcoes.test.js` (12: simulação, gravação real, gravou sem confirmar fica «incerta» e não tenta a opção seguinte, máximo já atingido, turma indisponível, vaga esgotada tenta a seguinte e reentra, vaga esgotada em todas, UC que não reabre, conflito do servidor, conflito de reserva, sem dependência circular, `dryRun` ligado a `DRY_RUN`), vistos a falhar antes (módulo em falta). Os testes que liam o texto de `executarInscricao` leem agora o módulo novo (`perfis`, `resposta-do-gravar`, `conflitos-reserva`, `regressions`, `sem-limite-de-pedidos`, `saidas`). Mutantes vermelhos: ignorar a simulação, o máximo, a recusa do servidor, `dryRun: false` em `inscrever.js` e tentar a opção seguinte depois de «incerta»; ficheiros restaurados.
- **Corrido:** ver o estado da ronda. **Não corrido:** a `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI. Nada gravado a sério (regra 1).
- **Notado, não mexido:** as duas rotas ainda repetem o bloco «gravar, ler a resposta, decidir» (cerca de 25 linhas cada); juntá-lo mexia no caminho que grava a sério, por isso fica como proposta (D369, abaixo no estado), não feita.

## Round 367 — a rota dos `perfis` sai de `inscrever.js` para `src/inscricaoPorPerfis.js` (v2.0.367)

O dono disse `instala npm chicla e avança` e, às duas decisões abertas, `ok` (**D367 = A** e **D368** aceites; CLAUDE.md §1b; nenhum gate marcado). `npm ci` sem vulnerabilidades (`chicla` 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (677/677); a suite da raiz passou 1006/1006 duas vezes antes de mexer.

- **`src/inscricaoPorPerfis.js` (novo):** `executarInscricaoPorPerfis` movida sem mudar a lógica (o corpo é o mesmo; só ganhou `deps` como primeiro argumento e a desestruturação no início). `criarRotaPorPerfis({...})` recebe de `inscrever.js` o que só ele sabe fazer (`dryRun`, `registar`, `selecionarTurma`, `clicarConfirmar`, `confirmarSucesso`, `saltarPorConflito`, `reentrarNaUC`, `categoriaDaResposta`, `registarRecusaDoServidor`, `alertarUmaVez`, `herdar`, `gravacoesSemConfirmacao` e o máximo e o motivo das gravações sem confirmar), para o módulo novo não importar `inscrever.js`. Deixa de haver o valor por omissão `ciclo = cicloEmMemoria()` nesta rota: `executarInscricao` passa sempre o ciclo.
- **`src/inscrever.js`:** 806 → 674 linhas; cria `executarInscricaoPorPerfis` com `criarRotaPorPerfis`, com `dryRun: DRY_RUN`. Saiu o import `codigoDoPerfilNaLista`, que deixou de ser usado ali.
- **Testes:** `test/inscricao-por-perfis.test.js` (7: simulação não confirma, gravação real confirma, gravou sem confirmar fica «incerta» e desiste no máximo, máximo já atingido não mexe na página, recusa do servidor por conflito de horário, sem dependência circular, `dryRun` ligado a `DRY_RUN`), vistos a falhar antes (módulo em falta). Os testes que liam o texto de `inscrever.js` passam a ler também o módulo novo (`perfis`, `resposta-do-gravar`, `conflitos-reserva`, `regressions`, `turma-na-lista`, `sem-limite-de-pedidos`, `saidas`), para os «nunca» não passarem em vazio. Mutantes vermelhos: ignorar a simulação, ignorar o máximo, ignorar a recusa do servidor e ligar `dryRun: false` em `inscrever.js` (este só ficou vermelho depois de acrescentar o último teste); ficheiros restaurados.
- **Corrido:** ver o estado da ronda. **Não corrido:** a `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI. Nada gravado a sério (regra 1).
- **Notado, não mexido:** a «RegExp com `perfil` sem escape» da lista da R361 não é problema (o tipo já passa por `/^[A-Z]+$/` em `config.js`); o teste intermitente da R360 não reapareceu em duas corridas (uma fixada a um só CPU); `inscrever.js` tem 674 linhas; testes lentos (cerca de 2 minutos); CI sem Chromium (D201).

