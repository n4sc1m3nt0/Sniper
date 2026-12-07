# Changelog archive — rounds 301-315

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 315 — U12c-3: as linhas da lista de alvos como regiões e a medida real do ecrã (v2.0.315)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a **U12c-3**). `npm install` na raiz e em `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (606/606).
- **Feito:** `cli/src/regioes.js`: `regioesDosAlvos({ quantidade, x, y, largura })` (uma região de uma linha por alvo, ids `alvo:0`, `alvo:1`...; sem alvos ou com medida inválida, nenhuma). `cli/src/app.js`: o `EcraEstado` mede a lista de alvos e o rodapé DEPOIS de desenhar (`posicaoAbsoluta` sobre uma `Box` com `ref` à volta de cada um; o desenho não mudou) e entrega as regiões em `aoMedirRegioes` (função `medirRegioes`, exportada; as teclas vêm de `teclasDoRodape`, a mesma fonte do desenho; fechado o Estado, entrega a lista vazia). A `App` guarda-as e passa-as ao `aoRato` como 2.º argumento.
- **Ainda sem efeito:** nada usa `regiaoEm` nem faz um clique ter efeito; é a U12d (ligar às ações do teclado, sem caminho novo para o que tem efeito real, D268). Os outros ecrãs ainda não declaram regiões.
- **Testes:** 10 novos (`cli/test/u12c3-regioes-dos-alvos-e-medida.test.js`), 9 vistos a falhar antes. A 80×24, 100×30 e 120×30 cada região de alvo começa na primeira coluna da linha desenhada e cobre o nome; o rodapé medido dá `tecla nome` exatos; sem alvos só há rodapé; a 60×20 a lista é vazia; as regiões acompanham uma mudança de estado; a `App` entrega ao `aoRato` as regiões com o evento, sem mudar o ecrã; com a ajuda aberta a lista é vazia e volta ao fechar. 8 mutantes vermelhos (`y` por alvo, o `y` e o `x` medidos trocados, o 2.º argumento do `aoRato`, o compacto, o `ref` do rodapé, a limpeza ao fechar); **dois sobreviveram à primeira versão** (o `x` desviado de uma coluna e a limpeza ao fechar): fechou-se com a expectativa da primeira coluna da linha e o teste da ajuda. Um terceiro, `quantidade <= 0`, é equivalente (`Array.from` com 0 ou negativo já dá lista vazia) e fica de rede de segurança.
- **Corrido:** `cli` 990/990, a raiz 970/970, `tsc` limpo, `npm run check` inteiro. **Não corrido:** o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 314 — U12c-2: as regiões das teclas do rodapé do Estado (v2.0.314)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa de «Next up», a **U12c-2**). `bump-round --verify` e `check-manifest` limpos à chegada (604/604).
- **Feito:** `cli/src/app.js`: o que o rodapé desenha saiu do componente para `teclasDoRodape` (exportada, pura: as teclas por ordem e as que se escondem perto da hora H); o `Rodape` passou a usá-la, sem mudar o que se vê. `cli/src/regioes.js`: `regioesDoRodape({ teclas, x, y, largura })` dá a região de cada tecla clicável (`tecla nome`, separadas por dois espaços, a começar em `x`); uma região cortada pela largura fica só com o que se vê e a que já não aparece não existe. **Só as teclas que abrem um ecrã são clicáveis** (`?`, `d`, `:`, `e`, `i`, `t`, `a`, `c`); `q` (sai) e `↑↓` (escolhem) nunca (D268). Uma só fonte para o desenho e para as regiões, para não divergirem.
- **Ainda não está ligado:** a `App` não mede onde o rodapé fica no ecrã (`posicaoAbsoluta`) nem usa `regiaoEm` com os eventos de rato; nada faz um clique ter efeito. Falta medir o rodapé no ecrã a sério, declarar as regiões das linhas da lista de alvos e ligar tudo às ações do teclado (U12d).
- **Testes:** 7 novos (`cli/test/u12c2-regioes-do-rodape.test.js`), vistos a falhar antes. A 80×24, 100×30 e 120×30 cada região cobre exatamente «tecla nome» no quadro desenhado (com o Ink a sério); perto da hora H as teclas escondidas não têm região; o corte pela largura; a 60×20 não há rodapé; uma chamada direta com todas as teclas do modelo. 9 mutantes vermelhos (separador, espaço da tecla, `q` e `↑↓` clicáveis, sem corte, região de largura 0, `y` trocado, só a primeira, sem `c`); **dois sobreviveram à primeira versão** (`↑↓` e `c`): a 100 colunas o `↑↓` nem cabe no rodapé e a lista esperada era tolerante; fechou-se com uma expectativa derivada do que está desenhado e uma chamada direta. `cli` 980/980, `npm run check` inteiro.
- **Nota:** um mutante no `teclasDoRodape` altera o desenho e as regiões ao mesmo tempo, por isso os testes de região não o apanham; esse desenho continua guardado pelos testes do rodapé já existentes (`u6b`, `rodape-navegacao`).
- **Não corrido:** a raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI no GitHub.
- **Open decisions (R314): nenhuma.** **Próxima:** a **U12c-3** (as linhas da lista de alvos como regiões, e a `App` a medir o rodapé com `posicaoAbsoluta`), depois os outros ecrãs, a U12d e a C6.3.

## Round 313 — U12c-1: a base das regiões clicáveis (v2.0.313)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa de «Next up», a **U12c**). `bump-round --verify` e `check-manifest` limpos à chegada. A U12c (regiões clicáveis por ecrã, a 60×20, 80×24 e 120×30) não cabe numa ronda; parte-se em **U12c-1** (a base, esta) e as fatias por grupo de ecrãs a seguir.
- **Achado a medir:** o Ink (`useBoxMetrics`, `getComputedLayout`) só dá a posição de um nó **relativa ao pai**, não ao ecrã; o rato dá a posição no ecrã. Somam-se as dos antepassados (cada `left` e `top` já inclui o padding e a borda do pai).
- **Feito:** `cli/src/regioes.js` (novo, sem React nem terminal): `regiaoEm(regioes, x, y)` (colunas e linhas a partir de 1, como o rato SGR; a esquerda e o topo entram, a direita e o fundo não; com sobreposição ganha a última; regiões inválidas ou vazias nunca acertam; nunca lança) e `posicaoAbsoluta(no)` (a posição de um nó do Ink no ecrã; `null` sem lançar para o que não for um nó medido, antepassados que lançam incluídos).
- **Ainda não está ligado:** nenhum ecrã declara regiões e nada usa `regiaoEm` (a `App` continua a dar os eventos a `aoRato` sem fazer nada). Falta, nas fatias seguintes, declarar as regiões por ecrã (listas, teclas do rodapé) e ligá-las às ações do teclado (U12d), nunca por clique o que tem efeito fora do ecrã (D268).
- **Testes:** 4 novos (`cli/test/u12c1-regioes.test.js`), vistos a falhar antes (o módulo não existia); a medição prova-se com o Ink a sério contra o texto que ficou desenhado (padding, borda, margens e colunas). 9 mutantes vermelhos (direita e fundo inclusivos, esquerda exclusiva, ganha a primeira, só o pai sem somar, sem `+1` em x e em y, sem `try`, e o de regiões vazias); **dois sobreviveram à primeira versão**: a verificação de largura ou altura ≤ 0 era código morto (a aritmética já rejeita) e saiu; e o `try` não estava provado, fechou-se com um teste de nós que lançam. `cli` 973/973, `npm run check` inteiro.
- **Não corrido:** a raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI no GitHub.
- **Open decisions (R313): nenhuma.** **Próxima:** a **U12c-2** (declarar as regiões das listas e das teclas do rodapé do ecrã de Estado, medidas a 60×20, 80×24 e 120×30), depois os outros ecrãs, a U12d e a C6.3.

## Round 312 — U12b: a app recebe os eventos de rato (v2.0.312)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a **U12b**). `npm ci` na raiz e na `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (598/598).
- **Como se resolveu o «por ver»:** o Ink 8.0.0 descarta as sequências de rato completas dentro do seu `App.js` (`isCompleteControlSequence`, antes de emitir ao `useInput`), por isso a app não as pode receber por ele. A saída é tomar a leitura do stdin: o Ink chama `stdin.read()` em ciclo até vir `null`, e a fonte tira de cada bloco as sequências de rato (com o leitor da U12a) antes de lhe devolver o resto.
- **Feito:** `cli/src/fonte-do-rato.js` (novo): `ligarFonteDoRato(stdin)` devolve `{ ouvir, desfazer }`; guarda a metade de uma sequência cortada entre blocos, lê blocos em string ou Buffer, nunca engole o Esc sozinho e um ouvinte que rebenta não derruba a entrada nem os outros. `cli/src/entrada.js` liga-a antes de o Ink ler o stdin, passa `ouvir` em `rato` e desfaz à saída. `cli/src/app.js`: a `App` ouve em `rato.ouvir` enquanto o modo do rato está ligado (nos ecrãs de texto continua desligado e sem ouvir, D193) e entrega cada evento a `aoRato`; deixa de ouvir ao sair do ecrã ou ao desmontar.
- **Ainda não faz nada com os eventos:** `aoRato` não tem quem o use; as regiões clicáveis são a **U12c** e a ligação às ações do teclado a **U12d** (nunca por clique o «sim», gravar, armar a gravação real, aplicar uma proposta ou remover a automação, D268).
- **Testes:** 12 novos (`cli/test/u12b-rato-chega-a-app.test.js`), vistos a falhar antes (o módulo não existia). Com o Ink a sério: o clique chega como evento e não como teclas, a roda, tecla colada a clique, sequência cortada em dois blocos, Esc sozinho, sequência inválida, deixar de ouvir e desfazer, ouvinte que rebenta, a `App` a ouvir e a deixar de ouvir. 8 mutantes vermelhos (bloco devolvido inteiro, metade cortada esquecida, ouvinte sem `try`, `desfazer` sem repor, deixar de ouvir que não deixa, a `App` que não deixa de ouvir, Esc engolido, sem Buffer); **o primeiro mutante (devolver o bloco inteiro) sobreviveu ao teste com o Ink**, porque o Ink 8.0.0 já descarta sozinho essas sequências; fechou-se com dois testes à leitura sem Ink, para a garantia ser da fonte e não da versão do Ink. `cli` 969/969, raiz 970/970, `tsc` limpo, `npm run check` inteiro.
- **Não corrido:** a CLI num Terminal.app, iTerm2 ou JetBrains a enviarem as sequências como se espera (gate do dono, depois da U12b); o mock end-to-end, o macOS, o CI no GitHub. **Limite:** o `stdin.read` é patchado na instância (não no protótipo) e só funciona se o Ink continuar a ler por `read()` em ciclo; uma mudança do Ink nisso parte os testes da fonte.
- **Open decisions (R312): nenhuma.** **Próxima:** a U12c (as regiões clicáveis por ecrã), depois a U12d e a C6.3.

## Round 311 — U12a: o leitor puro das sequências SGR do rato (v2.0.311)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a **U12**, suporte de rato, D268). `npm ci` na raiz e na `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (595/595). A U12 é grande (D268 já a parte em a a d), por isso fez-se só a **U12a**.
- **Feito:** `cli/src/rato.js` (novo, puro, sem React, Ink nem terminal): `lerEventoDeRato` lê UMA sequência `ESC [ < b ; x ; y M|m` (carregar, largar, roda cima/baixo/esquerda/direita, movimento, shift/alt/ctrl, posições a começar em 1) e devolve `null`, sem lançar, para tudo o que não for uma sequência válida; `extrairEventosDeRato` tira de um bloco da entrada os eventos, devolve o resto na ordem e o `pendente` (sequência cortada no fim do bloco, até 24 carateres). O Esc sozinho ou com `[` é uma tecla e nunca se engole; o que parece rato mas é inválido sai do resto e não vira teclas. `ATIVAR_RATO` e `DESATIVAR_RATO` passaram para `rato.js` e a `app.js` reexporta-as (uma só fonte; nada mais mudou na app).
- **Ainda não está ligado:** a app continua a ignorar cliques e roda (o Ink descarta as sequências); como as recebe sem o Ink as descartar é a **U12b**.
- **Testes:** 14 novos (`cli/test/u12a-rato-parser.test.js`), vistos a falhar antes (o módulo não existia); 12 mutantes vermelhos (engolir o Esc, roda «largada», posição 0, inválidas a voltar ao resto, limite do pendente, ligar o movimento, shift e alt trocados, sem limite de `b`, botão «nenhum», direção da roda trocada, movimento «largado», roda a mexer); três sobreviveram à primeira versão do teste (botão «nenhum», movimento largado, roda a mexer) e fecharam-se com casos novos. `cli` 957/957.
- **Não corrido:** a CLI num Terminal.app, o iTerm2 e o JetBrains a enviarem as sequências como se espera (gate do dono, depois da U12b); o mock, o macOS, o CI.
- **Open decisions (R311): nenhuma.** **Próxima:** a U12b (a app recebe os eventos de rato sem o Ink os descartar; por ver como, decide-se com um teste), depois a U12c, a U12d e a C6.3.

## Round 310 — D304: as palavras do Esc como regra e teste (v2.0.310)

- **Pedido do dono:** `ok` (sem decisões abertas: a tarefa de «Next up», a D304). `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito (achado A5 da auditoria da R306):** as palavras que os rodapés usam para o Esc ficam como estavam («volta», «volta sem escrever», «cancela e volta», «cancela», «mantém», «fecha», «fechar») e passam a regra escrita: secção «Palavras do Esc» em `docs/DESIGN-CLI.md`, com o que cada uma faz e a nota de que nenhuma guarda ou grava. Nenhum código de `src/` mudou.
- **Testes:** 3 novos (`cli/test/d304-palavras-do-esc.test.js`): os rodapés só usam palavras do vocabulário, o vocabulário não tem palavras sem uso, e os docs explicam cada uma. O 3.º visto a falhar antes de escrever a regra (os dois primeiros descrevem o código atual, passam logo e protegem-no); dois mutantes vermelhos (um rodapé com palavra nova, uma linha da regra apagada).
- **Notado, não mexido:** a ajuda diz «fecha a ajuda» e o rodapé curto das peças diz «fechar» (duas formas da mesma ação, ambas na regra).
- **Open decisions (R310): nenhuma.** **Próxima:** a U12 e a C6.3.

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

