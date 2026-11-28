<!-- CHANGELOG_FINGERPRINT: seq=104 file=INFORESTUDANTE_BOT_PROJECT_STATUS-104.md app_sha256_12=302677e16f3e changelog_sha256_12=6634a988acad (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`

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

## Round 94 — plano de suporte a Windows e Linux (v2.0.94)

- **Pedido do dono:** «tudo completo e direitinho», faltam meses para o dia D: o plano de trabalho.
- **`docs/PLANO-VARIOS-SISTEMAS.md` (novo):** o inventário do que depende do sistema (a guarda `src/hostGuard.js` é o centro; também o `npm`/`chicla` no Windows, os sinais, os fins de linha e o Playwright no Linux); as fatias S1 a S7 (primeiro um comando de recolha de evidências, depois a guarda por adaptadores sem mudar o macOS, a portabilidade das ferramentas, o Linux, o Windows, o preflight e o runbook, e o ensaio por sistema); a estimativa (9 a 11 rondas); os riscos; os gates G-7 a G-9; as decisões D81 a D84.
- **`ROADMAP.md`:** Fase 5 (C3.9), por aceitar.
- **Verificação:** só documentação; 460 testes e `tsc` passam. O inventário vem da leitura do código; não vi nenhum Windows nem Linux real, por isso o que o plano marca «a confirmar» não está confirmado. Não li ficheiros secretos.

## Round 93 — D80 e instalação noutro computador (v2.0.93)

- **Pedido do dono (`ok`):** a D80 (release privada em vez de repositório aberto; pode ser partilhada com um colega) e o checklist de instalação.
- **`docs/INSTALAR-NOUTRO-COMPUTADOR.md` (novo):** o que vem e o que nunca vem na release; os passos (Node, `npm install`, Chromium, `.env`, `config.json`, login novo, `npm run check`, `preflight`); o que só funciona no macOS (o `agendar` recusa outros sistemas na `src/hostGuard.js`; o `launchd` e o plist com `/CAMINHO/...`); e que o bloqueio do agendador é local, por isso duas máquinas na mesma conta não se bloqueiam.
- **`ROADMAP.md`:** D80; a Fase 4 passa a dizer que a D57 foi superada.
- **Notado, não feito:** generalizar «Mac» para «computador». Há referências a macOS em 4 ficheiros de `src` (16 só em `hostGuard.js`) e em 9 de documentação; o texto pode generalizar-se, mas suportar Windows ou Linux mexe na guarda do dia D e não o consigo testar aqui.
- **Verificação:** só documentação; os 460 testes e o `tsc` passam. Não ensaiei os passos numa máquina nova; não li ficheiros secretos.

## Round 92 — audit D57 (só leitura; v2.0.92)

- **Pedido do dono (`ok`):** o audit antes de abrir o repositório ao público. Só `docs/AUDIT-RONDA-92.md`, o ROADMAP, o estado e este registo; nenhum código.
- **Resultado:** a árvore e as 21 fixtures reais estão limpas pelos padrões que procurei (segredos, emails reais, nome do dono, caminhos de utilizador, tokens, fotos, números de aluno, cookies); `npm audit` 0.
- **Achados:** C1 e C2 (média, do dono): sem licença e sem avisos de responsabilidade; C3 (média, do dono): falta a 2.ª metade da varredura do histórico (dados pessoais, padrões genéricos, fixtures antigas), com os comandos no relatório; C4 e C5 (baixa): `package.json` em `2.0.0`, e o `docs/OUTRO-ALUNO.md` por ensaiar.
- **Não feito:** não li `docs/` nem `test/` linha a linha (só por padrões); não vi o histórico, o site real nem o macOS; não li ficheiros secretos.

## Round 91 — o que o dono provou no Mac; sem código (v2.0.91)

- **Pedido do dono:** confirmou os três pontos pendentes e correu a varredura do histórico; a R91 só regista isto. Nenhum ficheiro de código mudou.
- **Provado pelo dono (não por mim):** `preflight` e `estado` com um perfil, uma corrida real em `DRY_RUN` com esse perfil (nada gravado), os ficheiros gerados em `outputs/` e nada novo na raiz, `npm run ics` sobre captura real visto no Calendário, email por Resend com domínio próprio, push do A2 (telemóvel e email) e retoma do agendador depois de voltar a corrente.
- **Histórico do git (D57, 1.ª parte):** os ficheiros secretos nunca foram versionados; os valores reais do tópico ntfy, da palavra-passe, da chave de email e dos três valores do heartbeat aparecem 0 vezes. As contagens 9 e 1 do padrão grosseiro vinham de URLs falsas dos testes (`test/heartbeat.test.js`, `test/preflight-email.test.js`).
- **Não coberto:** dados pessoais no histórico (nome, número de aluno, fotos, ids em fixtures antigas) e padrões genéricos de segredos; ficam para o audit D57. A licença e os avisos de responsabilidade estão por decidir (o dono adiou).
- **Docs:** `docs/AUDIT-RONDA-85.md` (secção «Por correr» atualizada), `ROADMAP.md` (D57), estado.
- **Verificação:** `chicla bump-round --verify` e `check-manifest` passaram no arranque. Não corri o site real nem o macOS; não li ficheiros secretos; nenhuma gravação real.

## Round 90 — resultado, pedidos e log de execução vão para `outputs/` (v2.0.90)

- **Pedido do dono (`ok`):** a ronda sugerida na R89, a partir do que ficou notado na R88.
- **`src/inscrever.js`:** `execucao-<id>.log`, `resultado-<id>.json` e `pedidos-<id>.json` passam a ser escritos por `caminhoSaida`, ou seja, em `outputs/`.
- **`src/saidas.js`:** novo `ficheirosDeSaida(base, padrão)`, que junta `outputs/` e a raiz (para as execuções antigas).
- **Quem os lê acompanha:** `src/relatorio.js` (resultado, log e pedidos de `outputs/`, ou da raiz nas versões antigas; o log e os pedidos são os que estão ao lado do resultado), `src/diagnostico.js`, `src/ensaioCaos.js`. O `src/limpar.js` passa a varrer também `outputs/`, só pelos padrões de sempre: nunca apaga o `horario.ics`.
- **Mais ficheiros do que o habitual** (6 em `src`: não dava para separar sem deixar quem escreve e quem lê em desacordo), cada um com mudanças pequenas.
- **Testes (5 novos em `test/saidas.test.js`, vistos a falhar primeiro):** `ficheirosDeSaida`, o relatório a partir de `outputs/`, o `limpar` (apaga só os padrões, nunca o `.ics` nem o recente), o diagnóstico (inclui `outputs/`, não o `.ics`) e uma guarda contra a inscrição voltar a escrever na raiz. Estraguei de propósito a inscrição e o `limpar` e os testes ficaram vermelhos.
- **Fica na raiz:** o `agendador.log` (escrito pelo `agendar`, com rotação própria; não mexi). Dados pessoais também, mas é a mesma classe e merece a sua ronda se o dono quiser.
- **Verificação:** 460 testes passam; `tsc` limpo; `npm run check` passou tudo; `npm run ensaio-caos` (mock, `DRY_RUN`) concluiu com as 4 UCs simuladas. Não corri o site real nem o macOS; nenhuma gravação real; não li ficheiros secretos.

## Round 89 — B4 e B5: documentação do audit (v2.0.89)

- **Pedido do dono (`ok`):** só documentação, como a D79 fixou; o que ficou notado na R88 (`resultado-*.json`, `pedidos-*.json`, `execucao-*.log` na raiz e o `limpar`) fica para outra ronda.
- **`README.md`:** os scripts `deriva`, `check` e `typecheck`; as variáveis de ambiente em falta (`CAPTURAS_DIR`, `CAPTURAR_ESPERA_MS`, `SEMANAS`, `PREFLIGHT_DISK_MIN_MB`, `ESTADO_PATH`, `AGENDADOR_LOCK_PATH`, `MOCK_BASE_URL` e as três internas do agendador); a secção «O que os alertas levam e para onde vão» (ntfy.sh e Resend; o que levam, escrito a partir do código).
- **`docs/RUNBOOK-DIA-D.md`:** o passo 2 passa a testar também o `--email` e diz que o email ativo sem chave põe o go/no-go vermelho, e como usar um perfil.
- **`.env.example`:** aponta para a secção do README com as restantes variáveis.
- **Audit:** os achados B4 e B5 marcados como feitos; o audit R85 fica fechado (B1 a B5).
- **Verificação:** só documentação, sem código novo. Corri os testes e o `tsc` para ver que nada se estragou: 455 testes passam, `tsc` limpo, manifesto completo. Não verifiquei o que o Resend guarda (o README só manda ver a política dele); não li ficheiros secretos.

## Round 88 — B3: horário, relatório e otimização vão para `outputs/` (v2.0.88)

- **Pedido do dono (`ok`, retomado no dia seguinte):** a R88 da D79. Antes de mexer confirmei que a pasta estava como a deixei (v2.0.87, 211 ficheiros).
- **`src/saidas.js` (novo):** `caminhoSaida(nome, base)` cria `outputs/` e devolve o caminho lá dentro.
- **`src/ics-cli.js`, `src/relatorio.js`, `src/otimizar.js`:** por omissão escrevem em `outputs/` (`outputs/horario.ics`, `outputs/relatorio-<id>.md`, `outputs/otimizacao-<n>.json`) e dizem o caminho. `--saida` explícito do `ics` continua a escrever onde o dono disser. Mais ficheiros do que o habitual (4 em `src`), mas cada mudança é pequena.
- **Testes (`test/saidas.test.js`, 4 novos; 2 testes de `test/ics-cli.test.js` acertados ao novo destino):** `caminhoSaida`, o relatório numa pasta temporária (sem nada novo na raiz), uma guarda que falha se o `otimizar` voltar a escrever na raiz, policy e `.gitignore`. Vistos a falhar primeiro; estraguei o relatório de propósito e o teste ficou vermelho.
- **Notado, não corrigido:** `resultado-*.json`, `pedidos-*.json` e `execucao-*.log` continuam na raiz com dados pessoais; o `limpar` não varre `outputs/`.
- **Docs:** `README.md`, `ROADMAP.md`, audit.
- **Verificação:** 455 testes passam; `tsc` limpo. Não corri o `otimizar` (precisa do site real), nem `npm run ics` sobre uma captura real; não li ficheiros secretos.

## Round 87 — B2: o estado segue o perfil; o bloqueio fica comum (v2.0.87)

- **Pedido do dono (`ok`):** a R87 da D79.
- **`src/config.js`:** `caminhoDoPerfil(sufixo)` devolve `./configs/<perfil>.<sufixo>` (ou `null` sem perfil), com a mesma validação do nome; `caminhoConfig` passa a usá-lo.
- **`src/estado.js`:** `caminhoEstadoPadrao()`: `ESTADO_PATH` manda; com perfil é `configs/<perfil>.estado.json`; senão `estado.json`. Uma UC com o mesmo nome nos dois semestres já não herda o estado do outro.
- **Correção ao audit:** o relatório sugeria também um bloqueio por perfil; ao escrever o teste vi que seria um erro. A conta é a mesma e a regra 5 pede uma sessão de cada vez, por isso o `agendador.lock` e o `auth.json` ficam comuns, e um teste guarda isso. `docs/AUDIT-RONDA-85.md` leva a correção.
- **Testes (`test/perfil-estado.test.js`, 5):** caminho sem e com perfil, `ESTADO_PATH` ganha, nome inválido, estado isolado entre perfis (pasta temporária) e o bloqueio comum. Vistos a falhar primeiro (4 de 5; o do bloqueio comum já passava e guarda o que não pode mudar). Estraguei de propósito o estado e o bloqueio e os testes ficaram vermelhos.
- **Docs:** `README.md`, `.env.example` (`ESTADO_PATH` e `AGENDADOR_LOCK_PATH`, comentados), `ROADMAP.md`, audit.
- **Verificação:** 451 testes passam; `tsc` limpo. Não corri comandos reais com um perfil nem o site real; não li ficheiros secretos.

## Round 86 — B1: o email já não falha em silêncio (v2.0.86)

- **Pedido do dono (`ok`):** aceitou a D79; esta é a R86.
- **`src/email.js`:** com o email ativo e sem `INFORESTUDANTE_EMAIL_API_KEY`, `enviarEmail` escreve uma linha no registo, uma só vez por execução, com o nome da variável (e continua a não enviar). Novo `reiniciarAvisos()`, só para os testes.
- **`src/preflight.js`:** com o email ativo e sem a chave, o resultado é FALHA mesmo sem `--email`, por isso o `preflight --login` do go/no-go de T-60 bloqueia. Email desligado: continua IGNORADO.
- **Testes (5 novos em `test/email.test.js` e `test/preflight-email.test.js`, 3 vistos a falhar primeiro; os outros 2 guardam o que não pode mudar):** aviso uma vez, sem aviso com o email desligado ou com a chave, FALHA sem `--email`. Voltei ao silêncio de propósito e o teste ficou vermelho.
- **Docs:** `docs/AUDIT-RONDA-85.md` (atualização do B1), `ROADMAP.md`.
- **Verificação:** 446 testes passam; `tsc` limpo. Não corri o `preflight` a sério, nem o site real, e nenhum email foi enviado; não li ficheiros secretos.

## Round 85 — audit de seguimento (só leitura) e D78 aceite (v2.0.85)

- **Pedido do dono (`ok`):** aceitou a D78 e o audit como tarefa seguinte. Nenhum código nem teste mudou.
- **`docs/AUDIT-RONDA-85.md` (novo):** cobre as rondas 72 a 84. 5 achados, nenhum alto: B1 (média) o email falha em silêncio sem a chave; B2 (média) perfis partilham `estado.json` e lock; B3 (média) `horario.ics`, `relatorio-*.md` e `otimizacao-*.json` na raiz podem entrar numa entrega; B4 (baixa) o README não diz que os alertas passam pelo ntfy e pelo Resend; B5 (baixa) documentação por acertar (runbook, scripts, variáveis).
- **Bem:** um só sítio grava (`clicarConfirmar`); `npm audit` 0 vulnerabilidades; nenhum segredo na árvore; o nome do perfil não deixa sair da pasta.
- **ROADMAP:** D78 aceite; D79 (ordem das correções R86 a R89) por confirmar.
- **Verificação:** não corri testes nem `tsc` (não há código novo); os números da ronda 84 mantêm-se (441 testes). Não verifiquei o histórico do git, nenhuma entrega real de email, nenhum perfil em uso, nem o site real; não li ficheiros secretos.

## Round 84 — C3.6: perfis de configuração por semestre e curso (v2.0.84)

- **Pedido do dono (`ok`):** a tarefa sugerida na ronda 83; escolheu perfis por ficheiro e a policy a protegê-los.
- **`src/config.js`:** `caminhoConfig()` devolve `./config.json` ou, com `INFORESTUDANTE_PERFIL=2s-lei`, `./configs/2s-lei.json`; o nome só pode ter letras, números, `-` e `_` (sem caminhos nem pontos). `lerConfig()` usa-o por omissão e, se o ficheiro faltar, diz qual.
- **Todos os leitores passam por ele:** `agendar`, `deriva`, `inscrever`, `otimizar`, `pontosControlo`, `preflight` e `vigia` chamam `lerConfig()`; `exportarPagina`, `testarFluxoSemelhante` e `verificar` liam `./config.json` à mão e ignorariam o perfil em silêncio, por isso usam `caminhoConfig()`. O `preflight` mostra o ficheiro em uso. São mais ficheiros do que o habitual (11 de `src`), mas cada mudança é de uma linha.
- **Desvio ao que o dono escolheu:** a policy do Chicla só aceita nomes exatos e pastas, não `config.*.json`; os perfis ficam em `configs/<perfil>.json` e `configs/` entra em `chicla.policy.json` e no `.gitignore`. Verificado: um ficheiro em `configs/` não entra no manifesto.
- **Testes (`test/perfil-config.test.js`, 6, vistos a falhar primeiro):** caminho sem e com perfil, nomes recusados, `lerConfig()` com um perfil numa pasta temporária, guarda que falha se um módulo voltar a ler `./config.json` à mão (estraguei o `verificar` de propósito e ficou vermelho), policy e `.gitignore`.
- **Notado, não corrigido:** `estado.json`, `auth.json` e o ficheiro de bloqueio são comuns a todos os perfis; dois semestres a alternar partilham o estado.
- **Verificação:** 441 testes passam; `tsc` limpo. Não corri comandos reais com um perfil, nem o site real; não li ficheiros secretos.

## Round 83 — C3.7: `preflight --email` envia um email de teste; C3.7 concluído (v2.0.83)

- **Pedido do dono (`ok`):** a tarefa sugerida na ronda 82.
- **`src/preflight.js`:** nova `testarCanaisAlerta` (testável, com `fetch` injetado), usada pelo `main`. `--ntfy` envia só o push e `--email` só o email, cada um com o seu resultado; sem a opção nada é enviado. Email ativo sem `INFORESTUDANTE_EMAIL_API_KEY` no `.env`: FALHA sem pedido, a dizer o nome da variável. A chave nunca é escrita.
- **`src/notificacoes.js`:** exporta `enviarNtfy`, para o `--ntfy` não mandar também email (o `enviarPush` envia por todos os canais).
- **Testes (`test/preflight-email.test.js`, 7, vistos a falhar primeiro):** só o canal pedido, sem flags, email desligado, chave em falta, erro HTTP sem a chave no registo, os dois juntos. Estraguei de propósito a verificação da chave e o teste ficou vermelho.
- **Docs:** `README.md`, `ROADMAP.md` (C3.7 concluído).
- **Verificação:** 435 testes passam; `tsc` limpo. Não corri o `preflight` a sério, nem o site real, e **nenhum email foi enviado a sério**; não li ficheiros secretos.

## Round 82 — D77 aceite: email via Resend, sem dependência nova (v2.0.82)

- **Pedido do dono (`ok`):** aceitou a D77. Só documentação: `ROADMAP.md` (D77 confirmada), estado e esta entrada. Nenhum código nem teste mudou.
- **Verificação:** 428 testes e `tsc` limpo da ronda 81; não corri nada de novo, nem o site real, nem enviei emails.

## Round 81 — C3.7, fatia 1: alerta por email além do ntfy (v2.0.81)

- **Pedido do dono (`ok`):** escolhido o C3.7 em vez do C3.6.
- **`src/email.js` (novo):** `enviarEmail` faz um POST à API do Resend com `fetch` (sem dependências novas), com timeout; a chave vem só de `INFORESTUDANTE_EMAIL_API_KEY` no `.env` e é tirada de qualquer mensagem de erro antes de ir para o registo.
- **`src/notificacoes.js`:** `enviarPush` passa a enviar por ntfy e email em paralelo e de forma independente; devolve true se algum entregou. Sem email configurado, o comportamento é o de antes. Só email (sem `ntfyTopic`) também funciona.
- **`src/config.js`, `config.example.json`, `.env.example`:** `notificacao.email = {ativo, para, de}` validado (emails válidos, sem «PREENCHER», recusa `apiKey` no config); exemplo desligado.
- **Testes (`test/email.test.js`, 15, vistos a falhar primeiro):** pedido certo, nenhum pedido sem chave ou destinatário, erros HTTP e de rede, timeout, canais independentes, validação da config. Estraguei de propósito a redação da chave e o teste ficou vermelho.
- **Verificação:** 428 testes passam; `tsc` limpo. Não corri `preflight`, ensaio, macOS nem o site real; **nenhum email foi enviado a sério** (o `fetch` é sempre injetado); não li ficheiros secretos.

## Round 80 — D76: o dashboard HTML (D6) passa para a CLI; C3.5 fechado (v2.0.80)

- **Pedido do dono:** perguntou se o dashboard HTML fazia sentido havendo uma CLI; concordei que não e ele disse `ok` à D76.
- **Só documentação:** `ROADMAP.md` (D6 superada pelo C3.8, C3.5 concluído com o relatório e o `.ics`, D76), estado e esta entrada. Nenhum código nem teste mudou.
- **Verificação:** 413 testes passam em Node 22; `tsc` limpo. Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 79 — C3.5, fatia 1: `npm run ics` exporta o horário inscrito para `.ics` (v2.0.79)

- **Pedido do dono (`ok` à D75):** primeira ronda da Fase 2; só a exportação `.ics`, sem dependências novas.
- **`src/calendario.js` (novo, puro):** `eventosInscritosDoFeed` (só `classeHorario2`, sem repetidos entre UCs, datas válidas e fim depois do início; UC, turma e sala; sem docentes) e `gerarIcs` (RFC 5545: CRLF, linhas dobradas aos 75 octetos sem partir UTF-8, escape de `\ ; ,` e quebras, `VTIMEZONE` de Lisboa com as regras da hora de verão, UID estável, ordenado por início; recusa um calendário vazio).
- **`src/ics-cli.js` (novo) e `package.json`:** `npm run ics -- [ficheiros ou pastas] [--saida x.ics]`; sem argumentos usa a captura mais recente de `capturas/`; só lê feeds já capturados (não abre o site, não lê `estado.json` nem `config.json`); recusa saídas que não acabem em `.ics`; um JSON inválido ou feeds sem aulas inscritas pára sem escrever nada. Saída 0/1/2.
- **`.gitignore`:** `*.ics` (o horário é pessoal).
- **`test/calendario.test.js` (12) e `test/ics-cli.test.js` (11), mais `ics-cli` em `test/scripts-sem-efeitos.test.js`:** vistos falhar antes (módulos inexistentes). Mutações: 8 no `calendario.js` e 6 no comando; três escapavam (aula com fim antes do início, um JSON mau ao lado de um bom, e a captura «mais recente») e ganharam teste.
- **Verificação independente:** `icalendar` (Python) lê as 50 aulas das fixtures, com UIDs únicos; a última aula (maio de 2027) sai com +01:00.
- **`README.md`, `ROADMAP.md`:** comando documentado; C3.5 fatia 1 e D75 registadas.
- **Verificação:** 413 testes passam em Node 22 (390 + 23); `tsc` limpo. **Não verificado:** abrir o `.ics` no Calendário do macOS, Google Calendar e Outlook, e uma captura real (só as fixtures anónimas). Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 78 — D74 registada: o `chicla.policy.json` não muda (v2.0.78)

- **Pedido do dono (`ok` à D74):** aceita a sugestão: não pôr `*.zip` no `chicla.policy.json`, por agora.
- **Só documentação:** `ROADMAP.md` (D74 fechada), estado e esta entrada. Nenhum código nem teste mudou.
- **Verificação:** 390 testes passam em Node 22; `tsc` limpo. Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 77 — A5 do audit: `*.zip` no `.gitignore` (v2.0.77)

- **Pedido do dono (`ok`):** a tarefa seguinte, o A5 (D71).
- **`.gitignore`:** `*.zip` substitui `diagnostico-*.zip` (que ela já cobre); um `git add .` deixa de levar `Arquivo.zip`, dumps e zips de fixtures.
- **`test/gitignore-zips.test.js` (novo, 2 testes):** a linha `*.zip` existe (visto falhar antes; apanha a remoção da linha) e nenhum zip está dentro do projeto.
- **Não mexi** no `chicla.policy.json` (regra do projeto): fica a D74 aberta.
- **Verificação:** 390 testes passam em Node 22 (388 + 2); `tsc` limpo. **Não verificado:** o comportamento do `git add .` num repositório real (não há `.git` aqui). Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 76 — A4 do audit: o `ensaio` diz «já inscrito» em vez de «FALHOU» (v2.0.76)

- **Pedido do dono (`ok` à D73):** a sugestão: só dizer «já inscrito»; não ensaiar a opção seguinte.
- **`src/ensaioEstado.js` (novo, puro):** `estadoDaTurmaAlvo` (ativa, já inscrito = desativada e marcada, bloqueada = desativada e não marcada, ausente) e `resultadoDaUc` (ok, já inscrito, falhou).
- **`src/testarFluxoSemelhante.js`:** se a turma alvo não está ativa, sai antes de tocar em qualquer checkbox; o resumo escreve «JÁ INSCRITO (…)» e uma linha «Ensaiadas: X de N; já inscritas: Y; falhas: Z». O ensaio continua sem clicar em «Gravar».
- **`test/ensaio-estado.test.js` (novo, 11 testes):** 10 vistos falhar antes (módulo inexistente) e o 11.º (guarda no código-fonte) visto falhar com a guarda removida; 6 mutações apanhadas (a 6.ª, a saída antecipada, só depois de acrescentar o teste sobre o código-fonte).
- **`ROADMAP.md`, `docs/AUDIT-RONDA-71.md`:** D73 feita; A4 atualizado.
- **Verificação:** 388 testes passam em Node 22 (377 + 11); `tsc` limpo. **Não verificado:** uma corrida real do `ensaio` no Mac (a parte do browser só tem o teste sobre o código-fonte). Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 75 — D72: ao desistir em T-60 o agendador avisa por push uma 2.ª vez (v2.0.75)

- **Pedido do dono (`ok` à D72):** um 2.º push quando o agendador desiste no prazo, para o NO-GO não ficar só no registo.
- **`src/esperaArranque.js`:** nova dependência `avisarDesistencia`, chamada uma vez quando desiste, com o que faltava; se o push lançar, desiste na mesma e fica no registo.
- **`src/agendar.js`:** liga-a: título «<modo> · InforEstudante: VERMELHO, não vai inscrever», corpo com o que faltava; o prefixo do modo passa a calcular-se uma vez, antes da espera.
- **Consequência:** se o agendador arrancar já depois do prazo e faltar algo, antes saía sem aviso; agora avisa uma vez.
- **`docs/AUTOMACAO-MACOS.md`:** diz que há um aviso uma segunda vez.
- **`test/espera-arranque.test.js`:** 6 testes novos. 5 vistos falhar antes; 6 mutações apanhadas, cada uma por pelo menos um teste.
- **`ROADMAP.md`:** D72 feita; D73 aberta (o que o `ensaio` faz com a turma já inscrita).
- **Verificação:** 377 testes passam em Node 22 (371 + 6); `tsc` limpo. **Não verificado:** o push real (ntfy) e uma desistência de ponta a ponta num Mac real. Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 74 — A3 do audit: os logs do launchd saem de `~/Documents`; instalação com um comando (v2.0.74)

- **Pedido do dono (`ok`, que aceita também a D72):** a tarefa seguinte, o A3 do audit.
- **Defeito:** com os logs do launchd dentro de `~/Documents`, o `launchctl bootstrap` falhava com «Input/output error» (5); com `/tmp` carregava (visto no Mac do dono). O modelo e o documento punham os logs na pasta do projeto.
- **`docs/pt.inforestudante.bot.agendar.plist`:** os logs passam para `/CAMINHO/DA/HOME/Library/Logs/inforestudante-bot/` (novo marcador).
- **`docs/AUTOMACAO-MACOS.md`:** diz o erro visto e o que foi testado (e o que não: `~/Desktop`, `~/Downloads`); cria a pasta dos logs; instala o plist com um `sed` que troca os três marcadores, com `grep -c CAMINHO` a dar 0 como prova; como parar e remover o agente; onde ver os logs.
- **`docs/AUDIT-RONDA-71.md`:** atualização do A3: o `WorkingDirectory` em `~/Documents` funciona sob o launchd (o agendador leu o `config.json` e obteve o lock no teste do dono); só os logs do launchd eram o problema.
- **`test/launchd-plist.test.js` (novo, 5 testes):** o plist e o documento têm de concordar (logs fora do projeto, três marcadores no comando `sed`, pasta criada antes do `bootstrap`, aviso do erro, caminhos dos logs). Vistos falhar antes; 4 mutações apanhadas; uma escapou ao 1.º teste e apertei-o. O comando do documento correu de facto no sandbox e o plist resultante é válido (`plistlib`).
- **`ROADMAP.md`:** D72 registada; fase 1 e D69 com a R74.
- **Verificação:** 371 testes passam em Node 22 (366 + 5); `tsc` limpo. **Não verificado:** `plutil -lint` (sem macOS aqui), a instalação com o comando novo no Mac do dono, uma execução completa sob o launchd com o A1 e o A2 corrigidos, e se o push do A2 chegou. Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 73 — A2 do audit: o agendador espera e repete à partida em vez de sair (v2.0.73)

- **Pedido do dono (`ok`):** a tarefa seguinte, o A2 do audit (D70).
- **Defeito:** um NO-GO à partida (relógio do servidor ou host) fazia `return` em `src/agendar.js`: o processo saía com código 0, sem push e antes do heartbeat (só arranca em T-60), e o launchd não o relança. Uma falha passageira (Mac a bateria, rede em baixo) matava o agendador, possivelmente semanas antes do dia D, sem avisar.
- **`src/esperaArranque.js` (novo):** `esperarCondicoesDeArranque` repete a verificação de minuto a minuto até T-60 (`alvo − 60 min`); avisa por push uma vez na 1.ª falha e desiste no prazo (se o prazo já tinha passado, desiste logo e sem push, como antes). O registo só diz algo quando o que falta muda, e diz quando as condições voltam. Tudo entra por parâmetro.
- **`src/agendar.js`:** usa-a antes do semáforo; o push leva o modo («SIMULAÇÃO»/«GRAVAÇÃO REAL»), o que falta e até quando espera; os NO-GO de quando se desiste são os mesmos.
- **`docs/AUTOMACAO-MACOS.md`:** o comportamento, e que ao desistir em T-60 não há 2.º push (D72, em aberto).
- **`test/espera-arranque.test.js` (novo, 10 testes):** relógio virtual, sem rede nem sono. Vistos falhar antes (o módulo não existia). 7 mutações apanhadas, cada uma por pelo menos um teste: push em cada falha, sem prazo, ignorar o host, registo em cada ronda, dormir para além do prazo, a Rede contada duas vezes, push que lança.
- **`ROADMAP.md`:** D70 e a fase 1 marcadas com a R73.
- **Verificação:** 366 testes passam em Node 22 (356 + 10); `tsc` limpo. **Não verificado:** uma espera de ponta a ponta num Mac real, o push real (ntfy), o comportamento debaixo do launchd. Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 72 — A1 do audit: o `hostGuard` verifica a asserção de sono, não o pai (v2.0.72)

- **Pedido do dono (`ok` às D69, D70 e D71):** corrigir o A1 do audit da ronda 71.
- **Defeito:** num Mac real o `caffeinate -i comando` não fica como pai do comando. O pai do `node` era `/bin/zsh`; o `caffeinate` era um processo irmão com `PreventUserIdleSystemSleep` «on behalf of» o `node` (`ps` e `pmset -g assertions` do dono). O `hostGuard` procurava um pai chamado `caffeinate`, por isso dava sempre NO-GO.
- **`src/hostGuard.js`:** nova `temAssercaoDeSono(saida, pids)` (exportada): lê a saída do `pmset -g assertions` por blocos e aceita a asserção do `caffeinate` de tipo `PreventUserIdleSystemSleep` ou `PreventSystemSleep` em nome do pid do próprio processo ou de um dos pais. O `inspecionarHost` junta esses pids (`pidProprio`, `pidPai` e a cadeia do `ps`) e já não olha para o nome do pai; falha fechado se o `pmset` falhar. A mensagem da verificação diz agora «asserção de sono do caffeinate ativa neste processo». Saiu o `require` do `path`, que só servia para o nome do pai.
- **`test/fixtures/macos/` (novo):** as três linhas reais que o dono viu (não é a saída completa; o README diz-o).
- **`test/host.test.js`:** os 2 testes antigos assumiam o `caffeinate` como pai e saíram; 8 testes novos (Mac real vale; outro pid, outro tipo, outro programa e sem asserção não valem; `pmset` a falhar falha fechado; pai com asserção vale; `ps` a falhar não tira o valor da asserção do próprio processo). Vistos falhar antes: 3 que esperam `true` e o do pai chamado `caffeinate` sem asserção; os 4 que esperam `false` passavam antes e protegem-se pela mutação: 5 mutações (qualquer pid, qualquer tipo, qualquer programa, sem pais, `pmset` a falhar dá `true`), cada uma apanhada por um teste.
- **`docs/AUTOMACAO-MACOS.md`:** a linha do processo pai corrigida e o comando para ver a asserção à mão.
- **`ROADMAP.md`:** D69 a D71 registadas; R72 (A1) feita.
- **Verificação:** 356 testes passam em Node 22 (350 − 2 + 8); `tsc` limpo. **Não verificado:** o formato do `pmset` noutras versões do macOS (a do dono não está registada); o comportamento debaixo do launchd. Não corri `ensaio`, macOS nem o site real; não li ficheiros secretos.

## Round 71 — audit final, só leitura: relatório e dois achados altos (v2.0.71)

- **Pedido do dono (`ok` às D65 a D68):** começar o audit depois de o dono ter corrido `check`, `ensaio`, `ensaio-caos` e a D46 no Mac; os resultados dele são a evidência.
- **`docs/AUDIT-RONDA-71.md` (novo):** 5 achados. **A1 (alto):** o `hostGuard` procura um pai chamado `caffeinate`; no Mac real o pai do `node` é a shell e o `caffeinate` é um processo irmão que segura a asserção em nome do `node` (`ps` e `pmset -g assertions` do dono), por isso dá sempre NO-GO; `test/host.test.js` simula o `ps`. **A2 (alto):** um NO-GO no arranque faz `return`, sai com código 0, sem push e antes do heartbeat (só arranca em T-60); o launchd não o relança. **A3 (médio):** o LaunchAgent não carrega com os logs em `~/Documents`. **A4 (médio):** o `ensaio` diz «FALHOU» com a turma já inscrita. **A5 (baixo):** zips sem regra no `.gitignore`.
- **O que está bem:** só `clicarConfirmar` grava e `DRY_RUN` simula por omissão; `npm audit` 0 vulnerabilidades; nenhum segredo na árvore.
- **`ROADMAP.md`:** D65 a D68 registadas; fase 1 marcada como feita; entrada do bot inteligente na fase 2 (verificar a asserção de sono ou segurar a sua; esperar e avisar em vez de sair).
- **Sem código e sem testes novos.** Verificação: 350 testes passam em Node 22 e `npm run check` passa tudo (unitários, mock end-to-end, tsc, consistência, manifesto); `npm audit` sem vulnerabilidades. Não corri `ensaio`, macOS nem nada no Mac nem no site real; não verifiquei o histórico do git; não li ficheiros secretos.

## Round 70 — o anonimizador recusa os campos do feed que não sabe ler; C0.6 concluído (v2.0.70)

- **Pedido do dono (`ok`, a tarefa de «Next up»: R70, `listaDocentesAula`).**
- **Os dados:** nos 1152 eventos dos 10 feeds de 2026-11-26, `listaDocentesAula`, `listaPessoas`, `siglasDocentes` e as outras listas vêm `[]`, e `numAluno`, `matrId` e `reservaId` vêm a `0`. Não há forma real para apurar, por isso não se escreveu um leitor.
- **`src/anonimizar.js`:** `camposDoFeedPorLer`; se `listaDocentesAula`, `listaPessoas`, `siglasDocentes`, `numAluno` ou `matrId` vier preenchido em qualquer evento, `anonimizarPasta` recusa, não escreve nada e diz o ficheiro, o campo e quantos eventos, sem o valor (D11, falhar fechado). Os feeds reais atuais passam.
- **`test/anonimizar-campos-feed.test.js` (novo, 5 testes):** os 3 que recusam vistos falhar antes; 2 controlos (feed como está; valores vazios de cada tipo). Mutação em cada um de três campos apanhada.
- **Verificação:** 350 testes passam em Node 22 (345 + 5); `npm run check` passa tudo (350 unitários, 36 do mock end-to-end, tsc, consistência, manifesto). Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 69 — as fixtures de 2026-11-26 e a nota (6) fechada (v2.0.69)

- **Pedido do dono (`ok` a D62, D63 e D64):** o dono fez a captura real e o `anonimizar`, e enviou as fixtures; G-3 e G-6 fechadas por ele.
- **`test/fixtures/real/`:** as fixtures de 2026-11-26 substituem as de 24-11 (21 ficheiros mudam). Os 343 testes passavam sem mudar nenhum valor esperado. README atualizado.
- **Nota (6):** na lista real a coluna «Turmas» não tem nenhum `<sup>`; os `<sup>*</sup>` estão nos nomes das UCs do 2.º semestre e não impedem o nome de casar.
- **`test/contrato-fixtures.test.js` (2 novos):** os `<sup>` da lista só existem nos nomes das UCs 06 a 10 e nunca na coluna «Turmas»; controlo com um `<sup>1)</sup>` posto à mão. Mutação A apanhada pelo controlo; mutação B (nome seguido de `*` deixa de casar) apanhada pelo teste existente da coluna «Turmas».
- **`src/nucleo.js`:** só o comentário de `regexTextoIsolado`.
- **Verificação:** 345 testes passam em Node 22 (343 + 2); `npm run check` passa tudo (345 unitários, 36 do mock end-to-end, tsc, consistência, manifesto).
- **Não corri:** `ensaio`, macOS; nada no site real; não li ficheiros secretos. A leitura das fixtures por nome ficou com o dono.

## Round 68 — guarda de 5xx depois de uma recusa por falta de vaga (v2.0.68)

- **Pedido do dono (`acrescenta a guarda`):** a nota 7 da ronda 67.
- **`src/inscrever.js`:** depois de uma recusa do servidor por falta de vaga, o bot volta à lista e reentra na UC para tentar a opção seguinte. Se a lista respondia 503 a UC «não aparecia» e o bot fazia `desistir: true`, abandonando a UC por um erro passageiro (e pedindo ao dono para confirmar à mão). Agora `exigirServidorDisponivel` (lista em 5xx) e `reentrarNaUC` (página da UC em 5xx) fazem a ronda falhar logo, com `servico_indisponivel`, e o ciclo tenta outra vez na ronda seguinte.
- **`mock/servidor.js`:** cenário novo `503-apos-recusa` (com `vaga-esgotada`; `MOCK_LISTA_503_N` e `MOCK_UC_503_N`, 0 por omissão).
- **`test/perfis.test.js` (3 novos, contra o mock):** 503 na lista a seguir à recusa (visto falhar antes: `desistir: true`), um só 503 na lista (controlo: recupera e tenta a opção seguinte), 503 na página da UC ao reabri-la. Mutação em cada guarda apanhada.
- **Verificação:** 343 testes passam em Node 22 (340 + 3); `npm run check` passa tudo (343 unitários, 36 do mock end-to-end, tsc, consistência, manifesto); `npm run ensaio-caos` passou no sandbox. Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 67 — D61: falhar logo com um 5xx ao reentrar na UC (v2.0.67)

- **Decisão do dono (`ok`, D61).**
- **`src/inscrever.js`:** o ajudante `reentrarNaUC` reentra na página da UC e, se o servidor respondeu 5xx, falha logo («servidor indisponível (HTTP 5xx) ao reentrar na UC «…»», `servico_indisponivel`). Usa-se nas quatro reconciliações: primeira leitura (lista lida e lista ilegível), UC em parcial e UC «incerta». Antes o bot seguia para as turmas na página de erro («Turma TP1 não encontrada na página…», «todas as opções esgotaram») e gastava a ronda; agora o ciclo tenta outra vez na seguinte.
- **`test/reentrada-5xx.test.js` (novo, 7 testes, vistos falhar antes):** um por reconciliação, um com 200 (tudo como antes) e um a mostrar que a ronda seguinte segue. Mutação em cada um dos quatro sítios apanhada.
- **Notado, não corrigido:** a reentrada depois de uma recusa por falta de vaga também não verifica a página (não grava nada; ver o estado).
- **Verificação:** 340 testes passam em Node 22 (333 + 7); `npm run check` passa tudo (340 unitários, 33 do mock end-to-end, tsc, consistência, manifesto); `npm run ensaio-caos` passou no sandbox. Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 66 — D60: falhar logo com um 5xx; `ensaio-caos` com 90 s (v2.0.66)

- **Decisão do dono (`ok`, D60):** correu `npm run ensaio-caos` no Mac (falhou igual ao sandbox) e disse `continua`.
- **`src/estadoHttp.js` (novo) e `src/login.js`:** o estado HTTP por página passou de `nucleo.js` para um módulo partilhado (sem import circular). `irParaListaDeInscricoes` falha logo («servidor indisponível (HTTP 5xx) …», `servico_indisponivel`) antes de «Inscrições em Turmas» e antes de «Selecionar», em vez de esperar os 20 s do timeout por um link que não existe na página de erro.
- **`src/ensaioCaos.js`:** o orçamento passou de 30 s para 90 s (`timeoutEsperaMinutos: 1.5`, `TIMEOUT_ESPERA_MS: 90000`); com 30% de 503 uma UC precisa de 3 a 4 rondas em média e 30 s davam para cerca de 5. Esta mudança sozinha já fazia o ensaio passar; a correção do bot é uma melhoria à parte.
- **`test/servidor-indisponivel.test.js` (novo, 4 testes, vistos falhar antes):** 503 na página inicial, 503 depois do 1.º clique, servidor saudável, o 503 não fica colado depois de uma navegação nova. 2 mutações apanhadas.
- **Achado, não corrigido (D61):** depois da reentrada na UC (primeira leitura e reconciliação em parcial) a página não é verificada; com um 503 o bot tenta as opções na página de erro e gasta a ronda.
- **Verificação:** 333 testes passam em Node 22 (329 + 4); `npm run check` passa tudo (333 unitários, 33 do mock end-to-end, tsc, consistência, manifesto); `npm run ensaio-caos` passou duas vezes seguidas no sandbox. Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 65 — D59 e o `ensaioCaos` pendurado (v2.0.65)

- **Decisão do dono (`ok`, D59):** numa UC em parcial, uma lista ilegível não se lê como «nada inscrito».
- **`src/inscrever.js`:** `executarInscricaoPorPerfis` devolve `pendente` (com as `jaInscritas` herdadas) quando a lista de uma UC em parcial não se lê, sem marcar nem gravar; tenta outra vez na ronda seguinte. Antes seguia com `''`, e a verificação «as inscritas continuam marcadas» não protegia nada. A mensagem «nada legível» passou a «sem turmas» quando a lista foi lida e está vazia.
- **`src/ensaioCaos.js`:** o `close` do mock ouve-se desde o arranque (`mockFechou`); antes, um mock que morria cedo deixava o `finally` à espera de um evento que já tinha passado. `main` aceita `{ servidorMock }` para o teste.
- **Testes (novos, vistos falhar antes):** 3 em `test/parcial-leitura.test.js` (não marca nem simula mesmo com vaga; o estado em parcial não se perde; a ronda seguinte segue) e `test/ensaio-caos.test.js` (2: mock que morre ao arrancar, com e sem erro escrito). Mutação apanhada no `ensaioCaos`.
- **Achado, não corrigido (D60):** `npm run ensaio-caos` falha neste sandbox também na ronda 63; um 503 faz um clique esperar 20 s e o ensaio tem 30 s. Ver o estado.
- **Verificação:** 329 testes passam em Node 22 (324 + 5); `npm run check` passa tudo (329 unitários, 33 do mock end-to-end, tsc, consistência, manifesto). Não corri `ensaio`, macOS; nada no site real; não li ficheiros secretos.

## Round 64 — nota 3: a UC em parcial lê a lista uma vez por execução (v2.0.64)

- **Decisão do dono (`ok`, D56 a D58; «avança com a tua parte»):** o plano em fases (fechar o núcleo, audit final, bot inteligente, CLI, distribuição) fica no ROADMAP; esta ronda faz a R64.
- **`src/inscrever.js`:** na rota `perfis`, uma UC em parcial relia a lista de inscrições a cada ronda (duas navegações por UC e por ronda). Agora lê-se uma vez por UC e por execução, só em memória (`ciclo.leiturasParcial`, como a primeira leitura da ronda 25). A leitura guardada deixa de valer quando se vai gravar; uma leitura falhada nunca fica guardada. O tipo `Ciclo` ganhou o campo.
- **`test/parcial-leitura.test.js` (novo, 4 testes, vistos falhar antes):** uma só leitura em cinco rondas; uma leitura por UC; releitura depois de uma tentativa de gravação; leitura ilegível não fica guardada. 1 mutação apanhada (tirar a invalidação).
- **Achado, não corrigido (D59):** numa UC em parcial, uma lista ilegível é tratada como «nada inscrito» e o bot segue; ver o estado.
- **Verificação:** 324 testes passam em Node 22 (320 + 4); `npm run check` passa tudo (324 unitários, 33 do mock end-to-end, tsc, consistência, manifesto). Não corri `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos.

## Round 63 — C4.1 fatia 4: guia para outro aluno (v2.0.63)

- **Decisão do dono (`avança`, D53):** o README para outro aluno. C4.1 fechada.
- **`docs/OUTRO-ALUNO.md` (novo):** instalar, configurar (`.env`, `npm run configurar`, `config.json` à mão), testar sem risco (preflight, verificar, mock; simula por omissão), o que nunca partilhar (`.env`, `auth.json`, `config.json`, `estado.json`, `capturas/`, `debug/`, logs), o dia (remete para o runbook; nunca manda gravar a sério) e o que fazer se algo correr mal. Diz com franqueza que foi testado com um só aluno. Ligado no topo do README.
- **`test/outro-aluno.test.js` (novo, 6 testes, vistos falhar antes):** secções obrigatórias, todo o `npm run X` é um script real, ligações existem, nenhum `DRY_RUN=false` e remete para o runbook, a secção de segredos nomeia os cinco, README liga ao guia. 5 mutações apanhadas à primeira.
- **Verificação:** 320 testes passam em Node 22 (314 + 6); `tsc` limpo. O texto é do Claude, a partir do README e do runbook: **não o ensaiei com um aluno que comece do zero** nem corri `npm run check`, `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos.

## Round 62 — C4.1 fatia 3: pós-mortem automático (v2.0.62)

- **Decisão do dono (`avança`, D52):** pós-mortem automático, só leitura.
- **`src/posmortem.js` (novo):** `posMortem({ resultados, pedidos })` é pura; classifica cada UC (confirmada, simulada, incerta, parcial, falhada, pendente), conta pedidos com erro ou HTTP >= 400 e lista ações por ordem de urgência (incerta, falhada, parcial, pendente). «Incerta» manda verificar à mão e não regravar; simulação nunca conta como inscrição; sem resultados diz que não sabe, não que correu bem. **`src/relatorio.js`:** `montarRelatorio({ posmortem })` e a opção `--posmortem` (`npm run relatorio -- --posmortem`). README e runbook atualizados.
- **`test/posmortem.test.js` (novo, 10 testes, vistos falhar antes):** 5 mutações pedidas; 4 apanhadas à primeira (simulada como confirmada, urgência trocada, incerta como falhada, pós-mortem sempre ligado); a do limite HTTP 400 sobreviveu e fechou-se com um teste novo (404 conta, 399 não).
- **Verificação:** 314 testes passam em Node 22 (304 + 10); `tsc` limpo. Não corri `npm run relatorio` com uma execução real, nem `npm run check`, `ensaio`, `ensaio-caos`, macOS; nada no site real; não li ficheiros secretos.

