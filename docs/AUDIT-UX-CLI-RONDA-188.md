# Auditoria da experiência da CLI (ronda 188, só docs)

**Pedido do dono (2026-12-03):** «A cli ainda parece muito crua e primitiva, principalmente em termos de experiência e aspeto. Falta cor, a navegação não é clara nem fácil, a cli não permite colar texto (username por exemplo), tem comandos confusos (q para sair e ctrl+c para sair) entre outros. Investiga e regista numa ronda de docs.»

Esta ronda não muda código nem testes. Regista o que se viu, o que não se viu, as decisões que o dono tem de tomar (D190 a D195, no ROADMAP) e a ordem das rondas de código (U1 a U6).

## Como se mediu

- A CLI a sério (`node cli/src/principal.js`, a mesma de `npm run cli`) dentro de um pseudo-terminal de 100×30, `TERM=xterm-256color`, `COLORTERM=truecolor`, Ink 8.0.0, Node 22. Teclas enviadas como um terminal as envia (Enter, Esc, setas, texto colado, sequências de rato). O ecrã lido com um emulador de terminal (`pyte`) e desenhado em PNG com Chromium.
- Numa pasta vazia e fora do repositório (sem `.env`, sem `estado.json`), por isso o ecrã de estado aparece em «sem dados»; os dez estados do modelo vieram de `--demo`; o ecrã de turmas veio de uma `config.proposto.json` **inventada** (3 UCs fictícias). Nada real foi lido, escrito ou aberto; as credenciais usadas eram inventadas e ficaram na pasta de teste.
- Os guiões de teste não entram no repositório (são Python, fora do âmbito do projeto). Se o dono quiser, fica como tarefa própria.

## O que não se viu (por correr)

- **Nada num Terminal.app, num Mac ou num Windows.** Tudo o que depende do terminal real (colar com Cmd+V, clique direito, Option+clique, tipo de letra, cores a 24 bits no perfil do dono, moldura) está por ver. Onde a causa provável é do terminal, está dito como **hipótese**.
- Dados reais no ecrã de estado e uma proposta real nas turmas: só dados fixos do modelo e uma proposta inventada.
- As telas do ensaio a correr e da automação (só o aviso do ensaio, onde se achou o F1).
- O contraste e o aspeto foram julgados por imagens de um terminal simulado, com outro tipo de letra que o do dono. «Falta cor» é uma impressão do dono: abaixo estão os sítios onde se vê pouca cor, mas só ele diz qual ecrã lhe parece pior (ver «Pergunta ao dono»).
- `npm run check` completo não foi corrido nesta ronda de investigação (corre-se ao fechá-la, ver CHANGELOG).

## Achados

Cada achado tem um identificador (F1, F2...) e diz como se reproduziu. «Visto» quer dizer reproduzido no pseudo-terminal; «lido» quer dizer lido no código.

### Bugs (sem decisão: corrigem-se)

**F1. (corrigido na R198, U1: a chave `'sp'` do aviso passou a `'sp-aviso'`, com `cli/test/sem-avisos-no-stderr.test.js` a cobrir 15 caminhos) Um aviso do React escreve por cima do ecrã do ensaio e leva-lhe o cabeçalho. (visto)** Ao abrir o ensaio (`e`) sai `Encountered two children with the same key, 'sp'` no `stderr`, que é o mesmo terminal e fica por baixo do ecrã (`patchConsole: false`); o ecrã empurra-se e o cabeçalho «SNIPER ● SIMULAÇÃO» desaparece. Chaves `'sp'` repetidas em `ecra-tatico-ensaio.js` (linhas 29 e 90) e as dos outros ecrãs (`automacao`, `paleta`, `turmas`) são o sítio onde procurar; a causa exata fica para a ronda de código. **Nenhum teste apanha isto**: os testes desenham cada ecrã e não olham para o `stderr`.

**F2. Colar uma palavra-passe com mudança de linha no fim falha, e a mensagem não ajuda. (visto)** Um terminal manda a mudança de linha de um texto colado como `\r`. A palavra-passe guarda-a como parte do valor; ao guardar, `escrever-env.js` recusa-a e o ecrã diz «✗ Não consegui escrever o .env (valor-invalido). Nada foi alterado.»: sem dizer o que está inválido nem o que fazer, e o fluxo acaba (o dono tem de voltar a escrever o utilizador e a palavra-passe). Copiar uma palavra-passe de um gestor ou de um e-mail traz quase sempre um `\n` no fim.

**F3. Colar uma linha com mudança de linha no campo do utilizador parte o campo. (visto)** O `\r` fica no texto: o cursor `▏` passa para uma segunda linha e o campo deixa de ter a aparência de um campo; só o Enter tira os espaços das pontas. Espaços e tabulações no meio ficam.

**F4. (corrigido na R198, U1: com a tecla `c` disponível o texto diz «Carrega em c»; sem ela mantém o texto à mão) O texto de arranque manda editar o `.env` à mão quando a tecla `c` já o faz. (visto)** Depois de «Enter começa» nas boas-vindas, o ecrã diz «Copia .env.example para .env e preenche INFORESTUDANTE_USER e INFORESTUDANTE_PASS.» e, ao lado, o rodapé oferece `c credenciais`. Texto antigo (D109) que ficou depois de o fluxo `c` existir (R165). O mesmo padrão noutros sítios: turmas sem proposta («corre npm run configurar»), Configurações («DRY_RUN no .env; o dia e a hora no config.json», D187, decidido e aceite).

### Colar e escrever num campo (o pedido do dono)

**F5. Colar uma linha limpa no utilizador funciona no pseudo-terminal. (visto)** Por isso, «a CLI não deixa colar» não se reproduziu para um texto simples: o que se reproduziu é F2 e F3 (texto com mudança de linha). **Hipótese, por verificar num Mac (G-11): a causa do que o dono viu é o modo de rato.** A CLI liga o rato (`?1000h` e `?1006h`, D168) para a roda não rolar o histórico; com o rato capturado, o clique direito, o clique do meio e a seleção com o rato deixam de ser do terminal (no Terminal.app, a seleção pede a tecla Option, já dito na D168). Em muitos terminais, colar com o rato é um destes gestos. O Cmd+V deve continuar a funcionar; não se verificou.

**F6. O Ink 8 tem `usePaste` e a CLI não o usa. (lido)** `usePaste` liga o modo de colagem do terminal (`?2004h`) e entrega o texto colado inteiro, numa só chamada, fora do `useInput`. Hoje o texto colado chega ao `useInput` como uma tecla qualquer e entra no campo sem limpeza. Os campos de texto (utilizador, palavra-passe, «sim» do ensaio, «sim» ou «remover» da automação, pesquisa da paleta) têm o mesmo problema.

**F7. A palavra-passe não dá nenhum sinal de que algo foi colado. (visto)** O campo mostra só `█`, sem asteriscos nem contagem (D107, de propósito: nenhum comprimento no ecrã). Resultado: depois de colar não há como saber se o texto entrou. Com F2, o dono só descobre quando falha.

**F8. Os campos só deixam apagar um caractere de cada vez. (lido, visto)** Sem `Ctrl+U` (limpar o campo), `Ctrl+W` (apagar uma palavra) nem ← → para mover o cursor: o filtro `!tecla.ctrl && !tecla.meta` do `useInput` deita fora estas teclas. Um valor colado errado leva N Backspaces.

### Sair e voltar (o pedido do dono: «q para sair e Ctrl+C para sair»)

**F9. A mesma tecla faz coisas diferentes consoante o ecrã, e o mesmo ato tem três nomes. (visto, lido)**

| Ecrã | `q` | `Esc` | `Ctrl+C` | O que o rodapé diz |
| --- | --- | --- | --- | --- |
| Estado | sai da app | sai da app | sai | «q fechar (o bot continua)» |
| Ajuda, Detalhes | sai da app | fecha o ecrã | sai | «q sai» |
| Paleta | escreve na pesquisa | fecha | sai | «Ctrl+C sai» |
| Turmas | sai da app, **perde o que ainda não se gravou** | volta, **perde o que ainda não se gravou** | sai | «Ctrl+C sai» |
| Configurações | sai da app | volta | sai | «Ctrl+C sai» |
| Credenciais, Ensaio, Automação | escreve uma letra | volta ou cancela | sai | «Ctrl+C sai» |
| Boas-vindas, Arranque | sai da app | **não faz nada** | sai | «q fechar» |

Três palavras para um ato (`fechar`, `sai`, `sair`); duas teclas para o mesmo ato (`q`, `Ctrl+C`), e o rodapé promove as duas conforme o ecrã; e a `q` ora sai, ora escreve uma letra, sem que o rodapé diga que está num campo de texto. É a confusão que o dono descreve.

**F10. O Esc é ignorado nas boas-vindas e no arranque (visto), e no estado fecha a app sem avisar (visto).** A D184 (regra 1) diz «Esc volta sempre um nível e nenhum ecrã o ignora»: ficou por cumprir nestes dois ecrãs (`acaoDaTecla` devolve `null`). No estado, um Esc sem querer fecha tudo; a D184 decidiu que no estado o Esc fecha a app, por isso mexer aqui é mudar uma regra (D191, opção).

**F11. Sair das turmas deita fora respostas sem perguntar. (visto)** Com grupos já respondidos e por gravar, tanto o `q` como o Esc saem sem aviso. A D184 (regra 6) decidiu «sair a meio sem gravar»; falta o aviso quando há algo a perder.

### Navegação (o pedido do dono: «não é clara nem fácil»)

**F12. No estado, a marca `▌` parece uma seleção e não se mexe. (visto)** Com dados reais, ↑↓ não fazem nada (a seleção é calculada pelo ecrã: o alvo com atenção, ou o primeiro). Não há como escolher um alvo nem ver o detalhe dele. É o que o projeto chama «desonesto antes de bonito»: a marca promete uma tecla que não existe. (Só no `--demo` as setas ← → trocam de estado, para ver o modelo.)

**F13. O rodapé das turmas não diz o que mais interessa. (visto, lido)** Diz «Espaço marca, Enter confirma, s salta, Esc volta, Ctrl+C sai»: não diz **↑↓** (mover o cursor) e só diz **←→ grupos** a partir do segundo grupo. O **Enter sem nenhuma turma marcada não faz nada e não diz nada**; ← no primeiro grupo e → num grupo por responder também não dizem porquê.

**F14. As turmas mostram um grupo de cada vez, sem visão do conjunto. (visto)** Só «TURMAS 1/5» e o nome da UC; não se vê quais UCs já foram respondidas, nem quais faltam, nem a ordem escolhida das já respondidas. Dentro de um ecrã de 100×30 a lista ocupa 2 a 5 linhas e o resto é fundo vazio.

**F15. Não há trilho de «onde estou». (lido)** Todos os ecrãs têm o mesmo cabeçalho; só o título da secção muda (`CONFIGURAÇÕES`, `CREDENCIAIS`...). Quando se chega às Credenciais pelas Configurações, nada diz que o Esc volta às Configurações e não ao estado.

**F16. O arranque não é um assistente. (visto o primeiro Enter, lido o segundo)** A barra «Conta ── Turmas ── Ensaio ── Pronto» sugere quatro passos em sequência; «Enter começa» leva ao ecrã do arranque, e um segundo Enter leva ao estado. As turmas e o ensaio não se oferecem em sequência: o dono tem de saber as teclas `t` e `e`.

### Aspeto e cor (o pedido do dono: «crua e primitiva», «falta cor»)

**F17. (corrigido na R199, U2: `profundidadeDeCor` reconhece `TERM_PROGRAM=Apple_Terminal` como 24 bits) Em Terminal.app, `npm run cli` não arranca sem `--cores 24`. (visto)** O Terminal.app não anuncia `COLORTERM=truecolor`; a CLI recusa (D167, D181: avisa e sai com código 1) com duas linhas de texto cru. A primeira coisa que o dono vê é um erro. O próprio projeto já reconhece o Terminal.app (`TERM_PROGRAM=Apple_Terminal`, D170) e a D167/`DESIGN-CLI.md` registam «visto a funcionar no Mac do dono com `--cores 24`». (Atenção: versões antigas do macOS aproximam as cores de 24 bits; não se sabe a do dono.)

**F18. A cor existe, mas só nos títulos e nos estados; o resto é texto cinza ou branco sobre fundo vazio. (visto, a 100×30)** Já tem: nome e títulos em framboesa (D185), modo em azul, verde, âmbar e vermelho de estado. Falta: **fundo na linha selecionada** (só `▌` e texto; a D142 previa fundos de realce), **painéis** (nada separa a lista do formulário do resto: só linhas finas), **cor nas teclas do rodapé** (a tecla é branca e o nome cinza, igual para tudo), cor no **resumo escrito ao sair** (texto simples), e o ecrã de turmas, de configurações e de credenciais **usam um terço do ecrã** (o resto é um bloco preto). É isto que torna o ecrã «cru», mais do que a falta de uma cor.

**F19. O resumo ao sair é texto simples e diz pouco. (visto; ✅ feito na R211, U6c)** «Ainda não há progresso guardado no ficheiro de estado.» sem cor e sem dizer o que fazer a seguir. Pequeno; fica com o F18.

### Fora do que o dono pediu, notado

**F20. A CLI manda sair da CLI para tarefas que já devia fazer (D173: «a CLI faz tudo por ele automaticamente»).** Para além de F4: `npm run configurar` (turmas sem proposta), `DRY_RUN` e hora H à mão (D187, decidido). Correr o `configurar` de dentro da CLI é uma tarefa nova com a sua decisão (entra no site real, como o ensaio); **não se propõe agora** (fica por fazer, ver U7).

## Decisões propostas (D190 a D195, no ROADMAP)

Cada uma tem a sugestão e a razão; o dono responde `ok`, `ok, 2 não` ou `ok, 2: <texto>` (CLAUDE.md, §1b).

| # | Decisão | Sugestão | Razão |
| --- | --- | --- | --- |
| **D190** | Em `TERM_PROGRAM=Apple_Terminal` o `npm run cli` arranca em 24 bits sem `--cores 24`. | **Sim.** Os outros terminais mantêm o aviso da D181. | O dono viu-o a funcionar; hoje o primeiro ecrã é um erro (F17). |
| **D191** | Uma só regra de saída: `q` sai **só onde não se escreve texto** e diz-se sempre `sair`; `Esc` volta um nível (nas boas-vindas e no arranque também); `Ctrl+C` sai sempre mas o rodapé só o diz onde o `q` não serve (campos de texto); sair das turmas com respostas por gravar pergunta antes. O Esc no estado **fica** a fechar a app (D184, regra 1, não se muda). | **Sim.** | Resolve F9, F10 e F11 sem mudar uma regra decidida; a alternativa (o Esc no estado já não sai) muda a D184 e é só do dono. |
| **D192** | Navegação das turmas e do estado: rodapé com ↑↓ e ←→; mensagem quando o Enter não faz nada; visão geral dos grupos (`● ● ○ ○ ○`); trilho «ESTADO › TURMAS» em todos os ecrãs; no estado, ↑↓ passam a escolher o alvo e o Enter abre o detalhe dele (só leitura) ou, se o dono preferir, a `▌` deixa de se desenhar. | **Sim**, com ↑↓ no estado e detalhe só de leitura. | F12 a F16. A `▌` que não se mexe promete o que não faz (regra «honesta antes de bonita»). |
| **D193** | Colar e escrever: usar o `usePaste` do Ink 8 em todos os campos; no utilizador tirar mudanças de linha, controlos e espaços das pontas; na palavra-passe tirar só a mudança de linha do fim (espaços dentro e nas pontas contam); `Ctrl+U`, `Ctrl+W` e ← → no campo; o erro `valor-invalido` diz o que foi; ao colar na palavra-passe aparece «✓ colado» **sem comprimento**; o modo de rato desliga-se nos ecrãs de texto (credenciais, «sim» do ensaio e da automação, pesquisa da paleta) e liga-se nos outros. | **Sim.** | F2, F3, F5 a F8. O «✓ colado» não mostra nada que a D107 proíba (nem asteriscos nem contagem). |
| **D194** | Aspeto: fundo na linha selecionada em todas as listas; teclas do rodapé em cor própria (a de marca); os ecrãs de lista e de formulário passam a ocupar a largura com painéis (lista à esquerda, ajuda ou resumo à direita); o resumo ao sair com cor e com a próxima ação. | **Sim**, e o dono diz qual ecrã lhe parece mais cru (ver «Pergunta ao dono»). | F18 e F19: é o que se vê mais; é o que mais custa a acertar sem ver num Terminal.app real. |
| **D195** | Os textos que mandam editar ficheiros à mão onde a CLI já sabe fazer passam a dizer a tecla (F4); o `configurar` dentro da CLI **não** entra nesta série. | **Sim.** | F4 e F20; o `configurar` entra no site real e merece a sua decisão. |

## Rondas de código propostas (uma tarefa cada; testes primeiro, vistos falhar)

| Ronda | O quê | Decisões | Ficheiros (cerca de) |
| --- | --- | --- | --- |
| **U1** ✅ *(feita na R198)* | A chave duplicada e um teste que falha com qualquer aviso no `stderr` ao desenhar cada ecrã; o texto antigo do arranque (F4); o erro `valor-invalido` com o motivo. | nenhuma (bugs) | `ecra-tatico-ensaio.js`, `ecra-tatico-arranque.js`, `ecra-tatico-credenciais.js`, 1 teste |
| **U2** ✅ *(feita na R199)* | Terminal.app em 24 bits. | D190 | `tema-tatico.js` (ou `tema.js`), 1 teste |
| **U3** | Colar e editar o campo. | D193 | um campo comum para os ecrãs de texto, `ecra-tatico.js` (rato), `escrever-env.js` (código do erro) |
| **U4** | Sair e Esc coerentes. | D191 | `acaoDaTecla`, rodapés, `mapa-ecras.js` e a tabela de `DESIGN-CLI.md` (o teste confere-as) |
| **U5** | Navegação das turmas e do estado. | D192 | `ecra-tatico-turmas.js`, `ecra-tatico.js` |
| **U6** *(U6a, U6b e U6c feitas nas R209 a R211; U6d em diante por fazer)* | Aspeto e cor. | D194 | `pecas-taticas.js`, `tema-tatico.js`, ecrãs |
| **U7** (adiada) | O `configurar` dentro da CLI. | decisão própria | — |

Ordem sugerida: **U1, U2, U3, U4, U5, U6** (primeiro o que bloqueia e o que o dono descreveu; o aspeto no fim, porque se vê melhor com o resto já arrumado). Cada ronda acrescenta o seu gate (o dono vê no Terminal.app).

## Pergunta ao dono

1. No Mac, em `npm run cli -- --cores 24` num campo de texto (`c`): **o Cmd+V cola?** E o clique direito? E, com Option, a seleção? (G-11, serve para confirmar ou afastar a hipótese de F5.)
2. Qual ecrã te parece **mais cru** (estado, turmas, configurações, credenciais, ajuda)? E o que lhe falta: cor, fundo, mais informação, menos vazio?
3. A palavra «crua» vem de comparar com alguma CLI que gostes (por exemplo, uma que uses)? Um exemplo ajuda a acertar o D194.

## Resposta do dono e achado novo (ronda 189, só docs)

**O dono aceitou D190 a D195 com `ok`** (2026-12-03) e respondeu à pergunta 2: **todos os ecrãs lhe parecem crus e falta cor em todos**, não só um. O F18 passa a valer para todos os ecrãs; a D194 e a ronda U6 têm de os cobrir todos (estado, turmas, configurações, credenciais, ensaio, automação, ajuda, detalhes, paleta, boas-vindas e arranque), com a mesma linguagem (fundo na linha selecionada, teclas em cor própria, painéis), em vez de pintar um e deixar os outros. Continuam sem resposta as perguntas 1 (G-11, no Mac) e 3 (uma CLI que sirva de exemplo do que ele acha «não crua»): a segunda ajuda a acertar a D194 e ainda não chegou.

**F21. A CLI não dá título à janela do terminal. (lido)** Não há nenhuma sequência `OSC 0` ou `OSC 2` em `cli/src` nem no núcleo (só o `ensaio.js` as **filtra** do texto vindo do site). A janela e o separador mostram o que o shell, o `npm` ou o terminal puserem, e quem tem várias janelas não sabe qual é a do Sniper nem em que ecrã está. O dono pediu um título mais bonito que acompanhe o ecrã, por exemplo «Sniper - Turmas»: é a **D196** (ROADMAP), aceite pelo dono na R190, ronda **U2b** — **feita na R200** (`cli/src/titulo-janela.js`); falta ver no Terminal.app e a reposição à saída (G-12).

Não se viu nada num terminal real: o pseudo-terminal usado na ronda 188 não mostra a barra de título, por isso o comportamento do título (e a reposição à saída) só se confirma no Terminal.app: **G-12**.
