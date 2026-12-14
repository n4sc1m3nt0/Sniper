<!-- CHANGELOG_FINGERPRINT: seq=468 file=SNIPER_PROJECT_STATUS-468.md app_sha256_12=3accbe121e00 changelog_sha256_12=333358b6fc8d (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-289-300.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-301-315.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-316-327.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-328-339.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-340-351.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-352-365.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-366-366.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-367-380.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-381-393.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-394-425.md`

## Round 468 — beta F2: ordem das UCs por escassez, como opção (decisão 4) (v2.0.468)

- **Para quê (decisão 4, P14 em `docs/DESIGN-iA.md`):** poder tentar primeiro as UCs com mais risco de esgotar, sem tirar ao aluno a ordem da lista, que pode ser a sua prioridade.
- **Feito:** `src/ordemDasUCs.js` (`ordenarUCs`, `sinalDeEscassez`, `linhaDaOrdem`). Com `"ordemDasUCs": "escassez"` no `config.json` o bot tenta primeiro as UCs com menos `vagasVistas` (um inteiro opcional em cada UC) e, sem esse número, as que têm menos turmas aceites (numa UC com perfis, o tipo com menos); empates mantêm a ordem da lista. Por omissão (ou com `"lista"`, ou com um valor desconhecido) nada muda. A ordem das turmas dentro de cada UC nunca muda. O `inscrever.js` ordena antes do round-robin e escreve no registo «Ordem por escassez (ordemDasUCs): …». O `validarConfig` aceita só `lista` e `escassez`, e `vagasVistas` só como inteiro ≥ 0. README, `config.example.json` (`"ordemDasUCs": "lista"`) e P14 atualizados.
- **Não feito, de propósito:** o iA não escreve `vagasVistas`. Tentei: partia 10 testes que fixam a config da proposta, e antes da abertura a página quase nunca mostra as vagas (estado «sem-coluna»), por isso o número raramente existiria. Capacidade e histórico local (P18) ficam por fazer.
- **Testes:** `test/beta-f2-ordem-por-escassez.test.js` (7; vistos a falhar sem o módulo). Um deles corre o mock e o bot a sério, em simulação, e verifica que a primeira UC visitada é a de menos vagas (a primeira pronta depende de quando o mock abre, no meio da volta, e não serve de prova). 12 de 12 mutantes vermelhos (dois sobreviviam e ganharam casos). `correrUmaVez` (F1) aceita `maisConfig` e `porUC`. O módulo entrou no `tsc` estrito.
- **Corrido:** `npm run check` (1391). **Não corrido:** `npm --prefix cli test` e a cobertura da `cli/` (a `cli/` e o `package.json` não mudaram), o CI, o site real.

## Round 467 — beta F1: `npm run medir-abertura`, só contra o mock (decisão 5); limiar de `ecra-dia-d.js` (decisão 28) (v2.0.467)

- **Decisão 28 (aceite pelo dono com `ok`):** o limiar de ramos cobertos de `cli/src/ecra-dia-d.js` desce de 28 para 24 (o ficheiro só tem 26 ramos desde a R466). Com isso a cobertura da `cli/` volta a verde.
- **Para quê (decisão 5):** ter o ganho da fase B em números, e uma forma de o repetir em cada versão.
- **Feito:** `npm run medir-abertura [--vezes N]` (`src/medir-abertura.js`, `src/medir-abertura-cli.js`). Arranca o mock numa porta livre de 127.0.0.1 e o `inscrever.js` a sério numa pasta temporária com uma configuração própria (as três UCs do mock com TP1), e mede, pelo registo do bot, quando cada UC foi detetada e quando ficou pronta a gravar (a checkbox marcada e o «[DRY RUN] Não cliquei»), em ms depois da abertura; com várias corridas dá a mediana. Escreve o resumo no ecrã e em `outputs/medir-abertura-<dia>.txt`.
- **Garantias:** o filho corre com um ambiente mínimo (não herda o teu `DRY_RUN`, as credenciais nem o ntfy) com `DRY_RUN=true`, `HEADLESS=true`, o mock em 127.0.0.1 e credenciais falsas; o estado e os locks ficam na pasta temporária, que não tem `.env` e é apagada no fim; nada novo aparece na raiz do projeto.
- **Medido (depois), 3 corridas, mediana:** a 1.ª UC pronta a gravar a +665 ms da abertura, as três a +1814 ms. O «antes» é a medição à mão da R440 (0,25 a 1,5 s até a 1.ª ser detetada, com 2 s perdidos numa pausa fixa). Ficou em `docs/MEDIR-ABERTURA.md`, com o aviso de que o mock não é o site.
- **Testes:** `test/beta-f1-medir-abertura.test.js` (7; vistos a falhar sem o módulo), um deles corre o mock e o bot a sério. 12 de 12 mutantes vermelhos (dois sobreviviam e ganharam casos). O script entrou nos `EXCLUIDOS` da paleta (D104) e os dois ficheiros no `tsc` estrito.
- **Corrido:** `npm run check` (1384), `npm --prefix cli test` (1464), `node scripts/cobertura.js --cli` (54 no limiar), `npm run medir-abertura` (3 corridas, mock). **Não corrido:** o CI, o site real (a medição é só do mock, de propósito).

## Round 466 — corrige a R464: fora do macOS o dia D é o `inscrever-agora`, não o `agendar` (v2.0.466)

- **O erro da R464:** o guia «Como vai correr no dia D» mandava correr `npm run agendar` fora do macOS. Mas o agendador só corre no macOS: `src/hostGuard.js` só tem o adaptador `darwin` e nos outros sistemas dá «NO-GO: host sem condições seguras» e não inscreve (`docs/PLANO-VARIOS-SISTEMAS.md`, S4 e S5 por fazer). Um aluno em Linux ou Windows que seguisse o guia ficava sem inscrição. Também dizia se «o agendador está a correr», o que fora do macOS diria sempre «não». Encontrado ao preparar a fase F (o teste C5.4h1 diz «no Linux recusa sempre»).
- **Corrigido:** o guia manda arrancar a inscrição à mão com `npm run inscrever-agora` (entra e espera pela abertura até `timeoutEsperaMinutos`, 20 por omissão), numa janela de 15 a 5 minutos antes da abertura do próximo alvo (com o dia; a janela pode passar a meia-noite), e diz que sem o agendador não há os pontos de controlo de antes da hora e que convém um ensaio uns dias antes. A linha «o agendador está a correr» saiu (o `inscrever-agora` não escreve o estado que a CLI lê).
- **Também corrigido (vinha de antes):** o fim do iA, com a gravação real armada e sem a automação, dizia «corre npm run agendar bem antes da hora H». Esse caso só acontece sem a automação oferecida (fora do macOS, ou sem alvo válido), e agora aponta para o guia: «Configurações › Automação diz como arrancar a inscrição no dia D».
- **Testes:** `cli/test/beta-e4-dia-d-fora-do-mac.test.js` reescrito para o comando, a janela, a meia-noite e o guia sem verificação (5 vistos a falhar antes do código); um teste da A6d (`a6d-resultado-de-armar-e-textos`) passou a pedir o guia em vez do `agendar`. 17 de 17 mutantes vermelhos.
- **Correção da R465:** o texto novo da entrada Turmas em `cli/src/mapa-ecras.js` escrevia «iA» sem a peça (regra U13b3) e partia um teste da `cli/`; foi mudado depois de a suite ter corrido e a R465 fechou sem o ver. Reescrito sem a palavra (o mesmo em `docs/DESIGN-CLI.md`).
- **Cobertura da `cli/` VERMELHA num ficheiro:** `cli/src/ecra-dia-d.js` tem agora 26 ramos (saíram os da verificação) e o limiar escrito na R464 pede 28 cobertos; cobre 24. Baixar um limiar é mudar uma regra e pede o `ok` do dono: não o baixei (decisão 28).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1464), `node scripts/cobertura.js --cli` (**vermelho só em `ecra-dia-d.js`, 24 < 28**). **Não corrido:** o CI, Linux e Windows a sério (o `inscrever-agora` fora do macOS não foi corrido aqui contra o site), o site real.

## Round 465 — beta E5: um só caminho para as turmas, o iA (decisão 23, U7) (v2.0.465)

- **Para quê:** havia dois caminhos para as turmas. Configurações › Turmas abria a escolha da proposta do `configurar` antigo (que propõe `PREENCHER` para o aluno completar e, sem proposta, mandava correr o `configurar`), e o iA (`i`) propõe as turmas já escolhidas. Para um aluno novo eram dois botões para a mesma coisa, com resultados diferentes.
- **Feito:** com o iA, a linha Turmas das Configurações diz «propor com o iA» (o iA na peça laranja) e o Enter abre o iA (o aviso com o «sim»; abrir não lança nada). O painel diz «Enter abre o iA: lê as tuas UCs e propõe as turmas.» e «À mão (avançado): npm run configurar, fora desta CLI.» Sem o iA, perto da hora H, ou vindo do próprio iA (o controlo manual da A7, onde abrir o iA outra vez andaria em círculo), fica como antes. O README marca o `npm run configurar` como avançado.
- **Mapa de ecrãs:** a entrada Turmas de `cli/src/mapa-ecras.js` e de `docs/DESIGN-CLI.md` diz quando a linha abre o iA.
- **Testes:** `cli/test/beta-e5-turmas-pelo-ia.test.js` (6; os 4 primeiros vistos a falhar antes do código). Mudado de propósito: a segunda metade de um teste da C5.5g-2c (`c55g2c-trilho-do-ia`), que esperava «ESTADO › TURMAS» pelas Configurações e agora espera o iA. 10 de 10 mutantes vermelhos (com os testes da A7 e da C5.5g-2c).
- **A fase E está feita** (decisões 24, 22 e 23).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1464), `node scripts/cobertura.js --cli` (54 ficheiros no limiar). **Não corrido:** o CI, terminais reais, o site real.

## Round 464 — beta E4: «Como vai correr no dia D» fora do macOS (decisão 22, U6) (v2.0.464)

- **Para quê:** fora do macOS as Configurações diziam «Automação · indisponível» e «Não há agente neste sistema» (jargão), e só no fim do iA aparecia «corre npm run agendar bem antes da hora H». O aluno não sabia que tem de deixar um terminal aberto com o computador acordado, nem quando começar.
- **Feito:** um ecrã novo, «Como vai correr no dia D» (`cli/src/ecra-dia-d.js`), que abre com Enter na linha Automação das Configurações quando não há o agente do macOS (a linha diz «como vai correr no dia D»). Diz o comando (`npm run agendar` num terminal na pasta do Sniper), até quando o correr (uma hora antes da abertura do próximo alvo que ainda não passou, com o dia; à meia-noite e meia é na véspera; sem alvos, «pelo menos uma hora antes»; com todos passados, que já passou), a corrente e a suspensão (com o sítio certo em Windows), que não se fecha o terminal, e se o agendador já está a correr (o `botACorrer` da E1). Só leitura: não instala, não lança nem escreve nada. Esc volta às Configurações e `q` sai. No macOS fica a Automação de sempre; no `--demo`, «indisponível».
- **Entrada:** fora do macOS a App recebe só os alvos (dia e hora, D173) para o guia, e não a automação.
- **Mapa de ecrãs:** o «Dia D» entrou em `cli/src/mapa-ecras.js`, no quadro de `docs/DESIGN-CLI.md` e no teste dos títulos da janela (D196).
- **Testes:** `cli/test/beta-e4-dia-d-fora-do-mac.test.js` (11; vistos a falhar sem o módulo). 15 de 15 mutantes vermelhos (um sobrevivia, a ordem dos alvos, e ganhou o caso). O limiar de cobertura do ficheiro novo entrou em `cobertura.limiares.json`; só esse (o `--escrever` subiria 54 de uma vez, e não é desta ronda).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1458), `node scripts/cobertura.js --cli` (54 ficheiros no limiar). **Não corrido:** o CI, Linux e Windows a sério (o guia foi visto só em testes), o site real. A automação para Linux e Windows (`docs/PLANO-VARIOS-SISTEMAS.md`) continua para depois do site.

## Round 463 — beta E3: a 80×24 sem frases cortadas e com o «c» quando cabe (decisão 24, U11) (v2.0.463)

- **Para quê:** a 80×24, a medida mais comum, a ajuda cortava duas frases a meio («quando o bot verifica o que precis…», «nunca conta…») e o rodapé do estado nunca mostrava «c configurações» (R181, D188: não cabia ao lado de «q sair (o bot continua)»).
- **Feito:** as duas frases da ajuda cabem nas 78 colunas («T-60, T-10 e T-2: os minutos antes da hora H em que o bot verifica tudo.» e «· sem dados, por verificar (nunca conta como certo)»). O rodapé do estado põe a `c` sempre que cabe: sem lugar saem primeiro o `↑↓` e depois a `c` (a ajuda diz as duas), e a saída nunca se corta. Desde a E1 o «q» só diz «(o bot continua)» com o bot a correr, por isso um aluno novo, sem bot, vê «c configurações» a 80 colunas.
- **Testes:** `cli/test/beta-e3-80x24.test.js` (4; vistos a falhar antes do código): a ajuda a 80×24 sem nenhum «…», o rodapé com e sem bot, e nenhuma combinação de largura, compacto, bot e alvos passa da largura nem perde o «q». 6 de 6 mutantes vermelhos.
- **Visto e não mexido:** a lista de teclas da ajuda ainda diz «q sair (o bot continua)» mesmo sem bot; fica para a próxima ronda da fase E.
- **Corrido:** `npm run check`, `npm --prefix cli test` (1447), `node scripts/cobertura.js --cli` (53 ficheiros no limiar). **Não corrido:** o CI, terminais reais (Terminal.app, iTerm, Windows), o site real.

## Round 462 — beta E2: as boas-vindas dizem o que é preciso e o ensaio sem jargão nem sem turmas (decisão 24, U12 e U13) (v2.0.462)

- **Para quê:** as boas-vindas diziam «Escolhes as turmas, por ordem de preferência», mas quem as propõe é o Sniper, e não diziam o essencial do dia D (U12). O aviso do ensaio falava de ficheiros (`auth.json`, `teste-fluxo-….log`, «lê o config.json (que esta CLI não lê)») e o ensaio abria-se sem turmas nenhumas, onde falharia (U13).
- **Feito (U12):** «Como funciona» diz «1. O Sniper lê as tuas UCs e propõe as turmas; tu confirmas com «sim».»; «O que vais precisar» junta o computador ligado e acordado à hora de abertura e a app ntfy no telemóvel (opcional). As páginas de texto continuam sem o nome do iA (D313), e cabem a 80×24.
- **Feito (U13):** o aviso do ensaio diz «com a tua conta» (sem o `.env`) e «Ensaia as tuas turmas e guarda nesta pasta um registo e capturas de ecrã»; sem turmas (o «há UCs?» da E1 é falso) o ensaio fica bloqueado com o caminho: Esc e i (com o iA) ou Esc e t (sem ele). Com turmas, ou sem saber, o bloqueio é o de antes.
- **Correção da E1:** o «há turmas?» só se lia no arranque, por isso depois de o iA escrever as turmas o painel continuava a pedir o i. A App recebe agora também o leitor (`lerTemTurmas`) e relê-o a cada mudança de ecrã e no `e`.
- **Testes:** `cli/test/beta-e2-boas-vindas-e-ensaio.test.js` (12; 8 vistos a falhar antes do código, e um que passava sem medir nada, porque o Esc no estado fecha a app, foi corrigido para passar pelo ensaio e voltar); mais um na E1 (a entrada passa o leitor). 13 de 13 mutantes vermelhos. Mudados: o teste C5.5j-3b (o ensaio já não tem nenhuma frase com os nomes dos ficheiros; antes tinha a a3) e o `navegacao-ctrl-c` (injeta `lerTemTurmas`, para o ensaio não depender da configuração da máquina onde corre).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1443), `node scripts/cobertura.js --cli` (53 ficheiros no limiar). **Não corrido:** o CI, macOS/Windows, o site real.

## Round 461 — beta E1: o próximo passo depois das boas-vindas e o «q» honesto (decisão 24, U4 e U10) (v2.0.461)

- **Para quê:** um aluno novo que fecha as boas-vindas fica no ecrã principal sem saber o que fazer (U4), e o rodapé dizia «q sair (o bot continua)» mesmo sem bot nenhum a correr (U10).
- **Feito (U4):** a CLI vê, só pela existência de UCs na configuração (`lerTemUCs` em `cli/src/automacao.js`: ausente conta como «sem turmas», ilegível como «não sei» e não se diz nada), se o aluno ainda não tem turmas. Nesse caso a ajuda do ecrã principal diz «Próximo passo: carrega em i para ler as tuas UCs e propor as turmas.» (`proximaAjuda`, com `semTurmas`; nunca em demonstração), e o resumo ao sair aponta o mesmo caminho em vez de um passo genérico (`proximaAcao` em `cli/src/resumo-ao-sair.js`).
- **Feito (U10):** o estado real ganha `botACorrer` (fase ativa e não parado; sem dados é falso) e o rodapé diz só «q sair» quando não há bot; com bot (ou sem a informação, por segurança) mantém «q sair (o bot continua)».
- **Correção da R460:** a R460 disse «Não corrido: a `cli/` (não mudou)», mas o script novo `compatibilidade` no `package.json` partia o teste da paleta (D104: todo o script tem de estar classificado). Ficou nos `EXCLUIDOS` de `cli/src/paleta.js` (lê a conta real, como `autopiloto` e `ler-plataforma`). Daqui em diante, mudar o `package.json` corre também a suite da `cli/`.
- **Testes:** `cli/test/beta-e1-proximo-passo.test.js` (8; vistos a falhar antes do código). 15 de 15 mutantes vermelhos. A frase não diz «iA» por extenso porque o teste U13b3 pede a peça laranja para isso; o painel já se chama iA.
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1430), `node scripts/cobertura.js --cli` (53 ficheiros no limiar). **Não corrido:** o CI, macOS/Windows, o site real.

## Round 460 — beta D8: relatório de compatibilidade anonimizado (decisão 16) (v2.0.460)

- **Para quê:** aprender formas novas do site com os alunos da beta sem quebrar a regra 3 (dados reais só entram anonimizados).
- **Feito:** `npm run compatibilidade` (`src/compatibilidade-cli.js`) lê a conta como o iA (só leitura; recusa se o agendador estiver ativo; nunca escreve a proposta nem a configuração) e escreve `outputs/compatibilidade-<dia>.txt`. O relatório (`src/compatibilidade.js`) diz, por UC numerada («UC 1», pela ordem da lista): se a página se leu, quantas turmas, a forma dos códigos (`TPN`, `T/TPN`: maiúsculas até 4 seguidas, números como `N`, minúsculas como `a`, o resto como `?`, no máximo 24 caracteres), os estados, quantas têm id e horário; depois as formas que o Sniper não conhece, os avisos do leitor, o estado da proposta e as UCs de fora com o motivo. Não leva nomes, códigos de UC, docentes, ids nem horários.
- **Falha fechado:** antes de escrever, um guarda procura no texto todos os nomes e códigos de UC, docentes e ids do retrato, números com 5 ou mais dígitos e emails; se achar algum, não escreve nada e diz só o tipo do problema.
- **Documentação:** o README ganha a D8 e também a D7, que tinha ficado de fora na R459 (a sobreposição inevitável e o `--aceitar-sobreposicoes`); `docs/OUTRO-ALUNO.md` diz quando correr o relatório e a quem o enviar.
- **Testes:** `test/beta-d8-compatibilidade.test.js` (6; vistos a falhar sem o módulo): contra as fixtures reais (regra 3), uma propriedade sobre 150 universos sintéticos (conta todas as turmas, nenhum valor do universo no texto) e o guarda. Um e2e contra o mock em `test/beta-d5-ia-contra-o-mock.test.js` (o comando só escreve em `outputs/`). 18 de 18 mutantes vermelhos.
- **Corrido:** `npm run check`. **Não corrido:** a `cli/` (não mudou), o CI, o site real (o relatório de um aluno real é do dono).

## Round 459 — beta D7: propor com sobreposição inevitável, com um «sim» próprio (decisão 14) (v2.0.459)

- **Antes:** quando nenhuma combinação de turmas evitava sobreposições (comum com UCs de dois anos), o iA recusava a proposta e não havia caminho; nos 150 universos sintéticos, 7 ficavam assim.
- **Feito:** `propostaDeTurmas` ganha `aceitarSobreposicoes`. A sobreposição é **inevitável** quando a procura foi completa (o otimizador põe as sobreposições antes de tudo, por isso são o mínimo possível) e é só entre turmas da proposta: uma sobreposição com uma hora indisponível, com o `.ics` ou com uma turma já inscrita nunca se aceita. Sem o «sim» próprio nada muda: recusa e não escreve, mas a proposta traz `inevitavel` e o texto diz «Não há nenhuma combinação sem sobreposições: procurei todas.», que se pode aceitar com um «sim» só para isso, e que aulas sobrepostas podem ir contra as regras da faculdade. Com o «sim» (`npm run autopiloto -- --aceitar-sobreposicoes`), a proposta escreve-se e lista cada «Sobreposição aceite», com «confirma com a tua faculdade que é permitido».
- **CLI:** quando o núcleo diz que é inevitável, o ecrã da proposta pede «Escreve sim e carrega em Enter para aceitar estas sobreposições», com o rodapé «Enter aceita (só com sim) · Esc volta sem escrever». Com «sim» propõe outra vez (as mesmas UCs e preferências, mais `--aceitar-sobreposicoes`) e segue para o «sim» da configuração, que continua à parte. Outra resposta não faz nada. As frases cabem em 80 colunas (a primeira versão cortava o aviso a 110).
- **Testes:** `test/beta-d7-sobreposicao-inevitavel.test.js` (8, um deles de propriedade: nos universos sem horário possível, a proposta aceite tem o mínimo de sobreposições de uma força bruta independente), `cli/test/beta-d7-sobreposicao-inevitavel.test.js` (6) e um e2e no mock com `MOCK_UNIVERSO=68` (`test/beta-d5-ia-contra-o-mock.test.js`). Vistos a falhar antes, menos os que protegem o que não muda. `cli/test/autopiloto.test.js` conta o campo novo do resumo. 17 de 17 mutantes vermelhos.
- **Corrido:** `npm run check`, `npm --prefix cli test` e a cobertura da CLI. **Não corrido:** o CI, o site real.

## Round 458 — beta D6: o formato de turma «T/TP» (decisão 17) (v2.0.458)

- **Decisão 17 (só o que o universo mostrar):** o formato novo é o «T/TP» da fixture real 08-estatistica (T/TP1 a T/TP4). O universo sintético (`mock/universo.js`) passa a mostrá-lo: metade das UCs que sorteiam T e TP juntam-nos num só tipo «T/TP», sozinho ou com PL e OT, e nunca ao lado de T ou TP, como no site real.
- **O que o universo apanhou:** uma UC com T/TP e outro tipo ficava de fora do iA («tipo-sem-perfil»); os perfis do `config.json` recusavam o tipo «T/TP»; o `configurar` avisava que não cabia. E um defeito do dia D, fora do iA: a lista de inscrições lia «T/TP1» como «TP1» (`[A-Z]+\d+`), por isso numa UC só de T/TP com a turma já gravada o bot via «TP1» fora das opções e desistia da UC (`inscrever.js`, reconciliação antes da primeira gravação), e `codigoDoPerfilNaLista` dava «TP1» ao perfil TP.
- **Feito:** `src/turmaNaLista.js` guarda o formato num sítio só: `TIPO_DE_TURMA` (letras maiúsculas, às vezes juntas por «/») e `codigosNoTexto` (códigos inteiros). Usam-nos `proposta.js`, `config.js` (perfis), `configurar.js` (aviso) e `inscrever.js` (lista). A regra D26 (uma turma fora das opções na lista trava a gravação) fica igual. Fora do âmbito (o universo não o mostra): uma UC com T/TP e TP ao mesmo tempo; `regexTextoIsolado` aceitaria «TP1» dentro de «T/TP1».
- **Testes:** `test/beta-d6-formatos-de-turma.test.js` (8; 7 vistos a falhar antes, o 8.º protege a regra D26), com a fixture real 08 lida pelo leitor da página (regra 3). Três testes antigos fixavam o comportamento de antes e passam a usar um formato ainda desconhecido («T-P1») para o caso recusado (`proposta.test.js`, `configurar.test.js`, `aplicar-proposta.test.js`); o e2e do mock com `MOCK_UNIVERSO=12` aceita as linhas «T/TP». 13 de 13 mutantes vermelhos.
- **Corrido:** `npm run check` (1361 testes da raiz, e2e do mock, `tsc`, chicla). **Não corrido:** a `cli/` (não mudou), o CI, o site real.

## Round 457 — decisão 27: turmas «Sem vagas» na proposta do iA (v2.0.457)

- **O dono aceitou a decisão 27 com `ok`.** Antes, as vagas nunca decidiam: nos 150 universos sintéticos a proposta escolheu 209 turmas «Sem vagas», 106 delas com uma alternativa com vagas.
- **Feito:** em `src/proposta.js`, uma turma que a página marca «Sem vagas» (estado `sem-vagas`, só existe com a coluna «Inscrever», ou seja, com as inscrições abertas) leva um custo de 1 000 000 e o motivo «sem vagas: as outras sobrepõem-se». As sobreposições continuam a contar primeiro, por isso a turma só fica se nenhuma outra couber; entre duas «Sem vagas», as preferências voltam a decidir. Antes da abertura (`sem-coluna`) nada muda. O `src/otimizador.js` ganha `custoExtra` e `motivoExtra` por opção (nos dois caminhos: o da proposta e o oráculo). O comentário do topo da proposta deixa de dizer que as vagas nunca decidem.
- **Teste:** `test/beta-d27-sem-vagas.test.js` (5): 3 vistos a falhar antes; os outros 2 protegem o que não muda (entre duas sem vagas decidem as preferências; antes da abertura nada muda). A propriedade sobre os 150 universos: uma escolha «Sem vagas» nunca tem uma alternativa com vagas que caiba (agora há 44 dessas escolhas, todas forçadas). 5 de 5 mutantes vermelhos (um sobreviveu na primeira passagem, penalizar também antes da abertura; matou-se exigindo que o motivo não diga «sem vagas»).
- **Corrido:** `npm run check` (1353 testes da raiz, e2e do mock, `tsc`, chicla). **Não corrido:** a `cli/` (não mudou), o CI, o site real.

## Round 456 — beta, fase D5 (2.ª parte, decisão 15): o universo sintético e os testes de propriedades (v2.0.456)

- **Feito:** `mock/universo.js` gera, a partir de uma seed (determinístico), um universo de cursos: de 3 a 7 UCs, cada uma com 1 a 3 tipos de turma (T, TP, PL, OT), 1 a 6 turmas por tipo com códigos às vezes salteados, horários semanais de 1 a 3 horas de segunda a sexta, e ~15% de turmas sem vagas. Dá as UCs no formato do mock (`MOCK_UNIVERSO=<seed>` serve-as em `mock/servidor.js`) e a lista, as páginas e o feed na forma do site real, em memória.
- **Testes de propriedades** (`test/beta-d5-universo-sintetico.test.js`, 5, sobre 150 seeds): o universo é determinístico e variado; o leitor do iA (`montarRetrato`) lê tudo, sem avisos, com ids e aulas em todas as turmas; quando existe um horário sem sobreposições (verificado por força bruta, independente do otimizador; 140 de 150), a proposta acha um, com uma turma por UC e tipo, que existe, sem sobreposições; quando não existe (10 de 150), a proposta recusa e diz quais, sem config. Mais um teste em `test/beta-d5-ia-contra-o-mock.test.js`: o mock com `MOCK_UNIVERSO=12` (4 UCs, 10 tipos) e o autopiloto de ponta a ponta. As propriedades passaram à primeira (o código testado já existia), por isso foram provadas com mutantes: 7 de 8 vermelhos; o que sobreviveu muda a procura exaustiva de `otimizar()`, que é só o oráculo dos testes da P2b e a proposta não usa (o mesmo mutante no caminho que ela usa deu vermelho).
- **Achado (decisão 27, aberta):** nos 140 universos com proposta, a proposta escolheu 209 turmas que a página marca «Sem vagas», e em 106 havia uma alternativa com vagas. É o que a regra escrita diz (`src/proposta.js`: as vagas só se mostram, nunca decidem), mas na hora H uma turma «Sem vagas» falha. Não mudei nada; vai para o dono.
- **Corrido:** `npm run check` (1348 testes da raiz, e2e do mock, `tsc`, chicla; o `tsc` pediu um cast no `MOCK_UNIVERSO` do mock). **Não corrido:** `npm --prefix cli test` (a `cli/` não mudou), o CI, o site real.

## Round 455 — beta, fase D5 (1.ª parte, U14): o iA de ponta a ponta contra o mock (v2.0.455)

- **U14:** o mock gerado não tinha a forma que o leitor do iA espera; contra ele a proposta saía sempre vazia («a página da UC não abriu» em todas as UCs, que se via desde a D3). Faltavam o cabeçalho `td.subtitle` «Nome - código», a coluna «Vagas», a caixa «Ver Horário» com `name="visibilidade"` e o id da turma, e no feed o id da turma e o código da UC na descrição (era «0100» mais o tamanho do slug).
- **Feito (`mock/servidor.js`):** cada turma tem um id numérico, como no site real: é o valor da caixa do horário, da caixa «Inscrever» da mesma linha e o `id` dos eventos do feed; o «Gravar» recebe ids e o mock guarda os códigos (o resto do mock, `MOCK_INSCRITAS` incluído, continua em códigos). O cabeçalho «Nome - código» e a coluna «Vagas» (0 nas turmas sem vagas) estão como no HTML real. As aulas do feed deixam de ter datas fixas (23/11/2026 a 31/01/2027, que um dia passavam) e vão de 3 semanas antes desta segunda-feira a 12 depois.
- **Feito (D3):** «sem-pagina» diz agora «não consegui ler a página da UC» (a página pode ter aberto e não se ter lido), e o conselho acompanha.
- **Teste:** `test/beta-d5-ia-contra-o-mock.test.js` (1), visto a falhar antes: numa pasta temporária, com DRY_RUN=true, corre o `src/autopiloto-cli.js` contra o mock como a CLI o corre (`--listar`, `--ucs … --preferencias …`, `--aplicar --hora-h …`) e confere 5 UCs, 6 escolhas com horário (Tecnologias tem PL e TP), nenhuma turma sem vagas, o diff, a hora H e as preferências no config escrito. 8 de 8 mutantes vermelhos (sem o cabeçalho, sem a caixa do horário, sem «Vagas», feed sem o id ou sem o código, feed com as datas fixas antigas, «Gravar» sem traduzir ids, caixa com o código). O e2e do bot contra o mock (`perfis`, `capturar`, `mock-replay`), a vigia diária e o `configurar` contra o mock continuam verdes com as caixas por id.
- **Fica para a R456:** o universo sintético de cursos (decisão 15) e os testes de propriedades.
- **Corrido:** `npm run check` (1342 testes da raiz, e2e do mock, `tsc`, chicla). **Não corrido:** `npm --prefix cli test` (a `cli/` não mudou), o CI, macOS/Windows, o site real.

## Round 454 — beta, fase D4: a hora H na CLI quando a lista não a traz (v2.0.454)

- **Decisão 21 (U5):** a lista do 2.º semestre vem sem datas; o iA não propunha hora H e o aluno tinha de editar o config à mão.
- **Feito (núcleo):** `src/horaHManual.js` lê «AAAA-MM-DD HH:MM» (falha fechado: formato errado, dia que não existe, hora impossível ou momento já passado são recusados com a razão). `src/autopiloto-cli.js` aceita `--aplicar --hora-h "…"` (com espaço ou `=`) e valida antes de escrever; `aplicarPropostaEscrita` (`src/autopiloto.js`) põe-na no par global só quando a proposta não traz hora nenhuma (nem global nem por UC): quando a lista a traz, a lista ganha e diz «a hora H que escreveste não conta». O resultado diz «Hora H escrita: …». Uma proposta igual ao config com uma hora H nova escreve-se (só a hora muda).
- **Feito (CLI):** na proposta, sem «Hora H:» da lista, o iA diz «A lista ainda não diz quando abrem as inscrições.» e pede a hora H num campo (`cli/src/ecra-autopiloto.js`, a mesma regra do núcleo via `createRequire`); uma resposta má mostra a razão e fica no campo; Enter vazio deixa a hora como está. Depois vem o «sim» de sempre, que lança `--aplicar --hora-h …`; com o diff igual e uma hora nova, o «sim» aparece com «só a hora H». A hora H que o núcleo confirmou passa à proposta, e é essa que o pedido de armar mostra. `resumoDoAplicar` (`cli/src/autopiloto.js`) lê a linha «Hora H escrita». As Configurações dizem que o modo e a hora H mudam no iA, só quando o iA existe; sem ele, «à mão» como antes.
- **Testes:** `test/beta-d4-hora-h-na-cli.test.js` (7) e `cli/test/beta-d4-hora-h-na-cli.test.js` (9). Vistos a falhar antes do código: os da raiz (módulo em falta) e 5 dos 8 primeiros da CLI; os outros 3 da CLI protegem o que já existia (Enter vazio, hora da lista, Esc e `q`), e o 9.º (Configurações) foi visto vermelho com o mutante. 22 de 22 mutantes vermelhos. Os testes da CLI cujas propostas não trazem «Hora H:» passam a carregar um Enter vazio depois da proposta; o `resumoDoAplicar` ganha `horaH: null` nas expectativas; a contagem das frases «detalhes técnicos (d no Estado)» passa de 5 a 6 (a nota tem as duas versões). README: a hora H no iA.
- **Corrido:** `npm run check` (1341 testes da raiz, e2e, `tsc` e `tsc` estrito com `src/horaHManual.js`, chicla) e `npm --prefix cli test` (1416 de 1416); `node scripts/cobertura.js --cli` cumpre os limiares. **Não corrido:** o CI, macOS/Windows, o site real, uma corrida `--aplicar` à mão (o teste usa uma pasta temporária, nunca o config real).

## Round 453 — beta, fase D3: a proposta vazia diz porquê; as UCs vêm marcadas (v2.0.453)

- **Decisão 24, U3:** uma proposta vazia dizia só «Nenhuma UC com turmas e horário para propor». O motivo de cada UC existia (`proposta.excluidas`) mas `linhasDaProposta` devolvia antes de o mostrar. **Feito:** em `src/autopiloto.js` cada UC de fora diz porquê, em português (`MOTIVOS_DE_FORA`: a página não abriu; ainda não tem turmas; as turmas ainda não têm horário publicado; códigos num formato que o Sniper não conhece), e o fim diz «O que fazer:», um conselho por motivo, sem repetir. Um motivo novo aparece como «motivo desconhecido (código)», nunca some. Se só ficaram de fora UCs não pedidas (códigos de `--ucs` que a lista não tem), diz isso. Numa proposta com turmas, a linha «UC(s) de fora» usa as mesmas frases e deixa de listar as UCs que o aluno não marcou (eram ruído: o teste `test/autopiloto.test.js` que a esperava passa a esperar que não apareça).
- **Decisão 24, U9:** «Escolher UCs» começava com 0 marcadas; a lista é a do próprio aluno. **Feito:** `cli/src/ecra-autopiloto.js` marca todas ao chegar a lista; Espaço desmarca uma, `a` desmarca e volta a marcar todas. O README diz-o.
- **Testes:** `test/beta-d3-proposta-vazia-diz-porque.test.js` (5) e `cli/test/beta-d3-ucs-marcadas.test.js` (2), vistos a falhar antes do código. 9 de 9 mutantes vermelhos. Os testes da CLI que marcavam a única UC com Espaço passam a carregar só Enter; os de `ecra-autopiloto.test.js` e o do D2 que queriam só a primeira UC desmarcam todas com `a` e marcam a primeira.
- **Correção à R452:** o CHANGELOG da R452 diz 9 testes em `test/beta-d2-preferencias-no-ia.test.js`; são 8 (as duas asserções novas entraram num teste que já existia).
- **Corrido:** `npm run check` e `npm --prefix cli test` (1407 de 1407). **Não corrido:** o CI, macOS/Windows, o site real, o autopiloto contra o mock (o mock não tem horários; é a D5).

## Round 452 — beta, fase D2: as preferências no iA (v2.0.452)

- **Decisão 20 (U2):** o iA propunha sem perguntar nada ao aluno; as preferências só existiam no config, escrito à mão. Um aluno novo nunca as via.
- **Feito (CLI):** um passo novo, «AS TUAS PREFERÊNCIAS», entre a escolha das UCs e a proposta (`cli/src/preferencias-do-ia.js`, puro, e a fase `preferencias` em `cli/src/ecra-autopiloto.js`). Quatro perguntas com valores por omissão: dias sem aulas (nenhum), aulas de manhã/à tarde/tanto faz (tanto faz), almoço livre (sim) e evitar buracos de mais de 1h30 (sim). ↑↓ pergunta, ←→ muda, Espaço marca, Enter propõe, Esc volta às UCs (com as marcas e as respostas), `q` sai. O Enter lança o autopiloto com `--preferencias livres=…;periodo=…;almoco=…;buracos=…`.
- **Feito (núcleo):** `src/preferenciasSimples.js` lê esse texto (falha fechado: chave desconhecida, repetida ou em falta, dia, período ou sim/não mal escritos são recusados com a razão) e traduz para `preferenciasHorario` (manhã 08:00–13:00, tarde 13:00–20:00, almoço 12:00–14:30 com 60 min, buraco máximo 90 min). As respostas substituem esses quatro campos; o resto das preferências do config fica. `src/autopiloto-cli.js` aceita `--preferencias` (com espaço ou `=`); `src/autopiloto.js` põe as preferências na proposta escrita só quando o passo as deu, e o diff mostra «DIFF ~ Preferências: de -> para»; `src/aplicarProposta.js` compara-as e guarda-as com o mesmo «sim».
- **Testes:** `test/beta-d2-preferencias-no-ia.test.js` (9) e `cli/test/beta-d2-preferencias-no-ia.test.js` (6). Os testes 6 e 7 da raiz foram vistos a falhar antes do código; os outros da raiz e os da CLI foram escritos com o módulo, por isso foram verificados com mutantes: 30 de 30 vermelhos (2 sobreviventes na primeira passagem, a chave repetida e a chave em falta, mataram-se com asserções mais precisas). Oito testes da CLI que iam das UCs diretamente à proposta passam a carregar mais um Enter (o passo novo); o de `ecra-autopiloto.test.js` que via o lançamento passa a ver o passo e o argumento `--preferencias`. O texto do passo diz «configuração» e o rodapé «Esc volta» (os testes das frases privadas e das palavras do Esc). Limiar de cobertura novo para `cli/src/preferencias-do-ia.js` (linhas 100, ramos 97,5).
- **Corrido:** `npm run check` verde (1329 testes da raiz, e2e do mock, `tsc` e `tsc` estrito com `src/preferenciasSimples.js`, chicla); `npm --prefix cli test` 1405 de 1405; `node scripts/cobertura.js --cli` cumpre os limiares. **Não corrido:** o CI, macOS/Windows, o site real.

## Round 451 — beta, fase D1: sem viés da ordem da página no iA (v2.0.451)

- **Decisão 13:** a proposta do iA usava o peso `ordemOpcoes` (1 ponto por posição) como se a ordem da página fosse uma preferência do aluno. A 7.ª turma pagava 6 pontos, mais do que uma aula fora da janela preferida (5): o TP1 ganhava ao TP7 sem razão, e o motivo dizia «1.ª opção».
- **Feito:** em `propostaDeTurmas` (`src/proposta.js`) o peso da ordem é sempre 0 (mesmo que as preferências tragam outro); no `src/otimizador.js` o motivo «n.ª opção» só aparece quando esse peso conta. Uma escolha (ou alternativa) sem nenhuma preferência que pese diz «nenhuma preferência pesou nesta escolha», em vez de ficar sem motivo. No config do aluno (`npm run otimizar`), a ordem é dele e continua a pesar como antes.
- **Fica igual:** os empates continuam a decidir-se pela ordem da página (é precisa uma regra fixa); agora só decide quando nada mais distingue as turmas.
- **Teste:** `test/beta-d1-sem-vies-da-ordem.test.js` (5), visto a falhar antes (3 de 4; o 4.º mostra o viés com números: no otimizador do config o TP1 custa 5 e o TP7 6). 5 de 5 mutantes vermelhos. `npm --prefix cli test` não corrido (a `cli/` não mudou; os seus testes usam textos fixos da proposta).

## Round 450 — beta, fase C4: o plano manual nos pushes (v2.0.450)

- **Decisão 11:** quando o bot pode falhar, ou já falhou, o push tem de dizer o que fazer à mão, sem abrir o computador.
- **Feito:** o plano manual (cada UC com as turmas por ordem, `planoManual` da B2) vai agora em: o push de **T-2**, mesmo verde (o último antes da hora: «se o bot falhar à hora H, faz à mão, por esta ordem»); **qualquer ponto vermelho** (T-60, T-10, T-2: «faz à mão à hora H»); o **«VERMELHO, não vai inscrever»** do arranque; o **«confirma à mão — UC»** (o motivo e o plano só dessa UC); e um push novo, **«o bot parou — faz à mão já»**, quando o agendador desiste depois das tentativas do `inscrever` (antes só ficava no registo). O «site pode ter mudado» já o levava (B2). Os pontos verdes antes de T-2 ficam como estavam.
- `verificarComPush` (`src/pontosControlo.js`) recebe `ucs`; o agendador passa as UCs do ciclo (`ucsDoCiclo`). Sem UCs, o texto é o de antes.
- **Teste:** `test/beta-c4-plano-manual.test.js` (5), visto a falhar antes (4 de 5; o 5.º guarda o texto antigo). 7 de 7 mutantes vermelhos (o «plano de todas as UCs» só depois de o teste passar a ter duas UCs, uma ainda pendente).

## Round 449 — beta, fase C3: a vigia diária do site desde D-14 (v2.0.449)

- **Decisão 10:** uma mudança do site que o bot não entende só se descobria nos pontos de controlo (T-60) ou à hora H; a ideia é saber com dias de folga.
- **Feito:** `src/vigiaDiaria.js` (novo). `verificarContratoDaUC` verifica, numa página de UC, o que o bot precisa: cada turma do config aparece uma só vez pelo caminho principal (senão: não encontrada, ambígua, ou só pela coluna «Turma»); com as inscrições abertas, a linha tem uma só caixa «inscrever» (senão: só pela coluna, caixas a mais, sem caixa nem «Sem vagas») com o id da caixa do horário. `esperarComVigiaDiaria` corre a leitura uma vez por dia de D-14 até 2 h antes de T-65 (a 1.ª logo que possível) e avisa por push só os problemas novos; uma leitura que falha (login, rede) não apaga o que se sabia. `vigiarComBrowser` faz o login, a lista e as páginas das UCs do ciclo, uma de cada vez, só de leitura. O push não leva o nome da UC (D256), só a posição no config, a turma e o motivo; o nome fica no registo.
- **No agendador:** depois do arranque e antes dos pontos de controlo, em cada ciclo; no mesmo processo e na mesma sessão da conta (regra 5). `VIGIA_DIARIA=false` desliga-a (README: a variável e uma nota no dia D, incluindo que cada leitura faz login e uma sessão noutro dispositivo cai).
- **Teste:** `test/beta-c3-vigia-diaria.test.js` (13: o contrato com as páginas reais 01, 06 e 09 e com mudanças; o push sem o nome; o ciclo diário com relógio falso: D-14, 24 h, margem, só o novo, leitura que falha; o agendador chama-a no sítio certo) e `test/beta-c3-vigia-mock.test.js` (1: de ponta a ponta contra o mock). Vistos a falhar antes (módulo em falta); 10 de 10 mutantes vermelhos.
- **Correção de um teste da R445:** `test/beta-b3-ritmo-na-abertura.test.js` tinha um limite de tempo absoluto que falhou uma vez com a máquina carregada (3 voltas em vez de no máximo 2); passou a relativo (na janela, pelo menos mais 3 voltas do que sem H), e continua vermelho sem a pausa de 200 ms. Foi no commit da R448, sem nota no CHANGELOG dessa ronda.
- `tsconfig.estrito.json` passa a incluir `src/vigiaDiaria.js`.

## Round 448 — beta, fase C2: um segundo caminho para cada peça (v2.0.448)

- **Decisão 9:** «cada peça por mais de um caminho, só age se concordarem; reforça só o que a 8 mostrar que parte». O ensaio da R447 mostrou duas peças que partem com mudanças pequenas: o código da turma fora da 1.ª coluna e a caixa com outro nome.
- **Feito:** `src/segundoCaminho.js` (novo): a linha da turma pela coluna cujo cabeçalho é «Turma» e a caixa pela coluna «Inscrever»; e `idsDaLinha`, que compara o `value` da caixa com o da caixa do horário da mesma linha (no HTML real, o mesmo id de turma): «concordam», «discordam» ou «sem-termo». Em `selecionarTurma` (`src/inscrever.js`), o segundo caminho só se usa quando o principal não acha nada, e o que vem por ele só se marca se os ids **concordarem**; sem termo de comparação, para. Com a caixa achada pela coluna, a verificação «só uma marcada» conta as marcadas nessa coluna da tabela. Quando o segundo caminho é usado, o registo diz «[site mudou?]».
- **No ensaio:** «a caixa muda de nome» e «o código sai da 1.ª coluna» passam de «para» a **inscreve**; mais 5 mudanças (sem caixa do horário, nada com que confirmar → para; caixa com outro nome e de outra turma → para; outra turma já marcada na coluna → para; as duas mudanças juntas → inscreve). 26 mudanças, 130 casos.
- **Teste:** o ensaio com as novas expectativas, visto a falhar (3) antes do código; `test/beta-c2-segundo-caminho.test.js` (4: o acordo dos ids, sem termo não é acordo, erro não é acordo, duplos sem browser). 7 de 7 mutantes vermelhos (o 6.º só depois do teste unitário, escrito por ter sobrevivido).
- `tsconfig.estrito.json` passa a incluir `src/segundoCaminho.js`.

## Round 447 — beta, fase C1: o ensaio de mudanças do site (v2.0.447)

- **Decisão 8:** saber o que o bot faz quando o site muda um pouco, com as páginas reais e não só com o mock.
- **Feito:** `test/beta-c1-ensaio-de-mudancas.test.js` abre as cinco páginas reais com a coluna «Inscrever» (`test/fixtures/real/01` a `05`), põe todas as turmas com vagas, aplica 21 mudanças (20 + o controlo) e corre a escolha da turma do bot (`selecionarTurma`) em cada uma: 105 casos. Cada mudança tem o resultado esperado escrito: **inscreve** em 8 (linhas por outra ordem, colunas trocadas, cabeçalho renomeado, código em minúsculas, dentro de `<span>` ou com espaços inquebráveis, radio em vez de checkbox, mais uma tabela de layout) e **para** em 13 (caixa com outro nome, código fora da 1.ª coluna, nota em texto, código noutro formato, linha ou tabela repetida, caixa desativada, sem vagas, caixa noutra linha, outra turma já marcada, duas caixas «inscrever» na linha, caixa de outra turma na linha, página sem tabela). Marcar outra turma (ou outra caixa) falha sempre o teste. Sem rede, sem o JavaScript da página, com as notificações trocadas por um dublê.
- **O ensaio encontrou dois erros, corrigidos em `src/inscrever.js`:** (1) com duas caixas «inscrever» na mesma linha, o bot marcava a primeira (no ensaio, a do horário); agora para. (2) Com a caixa de outra turma na linha certa, o bot marcava-a e dizia que estava certo; agora compara o `value` da caixa com o da caixa do horário da mesma linha (no HTML real são o mesmo id de turma) e para se discordarem. Sem caixa do horário não há com que comparar, e fica como antes.
- `selecionarTurma` passa a ser exportada (para o ensaio).
- **Teste:** o ensaio, visto a falhar (2 mudanças, nas 5 páginas) antes da correção; 6 de 6 mutantes vermelhos (as duas correções, a comparação, a verificação das marcadas, a caixa desativada e a linha ambígua). Demora cerca de 17 s.
- **Notado:** o mock gera a caixa do horário sem `name="visibilidade"` nem valor, ao contrário do site real; a comparação de ids não corre no mock (fica para a D, com o universo sintético).

## Round 446 — beta, fase B4: o relógio ao milissegundo (v2.0.446)

- **Decisão 3:** o desvio do relógio vinha de um só pedido HEAD, e o cabeçalho `Date` só tem resolução de 1 s: o desvio ficava errado entre 0 e 1 s (por baixo, em média 0,5 s).
- **Feito:** `sincronizarRelogioServidor` (`src/relogio.js`) faz várias amostras HEAD seguidas (20 ms entre elas, até 1,5 s) e para quando o cabeçalho muda de segundo. Cada amostra limita o desvio a [Date − fim, Date + 1000 − início]; o desvio é o meio da interseção e `incertezaMs` é metade da largura. Uma amostra seguinte que falha não estraga as anteriores; uma incoerente (Date que salta, outro servidor) é ignorada. O agendador e o `preflight` escrevem «offset X ms ± Y ms». Com uma só amostra, o desvio passa a ser o meio do intervalo (antes era o extremo de baixo).
- **Medido contra um servidor HTTP local com desvio de 4321 ms:** erro de 0 a 20 ms, incerteza 7 a 27 ms, cerca de 1 s por sincronização (antes: erro até 1 s).
- **Teste:** `test/beta-b4-relogio-ao-milissegundo.test.js` (7: fases do segundo de 0 a 999 ms com erro ≤ 40 ms, desvio negativo, para depois do tique, sem tique no orçamento, amostra que falha, amostra incoerente, o agendador mostra a incerteza); `time-sync-warmup` passa a esperar o meio do intervalo (1450 ms ± 550). Vistos a falhar antes; 6 de 6 mutantes vermelhos.

## Round 445 — beta, fase B3: o ritmo na abertura (v2.0.445)

- **Decisão 2:** a pausa de 1,5 s entre voltas aplicava-se sempre, também na abertura e depois de uma volta que tinha encontrado inscrições abertas; e as rondas só começavam à hora H estimada.
- **Feito:** `pausaDaRonda` em `src/pausaEntreRondas.js`: sem pausa depois de uma volta que encontrou inscrições abertas; 200 ms na janela de H-3 s a H+60 s (na hora do servidor); 1,5 s fora dela. `cicloDeInscricao.js` recebe `alvoMs` e `offsetMs` e usa-a; `inscrever.js` acaba o aquecimento 3 s antes de H (as rondas começam aí, para cobrir o erro do relógio) e passa a hora H ao ciclo.
- **Medido no mock (simulação, 4 UCs, 5 corridas, mesma medição da R440):** da abertura à 1.ª UC detetada, **0,16 a 0,25 s** (antes 0,25 a 1,5 s); à 4.ª UC pronta para «Gravar», **1,7 a 1,9 s** (antes 1,8 a 3,4 s). A espera de 2 s a meio já não aparece.
- **Teste:** `test/beta-b3-ritmo-na-abertura.test.js` (6: os valores, sem pausa depois de abertas, a janela e os limites, sem H, e no ciclo: mais voltas na janela e sem pausa depois de abertas); `c54h3b-inscrever-ramos` passa a exigir o aquecimento até H-3 s e a hora H no ciclo. Vistos a falhar antes; 7 de 7 mutantes vermelhos.

## Round 444 — beta, fase B2: o alerta rápido do dia D quando o site não deixa avançar (v2.0.444)

- **Decisão 7:** uma mudança do site no dia D (página que o bot não reconhece, UC que não aparece na lista, turma ou «Gravar» que não encontra, erro em cada tentativa) só se avisava no fim do tempo limite (20 min por omissão).
- **Feito:** `src/alertaDoSite.js` (novo, puro): cada UC deixa em cada ronda uma observação (`progresso`, `neutro` ou `site`); passados 30 s do início das rondas, sem progresso nenhum e com todas as pendentes presas por `site`, há um só alerta. `planoManual(ucs)` escreve as turmas de cada UC por ordem (opções e perfis). `cicloDeInscricao.js` observa cada UC (as páginas que o bot entende e onde espera, como «inscrições fechadas», sessão expirada, 503 e outra aba, são `neutro`) e, no fim da ronda, envia o push «Bot: o site pode ter mudado — faz à mão já» com o plano manual; o bot continua a tentar.
- **Teste:** `test/beta-b2-alerta-do-site.test.js` (8): o vigia (limite, uma só vez, progresso, estados neutros, UC por observar), o plano manual, e o ciclo com página desconhecida, «fechadas» (sem alerta), UC que sai da lista e erro em cada tentativa. Visto a falhar antes; 6 de 6 mutantes vermelhos (dois testes passavam pela razão errada até os dublês do `nucleo` serem instalados antes de carregar o ciclo; corrigido).

## Round 443 — beta, fase B1: o aquecimento passa a 5 minutos por omissão, como o README dizia (v2.0.443)

- **Decisão 1:** `agendar.js` fazia `Number(config.warmupMinutos || 0)`. Um config sem `warmupMinutos` (o que o iA escreve de raiz) desligava o aquecimento e o browser só abria e fazia o login **depois** da hora H, com o servidor mais carregado. O README dizia «por omissão, 5 min».
- **Feito:** `minutosDeAquecimento(config)` e `AQUECIMENTO_POR_OMISSAO_MIN = 5` em `src/agendar.js`; sem a chave, 5 min; um valor escrito conta (o `validarConfig` já recusava 0 e negativos).
- **Teste:** `test/beta-b1-aquecimento.test.js` (3): o valor por omissão, o valor escrito e o README preso ao código. Visto a falhar antes; 2 de 2 mutantes vermelhos.
- Nota da R442: a secção do guia para outro aluno chama-se «Configurar, com o iA» (e não «Preparar»), porque o teste antigo do guia exige a secção «Configurar»; o commit de correção foi o `20fbf7f`.

## Round 442 — beta, fase A2: o guia para outro aluno passa pela CLI e pelo iA (v2.0.442)

- **Decisão 18 (U8):** `docs/OUTRO-ALUNO.md` pedia o Node 18, ensinava a configurar à mão com «PREENCHER» e não falava da CLI nem do iA.
- **Feito:** as secções «Instalar», «Preparar, com o iA» e «Testar sem risco» foram reescritas: `npm install` (que já traz a CLI) → `npm run cli` → conta → iA (só lê; a lista de inscrições já é a do aluno, por isso encontra as UCs sem curso nem ano) → o «sim» de cada escrita. Os comandos de terminal ficam como avançados.
- **Teste:** `test/s2-readme-node.test.js` ganha um caso: o guia pede o Node do `engines`, fala de `npm run cli` e do iA, e já não manda preencher «PREENCHER» nem `cd cli`. Visto a falhar antes.
- **Visto e deixado para a fase E (decisão 23):** o `docs/RUNBOOK-DIA-D.md` (passo 3 de D-7) ainda manda gerar a proposta com `npm run configurar` e preencher «PREENCHER» à mão.

## Round 441 — beta, fase A1: o `npm install` da raiz instala a CLI, e a CLI explica quando faltam as dependências (v2.0.441)

- O dono respondeu `ok` às decisões 1 a 26 da R440 (todas aceites com a sugestão; a 14 também) e pediu a beta pela ordem das fases, em trabalho autónomo. Cartão **C7** aceite.
- **Decisão 19 (U1, alta):** quem seguia o README (`npm install`) e abria `npm run cli` via `ERR_MODULE_NOT_FOUND` e um rasto de pilha em inglês.
- **Feito:** `package.json` ganha `postinstall: npm --prefix cli ci --no-audit --no-fund` (sem dependências novas; a paleta classifica o script como excluído). `cli/src/carregar-entrada.js` (novo) carrega o ecrã e, sem as dependências, escreve «Faltam as dependências da CLI. Na pasta do projeto, corre `npm install`…» e a CLI sai com 1. README: a instalação diz que a CLI vem incluída.
- **Testes:** `test/beta-a1-instalar-e-abrir.test.js` (2: o postinstall existe; a CLI numa cópia sem `node_modules` explica e sai com 1, sem rasto de pilha) e `cli/test/beta-a1-carregar-entrada.test.js` (3). Vistos a falhar antes; 3 de 3 mutantes vermelhos. O `postinstall` foi corrido numa pasta vazia e instalou o Ink e o React.

## Round 440 — auditoria final à CLI e à UX, e o plano da beta estável (C7, por aceitar) (v2.0.440)

- Pedido do dono: olhar para o Sniper «com novos olhos» (velocidade e resistência no dia D, o iA para qualquer aluno) e uma última auditoria à CLI para fechar o plano antes do site. Só leitura e docs; nenhum código mudou.
- **Medido (mock, simulado):** da abertura à 1.ª UC detetada, 0,25 a 1,5 s; à 4.ª UC pronta para «Gravar», 1,8 a 3,4 s; numa corrida perderam-se 2 s pela pausa fixa entre voltas.
- **Encontrado no código:** o aquecimento vem desligado por omissão (`agendar.js:233`, contra o README); o relógio usa um só cabeçalho `Date`, com resolução de 1 s; uma mudança do site no dia D só se avisa no fim do tempo limite; cada peça crítica é encontrada de uma só maneira; no iA, a ordem da página pesa na escolha; uma sobreposição inevitável faz recusar tudo.
- **Auditoria à CLI** (`docs/AUDIT-CLI-UX-RONDA-440.md`, percorrida num terminal simulado e com o iA contra o mock): 1 alta (U1, seguir o README deixa a CLI a rebentar sem as dependências da `cli/`), 7 médias (preferências fora do iA, proposta vazia sem motivos, sem próximo passo, hora H só à mão, dia D fora do macOS, dois caminhos para as turmas, guia para outro aluno desatualizado), 6 baixas.
- **Plano:** cartão **C7** (beta estável antes do site) no ROADMAP, em seis fases, e as decisões 1 a 26 na secção 5 do relatório, por aceitar.

## Round 439 — S2 da auditoria de seguimento: o README pede o Node 22, como o `engines` (v2.0.439)

- Ronda autónoma (R432). Achado S2 de `docs/AUDIT-SEGUIMENTO-RONDA-437.md`: os pré-requisitos do README diziam «Node.js 18 ou superior» e o `engines` da raiz e da `cli/` exige `>=22`.
- **Feito:** `README.md` passa a «22 ou superior».
- **Teste:** `test/s2-readme-node.test.js` (1) lê o mínimo do `engines` da raiz e da `cli/`, exige que sejam iguais e que o README peça esse. Visto a falhar antes (18 contra 22).
- Com esta ronda a auditoria de seguimento não deixa nada por fazer antes do site; a próxima é a R5a, que precisa do G-24 (do dono).

## Round 438 — S1 da auditoria de seguimento: o `capturar` escreve as capturas a 0600 em pastas a 0700 (v2.0.438)

- Ronda autónoma (R432). Achado S1 de `docs/AUDIT-SEGUIMENTO-RONDA-437.md`: as páginas, os PNG, os feeds, o `LEIA-ME.txt` e o `MANIFESTO.json` em `capturas/<carimbo>/` (nome e número de aluno) saíam com a máscara do sistema.
- **Feito:** `src/capturar.js` usa `garantirPastaPrivada` na pasta base e na da captura (fecha a 0700 uma `capturas/` antiga a 755) e `escreverPrivado` em todos os ficheiros; os PNG passam a vir em bytes de `page.screenshot()` sem `path`.
- **Teste:** o e2e do `capturar` contra o mock cria antes uma `capturas/` a 755 e verifica as duas pastas a 0700 e todos os ficheiros a 0600 (fora do Windows). Visto a falhar antes; 5 de 5 mutantes vermelhos (o primeiro sobreviveu até o teste criar a pasta antiga a 755).

## Round 437 — C5.6: a auditoria de seguimento, só leitura; 0 altas, 1 média, 1 baixa (v2.0.437)

- Ronda autónoma (R432). Relatório em `docs/AUDIT-SEGUIMENTO-RONDA-437.md`.
- **Lido linha a linha, sem defeitos:** `ciclos`, `cicloDeInscricao`, `otimizador`, `leitorIcs`, `anonimizar`. **Lidos os 11 ecrãs da CLI** à procura do que escreve, arma ou corre processos: a fase de armar só chega a `DRY_RUN=false` com o `sim` exato e `armarGravacao` não recebe valor nenhum.
- **Corrido:** `npm run ensaio-caos` (mock, `DRY_RUN=true`): 15 falhas 503 injetadas, 4 de 4 UCs recuperadas. `npm --prefix cli test`: 1396 de 1396.
- **Achados:** **S1** (média) o `capturar` escreve as páginas inteiras (nome, número de aluno) com a máscara do sistema; o M2 da R369 passou-lhe ao lado. **S2** (baixa) o README pede Node 18, o `engines` exige 22. Duas notas sem ação (N1, N2).
- Sem código mudado. ROADMAP: a C5.6 fica feita.

## Round 436 — C5.4l: o ficheiro de estado arquivado, de 892 KB a 42 KB; a AN-B8 fica fechada (v2.0.436)

- Ronda autónoma (R432). A D373 (arquivar o estado, mudança de regra) foi aceite na R371; o `ok` à parte veio na R432.
- **Porque não só o `chicla archive`:** 858 KB dos 892 KB eram entradas «Last updated» antigas, que ele não move (só move rondas do CHANGELOG, linhas do Snapshot, blocos «Previous» e as duas frases rolantes).
- **Feito:** `scripts/arquivar-estado.js` move as entradas «Last updated» antigas sem mudar uma letra (ficam as 10 mais recentes e uma linha de índice) e recusa escrever se o corte não bater com o original; 589 entradas para `docs/archive/status/status-archive-last-updated-75-425.md`. O parágrafo do «Next up» parado na R402 foi para `docs/archive/status/status-archive-next-up-r402.md` e o «Next up» diz o estado de agora. `chicla archive --keep 10` (CHANGELOG 77 KB → 14 KB, rondas 394–425) e `--snapshot` (linhas 366–378). A instrução 6 do ficheiro de estado diz como arquivar.
- **Teste:** `test/c54l-estado-arquivado.test.js` (6): a partição não perde nem inventa texto, uma linha com espaços no fim arquiva-se como está, uma entrada de várias linhas é recusada, e o ficheiro de estado do projeto tem menos de 200 KB e no máximo 30 entradas. Visto a falhar antes; 4 de 4 mutantes vermelhos. A verificação do próprio script apanhou, no ficheiro real, três linhas da R81 com espaços no fim (corrigida com um teste). Uma verificação independente (outro código, a partir do git) confirmou as 679 linhas do original.
- **Corrido:** `npm run check` (raiz 1238/1238, mock 36/36, `tsc`). **Não corrido:** a `cli/`, o CI.

## Round 435 — C5.4j-15: `inscrever.js` entra no `tsc` estrito; a C5.4j e a AN-M4 ficam fechadas (v2.0.435)

- Ronda autónoma (R432).
- **Feito:** `inscrever.js` (57 erros a 0, só JSDoc; nenhuma linha de código mudou). Typedefs novos `UC` e `Log`; o `Ciclo` passa a declarar `leiturasPrimeira` (que o código já usava); o `ResultadoInscricao` passa a ter `uc` obrigatório (o `tsc` prova que todos os `return` de `executarInscricao` o trazem).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige o `inscrever.js` e que **todos** os ficheiros de `src/` estejam na lista estrita (um ficheiro novo entra nela ou o teste falha); visto a falhar antes. 8 de 8 mutantes vermelhos.
- **Corrido:** `npm run check` inteiro verde (raiz 1232/1232, mock 36/36, `tsc` normal e estrito; o limiar de cobertura cumpre-se). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **ROADMAP:** a C5.4j marcada como fechada.

## Round 434 — C5.4j-14: `inscricaoPorPerfis.js`, `capturar.js` e `anonimizar.js` entram no `tsc` estrito (v2.0.434)

- Ronda autónoma (R432).
- **Feito:** `inscricaoPorPerfis.js` (12), `capturar.js` (16) e `anonimizar.js` (25) a 0 erros. Só JSDoc, com uma exceção equivalente: em `procurarResiduos` (`anonimizar.js`) o `add(tipo, quem)` ganhou `quem = undefined`, porque é chamado com um só argumento (o valor era já `undefined`). Em `inscricaoPorPerfis.js` a lista `faltam` é `(string | null)[]`: o perfil é `null` numa UC só com `opcoes`.
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os três; visto a falhar antes. 8 de 8 mutantes vermelhos.
- **Corrido:** `npm run check` inteiro verde (raiz 1231/1231, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **Notado, para a C5.6:** `capturar.js` escreve as páginas, o feed e as capturas de ecrã (dados pessoais) com `fs.writeFileSync` e `page.screenshot({ path })`, com o modo da máscara (a C5.4b e a C5.4c trataram o `nucleo.js`, não este).
- **Fica por limpar:** só `inscrever.js` (57 erros).

## Round 433 — C5.4j-13: os cinco de 10 erros entram no `tsc` estrito (v2.0.433)

- Ronda autónoma (o dono, na R432: «faz tudo autonomamente até não haver nada para fazer antes do site»).
- **Feito:** `agendar.js`, `ensaioCaos.js`, `estadoAgendador.js`, `latencia.js` e `telemetria.js` (50 erros a 0, só JSDoc; nenhuma linha de código mudou) em `tsconfig.estrito.json`.
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os cinco; visto a falhar antes. 6 de 7 mutantes vermelhos à primeira; o sétimo (o tipo do `Set` em `telemetria.js`) era redundante e foi retirado.
- **Corrido:** `npm run check` inteiro verde (raiz 1230/1230, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **Ficam por limpar** (4 ficheiros, 110 erros): `inscrever.js` (57), `anonimizar.js` (25), `capturar.js` (16), `inscricaoPorPerfis.js` (12).

## Round 432 — D-2: a guarda do Claude Code deixa passar `console.log(...)` (v2.0.432)

- O dono disse «sim, corrige a guarda e ignora os limites de tarefas por ronda. Faz tudo autonomamente até não haver nada para fazer antes do site»: **D-2 aceite** (mexer na guarda, pedido à parte) e o resto da Fase 9 a seguir, sem parar entre rondas.
- **Feito:** `scripts/claude-guarda.js`: uma palavra seguida de `(` é uma chamada de função (`console.log(...)` num `node -e`), não um ficheiro; `cat agendador.log` continua travado.
- **Teste:** `test/claude-guarda.test.js` ganha um caso (visto a falhar antes); 2 de 2 mutantes vermelhos (sem o filtro da chamada; sem o espaço antes do parêntese).
- **Corrido:** `npm run check` inteiro verde (raiz 1229/1229, mock 36/36). **Não corrido:** a `cli/`, o CI.

## Round 431 — C5.4j-12: sete ficheiros de 6 a 8 erros e `prontidao-cli.js` entram no `tsc` estrito (v2.0.431)

- O dono disse `ok` (sem decisões abertas na R430; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-12**. Primeira ronda sem o limite de tamanho (R429): os sete de uma vez em vez de fatias de três.
- **Feito:** `cicloDeInscricao.js` (6), `preflight.js` (6), `hostGuard.js` (7), `inscricaoPorOpcoes.js` (7), `pontosControlo.js` (8), `testarFluxoSemelhante.js` (8) e `verificar.js` (8) a 0 erros, só JSDoc; nenhum importa um ficheiro sujo. `prontidao-cli.js` ficou limpo com eles (importa o `hostGuard.js`) e entra também.
- **Cuidado:** as credenciais de `recuperarSessaoSeNecessario` ficam `string | undefined` (o `inscrever.js` passa-as do ambiente; o login diz o que falta). Em `verificar.js` os tipos ficam na mesma linha das declarações: em linhas próprias, dentro do `main()` sem testes, baixavam a cobertura de linhas de 24,8 % para 24,4 % (o limiar não se baixou).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os oito; visto a falhar antes. 9 de 9 mutantes vermelhos (uma anotação tirada de cada um dos sete, a de `dados` em `verificar.js` depois de mudar de linha, e `hostGuard.js` tirado da lista).
- **Corrido:** `npm run check` inteiro verde (raiz 1228/1228, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **Ficam por limpar** (9 ficheiros, 160 erros): `inscrever.js` (57), `anonimizar.js` (25), `capturar.js` (16), `inscricaoPorPerfis.js` (12) e `agendar.js`, `ensaioCaos.js`, `estadoAgendador.js`, `latencia.js` e `telemetria.js` (10 cada).
- **Notado:** a guarda do Claude Code travou duas vezes um `console.log(` num comando (o nome acaba em `.log`). A correção (uma palavra seguida de `(` é uma chamada, não um ficheiro) foi recusada pelo controlo de permissões do Claude Code, por mexer na guarda; fica para o dono (D-2).

## Round 430 — sai o `FILES.baseline.json` (v2.0.430)

- O dono disse «sim, apaga o FILES.baseline.json» (a D-1 da R429; apagar é do dono, pedido à parte).
- **Feito:** `git rm FILES.baseline.json` (117 KB). Só o `make-delivery` o escrevia e lia; desde a R429 a entrega é o git. O `check-manifest --write` e o `bump-round` não o recriam (lido no código do chicla 0.4.0).
- **Corrido:** `npm run check`. **Não corrido:** a `cli/` (não mexida), o CI.
- **Notado, não mexido:** `docs/DESIGN-SITE-E-RELEASE.md` ainda o lista entre o que fica fora do zip da release (inofensivo).

## Round 429 — o chicla adaptado ao Claude Code; `src/turmaNaLista.js` reposto (v2.0.429)

- O dono pediu a adaptação ao Claude Code e largou o limite de tamanho das tarefas e as entregas em zip (mudança de regra, pedida por ele); depois disse `ok` a fechar a ronda.
- **Feito:** `.claude/settings.json` com o hook SessionStart (`scripts/claude-inicio.js`: instala as dependências se faltar o chicla, corre `bump-round --verify` e `check-manifest`, mostra o início do ficheiro de estado) e o PreToolUse (`scripts/claude-guarda.js`: trava o modo real e os ficheiros privados, regras 1 e 2 do §5), e `permissions.deny` para o Read nos mesmos ficheiros.
- **Regras:** `CLAUDE.md` e `AGENTS.md` sem o limite de três ficheiros e 200 linhas; a entrega é um commit no ramo da sessão; nunca `bump-round` sobre um ficheiro LOST. Itens 8 e 12 das instruções do ficheiro de estado.
- **Reposto:** `src/turmaNaLista.js` (R362), em falta desde a R379; dado pelo dono, bate com o manifesto. Os 43 testes vermelhos voltaram a verde.
- **Teste:** `test/claude-guarda.test.js` (8) e `test/claude-inicio.test.js` (5), vistos a falhar antes; mutantes vermelhos (dois sobreviventes fechados).
- **Corrido:** `npm run check` (raiz 1227/1227, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/`, o CI, o macOS, o hook numa sessão nova.

## Round 428 — C5.4j-11: `proposta.js` e quatro dependentes entram no `tsc` estrito (v2.0.428)

- O dono disse `avança` (sem decisões abertas na R427; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-11**.
- **Feito:** `proposta.js` (5 erros a 0: o resultado do `otimizarOpcoes`, agora tipado, passou a ser `Resultado` nos callbacks) e, por já não dependerem de nenhum ficheiro sujo, entram também `autopiloto.js`, `autopiloto-cli.js`, `vigiaLeituras.js` e `vigia-plataforma-cli.js` (só a lista). Só JSDoc; nenhuma linha de código mudou. **São cinco ficheiros na lista, só um com código tocado** (a regra diz «cerca de três»).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os cinco; visto a falhar antes. 3 de 3 mutantes vermelhos (o tipo do `filter` e o do `map` tirados de `proposta.js`; `autopiloto.js` tirado da lista). Um quarto mutante (a anotação de `const r`) sobreviveu: era desnecessária e foi retirada.
- **Corrido:** `tsc` normal e estrito (0 erros), raiz completa. **Não corrido:** a `cli/`, o CI, o macOS, o Windows.
- **Ficam por limpar** (17 ficheiros, 236 erros): `inscrever.js` (57), `anonimizar.js` (25), `capturar.js` (16), `agendar.js` e `inscricaoPorPerfis.js` (12) e mais 12 com 6 a 10 cada.

## Round 427 — C5.4j-10: `deriva.js`, `otimizar.js` e `shutdown.js` entram no `tsc` estrito (v2.0.427)

- O dono disse `avança` (sem decisões abertas na R426; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-10**.
- **Imprevisto:** a pasta de trabalho da sessão desapareceu antes de começar; refiz-a a partir de `sniper-round426-2026-12-13.zip` (`npm ci`, `bump-round --verify` e `check-manifest` limpos) e continuei daí.
- **Feito:** `noImplicitAny` nos três ficheiros (13 erros a 0, só JSDoc; nenhuma linha de código mudou). Em `otimizar.js` os eventos de `obterEventos` com `comDocentes` são tipados com o campo `docentes` opcional, que o JSDoc de `horarios.js` não declara. Em `shutdown.js` o `emitter` aceita qualquer objeto com `on` e `removeListener` (os testes passam duplos).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os três na lista; visto a falhar antes. 3 de 3 mutantes vermelhos.
- **Corrido:** `tsc` normal e estrito (0 erros), raiz completa. **Não corrido:** a `cli/`, o CI, o macOS, o Windows.

## Round 426 — C5.4j-9: `vigia.js`, `vigiaCore.js`, `exportarPagina.js` e `notificacoes.js` entram no `tsc` estrito (v2.0.426)

- O dono disse `avança` (sem decisões abertas na R425; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-9**.
- **Feito:** `noImplicitAny` nos três ficheiros previstos e em `src/notificacoes.js`, que o `vigia.js` importa (21 erros a 0, só JSDoc; nenhuma linha de código mudou). **São quatro ficheiros, não três** (a regra diz «cerca de três»): sem a `notificacoes.js` o `vigia.js` não passa, porque o `tsc` verifica o que se importa. O `fetch` injetável tem o tipo mínimo `FetchMinimo` (o que o código usa dele: `ok` e `status`), porque os testes injetam duplos; `src/email.js` muda uma linha de JSDoc para o aceitar.
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os quatro na lista; visto a falhar antes. 3 de 3 mutantes vermelhos (um `@param` tirado de `vigiaCore.js` e outro de `notificacoes.js`; `notificacoes.js` tirado da lista).
- **Corrido:** `tsc` normal e estrito (0 erros), raiz completa. **Não corrido:** a `cli/`, o CI, o macOS, o Windows.

