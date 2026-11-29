<!-- CHANGELOG_FINGERPRINT: seq=115 file=INFORESTUDANTE_BOT_PROJECT_STATUS-115.md app_sha256_12=154a90f8daeb changelog_sha256_12=eaffed3ae414 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`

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

## Round 106 — a entrada da CLI (v2.0.106)

- **Pedido do dono:** «instala npm chicla e avança». Instalado o `chicla` (`npm install`, `devDependency` já pedida pelo projeto; `cd cli && npm ci` para a CLI). Arranque de sessão: `chicla bump-round --verify` e `chicla check-manifest` passaram; sem decisões abertas, `avança` é a tarefa de «Next up»: a R106 da D97 (a «R105» do texto antigo), a última fatia da base da C3.8.
- **Feito:** `cli/src/entrada.js` (decide entre interface e texto simples; `--estado`, `--registo` e `--modo simulacao|gravacao`; ecrã alternativo; sinais SIGINT, SIGTERM e SIGHUP com os códigos 130, 143 e 129; erro dentro da interface dá 1 e argumentos inválidos 2; resumo em texto simples no ecrã normal ao sair), `cli/src/app-estado.js` (tamanho do terminal e redimensionar, dados ao vivo, tecla `q`) e `cli/src/principal.js` (arranque). Novos: `npm run cli` na raiz e `npm start` em `cli/`. Só lê: nunca escreve no estado nem no registo.
- **Modo:** sem `--modo`, vale o `DRY_RUN` do ambiente pela regra do núcleo (`src/modo.js`, D28: sem valor ou valor estranho, simula). A CLI não lê o `.env` (regra 2). Ver **D100**.
- **Testes:** `cli/test/entrada.test.js`, 18 testes (48 → 66 na CLI), com o Ink a sério e um terminal de mentira (entra e sai do ecrã alternativo, cursor reposto, resumo depois de sair, `q`, Ctrl+C, os três sinais, erro dentro da interface, `renderizar` que lança, sinais libertados). Vistos falhar primeiro só porque o módulo não existia; por isso estraguei o código de propósito, 17 vezes: 16 apanhadas à primeira ou depois de corrigir o meu script (uma «não apanhada» era o meu script a ler só `# fail` e a ignorar um teste cancelado por bloqueio) e **uma escapou de verdade**: um argumento desconhecido sem valor dava a mesma mensagem que «falta o valor»; o teste foi reforçado e a mutação passou a ser apanhada.
- **Terminal a sério:** corri a CLI num pseudo-terminal (Linux) com dados inventados em `/tmp`: entrou e saiu do ecrã alternativo, cursor reposto, resumo no ecrã normal, código 0 com `q` e Ctrl+C e 143 com SIGTERM real; redirecionada para `cat` escreve só texto, código 0; `--modo talvez` dá 2.
- **Medido:** raiz 490 + 36 do mock, `tsc` limpo; CLI 66. `npm run check` só pára no passo da consistência até ao `chicla bump-round` (a versão mudou).
- **Notado fora da tarefa, não mexi:** a escolha de credenciais (campo escondido) existe como peça mas ainda não há ecrã que a use; o G-10 pede «palavra-passe escondida», que por isso ainda não se pode ver. O `tsc` continua sem `cli/` e a CLI fora do `check` (D98).
- **Não feito:** nada visto num Mac nem num Windows (G-10, do dono); só um pseudo-terminal Linux; sem painel «Porquê isto?» nem as teclas `? d :` (D95); não corri `ensaio`, nem macOS; nada no site real; não li ficheiros secretos.

## Round 105 — D99 e o arquivo em dívida (v2.0.105)

- **Pedido do dono (`ok`):** aceitou a D99 e mandou corrigir o notado fora da tarefa na R104 e fazer o `chicla archive` em dívida.
- **D99:** `categoria` passa a ser exportada de `src/posmortem.js` e `cli/src/dados-estado.js` usa-a; a cópia da regra saiu. Teste na raiz (cada categoria) e na CLI (importa do núcleo, sem cópia, e bate UC a UC); visto falhar antes; o estrago «cópia local da regra» deixa 8 testes vermelhos. Efeito: um registo antigo só com `desistir` passa a «falhada» na CLI, como no pós-mortem (antes era «incerta»).
- **Arquivo:** `chicla archive` (rondas 62 a 94 para `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`) e `--snapshot` (linhas «Done» 77 a 100 para `docs/archive/status/status-archive-done-77-100.md`); nada apagado. `--status` e `--rolling` não tinham nada a arquivar.
- **Não corrigido, de propósito:** o `cli:test` fora do `check` e o `tsc` sem `cli/` são a D98 (decidida; mudá-la é mudar uma regra, pergunta à parte); o painel «Porquê isto?» e as teclas `? d :` são da R105 da D97, agora R106.
- **Medido:** ver «Last updated».
- **Não feito:** nada visto num terminal real; não corri `ensaio`, nem macOS; nada no site real; não li ficheiros secretos.

## Round 104 — C3.8, 1.ª fatia, parte 3: o ecrã de estado ao vivo (v2.0.104)

- **Pedido do dono (`avança`):** sem decisões abertas, vale a tarefa de «Next up»: a R104 da D97, o ecrã de estado ao vivo (D76), a ler o estado e o registo.
- **`cli/src/dados-estado.js` (novo, só leitura):** `resumoDoEstado` (estado por UC, confirmadas, incertas, por resolver; uma simulação nunca conta como inscrição, como no pós-mortem), `ultimasLinhas` e `lerDadosEstado`, que lê o estado pelo `carregarEstado` do núcleo (por isso uma UC «gravada» aparece já como incerta) e só o fim do registo (no máximo 16 KB, mesmo com um registo de MB). Um estado ilegível dá `erro` dito em claro e nenhum resumo; nunca uma lista vazia que pareça «sem progresso». Não escreve nada.
- **`cli/src/ao-vivo.js` (novo):** `useDadosAoVivo` lê ao arrancar e depois a cada intervalo (1 s por omissão; nunca abaixo de 100 ms, os 10 por segundo do DESIGN-CLI); uma leitura que lança vira erro visível e a seguinte recupera; ao sair deixa de ler.
- **`cli/src/ecra-estado.js` (novo):** o ecrã (modo, hora da última atualização, barra com as confirmadas, lista por UC, aviso das incertas, registo ao vivo). Duas colunas a partir de 100, uma coluna e compacto como no DESIGN-CLI; o compacto não mostra o registo. Com a lista cortada, as incertas ficam sempre à vista e há «… mais N».
- **`cli/src/componentes.js`:** `ListaEstados` corta cada linha ao fim (`truncate-end`) em vez de a quebrar, para uma linha comprida não empurrar o resto do ecrã.
- **Testes primeiro, vistos falhar:** 25 testes novos (47 na CLI): os três tamanhos 60×20, 80×24 e 120×30 (quadro do tamanho certo, todas as linhas largas como o terminal), simulação fora da contagem, lista cortada (9 à vista e 31 de fora; a barra de estado continua na última linha), registo de 6 MB lido a menos de 64 KB, erro de leitura, leitura ao vivo (ritmo, saída, erro e recuperação). Treze estragos feitos de propósito, todos vermelhos no fim: simulação contada, ler o ficheiro todo, erro escondido, incertas mal contadas, sem limite dos 100 ms, sem limpar o temporizador, erro da leitura escondido, incertas não priorizadas, progresso mal contado, sem aviso, sem «… mais N», orçamento de linhas errado e linhas sem corte. Quatro sobreviveram à primeira (o aviso e a prioridade das incertas escondiam-se uma à outra; o orçamento de linhas e o corte das linhas não eram observados): reforcei os testes e voltaram a ficar vermelhos.
- **Defeito apanhado por um teste:** a 60 colunas o aviso das incertas era cortado antes do nome da UC; passou a «▲ N incerta(s): nomes · confirmar à mão…», com os nomes à frente.
- **Medido:** `npm run check` passou (489 + 36 testes na raiz, `tsc`, consistência, manifesto) e `npm run cli:test` passou (47), Node 22.23.5 no sandbox.
- **Decisão nova:** D99 (ver «Next up»).
- **Não feito:** nada visto num terminal real (G-10 só depois da R105); o ecrã ainda não arranca sozinho (ecrã alternativo, saída limpa, texto simples e a escolha do modo vêm na R105; o `modo` e os caminhos do estado e do registo entram por parâmetro); sem o painel «Porquê isto?» (não cabe a 24 linhas) e as teclas `? d :` da barra ainda não fazem nada; a hora mostra-se na hora local; o `tsc` não cobre `cli/`; os testes da CLI não estão no `check` (D98); não corri `ensaio`, nem macOS; nada no site real; não li ficheiros secretos.

## Round 103 — C3.8, 1.ª fatia, parte 2: campo escondido e lista de escolha (v2.0.103)

- **Pedido do dono (`ok`):** aceitou a D97 (a 1.ª fatia em quatro rondas) e a D98 (o `check` fica sem a CLI); segue a R103.
- **`cli/src/campo-escondido.js` (novo):** a palavra-passe fica só numa referência, nunca no estado do React; o quadro não muda ao escrever (nem asteriscos nem contagem), Enter entrega e apaga, Esc cancela e apaga, Backspace apaga o último, Enter com o campo vazio não entrega.
- **`cli/src/lista-escolha.js` (novo):** uma opção (Enter) ou várias (espaço marca e desmarca; as marcas levam o número pela ordem em que foram feitas, e é essa a ordem entregue, para a lista de preferências de turmas); as setas não dão a volta; sem itens diz «Sem opções»; Enter sem marcas não entrega.
- **Defeito apanhado por um teste:** a lista usava o cursor do desenho anterior quando chegavam duas teclas seguidas (tecla premida, texto colado); passou a guardar o estado numa referência.
- **Testes primeiro, vistos falhar:** 9 testes novos (22 na CLI). Estragos feitos de propósito: o eco, o Enter vazio, o Backspace, o Esc sem apagar, a volta ao fim da lista, o Enter sem marcas, a ordem das marcas e a lista vazia. Dois sobreviveram à primeira (o eco, porque o estrago não redesenhava; o Esc sem apagar, que nada observava); o eco foi repetido com um estrago que redesenha, e o teste do Esc passou a escrever depois de cancelar. Todos ficam vermelhos.
- **Decisões:** nenhuma nova; D97 e D98 aceites.
- **Não feito:** nada visto num terminal real (o teclado e a palavra-passe escondida vêm no G-10, depois da R105); ainda sem ecrã de estado ao vivo, ecrã alternativo, saída limpa nem texto simples (R104 e R105); o `tsc` não cobre `cli/`; os testes da CLI não estão no `check` (D98); não li ficheiros secretos.

## Round 102 — C3.8, 1.ª fatia, parte 1: a base da CLI (v2.0.102)

- **Pedido do dono (`ok`):** aceitou a D95 (dois públicos) e a exceção do Linux da D89; segue a C3.8. Registadas nos docs.
- **`cli/` (novo, isolada):** `package.json` próprio (ESM, privado, `engines` 22, Ink 8.0.0, React 19.3.1 e ink-testing-library 4.0.0 fixados exatamente) e `package-lock.json`. `src/tema.js` (cores e símbolos do `docs/DESIGN-CLI.md`, `modoDeTamanho`), `src/componentes.js` (etiqueta do modo, painel, barra de progresso, lista de estados) e `src/ecra.js` (cabeçalho com o modo, corpo, painel «Porquê isto?», barra de estado, fundo pintado a ocupar o terminal inteiro). O ecrã recebe o tamanho por parâmetro; a entrada real passa o do terminal (R105).
- **Testes primeiro, vistos falhar:** 13 testes na CLI (cores e símbolos, os três tamanhos 60×20, 80×24 e 120×30 com todas as linhas pintadas e do tamanho certo, modo desconhecido nunca desenhado, incerto a pedir confirmação à mão, cor da etiqueta). Seis estragos feitos de propósito (sem fundo, ajuda no compacto, limiar de 100 colunas, nota do incerto, limite da barra, cor da etiqueta): um deles sobreviveu (a cor da etiqueta), por isso entrou o teste dela e voltou a ficar vermelho ao estragar.
- **Raiz:** `engines` a 22 (D86); `npm test` e a etapa do `check` passam a correr só `test/**/*.test.js`, para não apanharem os testes da CLI; novo `npm run cli:test`; novo `test/cli-isolada.test.js` (o núcleo nunca importa Ink, React nem `cli/`; a raiz não depende deles; a CLI é ESM, privada, Node 22, versões exatas e lockfile).
- **Decisões novas:** D97 (a 1.ª fatia vai em quatro rondas, R102 a R105) e D98 (o `check` não inclui ainda a CLI), por confirmar.
- **Medido:** `npm run check` passou (489 + 36 testes na raiz, `tsc`, consistência e manifesto) e `npm run cli:test` passou (13), Node 22.23.5 no sandbox.
- **Não feito:** nada visto num terminal real, nem num Mac nem num Windows (G-10 só depois da R105); sem campo escondido, lista de escolha, ecrã de estado ao vivo, ecrã alternativo, saída limpa nem texto simples (R103 a R105); o `tsc` não cobre `cli/`; o `cli:test` não está no `check` (D98); não li ficheiros secretos.

## Round 101 — D96: fundo pintado e terminais atuais (v2.0.101)

- **Pedido do dono:** não tratar terminais antigos; pintar o fundo do terminal no azul escuro da maqueta; não percebeu o `NO_COLOR`. Só documentação, nenhum código.
- **D96 (ROADMAP):** terminal atual (24 bits e UTF-8); sem recuo de cores, sem ASCII e sem `NO_COLOR` na interface; ecrã alternativo do Ink com o fundo todo pintado em `#16181D`; resumo no ecrã normal ao sair; sem terminal interativo há texto simples. Altera a D91 e a D92.
- **Verificado, não suposto:** o Ink 8.0.0 tem `backgroundColor` no `Box` e a opção `alternateScreen`.
- **`docs/DESIGN-CLI.md`:** secção «Terminal» nova, «Cores» com um só tema e o fundo, «Símbolos» só Unicode, verificação com o ecrã alternativo e o fundo.
- **Consequência minha, reversível:** o tema claro saiu do âmbito (com fundo próprio não há problema de legibilidade).
- **Por confirmar (do dono):** D95 e a exceção do Linux da D89.
- **Não feito:** nenhum código; o fundo pintado não foi visto num terminal real; nada correu em Mac nem Windows; não li ficheiros secretos.

## Round 100 — D90 a D95: aspeto da CLI (v2.0.100)

- **Pedido do dono:** decidir o aspeto da CLI antes de a construir. Viu maquetas (HTML, no chat; não são um terminal a sério), aceitou as D90, D92, D93 e D94, alterou a D91 (cores fixas em 24 bits) e pediu uma interface bem preenchida, com barras de progresso e estados, fácil para quem começa e envolvente para quem sabe. Só documentação, nenhum código.
- **`docs/DESIGN-CLI.md` (novo):** princípios, estrutura dos ecrãs e tamanhos, modo sempre visível, paleta escura e clara, símbolos com alternativa ASCII, peças comuns, os sete ecrãs, o que é para quem sabe, texto, movimento e como se verifica.
- **ROADMAP e plano:** D90 a D94 aceites, D95 por confirmar; C3.8 aponta para o documento.
- **Interpretação minha, a confirmar:** a D93 («calmo») passou a querer dizer calma de movimento e hierarquia, não pouca informação.
- **Por confirmar (do dono):** D95 e a exceção do Linux da D89.
- **Não feito:** nenhum código; o aspeto não foi visto num terminal real; nada correu em Mac nem Windows; não li ficheiros secretos.

## Round 99 — D86 a D89: Ink, Node fixado e instalação toda na pasta (v2.0.99)

- **Pedido do dono (`confirmo tudo`):** depois de debater o Ink para a CLI guiada (C3.8), adotou a mentalidade «no-compromise» e confirmou as D86 a D88; propôs que o instalador instale tudo na pasta da instalação (D89). Só documentação, nenhum código.
- **Medido, não suposto:** o Ink 8.0.0 no npm é só ESM, pede Node 22 ou superior e o React 19.3 como dependência obrigatória, com cerca de 22 dependências diretas; o bot tem 2 de produção (`dotenv`, `playwright`).
- **ROADMAP:** D86 (Ink, ESM, pasta e `package.json` próprios, versões fixadas, o `agendar` e o `inscrever` nunca o carregam, Node 22 mínimo), D87 (Node fixado dentro da pasta, sem administrador, verificado pelo `SHASUMS256.txt`), D88 (1.ª fatia = a base real, sem *spike*, portão G-10) e D89 (o instalador instala tudo na pasta); C3.8 e a Fase 3 passam a dizer isto; a pergunta da D38 fica resolvida.
- **`docs/PLANO-VARIOS-SISTEMAS.md`:** C3.8, S8 (já não «não o instala»; passa a instalar Node, `npm ci` e Chromium na pasta), G-10 e as decisões D86 a D89.
- **Ficheiro de estado:** entrada da ronda 99; a linha «Current version» (parada em v2.0.80) corrigida; os gates G-7 a G-10 passam a constar da tabela (só estavam no plano).
- **Por confirmar (do dono):** D89, exceção do Linux (o instalador escreve o comando exato das bibliotecas do sistema e não usa `sudo`; sugestão: sim).
- **Não feito:** nenhum código (o `engines` do `package.json` e a pasta da CLI ficam para a 1.ª fatia da C3.8); o Ink não foi experimentado em nenhuma máquina; nada correu em Mac nem Windows; não li ficheiros secretos.

## Round 98 — S3: ferramentas portáveis (v2.0.98)

- **Pedido do dono (`ok`):** a S3 do plano de vários sistemas. O comportamento no macOS e no Linux não muda.
- **`.gitattributes` (novo):** `* text=auto eol=lf`; `.zip`, `.png` e `.jpg` binários. Sem isto o Git do Windows converte para CRLF e estraga os hashes do Chicla.
- **`src/processos.js` (novo):** `opcoesDeLancamento(comando, plataforma)` (só o `npm` e o `npx` no Windows levam `shell`, porque são `.cmd`; os argumentos são constantes do projeto) e `comandoChicla(raiz)` (o `chicla` corre-se com `process.execPath` e o ficheiro `bin.chicla` do pacote, em vez de `node_modules/.bin/chicla`, que no Windows é um `.cmd`). Usados em `src/pontosControlo.js` (`correrComando` ganhou o parâmetro `plataforma`) e em `scripts/check.js`.
- **`src/shutdown.js`:** a lista de sinais vem da plataforma: `SIGINT` e `SIGTERM` em todas; no Windows também `SIGBREAK` (Ctrl+Break) e `SIGHUP` (fechar a consola). `plataforma` é parâmetro, para testar sem um Windows. No macOS e no Linux, um SIGHUP continua a ser tratado como antes.
- **Testes (`test/portabilidade.test.js`, 8 novos, vistos a falhar primeiro):** `.gitattributes`; opções de lançamento por plataforma; `correrComando` no macOS com as opções exatamente iguais e no Windows com shell; `comandoChicla` existe e corre (`--help`); `check` usa o `chicla` pelo `node`; encerramento por plataforma, `remover` tira todos, e o segundo sinal não repete. **Mutações apanhadas (7):** shell em todos os sistemas, nunca shell, SIGHUP também no macOS/Linux, Windows sem os dois sinais, `remover` só do SIGINT, `correrComando` sem as opções, `check` a voltar ao `.bin`.
- **Notado, não feito (S5):** o `agendar` não instala handlers de encerramento (um Ctrl+C mata-o, como antes); o Agendador de Tarefas do Windows pára uma tarefa de forma abrupta, sem sinal.
- **Docs:** README (árvore), plano (S3 feita, por ver no Windows).
- **Verificação:** 485 testes passam; `tsc` limpo. **Não corri** nada num Windows: o **G-9** é do dono, e a S3, como a S2, só entra na versão com que ele se inscreve depois do **G-8**. Não li ficheiros secretos.

## Round 97 — S2: a guarda do computador por adaptadores (v2.0.97)

- **Pedido do dono (`ok`):** a S2 do plano de vários sistemas. Refatoração: **o comportamento no macOS não muda**.
- **`src/hostMacos.js` (novo):** o que é do macOS, movido sem alterar a lógica: `temAssercaoDeSono`, a leitura de `pmset -g batt` e `pmset -g assertions`, a cadeia de pais com `ps`; exporta `inspecionarMacos` e o adaptador `{ nomeSistema, nomeSono, textoSonoOk, textoSonoFalha, inspecionar }`.
- **`src/hostGuard.js`:** fica com a parte comum (rede, disco, avaliação) e escolhe o adaptador pela plataforma (`adaptadorPara`, `ADAPTADORES`, parâmetro `adaptadores` para testes). `avaliarHost` e `inspecionarHost` mantêm o contrato; `caffeinate` continua aceite como nome antigo de `sono`. **Sistema sem adaptador:** recusa e já **não corre comando nenhum** (antes corria `pmset` e `ps`).
- **Duas diferenças que se veem no registo do macOS:** a verificação «macOS» chama-se agora «Sistema» (`plataforma suportada`), e a mensagem sem corrente passa de «liga o Mac à corrente» a «liga o computador à corrente». A verificação «Caffeinate» e as suas mensagens ficam iguais.
- **Testes:** `test/host.test.js` passa sem alterações. 7 novos em `test/host-adaptadores.test.js`, vistos a falhar primeiro: só o macOS tem adaptador; sistema sem adaptador recusa sem comandos; a corrente é lida de verdade (antes nenhum teste cobria «com bateria»); «computador» e não «Mac»; o adaptador do macOS sozinho; um adaptador de Linux inventado fica ligado sem mexer na parte comum. **Mutações apanhadas (6):** qualquer sistema com o adaptador do macOS, corrente sempre verdadeira, adaptador escolhido ignorado, sono sempre verdadeiro, sono ignorado na avaliação, sistema desconhecido aceite.
- **Docs:** README (árvore), plano (S2 feita, a aguardar o G-8), `docs/INSTALAR-NOUTRO-COMPUTADOR.md`.
- **Verificação:** 477 testes passam; `tsc` limpo. **Não corri** nada num Mac nem pelo `launchd`: o **G-8** é do dono. Não li ficheiros secretos.

## Round 96 — D85: instalador mínimo e CLI guiada (v2.0.96)

- **Pedido do dono (`ok`):** aceitou a D85 reformulada. A linha de instalação não tem de ser `curl`; o que importa é uma experiência sem passos à mão.
- **`docs/PLANO-VARIOS-SISTEMAS.md`:** a S8 passa a «instalador mínimo» (só instala e arranca a CLI; nunca trata de credenciais, nem liga a automação, nem corre o `agendar`); entra a fatia **C3.8, CLI guiada** (credenciais com palavra-passe escondida, configuração, ensaio, automação com um «sim», inscrição a sério com um passo explícito); nova ordem: S1 (feita), S2, S3, C3.8, S4 e S5, S8, S6, S7.
- **`ROADMAP.md`:** D81 a D85 registadas; a Fase 3 diz que a C3.8 sobe. **Nota:** a D85 muda a parte «só depois de M0 e M1» da D14 (por decisão do dono); o princípio 7 mantém-se.
- **Verificação:** só documentação; 470 testes e `tsc` passam. Não li ficheiros secretos; nenhuma sonda em máquina real.

## Round 95 — S1: `npm run diagnostico-host` (v2.0.95)

- **Pedido do dono (`ok`):** quer uma linha `curl` escondida no site que instale e arranque a CLI; se coubesse no plano, confirmava as decisões. Coube: **D81 a D84 aceites**; a instalação por uma linha entra como **S8 / D85 (por aceitar)** no `docs/PLANO-VARIOS-SISTEMAS.md`, com os limites (um `curl | sh` corre o que o site servir; o endereço escondido não é segurança) e a ordem (depois da S3 e da C3.8).
- **`src/diagnosticoHost.js` (novo):** `npm run diagnostico-host` recolhe, só em leitura, as sondas de cada sistema (macOS: `pmset`, `sw_vers`, `ps`; Windows: `Win32_Battery`, `Win32_OperatingSystem`, `powercfg /requests`, `powercfg /a`; Linux: `/etc/os-release`, `/sys/class/power_supply` só `type`, `online` e `status`, `systemd-inhibit --list`). Cada sonda tem limite de tempo; uma que falhe fica registada e as outras seguem. A saída é anonimizada (pasta pessoal, utilizador, nome da máquina, linhas com número de série ou UUID) e escrita em `outputs/diagnostico-host-<sistema>.txt`.
- **Testes (`test/diagnostico-host.test.js`, 10 novos, vistos a falhar primeiro):** sondas por sistema; só comandos da lista de permitidos e nenhum verbo que mude o sistema; sonda que falha não aborta; o Linux nunca abre ficheiros de série ou modelo; anonimização; saída em `outputs/` e nada na raiz. **Mutações apanhadas (7):** sem filtro de série, a ler o número de série, sem timeout, `powercfg /change`, `pmset schedule`, escrever na raiz, uma sonda falhada a abortar tudo.
- **README:** linha do script e do ficheiro; **estado:** D85 aberta.
- **Verificação:** 470 testes passam; `tsc` limpo. **Não corri** nenhuma sonda em macOS nem Windows; neste Linux (sem `systemd` nem bateria) a energia deu vazio e o `systemd-inhibit` erro, como o relatório mostra. Os comandos de PowerShell e o formato real das saídas estão por confirmar. Não li ficheiros secretos.

