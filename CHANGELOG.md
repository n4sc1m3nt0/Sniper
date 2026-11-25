<!-- CHANGELOG_FINGERPRINT: seq=57 file=INFORESTUDANTE_BOT_PROJECT_STATUS-57.md app_sha256_12=b2fc82d13d45 changelog_sha256_12=97eaff071c6c (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`

## Round 57 — C3.2 fatia 2: `npm run configurar` (v2.0.57)

- **Decisão do dono (`ok`):** a tarefa «Next up» (C3.2 fatia 2, por D39).
- **`src/configurar.js`:** `lerContaReal(page, opcoes)` lê a lista e, uma a uma, a página de cada UC (`garantirNaListaDeInscricoes` + `entrarNaPaginaDaUC` + `lerPaginaUC`), com `esperar(pausaMs)` entre UCs (2000 ms por omissão); uma UC que não abre fica de fora e a proposta regista-o nos avisos. `executarConfigurar(page, { pasta, ... })` lê, propõe e escreve `config.proposto.json`. Saída, pausa e entrada na UC são injetadas (princípio 7).
- **`src/configurar-cli.js` (novo) e `npm run configurar`:** camada fina; recusa com o agendador ativo antes de abrir o browser, exige as credenciais do `.env`, uma sessão e uma aba, só leitura; não escreve `config.json` nem `auth.json`.
- **`mock/servidor.js`:** a lista ganha a coluna «Código» e a página da UC o cabeçalho «Nome - código» (8 dígitos), como o site real; os outros testes do mock não mudaram.
- **Testes:** `test/configurar-mock.test.js` (2, só contra o mock: nomes exatos, nenhum POST nem `gravar.do`, uma pausa por UC, só a proposta no disco, UC que não abre vai para os avisos); `configurar-cli` entra em `test/scripts-sem-efeitos.test.js` e em `test/lock.test.js`. Vistos falhar antes; 3 mutações apanhadas (sem pausa, sem recusa do lock, proposta escrita em `config.json`).
- **Verificação:** 291 testes passam em Node 22 (288 + 3); `tsc` limpo. Não corri o `configurar` no site real, nem `npm run check`, `ensaio`, `ensaio-caos`, nem macOS; não li ficheiros secretos.

## Round 56 — D45: os testes que abrem fixtures não tocam na rede (v2.0.56)

- **Decisão do dono (`avança`, `aceito`):** (D45) bloquear a rede em todos os testes que abrem páginas com `setContent`; as fixtures reais trazem a ligação à folha de estilos de `apps.uc.pt` (regra 5).
- **`test/sem-rede-nos-testes.test.js` (novo, 1 teste, visto falhar antes):** lê o texto de cada `*.test.js` e exige `route('**/*', … abort())` em quem usa `setContent`; verifica o texto, não depende do código que abre as páginas.
- **Bloqueio acrescentado** em `test/capturar.test.js`, `test/confirmacao-lista.test.js`, `test/notas-rodape.test.js` e `test/propriedades-parsers.test.js`. 1 mutação apanhada (retirar o bloqueio de `capturar`). Nenhum código de `src/` mudou.
- **Verificação:** 288 testes passam em Node 22 (287 + 1); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.

## Round 55 — C3.2 fatia 1: a proposta de configuração (v2.0.55)

- **Decisões do dono (`ok`, D40 a D44):** (D40) esta ronda é só a parte que lê HTML já aberto, sem site nem browser próprio; a ligação ao site real e o `npm run configurar` ficam para a fatia 2; (D41) a proposta vai para `config.proposto.json`, nunca para `config.json`, e fica fora das entregas; (D42) só entram as UCs com a coluna «Inscrever» aberta, com o nome exato da lista; (D43) propõe tipos e códigos de turma, mas a ordem fica em `PREENCHER` (com a oferta) para o dono; (D44) nenhuma dependência nova.
- **`src/configurar.js` (novo):** `lerLista(page)` lê código, nome, regime, turmas gravadas e datas (o nome sem a nota `<sup>*` das UCs do 2.º semestre); `lerPaginaUC(page)` lê código e nome do cabeçalho «Nome - código», o estado (`classificarEstadoPagina`) e as turmas por ordem da página; `propostaDeConfig(lista, paginas)` devolve `{ config, avisos }` (um tipo de turma → `opcoes`, vários → `perfis`; UC sem página lida, sem turmas, sem coluna «Inscrever» ou com tipo que não cabe em `perfis`, como `T/TP`, ficam nos avisos); `gravarProposta(config, pasta)` escreve só `config.proposto.json`. `chicla.policy.json` e `.gitignore` ganham `config.proposto.json`.
- **`test/configurar.test.js` (novo, 8 testes, vistos falhar antes):** contra as 10 páginas e a lista reais; a proposta, tal como está, é recusada pelo `validarConfig` (por causa dos `PREENCHER`) e, preenchida como o dono faria, passa; `gravarProposta` não toca no `config.json`. 4 mutações apanhadas (ignorar o estado da página, escrever em `config.json`, escolher a ordem em vez de `PREENCHER`, casar páginas sem o código).
- **Notado fora da tarefa:** cada teste que abre uma fixture real com o browser tenta ir buscar `https://apps.uc.pt/sites/layout-elements-static/styles/main.css` (a página traz a ligação à folha de estilos). Numa corrida completa são centenas de pedidos ao site real (regra 5: ser gentil com o site). Nos testes desta ronda e em `test/contrato-fixtures.test.js` passou a bloquear-se a rede (`contexto.route('**/*', abort)`). **Por tratar:** o mesmo em `test/capturar.test.js`, `test/confirmacao-lista.test.js`, `test/deriva.test.js`, `test/notas-rodape.test.js` e `test/propriedades-parsers.test.js` (ver a decisão no status).
- **Verificação:** 287 testes passam em Node 22 (279 + 8); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos nem `.env`. O módulo ainda não tem comando: não se pode correr `configurar` (fatia 2).

## Round 54 — princípio 7: `inscrever.js` e `agendar.js` deixam de escrever no terminal (v2.0.54)

- **`src/agendar.js`:** o `log` do módulo (que escrevia com `console.log`) passa a `criarLog({ ficheiro, saida })`, exportado; `main({ saida, erro, terminal })` recebe para onde vai o que diz; `esperarAte` aceita `{ log }` (por omissão não escreve); `correrInscrever` já não tem o `console` como `terminal` por omissão (fica mudo, só escreve no ficheiro de log). O aviso de lock por libertar vai por `erro`. **`src/inscrever.js`:** `main({ saida })`; o registo continua a ir para `execucao-<id>.log`. Em ambos, o `console` só existe no bloco `require.main === module` (a camada fina), que passa `console` à `main`. Nada mudou no comportamento de quem corre `npm run agendar` ou `inscrever-agora`: continuam a ver as mesmas linhas.
- **`test/saida-injetada.test.js` (novo, 5 testes, todos vistos falhar antes):** fora do bloco `require.main` os dois ficheiros não têm «console»; `esperarAte` escreve na saída injetada e nunca no console nem em `agendador.log`; `correrInscrever` sem `terminal` não escreve no console; `criarLog` escreve no ficheiro e na saída injetada e em mais nenhum sítio. 2 mutações apanhadas (retirar a `saida` do `criarLog`; voltar a pôr `console.log` no `inscrever.js`).
- **Testes antigos ajustados (só texto de procura no código-fonte):** `test/agendar.test.js`, `test/latencia.test.js` e `test/modo-gravacao.test.js` procuravam `async function main()`; passou a `async function main(`. Em `test/agendar.test.js` a chamada esperada passou a `esperarAte(instanteWarmup, offsetServidorMs, { log })`. As asserções (ordem das verificações, NO-GO, modo, limitador antes de navegar) mantêm-se.
- **Verificação:** 279 testes passam em Node 22 (274 + 5); `tsc` limpo; `node src/agendar.js` e `node src/inscrever.js` numa pasta vazia continuam a arrancar e a falhar com a mensagem de config em falta. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; **o ensaio contra o mock não correu** (precisa do `config.json` do dono), por isso o caminho que grava só está coberto pelos testes unitários e pelo teste de texto; nada no site real; não li ficheiros secretos nem `.env`.

## Round 53 — princípio 7: importar um script não faz nada (v2.0.53)

- **Auditoria (ronda 52, `ok` do dono):** o núcleo (`nucleo`, `horarios`, `otimizador`, `vigiaCore`, `maquinaEstados`, `estado`, `lock`, `heartbeat`, …) não escreve no terminal nem lê argumentos; o `process.argv` só aparece em 6 módulos de linha de comandos. Falhas: (1) `inscrever.js` e `agendar.js` escrevem com `console` no `main` e no `log` (por tratar, ronda própria: mexe no caminho que grava); (2) `listarTurmas`, `exportarPagina`, `verificar` e `testarFluxoSemelhante` corriam ao serem importados; (3) `login.js` e `pontosControlo.js` têm `console.log` só como valor por omissão do `log` injetável (anotado).
- **Falha 2 corrigida:** os quatro scripts passam a ter `main()` exportado e só arrancam com `require.main === module` (`src/listarTurmas.js`: a função anónima autoexecutável passou a `main`). `npm run` e `node src/x.js` continuam a arrancar (visto com `verificar` e `exportarPagina`).
- **`test/scripts-sem-efeitos.test.js` (novo, 5 testes):** um processo filho importa cada script com `console`, `process.exit` e `playwright.chromium.launch` trocados por um registo, numa pasta vazia, e exige zero efeitos. Vistos falhar antes (4/4: `chromium.launch` e `unhandledRejection` no `listarTurmas`; `console.error` e `process.exit` nos outros); o quinto teste prova que o filho apanha efeitos.
- **Apanhado pela suite completa:** `test/lock.test.js` (C0.5) procurava o marcador `(async () => {` no `listarTurmas.js`; passou a `async function main()` (só o marcador; a asserção, que o lock vem antes do `chromium.launch`, mantém-se).
- **Verificação:** 274 testes passam em Node 22 (269 + 5); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos nem `.env`.

## Round 52 — C0.3: testes de contrato contra as fixtures reais (v2.0.52)

- **`test/contrato-fixtures.test.js` (novo, 46 testes, nenhum código de `src/` alterado):** para as 10 UCs e a lista reais (`test/fixtures/real/`): (1) `classificarEstadoPagina` e `secaoDeInscricaoAberta` dão o estado do README (01 a 05 `inscricoes_abertas`; 06 a 10 e a lista `desconhecido`) e só as páginas abertas têm checkbox «inscrever»; (2) `linhasDaTurma` dá exatamente 1 linha por cada turma do feed nas páginas 01 a 08 (inclui TP10 vs TP1, PL1 a PL9 e `T/TP1`) e 0 para turmas inexistentes e para 09/10; (3) `turmasNaLista` dá as turmas gravadas de cada UC («TP2», «TP9», «PL9 e TP1», «TP1», vazio) e `null` para UC desconhecida; (4) o feed: todos os eventos interpretam-se (turma, datas, UC), contagem de eventos por turma da própria UC, a própria UC nunca vem `classeHorario2` (é por isso que a confirmação é pela lista) e as outras UCs inscritas vêm marcadas, e o `text` traz «Turma:», «Hora:» e «Docente(s):» pela ordem do parser.
- **Achado:** os feeds de 09 e 10 trazem 92 aulas da própria UC (T/TP1 a T/TP4, 23 cada, as mesmas contagens da 08) embora as páginas não tenham tabela de turmas. Registado no teste; por apurar se é o site ou a captura.
- **Provas de vermelho:** como os testes de contrato descrevem código que já existia, passaram logo; o que se provou foi que apanham quebras: 5 mutações apanhadas (coluna/checkbox «Inscrever»: 5 falhas; regex «Turma:» do feed: 20; `classeHorario2`: 1; cabeçalho «Turmas» da lista: 1; leitura sem tirar os `<sup>`: 4). Uma mutação no filtro de `<tr>` folha não foi apanhada (equivalente: a exatidão da primeira célula já exclui os contentores).
- **Verificação:** 269 testes passam em Node 22 (223 + 46); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos nem `.env`.

## Round 51 — C0.6 fatia 2: o anonimizador lê o aluno das páginas (v2.0.51)

- **`src/anonimizar.js`:** nova `descobrirAluno(texto)`: lê a linha «Nome Completo - 2021123456<br>» do cabeçalho (existe nas 11 fixtures reais, logo em todas as páginas). Exige pelo menos duas palavras no nome e 7 dígitos no número, para não apanhar linhas como «Sala - C5.4<br>». Não usa os `<span>` com «Aluno» do cabeçalho: numa página anonimizada não se distingue o nome do rótulo. `lerArgumentos` deixa de exigir `--nome` e `--numero` (só valida que o número leva dígitos); `anonimizarPasta` lê-os das páginas e recusa, sem escrever nada, se faltarem, se as páginas trouxerem alunos diferentes (com a mesma grafia normalizada contam como um) ou se o `--nome`/`--numero` dado não bater com o lido. Devolve `alunoLido` (booleanos) e o `main` diz de onde veio cada um sem os imprimir.
- **Buraco fechado durante a ronda:** com «vale o dado à mão», um `--nome` diferente do das páginas deixava o nome real lá sem a verificação final o procurar (só procura o nome dado). Passou a recusar. Teste visto falhar antes.
- **`procurarResiduos`** devolve `quem` nos resíduos de docente e a recusa diz «docente «Nome» (linha N)» (os docentes não são dados sensíveis, ver ROADMAP C0.6). O resíduo do nome ou do número do aluno continua a não dizer valor nenhum (mutação que o dizia apanhada).
- **Não se lê o `.env`:** o `.env.example` só prevê utilizador e palavra-passe, não o nome; e a regra 2 do projeto proíbe ler o `.env`. Se o cabeçalho faltar, `--nome` e `--numero` continuam a servir.
- **Teste primeiro:** `test/anonimizar-aluno.test.js`, 9 testes, vistos falhar antes do código (o do `--nome` divergente depois de o buraco acima aparecer), com a fixture real da UC 03 (cabeçalho «Aluno - 0000000000» trocado por um nome inventado e os «Docente N» por nomes inventados). O teste de argumentos de `test/anonimizar.test.js` mudou de propósito: já não exige `--nome` nem `--numero`. 9 mutações apanhadas (nome de uma palavra, número curto, vários alunos, grafia, divergência de nome e de número, sem `quem`, nome do aluno no resíduo, falta de nome).
- 223 testes passam em Node 22 (214 + 9); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos; nenhuma captura real foi usada.
- **Limites:** só se vê o cabeçalho «Nome - número» (nome com pelo menos duas palavras; um aluno com um só nome tem de dar `--nome`); a descoberta de docentes só viu a UC 03; falta `listaDocentesAula`. C0.6 fica concluído, salvo esses limites.

## Round 50 — C0.6 fatia 1: o anonimizador descobre os docentes (v2.0.50)

- **`src/anonimizar.js`:** nova `descobrirDocentes(texto, 'html' | 'json')`. No feed (JSON lido e percorrido, por isso `\\uXXXX` não atrapalha) lê o «Docente(s):» de cada evento; no HTML lê a coluna «Docente(s)» das tabelas (só as linhas sem outra linha lá dentro, porque as páginas reais põem tabelas dentro de células; a coluna perde-se ao abrir outra tabela), o «Docente Responsável:» e os tooltips do horário (`<b>Docente(s):</b>`, mesmo formato do feed). Separa por `<br>`, quebra de linha ou « e ». `anonimizarPasta` junta os descobertos aos `--docente` (sem repetir, ignorando maiúsculas, acentos e espaços) e devolve a lista; o `main` diz quantos docentes anonimizou e só avisa se não houver nenhum.
- **Dois ajustes que a descoberta exigia:** (1) o nome mais comprido substitui-se primeiro («Ana Costa Silva» antes de «Ana Costa»; antes sobrava «Silva»); o número «Docente N» continua a ser o da ordem. (2) A verificação final compara palavras inteiras, para os nomes descobertos não a travarem à toa («Alves» já não dispara em «Gonçalves»); vale também para o nome do aluno.
- **Achado pelo teste contra a fixture real:** os tooltips do HTML também trazem docentes (3 na UC 03 que a coluna não via). A primeira versão não os lia e o teste ficou vermelho.
- **Teste primeiro:** `test/anonimizar-docentes.test.js`, 11 testes, os 10 do início vistos falhar antes do código (o 11.º, o da linha com outra célula, nasceu de uma mutação que passava). Os de descoberta usam as fixtures reais da UC 03 (HTML e feed) com os «Docente N» trocados por nomes inventados. 7 mutações apanhadas: sem tooltips, sem «mais comprido primeiro», sem palavras inteiras, sem repor a coluna entre tabelas, descobertos ignorados, linhas aninhadas e sem deduplicação.
- 214 testes passam em Node 22 (203 + 11); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos; nenhuma captura real (`capturas/`) foi usada.
- **Limites conhecidos:** entidades HTML nos nomes (`&aacute;`) não se reconhecem (as páginas reais trazem os acentos em UTF-8); um nome com « e » a meio parte-se em dois (só anonimiza a mais, nunca a menos); `listaDocentesAula` não se lê (vazia em todas as fixtures). Falta o ponto (2) do C0.6 (nome e número do aluno sem a linha de comandos) e o aviso de qual docente ficou.
- Decisões **D37** a **D39** confirmadas pelo dono (ver ROADMAP): ordem C0.6 → C0.3 → M2; auditoria do princípio 7 como primeiro passo da interface; `configurar` (C3.2) como primeira peça do «mais inteligente».

## Round 49 — D36: `limpar` deixa em paz as evidências de gravação (v2.0.49)

- **`src/limpar.js`:** `listarAntigos(pasta, dias, agora, opcoes)` ganha `opcoes.incluirEvidencias`. Sem ele, `debug/evidencias-gravacao/` (subpastas incluídas) fica de fora de `--confirmar` e da pré-visualização. A comparação é pelo caminho exato da pasta, não por prefixo. `main` aceita `--incluir-evidencias` e, se a pasta existe e a flag não foi dada, avisa que não lhe tocou. README atualizado.
- **Corrigido o que se notou fora da tarefa:** a pasta estava escrita à mão nos dois módulos (`evidencia.js` e `limpar.js`), o que deixava o `limpar` sem proteger a pasta se alguém a mudasse. Agora a constante `PASTA_EVIDENCIAS` vive em `src/evidencia.js`, é o valor por omissão de `diretorio` (que serve só para testes) e o `limpar` importa-a e reexporta-a.
- **Teste primeiro:** `test/limpar-evidencias.test.js`, 8 testes. Vistos falhar antes do código: o da lista por omissão, o do `--confirmar` que mantém as evidências, o do aviso e o da constante partilhada; os outros guardam o que já funcionava (incluindo uma pasta de nome parecido, `evidencias-gravacao-x`, que continua elegível, e evidências criadas pelo próprio `criarEvidenciaGravacao`, não à mão). 6 mutações apanhadas (não excluir; ignorar a flag; excluir por prefixo; `main` sem passar a flag; `evidencia` a escrever noutra pasta; `limpar` a proteger outra pasta).
- 203 testes passam em Node 22 (195 + 8); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.
- Mantém-se por tratar o notado na ronda 48: `regexTextoIsolado` na coluna «Turmas» da lista (`src/inscrever.js`), porque não há fixture real da lista e uma regra do projeto diz que um parser só muda com teste contra fixture real.

## Round 48 — `linhasDaTurma`: notas de rodapé em `<sup>` (v2.0.48)

- **Bug (UC 03, «Introdução à Programação»):** o HTML real é `TP10<sup><b>1)</b></sup>`, o texto da célula fica «TP101)» e a regex `código + (\d{1,2}\))?` lia-o como «TP1» + nota «01)». O bot via duas linhas para o TP1 (a do TP1 e a do TP10) e abortava por ambiguidade. Na fixture real eram 2 linhas para o TP1.
- **Correção em `src/nucleo.js` (`linhasDaTurma`):** a primeira célula lê-se sem os `<sup>` (cópia do nó, `sup` removidos, `textContent`) e tem de ser exatamente o código. O formato antigo «PL11)» (nota em texto, sem `<sup>`) só vale se a página não tiver nenhum `<sup>`.
- **Teste primeiro:** `test/notas-rodape.test.js`, 5 testes (TP1, TP10 e TP2 com nota; turma sem nota ao lado de turmas com nota; fixture real da UC 03; formato antigo numa página sem `<sup>`; formato antigo recusado numa página com `<sup>`). 4 vistos falhar antes do código; o do formato antigo já passava e fica de guarda. 3 mutações apanhadas (não retirar os `<sup>`; aceitar sempre o formato antigo; nunca o aceitar).
- **Decisões confirmadas pelo dono («podes já confirmar»):** D35 (o `shutdown` fica como está até depois do dia D) e D36 (`limpar` deixa de tocar nas evidências de gravação sem `--incluir-evidencias`; por implementar na ronda 49).
- **Notado fora da tarefa:** `regexTextoIsolado` continua a tolerar «1-2 dígitos + `)`» a seguir ao código e é usada na coluna «Turmas» da lista (`src/inscrever.js`); sem fixture real da lista, não se sabe se lá também há `<sup>`.
- 195 testes passam em Node 22 (190 + 5); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.

## Round 47 — C0.5: auditoria dos 8 módulos e correções (v2.0.47)

- Lidos por inteiro: `vigia` (+ `vigiaCore`), `relatorio`, `diagnostico`, `limpar`, `telemetria`, `lock`, `shutdown`, `ensaioCaos`. `telemetria` e `ensaioCaos` (a parte do `DRY_RUN` e do mock) estão corretos: o ensaio força `DRY_RUN=true`, usa o mock local, outro `cwd` e `notificacao.ativa: false`.
- **Corrigido, teste primeiro (7 vistos falhar, 5 mutações apanhadas):**
  1. `vigia`, `capturar` e `listar` abriam uma 2.ª sessão na mesma conta se corressem com o agendador ativo (só o `agendar` tinha o lock). `src/lock.js` ganha `agendadorAtivo` (só lê) e `recusarSeAgendadorAtivo`; as três ferramentas recusam antes de abrir o browser. `preflight`, `verificar` e `deriva` não levam a guarda: o próprio agendador corre-os em T-60/T-10/T-2 enquanto tem o lock.
  2. `relatorio`: `Math.min(...datas)` rebentava com cerca de 120 mil linhas de log ou mais; agora `reduce`.
  3. `diagnostico`: a regex de emails era quadrática em texto longo sem arroba (300 mil caracteres paravam o processo); limites `{1,64}` e `{1,255}`. O `LEIA-ME.txt` do pacote passa a avisar que nomes e outros dados pessoais nas páginas HTML não são mascarados.
- **Por decidir (D35, D36)** e **nota**: ver ROADMAP, C0.5, e o estado.
- 190 testes passam em Node 22 (180 + 3 da ronda 46 + 7); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.
- Passou de «cerca de três ficheiros» (cinco de código: `lock`, `vigia`, `capturar`, `listarTurmas`, `relatorio`, `diagnostico`): só mudanças de uma ou duas linhas por ferramenta, mais as duas funções novas do lock. Registado.

## Round 46 — D33: o push de T-60 diz o modo (v2.0.46)

- O dono aceitou a D33. `verificarComPush` (`src/pontosControlo.js`) aceita `modo` e, só em T-60, põe o título a começar por «SIMULAÇÃO · » ou «GRAVAÇÃO REAL · » (ex.: «SIMULAÇÃO · InforEstudante T-60: VERDE»). T-10, T-2 e chamadas sem `modo` ficam iguais. `src/agendar.js` passa `modo: modoDeGravacao(process.env.DRY_RUN)` (o `dotenv` já foi carregado no início de `main`); o mesmo `src/modo.js` que o arranque do bot usa.
- Testes primeiro: 3 novos (2 em `test/checkpoints.test.js`, 1 em `test/agendar.test.js`); os de comportamento do T-60 e o do `agendar.js` vistos falhar antes do código (o de compatibilidade T-10/T-2/sem modo já passava: guarda que nada mudou). 3 mutações apanhadas: trocar SIMULAÇÃO por GRAVAÇÃO REAL, pôr o prefixo em todos os pontos e retirar o `modo` do `agendar.js`.
- 183 testes passam em Node 22 (180 + 3); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nenhum push real enviado, nada no site real, nada gravado; não li ficheiros secretos. O teste do `agendar.js` lê o código-fonte (como os vizinhos); o fluxo completo do agendador não foi corrido.
- Próximo: nada decidido; ver as notas (2) a (5) do estado.

## Round 45 — C2.5 (D32): `strictPropertyInitialization` e `strictBuiltinIteratorReturn` ligadas (v2.0.45)

- O dono aceitou a D32. `tsconfig.json` liga `strictPropertyInitialization` e `strictBuiltinIteratorReturn` (`strict` continua `false`). Ambas tinham 0 erros na medição da ronda 44 e continuam a 0 com a flag ligada: ficam como proteção para código futuro, **sem prova de vermelho**.
- `noImplicitAny` (576 erros) fica de fora até depois do dia D (30-11, 10:00), como aceite na D32.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.
- Próximo: a proposta (1) das notas: o go/no-go de T-60 dizer o modo no push (D33, a decidir pelo dono).

## Round 44 — C2.5: medição de `noImplicitAny` e do resto de `strict` (v2.0.44)

- O dono confirmou a D31 (medir primeiro, só leitura). Nenhum ficheiro de código nem o `tsconfig.json` mudou; só estado, CHANGELOG e versão.
- Medido com `tsc --noEmit --<flag>` sobre o `tsconfig.json` atual (`strictNullChecks` já ligada): **`noImplicitAny` 576 erros** (`src/` 355, `test/` 186, `mock/` 32, `scripts/` 3); **`strictPropertyInitialization` 0**; **`strictBuiltinIteratorReturn` 0**.
- Dos 576: 418 são parâmetros sem tipo (TS7006), 50 `let x = []`/`null` sem tipo (TS7005), 37 TS7034, 19 desestruturações (TS7031) e 52 de outros tipos. Maiores ficheiros: `src/inscrever.js` 80, `mock/servidor.js` 31, `src/horarios.js` 25, `test/heartbeat.test.js` 24, `src/nucleo.js` 23, `test/perfis.test.js` 22, `src/config.js` 21.
- Por ser global, `noImplicitAny` só protege quando chegar a 0: calculo cerca de 10 a 12 rondas pequenas sem proteção nenhuma pelo caminho. As duas flags a 0 podem ligar já, sem prova de vermelho (como na ronda 35).
- Não corri os 180 testes nesta ronda (nada de código mudou), `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.

## Round 43 — C2.5: `strictNullChecks` ligada (v2.0.43)

- `tsconfig.json` liga `strictNullChecks`. Estava em 41 erros (`mock/servidor.js` 9 e `test/` 32 em 7 ficheiros); agora 0 em `src/`, `mock/`, `scripts/` e `test/`. `strict` continua `false`; faltam `noImplicitAny`, `strictPropertyInitialization` e as restantes (ver ROADMAP).
- Só conversões e anotações JSDoc. Nos testes, nenhuma asserção mudou: `/** @type {any} */ (...)` ou `/** @type {string} */ (...)` onde o teste já pressupõe o valor (por exemplo `registo.resposta`, `m.aviso`, `process.env.ESTADO_PATH`). Em `mock/servidor.js`: `[].concat` com `any[]`, `estado` como `any`, `req.url` e `query.get('id')` como `string` (o mock já tratava `null` como a chave «null»; comportamento igual).
- Prova de vermelho: medição com a flag antes (41 erros); com a flag ligada, retirar a conversão de `apiKey` em `src/heartbeat.js` dá erro do `tsc` e repô-la limpa-o.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real, nada gravado; não li ficheiros secretos.
- Próximo: `noImplicitAny` (a medir; sem decisão tomada: fora por agora, D30).

## Round 42 — C2.5: `strictNullChecks`, fase 4b: `src/` a 0 (v2.0.42)

- `strictNullChecks` continua desligada no `tsconfig.json` (global; só liga a 0 erros). Medidos 64 → 41 restantes, todos em `mock/` (9) e `test/` (32); **`src/` está a 0 com a flag**.
- `src/inscrever.js` fecha: `browser` tipado `Browser | null`; `metricasPedidos`, `medidorLatencia` e `limitePedidos` tipados `any` (são preenchidos mais tarde, dentro do `try`); `fecharBrowserPromise` `Promise<void> | null`; JSDoc em `processarTodasSequencialmente` (`sinalAbort` é `AbortSignal | null`, como o default). Só comentários JSDoc: nenhuma linha de lógica, nada do caminho de gravação mudou.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real, nada gravado; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: fase 5: `mock/servidor.js` (9) e os `test/` (32 em 7 ficheiros); depois liga-se a flag no `tsconfig.json`.

## Round 41 — C2.5: `strictNullChecks`, fase 4a: `inscrever.js` até à linha 600 (v2.0.41)

- `strictNullChecks` continua desligada (global; só liga a 0 erros). Medidos 87 → 64 restantes. `inscrever.js` tinha 41 erros; ficam os que estão da linha 691 em diante (a função `main`: `signal`, `telemetria`, `limitador`, `browser`), para a ronda seguinte.
- Só anotações JSDoc, nenhuma linha de lógica (e nada do caminho de gravação) mudou: `ResultadoInscricao.turma` aceita `null` (já era devolvido assim); `clicarConfirmar` ganha `@param` (os ganchos aceitam retorno `unknown`, como o teste `perfis` usa); `erroClique` e `motivoUltimaRecusa` tipados; `registarFase` (`estado.js`), `classificarErro` (`erros.js`), `mensagens` em `capturarErroDaPagina` (`nucleo.js`) e `antes`/`depois` de `evidencia.js` ganham JSDoc, porque eram a causa de erros em `inscrever.js`.
- Passou do limite de «cerca de três ficheiros» (cinco tocados, todos só com comentários JSDoc ou uma anotação de tipo): fica registado.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real, nada gravado; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: fase 4b, o resto de `inscrever.js` (cerca de 25 erros na `main`), depois `mock/` e `test/`.

## Round 40 — C2.5: `strictNullChecks`, fase 3b (v2.0.40)

- `strictNullChecks` continua desligada (global; só liga a 0 erros). Medidos 106 → 87 restantes.
- Fase 3b: `src/capturar.js`, `src/anonimizar.js` e `src/agendar.js` ficam a 0 com a flag. Só JSDoc: `opcoes`, `manifesto` e `o` tipados (listas deixam de ser `never[]`), `@param` em `anonimizarTexto`, `procurarResiduos` e `anonimizarPasta`, `erroArranque` como `Error | null`, e uma conversão para `string` em `linhas.pop()` (o `split` devolve sempre pelo menos um elemento). Nenhuma lógica nem asserção mudou.
- Efeito colateral bom: `test/anonimizar.test.js` perdeu os 6 erros sem lhe tocar (vinham do `docentes = []` sem tipo).
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: `src/inscrever.js` (o maior, 41 erros medidos na ronda 36; pode ter de ser dividido em duas rondas), depois `mock/` e o resto de `test/`.

## Round 39 — C2.5: `strictNullChecks`, fase 3a (v2.0.39)

- `strictNullChecks` continua desligada (global; só liga a 0 erros). Medidos 112 → 106 restantes.
- Fase 3a: `src/relatorio.js`, `src/listarTurmas.js` e `src/testarFluxoSemelhante.js` ficam a 0 com a flag. `relatorio.js`: JSDoc em `montarRelatorio` (`logs` e `pedidos` deixam de ser `never[]`). `testarFluxoSemelhante.js`: `linhaAlvo` tipada `Locator | null`. `listarTurmas.js`: o `closest('tr')` que se chamava duas vezes passa a uma constante `linhaDaTabela` (mesmo resultado; o texto sai do mesmo elemento).
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: fase 3b (`capturar.js` 5, `anonimizar.js` 3 e `agendar.js` 3), depois `inscrever.js` (41), `mock/` e `test/`.

## Round 38 — C2.5: `strictNullChecks`, fase 2 (v2.0.38)

- `strictNullChecks` continua desligada no `tsconfig.json` (global; só liga a 0 erros). Medidos 123 → 112 restantes.
- Fase 2: `src/otimizador.js`, `src/warmup.js` e `src/telemetria.js` ficam a 0 com a flag. Em `otimizador.js`: `@typedef Solucao`, `melhor` tipado `Solucao | null`, e os limites das janelas calculados uma vez em `inicioJanela`/`fimJanela` (a lógica é a mesma: os `=== null` já travavam antes da comparação). Em `warmup.js`: conversões JSDoc em `page.goto` e `recuperarSessao` (continua a falhar como antes se faltarem; o `catch` apanha). Em `telemetria.js`: `resposta` tipada `any`. Nenhuma asserção mudou.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo, não de teste).
- Próximo: fase 3 (`relatorio.js`, `listarTurmas.js`, `testarFluxoSemelhante.js`, `capturar.js`, `anonimizar.js`, `agendar.js`), depois `inscrever.js` (41), `mock/` e `test/`.

