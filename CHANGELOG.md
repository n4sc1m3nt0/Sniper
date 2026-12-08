<!-- CHANGELOG_FINGERPRINT: seq=348 file=SNIPER_PROJECT_STATUS-348.md app_sha256_12=de3bafdbd912 changelog_sha256_12=99c8a8fc89bb (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-289-300.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-301-315.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-316-327.md`

## Round 348 — A9: a documentação diz que o iA é o caminho principal (v2.0.348)

O dono escolheu a **A9** (opção b) em vez da A6; a A6, que arma a gravação real, fica para depois de ele ver o iA no Terminal.app. **Aceite com o `avança`: D327** (o `iA ●` fica visível também em demonstração).

- `README.md`: secção nova «O iA, o caminho principal» (como se abre, o que faz, o «sim» em cada passo, simulação por omissão, o iA nunca grava uma inscrição, o controlo manual continua), em linguagem simples e sem jargão do desenvolvimento; a linha do `npm run cli` fala do iA.
- `docs/PLANO-iA-E-LANCAMENTO.md`: o parágrafo «É um assistente, não um modo persistente» passa a «É o caminho principal de utilização» (D315, que revê só a parte «assistente opcional» da D204); mantém o que a D204 fixa (o «sim», sem modelo de linguagem, nunca grava uma inscrição, `src/modo.js` intocado). `docs/DESIGN-iA.md`: secção 1 com o parágrafo do caminho principal; linha da A9 marcada como feita. ROADMAP com a entrada da R348.
- `cli/src/ecra-ajuda.js`: a linha da tecla `i` da ajuda `?` passa de «assistente (lê a lista de UCs)» a «iA (caminho principal)» (continua toda na cor do iA).
- Testes: `cli/test/a9-ajuda-ia-caminho-principal.test.js` (2) e `test/a9-docs-ia-principal.test.js` (5), todos vistos a falhar antes; o `cli/test/u13b1-ia-no-rodape-e-na-ajuda.test.js` ajustado só no texto da linha (a regra, o laranja do nome e nada de laranja fora dele, não mudou). 6 mutantes vermelhos (jargão no README, sem «nunca grava», plano com a frase antiga, plano sem «sem modelo de linguagem» — este só depois de apertar o teste, que antes olhava para o plano todo —, plano a dizer que grava, ajuda com o texto antigo).
- **Corrido:** `cli` 1201/1201 (1199 + 2; em quatro partes). **Não corrido:** a CLI num Terminal.app (G-24: ver a linha `i` da ajuda), o macOS, o mock end-to-end, o CI.

## Round 347 — A8b: o cabeçalho mostra `iA ●` (v2.0.347)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A8b**).

- `cli/src/pecas.js`: `SinalDoIAContext` e o `IndicadorDoIA`; o `Cabecalho` (o de todos os ecrãs) mostra `iA ●` na cor do iA (U13), em negrito, **depois do modo e do selo de demonstração e antes do trilho**: a 80 colunas o que se corta é o trilho, nunca o indicador nem a hora. É texto, não só cor.
- `cli/src/app.js`: `const [sinal] = useState(() => sinalDoIA(lerAutomacao))` lê UMA vez ao arrancar; o `executarAutomacao` que o iA e o ecrã da Automação recebem passa por um invólucro que relê o sinal depois de cada ação (`instalar` ou `remover`), com sucesso ou sem ele (o computador pode ter mudado a meio, e uma exceção não rebenta a App). Nunca se lê ao ritmo do relógio. Sem `lerAutomacao` (fora do macOS) não há indicador.
- Testes: `cli/test/a8b-ia-no-cabecalho.test.js` (8): o Estado com ligada e desligada, sem leitor, uma só leitura ao arrancar apesar do relógio a 40 ms, depois de o iA instalar, depois de remover pela Automação, uma ação que falha, 80 colunas com trilho comprido, a cor do iA e o texto; 7 vistos a falhar antes (o 2.º é uma guarda); **9 mutantes vermelhos** (sem indicador, sem cor, sem reler, só reler com sucesso, o iA sem invólucro, a Automação sem invólucro, leitura ao ritmo do relógio, sempre ligado, indicador depois do trilho).
- **Dois testes antigos mexidos, com razão:** `cli/test/ecra-automacao-fluxo.test.js` contava 2 leituras do computador (as 2 aberturas do ecrã) e passa a contar 4 (+ a do arranque e a da ação), escrito no próprio teste; `cli/test/u13b3-ia-sempre-a-laranja.test.js` (o vigia «uma frase com o iA tem de passar pela peça») passa a não exigir que o `pecas.js` se importe a si próprio e, em troca, exige que o `iA ●` passe por `TextoIA` (mutante: com `Text` o vigia falha).
- **Corrido:** `cli` 1199/1199 (1191 + 8; em quatro partes, o computador desta sessão continua lento), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o macOS a sério (comandos falsos), a cor num Terminal.app a sério (junta-se à **G-24**: ver o `iA ●` laranja no cabeçalho depois de instalar), o mock end-to-end, o CI.
- **Notado, não decidido:** em modo demonstração o indicador também aparece se a automação do computador estiver mesmo ligada (é o estado real do Mac, não dado de demonstração). Se preferires que a demonstração o esconda, é uma linha.

## Round 346 — A8a: o sinal do `iA ●` no núcleo (v2.0.346)

O dono disse `ok` (aceita a **D326**: o `iA ●` quer dizer «a automação do computador está ligada», lido ao arrancar e depois de cada ação, nunca de segundo a segundo, sem campo de origem novo). Sem decisões novas.

- `cli/src/automacao.js`: `automacaoLigada(estado)` (agente instalado e carregado e despertar agendado) e `sinalDoIA(ler)` (lê UMA vez com a `lerAutomacao` que lhe derem, devolve só `{ ligada }`, falha fechada com plano recusado, estado nulo, lixo, leitura que rebenta ou sem leitor; nunca lança). A regra «já está instalada» do iA (`cli/src/ecra-assistente.js`) passa a usar a mesma `automacaoLigada`: deixa de haver duas cópias.
- Nada se liga ainda ao cabeçalho: isso é a **A8b**. O sinal só faz as leituras que a `lerAutomacao` já fazia (`launchctl print`, `pmset -g sched`), nunca pede privilégios.
- Testes: `cli/test/a8a-sinal-da-automacao.test.js` (4: a regra, o sinal e as falhas, o sistema falso só com leituras e sem privilégios, Linux e Windows sem correr comandos) e um caso novo em `cli/test/a5-ia-oferece-automacao.test.js` (agente instalado mas não carregado: ainda se oferece). Vistos a falhar antes; 6 mutantes vermelhos (sem «carregado», sem o plano `ok`, a lançar, com chave a mais, regra duplicada no ecrã, duas leituras); 2 deles sobreviveram à primeira versão e deram dois casos novos.
- **Corrido:** `cli` 1191/1191 (1187 + 4; corrido em quatro partes, porque o computador desta sessão está mais lento e a suite inteira já não cabe numa só chamada), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o macOS a sério (comandos falsos), o mock end-to-end, o CI.

## Round 345 — A8 vista, só docs: os ficheiros de estado não dizem o que o iA armou (v2.0.345)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A8**). A A8 estava «por ver»; nesta ronda viu-se e **não se mexeu em código**.

- `docs/DESIGN-iA.md` (A8, junto à tabela): o que se leu em `src/` e `cli/src/`. **Armado:** a gravação real já aparece no cabeçalho (D90). **Agendado:** só `estadoDaAutomacao` o sabe, com `launchctl print` e `pmset -g sched` (síncronos, só macOS; não se leem de segundo a segundo). **A vigiar:** o agendador ativo vê-se pelo `lock.js`, que a CLI só usa para recusar. **Quem armou:** nada guarda se foi o iA ou o controlo manual. Por isso o que se pode dizer com verdade é «a automação do computador está ligada», não «o iA armou». A linha da A8 passa a «visto: falta uma fatia de núcleo (A8a) e a **D326**».
- **Nova decisão D326** (em «Open decisions» do ficheiro de estado e no ROADMAP): o que o indicador `iA ●` significa e quando se lê.
- **Corrido:** só o `bump-round --verify`, o `check-manifest` e o `npm run check` (docs e versão). **Não corrido:** os testes do `cli` (nenhum código mudou), a raiz, o macOS, o CI.

## Round 344 — D325: o aviso do iA diz o que escreve (v2.0.344)

O dono disse `ok` (aceita a **D325**). Sem decisões novas.

- `cli/src/ecra-assistente.js`: a linha do aviso «Não escreve nada (só o auth.json da sessão) e nunca toca no config.json» passa a «Agora só escreve o auth.json da sessão. Depois, cada escrita (o config.json, DRY_RUN=true no .env, a automação do computador) pede um «sim» próprio. Recusa se o agendador estiver ativo.» (a antiga deixou de ser verdade com o «sim» do config, do modo e da automação).
- Testes: `cli/test/d325-aviso-do-ia-diz-a-verdade.test.js` (1), visto a falhar antes; 2 mutantes vermelhos (texto antigo; sem o `.env` na lista). `cli/test/ecra-assistente.test.js`: uma expectativa ajustada ao texto novo.
- **Corrido:** `cli` 1187/1187 (1186 + 1), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o mock end-to-end, a CLI num Terminal.app, o macOS, o CI.

## Round 343 — A5: o iA oferece a automação com «sim» próprio (v2.0.343)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A5**).

- `cli/src/ecra-assistente.js`: no ecrã «CONFIG ESCRITO», depois do config.json escrito e de o modo estar resolvido (A4c-2), se há automação neste computador (`lerAutomacao` com plano `ok`) o iA mostra o que ela muda (os passos do plano e a hora H) e pede «sim» próprio para instalar. O «sim» chama `executarAutomacao('instalar')` uma só vez: o iA nunca passa `remover` nem outro valor (o `remover` é do ecrã da Automação). A trabalhar, o Esc e o `q` ficam desligados (a janela do macOS pode demorar); o resultado diz o despertar, ou uma frase fixa por passo que falhou (nunca o motivo bruto). Com tudo já instalado diz-o e não pede nada; sem automação, com plano recusado, ou sem o config escrito, nada muda. O rodapé do campo diz `Enter instala (só com sim)` e `Esc volta` (palavra que já existe na D304).
- `cli/src/app.js`: passa `lerAutomacao` e `executarAutomacao` ao iA (uma linha).
- Testes: `cli/test/a5-ia-oferece-automacao.test.js` (11, um deles com a `App`): 7 vistos a falhar antes (os outros são guardas: sem automação, sem config, `lerAutomacao` que rebenta); 8 mutantes vermelhos (App sem as funções, `remover` em vez de `instalar`, sem exigir o «sim», Esc a meio, sem esperar pelo modo, oferta com tudo instalado, `q` a meio, motivo bruto no ecrã).
- **Corrido:** `cli` 1186/1186 (1175 + 11), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), a instalação a sério no macOS (os testes usam um `executarAutomacao` falso, regras 1 e 2), o mock end-to-end, a CLI num Terminal.app (junta-se à **G-24**: ver a oferta no fim do iA), o CI.
- **Notado, não corrigido:** o aviso do iA (a3) ainda diz «Não escreve nada (só o auth.json da sessão)», o que deixou de ser verdade com o «sim» do modo (R341) e da automação.

## Round 342 — D324: o `q` sai no ecrã «feito» do iA (v2.0.342)

O dono disse `instala npm chicla e avança` (a D324 estava aberta e o `avança` aceita a sugestão escrita, CLAUDE.md §1b; precedente: R299). Sem decisões novas.

- `cli/src/ecra-assistente.js`: o `q` sai também na fase `feito` quando não há campo à espera de «sim» (`(fase === 'proposta' || fase === 'feito') && !comCampo(s)`). Com o campo do modo aberto o rodapé continua a dizer `Ctrl+C sair` e o `q` continua a ser uma letra do campo. Nada mais mudou: o rodapé já dizia a verdade, faltava a tecla.
- Testes: `cli/test/d324-q-sai-no-feito.test.js` (3): sem campo o rodapé diz `q sair` e o `q` sai; com o campo aberto o `q` não sai; depois de escrever `DRY_RUN=true` o campo fecha e o `q` sai. 2 vistos a falhar antes (o 3.º é uma guarda que já passava); 2 mutantes vermelhos (a fase `feito` fora da condição; a condição sem a guarda `!comCampo`).
- **Corrido:** `cli` 1175/1175 (1172 + 3), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o mock end-to-end, a CLI num Terminal.app (junta-se à **G-24**), o macOS, o CI.

## Round 341 — A4c-2: o iA diz o modo do `.env` e escreve `DRY_RUN=true` com «sim» próprio (v2.0.341)

O dono disse `avança` (aceita a **D323**: a A4c parte-se em A4c-1 e A4c-2). Sem decisões novas abertas.

- `cli/src/ecra-assistente.js`: depois de o config.json ser escrito, se o `.env` não tem a simulação escrita, o ecrã «CONFIG ESCRITO» diz o modo (`DRY_RUN=false`: «GRAVARIA A SÉRIO»; sem `DRY_RUN`; ou valor que não se reconhece) e pede «sim» próprio para escrever `DRY_RUN=true`. O Enter sem «sim» não escreve; o Esc volta sem escrever; com «sim» chama `escreverModo()` uma só vez, sem passar valor nenhum (só `true`, D322). Uma falha mostra só o código e diz que o `.env` ficou como estava. Com `DRY_RUN=true` já escrito, com o config.json por escrever ou sem os leitores do modo, o ecrã é o de antes.
- `cli/src/entrada.js`: `estadoDoModoNoEnv` (a regra do núcleo, D28) e a ligação de `lerModoEnv` e `escreverModo` (`escreverModoSimulacao`, A4c-1); `cli/src/app.js` passa-os ao iA. Fora da demonstração.
- Testes: `cli/test/a4c2-modo-no-ia.test.js` (9), 5 vistos a falhar antes (4 guardas); 6 mutantes vermelhos (passar `false`, pedir sempre, sem exigir o «sim», `false` lido como simulação, mensagem do erro no ecrã) e **1 redundante** (falar do modo sem o config escrito: a guarda do ecrã já o cobre).
- **A A4 fica feita** (A4a, A4b, A4c-1, A4c-2).
- **Notado, não corrigido:** no ecrã «feito» (sem campo) o rodapé diz `q sair` mas o `q` não faz nada (`useInput` não inclui a fase `feito`); visto com um teste descartável.

## Round 340 — A4c-1: o núcleo que escreve `DRY_RUN=true` no `.env` (v2.0.340)

O dono disse `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a **A4c**; D322). A A4c parte-se em **A4c-1** (esta, o núcleo) e **A4c-2** (a fase do ecrã do iA), **D323**. `npm install` na raiz, `npm ci` em `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (644/644).

- `cli/src/escrever-env.js`: `aplicarModoSimulacao(texto)` (pura) e `escreverModoSimulacao({ caminho })`. Não recebem valor nenhum: o único que escrevem é `true`, por isso não há caminho para escrever `false` (passar a gravar a sério é a A6, com «sim» próprio). Toda a linha ativa do `DRY_RUN` (com `export`, espaços, aspas ou comentário no fim) passa a `DRY_RUN=true`; uma linha comentada fica; sem linha acrescenta-se uma (LF ou CRLF); o resto do ficheiro fica byte a byte igual. Já em `true`, escrito assim, não escreve nada. Sem `.env`, cria um só com essa linha (600). Pelo mesmo caminho das credenciais (temporário 600, `fsync`, `rename`; `gravarEnv`, tirado de `escreverCredenciais` sem mudar o que ela faz); os erros trazem só um código fixo.
- Testes: `cli/test/a4c1-modo-simulacao-no-env.test.js` (10), vistos a falhar antes (a função não existia); a verificação é independente do código que escreve: o `dotenv` do bot, o `parseEnv` do Node e a regra do núcleo (`modoDeGravacao`, D28) leem o ficheiro e as outras variáveis não mudam. 6 mutantes vermelhos (escrever `false`, só a primeira linha, escrever sempre, deixar o temporário, apanhar comentários, permissões 644).
- **Não feito:** a fase do ecrã do iA (A4c-2): nada chama ainda `escreverModoSimulacao`; a CLI e o iA não mudaram.

## Round 339 — A4b: o ecrã da proposta do iA mostra a hora H (v2.0.339)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A4b**; D320, D321).

- `cli/src/assistente.js`: `resumoDaProposta` tira a linha «Hora H: dia hora» (escrita pelo núcleo, A4a) do texto das turmas e devolve-a em `horaH` (ou `null`).
- `cli/src/ecra-assistente.js`: a proposta mostra «Hora H: …» numa linha só dela, por baixo do título, fora das linhas das turmas (que se cortam); o diff já traz «~ Hora H: de -> para»; o «sim» é o de sempre e escreve tudo.
- Testes: `cli/test/a4b-hora-h-na-proposta-do-ia.test.js` (3) e uma linha de `cli/test/assistente.test.js` (o campo novo); 2 vistos a falhar antes (1 guarda); 2 mutantes vermelhos (a linha própria; a linha deixada no texto das turmas). **Um mutante sobrevive:** retirar o espaço reservado para a linha (`- 1` em `lugarDasTurmas`) não faz falhar nenhum teste; mantém-se por prudência.
- **Não feito:** o modo (A4c).

## Round 338 — A4a: a hora H global na proposta do iA (v2.0.338)

O dono disse `ok` às **D320 a D322** (sugestões da R337): **D320** o iA escreve a hora H global quando todas as UCs da proposta abrem no mesmo momento (inverte a regra da I5a-3, D207); **D321** a A4 parte-se em A4a (núcleo), A4b (fase do ecrã do iA) e A4c (modo); **D322** na A4c o iA só escreve `DRY_RUN=true` no `.env` (passar a `false` é a A6).

- `src/proposta.js`: com um só momento para todas as UCs, `config` leva `diaExecucao` e `horaExecucao`; com momentos diferentes ou nenhum, não (cada UC leva os seus, como antes).
- `src/aplicarProposta.js`: `diffDeConfig` tem `horaH: { de, para }` (mudar só a hora H já é uma alteração); `aplicarProposta` escreve o par global com o resto, com cópia, validação e releitura como antes; sem par na proposta o do config fica.
- `src/assistente.js`: a linha «Hora H: dia hora» na proposta e `DIFF ~ Hora H: de -> para` no diff.
- Testes: `test/a4a-hora-h-na-proposta.test.js` (6); 4 vistos a falhar antes (2 guardas); 2 mutantes vermelhos (par global com 1 ou mais momentos, 2 testes; diff sem a hora H, 2 testes).
- **Não feito:** a fase do ecrã do iA (A4b) e o modo (A4c); a CLI não mostra a linha «Hora H» de propósito, mexe-se na A4b.

## Round 337 — A7: Turmas, Configurações e Automação como controlo manual avançado (v2.0.337)

O dono disse `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a **A7** do desenho da R333; D315, D316). `npm install` na raiz, `npm ci` em `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (640/640).

- `cli/src/ecra-assistente.js`: o aviso do iA ganha a linha «Controlo manual avançado (faz o mesmo que o assistente, à mão): c Configurações · t Turmas · a Automação. Só com o campo vazio.» (só dos ecrãs que existem nessa sessão). Com o campo do «sim» vazio, `c`, `t` e `a` abrem o ecrã (`aoAbrirManual`); nenhuma começa «sim», por isso não se perde nada do que se escreve. Com texto no campo são texto.
- `cli/src/app.js`: `abrirManual` abre o mesmo ecrã de sempre (relê as credenciais ou a proposta de turmas, como as outras entradas) e `veioDoIA` faz o Esc que o fecha voltar ao aviso do iA (também de Turmas ou Automação abertas a partir das Configurações abertas do iA); o Esc do iA leva ao Estado e apaga a marca. Os atalhos de antes (Configurações a partir do Estado, etc.) ficam como estavam e voltam ao Estado.
- Testes: `cli/test/a7-controlo-manual-avancado.test.js` (8: o texto do aviso, `c`, `t` e `a` com o Esc de volta ao iA sem lançar nem gravar nada, Turmas a partir das Configurações do iA, texto no campo, sem o fluxo, Esc do iA); 5 vistos a falhar antes (os outros 3 são guardas); 2 mutantes vermelhos (sem o campo vazio, 1 teste; sem o regresso ao iA, 2 testes).
- **Não feito:** o trilho («ESTADO › ASSISTENTE › TURMAS») nos ecrãs manuais abertos do iA; os ecrãs manuais não dizem eles próprios que são «controlo manual avançado» (só o aviso do iA).

## Round 336 — A3: o fim do onboarding leva ao iA (v2.0.336)

O dono disse `avança` (sem decisões abertas): a **A3** do desenho da R333 (D315, D316, D313).

- `cli/src/app.js`: `seguirOnboarding` (o Enter do arranque, no primeiro arranque) abre o iA (`abrirIA`, R335) quando há iA e não é a hora H (D160); o iA começa pelo que falta (a conta). Sem conta marca o Estado em demonstração antes, por isso o Esc (das credenciais ou do iA) leva ao Estado em demonstração (D307); com conta, o Esc leva ao Estado real. Sem iA, ou na hora H, o fim do onboarding é o de antes (turmas, ensaio, Estado).
- `cli/src/ecra-arranque.js`: a página «Como funciona» começa com a frase simples «O Sniper ajuda-te a preparar tudo, passo a passo.» (sem jargão e sem o nome iA, D313).
- Testes: `cli/test/a3-o-fim-do-onboarding-leva-ao-ia.test.js` (6: sem conta, escrever a conta e seguir para o aviso sem lançar nada, conta completa, sem iA, hora H, a frase da página); 4 vistos a falhar antes (os outros 2 são guardas que já passavam); 2 mutantes vermelhos (sem o desvio para o iA, 3 testes; sem a frase, 1 teste).
- `docs/DESIGN-iA.md`: A3 marcada como feita; `ROADMAP.md`: linha da R336.
- **Não mudou (de propósito):** o ecrã do arranque (a lista de passos) e a ordem das páginas.
- **Corrido / não corrido:** ver o estado da ronda 336.
- **Notado fora da tarefa:** com o iA, os passos «Turmas» e «Ensaio» do arranque deixam de ser o fim do onboarding; continuam a abrir-se a partir das Configurações (D308).

## Round 335 — A2: o iA pede a conta quando falta (v2.0.335)

O dono disse `instala npm chicla e avança` (sem decisões abertas): a **A2** do desenho da R333 (D315, D316).

- `cli/src/app.js`: `abrirIA` (usada pelo Enter no Estado, pela tecla `i` e pelo clique) relê só «sim ou não» das credenciais; se faltam (ou estão incompletas) abre o fluxo das credenciais, o mesmo das Configurações, com `anterior = 'ia'`; ao gravar com a conta completa segue para o aviso do iA, que continua sem lançar nada sem o «sim». O Esc e um erro de gravação voltam ao Estado. Sem `escreverCredenciais` ou `relerCredenciais`, ou se a leitura falha, o iA abre como antes (nunca se fica preso). `aoTerminarCredenciais` trata o regresso.
- `cli/src/mapa-ecras.js`: a linha das credenciais diz que o Enter sem conta as pede. `docs/DESIGN-iA.md`: A2 marcada como feita.
- A conta não se deixa em ecrã nem em registo: o fluxo é o das credenciais (palavra-passe só numa referência, sem eco); a CLI não lê o `.env` (regra 2) e só recebe «sim ou não».
- Testes: `cli/test/a2-ia-pede-a-conta.test.js` (10: Enter e `i` sem conta, conta incompleta, escrever e seguir para o aviso sem lançar nada, a palavra-passe nunca no quadro, Esc, Esc no aviso volta ao Estado, conta completa abre logo, sem escrever ou reler abre como antes, leitura que falha, gravação que falha); 6 vistos a falhar antes (os outros 4 são guardas que já passavam); 1 mutante vermelho (ignorar a conta incompleta, 6 testes).
- **Não mudou (de propósito):** o ecrã das credenciais, o rodapé e o clique.
- **Corrido / não corrido:** ver o estado da ronda 335.
- **Notado fora da tarefa:** o teste «uma frase com a palavra do iA escrita num ecrã tem de passar pela peça» também lê o texto do mapa de ecrãs; por isso a frase nova do mapa não leva a palavra.

## Round 334 — A1: o Enter do Estado abre o iA (v2.0.334)

O dono disse `avança` (sem decisões abertas): a **A1** do desenho da R333 (D315, D316).

- `cli/src/app.js`: `acaoDaTecla` devolve `abrir-assistente` para o Enter no estado quando há iA e não é a hora H (D160); senão `abrir-detalhes`, como antes. A tecla `i` e o `d` não mudaram.
- `cli/src/ecra-ajuda.js`: `teclasDaAjuda` diz «o Enter abre o iA» (com o iA disponível, fora da hora H) ou «abre o detalhe dele», nas duas disposições da ajuda; `cli/src/pecas.js`: o nome de qualquer tecla passa por `comIA`, para o «iA» dessa frase levar a cor do iA (R271); `cli/src/mapa-ecras.js` e `docs/DESIGN-CLI.md`: a linha do Assistente diz «Enter no estado».
- **Visto ao ler o código:** o Enter já tinha um uso, abrir o detalhe do alvo escolhido (D192, R207). Pela D316 (aceite) passa a abrir o iA quando o iA existe; o detalhe continua em `d`, que faz o mesmo (o alvo escolhido segue-se pelo nome). Sem o iA, ou na hora H, nada muda para quem usa o Enter.
- Testes: `cli/test/a1-enter-abre-o-ia.test.js` (8: o `acaoDaTecla` com e sem iA e na hora H, o Enter só a partir do estado, o ecrã do iA abre sem lançar nada sem o «sim», `d` e Enter sem iA abrem os detalhes, a ajuda larga e estreita, o mapa); 4 vistos a falhar antes (os outros 4 são guardas que já passavam); 6 mutantes vermelhos (Enter sempre detalhe, sem a guarda da hora H, Enter sempre iA, ajuda a ignorar a hora H, ajuda sempre detalhe, «iA» da ajuda sem a cor).
- `docs/DESIGN-iA.md`: a fatia A1 marcada como feita; `ROADMAP.md`: linha da R334.
- **Não mudou (de propósito):** o rodapé do Estado (já tem `i iA`) e o clique, que não têm Enter.
- **Corrido / não corrido:** ver o estado da ronda 334.
- **Notado fora da tarefa:** nada.

## Round 333 — o iA como componente principal (só docs) (v2.0.333)

O dono pediu para tornar o iA num componente principal do Sniper e o método principal de utilização, e não um assistente opcional; disse `ok` às cinco decisões propostas. **D315 a D319 aceites.** Ronda só de docs: nenhum código nem teste mudou.

- `docs/DESIGN-iA.md`: secção 10 nova, com o que muda (o iA é o caminho por omissão; Enter do Estado e Enter final das boas-vindas abrem o iA; Esc leva sempre ao Estado em demonstração; Turmas, Configurações e Automação ficam como controlo manual avançado), o que não muda (sem modelo de linguagem, D198 e D215; ações com efeito real pela D209; este agente nunca grava a sério), o cuidado que vem da R332 (texto do iA nas boas-vindas simples e sem jargão) e as fatias **A1 a A9** com a ordem proposta.
- `ROADMAP.md`: D315 a D319; as D204, D266, D307 e D308 ficam marcadas como revistas; a linha da R333 no plano.
- Ficheiros de estado e changelog da ronda.
- **Corrido:** ver o estado da ronda 333 (as verificações do `check`). **Não corrido:** nada de código foi tocado, por isso o iA principal não foi experimentado em nenhum ecrã, nem a CLI num Terminal.app, o mock end-to-end, o macOS ou o CI.
- **Notado fora da tarefa:** nada.

## Round 332 — as boas-vindas como saudação de assistente (v2.0.332)

O dono achou o onboarding da R331 parecido com o roadmap («ninguém quer saber das regras do desenvolvimento do iA») e pediu uma saudação como a de um setup wizard. **D312 a D314 aceites** com `Excelente, avança`.

- `cli/src/ecra-arranque.js`: `PAGINAS_DE_BOAS_VINDAS` passa a «Bem-vindo ao Sniper», «Como funciona» (1. escolhes as turmas; 2. o Sniper espera pela hora e inscreve-te; 3. acompanhas em direto; nota: em simulação nada é gravado) e «O que vais precisar» (utilizador e palavra-passe, só neste computador). Sai a página «O iA» e sai o guia do iA da página dos passos (D313; `GUIA_DO_IA` e `comAssistente` das boas-vindas desaparecem). As regras de desenvolvimento saem das boas-vindas (D314). A descrição do passo Conta diz «guardados só neste computador»; a do Ensaio fica, porque a D138 manda dizer que entra no site real.
- `cli/src/app.js`: já não passa `comAssistente` às boas-vindas. A linha do iA nas Configurações (R331) fica.
- Testes: `u14a-paginas-das-boas-vindas.test.js` (texto novo, sem jargão nem iA, três passos numerados) e `u16b-...test.js` (o iA não aparece em nenhuma das quatro páginas, nem na App com o iA ligado); 7 vistos a falhar antes, 5 mutantes vermelhos.
- **Corrido:** `cli` 1118/1118, raiz 970/970, mock 36/36, `tsc` limpo, `npm run check`. **Não corrido:** a CLI num Terminal.app, o mock end-to-end, o macOS, o CI.

## Round 331 — U16b: o iA nas boas-vindas e nas Configurações (v2.0.331)

O dono disse `instala npm chicla e avança` (sem decisões abertas). Tarefa: a **U16b** (D309), a segunda metade da U16; a **U16 fica feita**.

- **Leitura da D309 (dizer ao dono):** «o iA como guia opcional no onboarding» foi tomado como uma dica na página dos passos das boas-vindas, porque nas boas-vindas e no arranque nada abre por cima (D191) e o iA entra no site real (D160), o que ainda não faz sentido sem credenciais. A linha do topo das Configurações diz como chegar ao iA (Esc e depois `i`) em vez de repetir a «próxima ajuda» do Estado. Se o dono queria o iA a correr mesmo dentro do onboarding, é uma ronda própria.
- `cli/src/ecra-configuracoes.js`: `EcraConfiguracoes` aceita `comAssistente`; com ele, por baixo do título, a linha `iA  Para pedir ajuda ao iA: Esc volta ao Estado e i abre-o.` (`LINHA_DO_IA`, `TextoIA` na cor do iA). Não é uma linha da lista (`LINHAS_DAS_CONFIGURACOES` continua com cinco) e as regiões `linha:N` medem só as cinco.
- `cli/src/ecra-arranque.js`: `EcraBoasVindas` aceita `comAssistente`; na página dos passos, depois dos passos, o guia `iA  Opcional: depois dos passos, no Estado, carrega em i e o iA ajuda a preparar a proposta de turmas.` (`GUIA_DO_IA`). Só nesta página, não nas três de texto.
- `cli/src/app.js`: passa `comAssistente: Boolean(lancarAssistente)` às boas-vindas e às Configurações. A tecla `i` não mudou: continua a abrir o iA só no Estado.
- Testes: `cli/test/u16b-ia-no-onboarding-e-nas-configuracoes.test.js` (16; os 5 que contam vistos a falhar antes; os outros 11 são guardas que já passavam). Confere 80×24, 100×30 e 120×34 (o ecrã nunca ganha linhas), a cor do iA, a ausência sem iA, a App e que a tecla `i` não abre nada por cima nas Configurações. Sete mutantes vermelhos.
- **Corrido:** `cli` 1119/1119, raiz 970/970, mock 36/36, `tsc` limpo, `npm run check` inteiro. **Não corrido:** a CLI num Terminal.app, o mock end-to-end, o macOS, o CI no GitHub.

## Round 330 — U16a: o painel do iA no Estado (v2.0.330)

O dono disse `avança` (sem decisões abertas). Tarefa: a **U16a** (D309: «um painel permanente no ecrã principal com a próxima ajuda»).

- **Leitura da D309 (dizer ao dono):** a «próxima ajuda» é a primeira que umas regras puras acham sobre o que o Estado já sabe, sem IO novo e sem modelo de linguagem (D198), por esta ordem: a Conta por fazer, as Turmas por escolher, uma verificação da prontidão que falhou (e a tecla `d`), e por fim «Tudo em ordem» (só com a prontidão toda lida; senão «Sem avisos por agora»). Promete a tecla `i` só quando o iA está disponível. Se o dono queria outro conteúdo ou outro sítio, é uma mudança pequena.
- `cli/src/proxima-ajuda.js` (novo): `proximaAjuda`, pura.
- `cli/src/app.js`: o Estado ganha `ajudaDoIA`; o painel `iA` (título na cor do iA) fica na coluna da esquerda, por baixo da SITUAÇÃO (nos ecrãs largos, onde há linhas livres), e numa linha «iA  …» no compacto; `linhasDoIA` tira ao registo só as linhas que o painel acrescentar de facto, e o ecrã nunca ganha linhas. O texto sai cortado numa linha (`truncate-end`).
- Testes: `cli/test/u16a-painel-do-ia.test.js` (13, vistos a falhar antes; dois mutantes vermelhos: o título sem a cor do iA e a regra da Conta apagada). Confere 80×24, 100×30 e 120×34, também com o cartão «Por configurar» ao mesmo tempo.
- **Não mexido:** o iA como guia no onboarding e a linha do iA no topo das Configurações (U16b).

## Round 329 — a `notaArranque` sai (v2.0.329)

O dono disse `corrige a notaArranque` (o código morto notado nas R327 e R328).

- `cli/src/app.js`: sai o estado `notaArranque` e as suas duas limpezas; o `EcraArranque` já não recebe `nota`.
- `cli/src/ecra-arranque.js`: `EcraArranque` perde o parâmetro `nota` e a linha que o mostrava (a nota «Faz primeiro as credenciais» deixou de existir na R327; nenhum teste a usava).
- Sem testes novos: é remoção de código que nada chamava; a prova é a suite inteira e o `tsc` limpos. Nada de comportamento mudou.

## Round 328 — U14b-2: o cartão «Por configurar» (v2.0.328)

O dono disse `avança` (sem decisões abertas). Tarefa: a **U14b-2**, a segunda metade da U14b (D307); a **U14b fica feita**.

- `cli/src/onboarding.js`: `porConfigurar({ credenciais, turmasPorEscolher })` devolve o que falta, `Conta` (credenciais incompletas, «carrega em c») e `Turmas` (grupos por escolher, «c › Turmas»); só «sim ou não» e contagens. O ensaio não entra (a CLI não sabe se já correu).
- `cli/src/app.js`: o Estado mostra o cartão `POR CONFIGURAR` na coluna da direita (no compacto, uma linha «POR CONFIGURAR  Conta · Turmas  (c)») e o registo encolhe as linhas que o cartão ocupa (`linhasDoCartao`); só na sessão do primeiro arranque (a que tem boas-vindas), e desaparece quando não falta nada. A cada regresso ao Estado relê-se a proposta para contar as turmas por escolher (as credenciais já se relêem ao abrir as Configurações e ao acabar o fluxo delas).
- Testes: `cli/test/u14b2-cartao-por-configurar.test.js` (10, 6 vistos a falhar antes; um mutante vermelho: o cartão também fora do primeiro arranque). Os testes de 80×24, 100×30 e 120×34 confirmam que o ecrã continua com as mesmas linhas.
- **Notado, não corrigido:** `notaArranque` continua código morto (ver a R327).

