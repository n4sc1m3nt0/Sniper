# Plano: suporte a macOS, Windows e Linux (C3.9)

Estado: proposto na ronda 94; **S2 feita na R97 (`src/hostMacos.js`, `src/hostGuard.js`), por adotar só depois do G-8; S3 feita na R98 (`src/processos.js`, `.gitattributes`, `src/shutdown.js`), por ver num Windows**; **D81 a D84 aceites pelo dono na ronda 95** (`ok`); **D85 aceite na ronda 96** (instalador mínimo mais CLI guiada; a C3.8 sobe na ordem); **D86 a D89 aceites na ronda 99** (Ink, Node fixado e tudo dentro da pasta da instalação; D89 com a exceção do Linux, aceite na R102). **S1 feita na R95** (`npm run diagnostico-host`; por correr nas máquinas reais, G-7). O macOS continua a ser o sistema de referência e o do dia D do dono; nada abaixo mexe nele sem a prova repetida (G-8).

## Objetivo

O bot, incluindo o `agendar` sem ninguém a ver, corre com as mesmas garantias em macOS, Windows e Linux. «Mesmas garantias» quer dizer: a guarda do computador **falha fechada** (sem prova de que está ligado à corrente e acordado, não inscreve) e avisa por push quando algo falta (A2), em qualquer sistema.

## O que depende do sistema hoje (inventário feito na ronda 94)

Confirmado por leitura do código e do `package.json`; o que está marcado «a confirmar» não foi visto numa máquina real.

| Onde | Dependência | Nota |
| --- | --- | --- |
| `src/hostGuard.js` | `pmset -g batt` (corrente), `pmset -g assertions` (o `caffeinate` segura o sono), `ps -p <pid> -o ppid= -o comm=` (cadeia de pais), recusa `plataforma !== 'darwin'` | O centro do problema. A guarda é o único código que decide se se inscreve. |
| `src/agendar.js`, `src/esperaArranque.js` | Usam a guarda; mensagens dizem «Mac» e `launchd` | Só texto, depois da guarda ser genérica. |
| `docs/AUTOMACAO-MACOS.md`, `docs/pt.sniper.agendar.plist` | `launchd`, `pmset schedule wake`, caminhos `/CAMINHO/...` | Cada sistema precisa do seu equivalente. |
| `src/pontosControlo.js` (`correr('npm', ...)`) | No Windows o `npm` é `npm.cmd`; um `spawn` sem `shell` pode falhar | A confirmar no Windows. |
| `scripts/check.js` | `node_modules/.bin/chicla`; no Windows é um `.cmd` | A confirmar. |
| `src/shutdown.js`, `src/ensaioCaos.js` | `SIGINT` e `SIGTERM`; no Windows o `SIGTERM` não é entregue como no Unix | A confirmar: afeta o encerramento limpo. |
| `src/lock.js` | `process.kill(pid, 0)` para ver se o dono do bloqueio vive | Funciona em Windows e Linux; a confirmar. |
| `CLAUDE.md` e o manifesto | Exigem fins de linha LF; o Git no Windows pode converter para CRLF e estragar os hashes do Chicla | Falta um `.gitattributes`. |
| Playwright | Linux sem ecrã e sem as bibliotecas do Chromium; `login-manual` precisa de ecrã | `npx playwright install --with-deps chromium` no Linux; a confirmar. |

O resto (inscrições, parsers, `.ics`, email, ntfy, perfis, estado, espaço em disco, salto de relógio) só usa o Node e é portável.

## Princípios

1. **Falha fechada em todos os sistemas.** Sem a prova, não inscreve, e diz porquê (push e registo).
2. **Evidência real antes do parser.** Regra 3 do projeto: um parser novo só muda com um teste contra uma saída real. Por isso há um comando de recolha antes de qualquer código por sistema (S1).
3. **O macOS não se parte.** A refatoração (S2) mantém os testes atuais intactos e só se dá por boa depois de o dono repetir o ensaio no Mac (G-8).
4. **Nada de dependências novas sem perguntar** (regra de trabalho).
5. **Fatias pequenas**, cada uma com testes vistos a falhar e verificada por mutação.

## Fatias

Cada fatia é uma ronda (ou duas, se o limite de três ficheiros de código e 200 linhas rebentar). A ordem põe primeiro o que não precisa de máquinas novas.

**S1 — Recolher evidências (`npm run diagnostico-host`).** Um comando só de leitura que corre as sondas de cada sistema (macOS: `pmset`; Windows: PowerShell; Linux: `/sys/class/power_supply`, `systemd-inhibit`, `loginctl`) e imprime a saída **em bruto e sem dados pessoais**, para o dono ou o colega o correrem em cada máquina e me devolverem o texto. É a origem das fixtures reais por sistema (como a do `pmset`). Primeiro que tudo, porque é o que demora a ter e o que desbloqueia o resto. **Gate G-7.**

**S2 (feita na R97, a aguardar o G-8) — Guarda por adaptadores, sem mudar o comportamento.** Separar o `hostGuard.js` em: a avaliação comum (`avaliarHost`) e um adaptador por sistema (`macos`, `linux`, `windows`), escolhido pela plataforma. Só o macOS fica implementado; os outros devolvem «não suportado», como hoje. Os nomes e mensagens passam a dizer «computador» onde for verdade (o `Sistema` em vez de `macOS`). Testes atuais passam sem alterações; mutação: trocar o adaptador e ver o teste vermelho. **Gate G-8** (o dono repete o `ensaio` e o A2 no Mac).

**S3 (feita na R98, por ver no Windows: G-9) — Portabilidade das ferramentas.** `.gitattributes` com LF; `npm.cmd` e `node_modules/.bin/chicla` tratados nos três sistemas; encerramento limpo no Windows (sem depender do `SIGTERM`); `npm run check` verde em cada sistema. Pode ser parcialmente verificada aqui (este ambiente é Linux); o resto só com o Windows.

**S4 — Adaptador Linux.** Corrente por `/sys/class/power_supply` (um desktop sem bateria conta como ligado; sem leitura nenhuma falha fechada); manter acordado por `systemd-inhibit --what=sleep:idle` e provar que a asserção existe pela lista do `systemd-inhibit`; arranque por um serviço `systemd` de utilizador, `docs/AUTOMACAO-LINUX.md`. Fixtures reais do S1. A confirmar: que a lista do `systemd-inhibit` mostra o processo certo, como o `pmset` mostrou no Mac.

**S5 — Adaptador Windows.** Corrente por PowerShell (`Win32_Battery`; sem bateria conta como ligado, a confirmar a leitura e os códigos de estado); manter acordado: **ponto aberto**, ver D83. Arranque pelo Agendador de Tarefas com «acordar o computador», `docs/AUTOMACAO-WINDOWS.md` e um ficheiro de tarefa de exemplo. Começa por um *spike* numa máquina Windows real: sem ele não há forma honesta de provar a asserção de sono.

**S6 — O `preflight` e o runbook por sistema.** O `preflight` mostra o sistema e o resultado da guarda em todos; o `docs/RUNBOOK-DIA-D.md`, o README, o `docs/OUTRO-ALUNO.md` e o `docs/INSTALAR-NOUTRO-COMPUTADOR.md` passam a dar o passo certo para cada sistema (hoje dizem que o `agendar` é só macOS).

**S7 — Ensaio por sistema (gate).** Em cada sistema: `npm run check`, `npm run ensaio`, o arranque pelo agendador do sistema com a corrente desligada (o push do A2 chega), e a retoma quando volta a corrente, como no Mac a 2026-11-28. **Gate G-9** (por sistema).

**C3.8 — CLI guiada (D85).** Sobe na ordem: vem logo a seguir à S2 e à S3, e antes do instalador. É onde o bot faz as coisas pelo utilizador, a conversar, sem ele editar ficheiros nem escrever comandos compridos: (1) pede o utilizador e a palavra-passe (esta escondida) e guarda-os só no `.env` da máquina; (2) faz o login, lê a lista de UCs e propõe o `config.json` (o que o `configurar` faz hoje), com as turmas e os horários a escolher; (3) ensaia tudo em simulação e mostra o resultado; (4) propõe ligar a automação (`launchd`, `systemd` ou Agendador de Tarefas), explica o que muda no computador e pede um «sim» uma vez; (5) só passa de simulação a inscrição a sério com um passo explícito do utilizador («agora inscreve a sério»). O passo (4) só se oferece nos sistemas em que o adaptador da guarda existe e passou o ensaio (S4, S5, S7); noutros, a CLI diz o que falta. Esta fatia vai em várias rondas (D86: React Ink, em ESM, numa pasta e num `package.json` próprios, versões fixadas, e o `agendar` e o `inscrever` nunca o carregam; D88: a 1.ª fatia é a base real, com tema, componentes comuns e o ecrã de estado ao vivo, e o portão G-10; o aspeto está em `docs/DESIGN-CLI.md`, D90 a D95). O que o roadmap já pedia da C3.8 (ecrã do dia D, acompanhamento ao vivo, autopiloto de captura) mantém-se.

**S8 — Instalador mínimo (D85).** Uma página escondida no site do dono com uma linha para colar no terminal (`curl ... | sh` no macOS e Linux; PowerShell no Windows; a forma exata não importa, o que importa é a experiência sem passos à mão). O script, curto e legível, **só instala e arranca a CLI guiada**: confirma o sistema; descarrega o zip da release e o `.sha256` por HTTPS e compara; extrai para uma pasta nova (nunca por cima de uma instalação com dados); **instala tudo dentro dessa pasta, sem administrador (D87, D89):** um Node 22 ou superior fixado, conferido pelo `SHASUMS256.txt` oficial, as dependências da raiz e da CLI com `npm ci` pelo lockfile, e o Chromium do Playwright na própria pasta (`PLAYWRIGHT_BROWSERS_PATH`); no Linux, se faltarem bibliotecas do sistema que o Chromium usa, escreve o comando exato e não usa `sudo` (exceção aceite na R102, D89); corre `npm run check` com esse Node; e arranca a CLI. **O script nunca** trata de credenciais (dentro de um `curl | sh` o terminal está ocupado a ler o script e não consegue perguntar com cuidado, e um script vindo da internet não deve tocar em palavras-passe nem no sistema), não liga a automação e não corre o `agendar`: isso é a CLI, com o consentimento do utilizador. Vem depois da S3 e da C3.8. Limites que o dono deve ter presentes: um endereço escondido é obscuridade, não segurança; quem cola um `curl | sh` corre o que o site servir nesse momento, por isso se o site for comprometido compromete quem o usar; o checksum no mesmo site só protege de um download corrompido (um segundo sítio para o checksum protege mais). A página oferece também a alternativa «descarregar, ler e correr». Até existir a CLI, o script termina a escrever os próximos passos. **R191:** de onde vem a versão que o `curl` descarrega (a «última release» sem a escrever à mão), o CI e o site passam a ter plano próprio em `docs/PLANO-iA-E-LANCAMENTO.md` (C6.1 a C6.3, D199 a D203, por aceitar); a D80 (release privada) tem de ser reconciliada com um `curl` sem credenciais (D199).

**Ordem actual:** S1 (feita), S2, S3, C3.8 (em fatias), S4 e S5 (quando houver as saídas do G-7), S8, S6, S7.

## Estimativa

Perto de 10 a 12 rondas de código sem a C3.8, que é um trabalho grande à parte (esforço L no roadmap, várias rondas), mais os ensaios do dono. O código é pouco: o que demora é ter as máquinas, as saídas reais e os ensaios. Sem máquinas, só se fazem S1 (a parte do macOS), S2 e S3 (parcial).

## Riscos

- **A asserção de sono no Windows** pode não ser verificável de fora sem privilégios de administrador. Se o *spike* o confirmar, o Windows fica com uma garantia mais fraca do que o macOS e o Linux; isso **não** se esconde: a guarda diz o que não consegue provar e o dono decide se aceita (nova decisão, nesse momento).
- **Versões do sistema.** O formato do `pmset` já pode mudar entre versões do macOS (nota nas fixtures); o mesmo vale para o PowerShell e o `systemd`. A guarda falha fechada sem a linha esperada.
- **Mexer na guarda perto do dia D.** Faltam meses; mesmo assim, nada do S2 em diante entra na versão com que o dono vai inscrever-se sem o G-8, e se o G-8 não for feito, o dono usa a versão da R93 (ou a que ele escolher).
- **Dois computadores na mesma conta.** O bloqueio é local; não se resolve aqui (nota na D80).

## Gates (só do dono)

| Gate | O que |
| --- | --- |
| G-7 | Correr `npm run diagnostico-host` em cada sistema que queiramos suportar (Mac, um Windows, um Linux) e devolver o texto. |
| G-8 | Depois do S2, repetir no Mac o `npm run ensaio` e o arranque pelo `launchd` com a corrente desligada (o push do A2 chega). |
| G-9 | O ensaio da S7, em cada sistema. |
| G-10 | Depois da 1.ª fatia da C3.8: ver a CLI num Mac e num Windows (`cmd.exe` e Windows Terminal): teclado, palavra-passe escondida, cores, redimensionar a janela; devolver capturas de ecrã. |

## Decisões (D81 a D84 aceites na R95; D85 aceite na R96; D86 a D89 aceites na R99)

1. **D81, âmbito.** Suportar macOS, Windows 10 e 11 e Linux com `systemd` (por exemplo Ubuntu, Debian, Fedora). Fora: WSL, BSD, Linux sem `systemd`. Razão: são os que têm uma forma documentada de ler a corrente e de segurar o sono; os outros precisavam de mais um parser sem máquina para o provar.
2. **D82, ordem e proteção do Mac.** As fatias pela ordem de cima; o S2 em diante só entra na versão do dono depois do G-8; sem o G-8, o dono fica na versão da R93. Razão: a guarda decide a inscrição.
3. **D83, manter acordado no Windows sem dependência nova.** Um processo auxiliar de PowerShell que chama `SetThreadExecutionState` enquanto o bot corre, provado primeiro num *spike* numa máquina real; se não der para provar, pergunta-se de novo (por exemplo um pacote nativo, que seria uma dependência a aprovar). Razão: respeita a regra de não acrescentar dependências sem perguntar.
4. **D84, acordar o computador antes da abertura.** No macOS já está documentado (`pmset schedule wake`); em Linux e Windows só se documenta (precisa de privilégios), o bot não o faz. Razão: um programa que muda a configuração de energia do sistema pede mais confiança do que o projeto se propõe.
5. **D85, instalador mínimo e CLI guiada (aceite na ronda 96).** O instalador só instala e arranca a CLI; a CLI guia tudo (credenciais, configuração, ensaio, automação com um «sim», inscrição a sério com um passo explícito). A C3.8 sobe na ordem (logo a seguir à S2 e à S3, antes do instalador). O dono decide onde aloja e como protege o endereço. Razão: dá a pessoas de confiança uma experiência sem passos à mão, e o `agendar` e a inscrição a sério, que mexem numa conta real e na energia do computador, continuam a ser escolha explícita de cada utilizador.
6. **D86** A CLI guiada (C3.8) usa React Ink (Ink 8, só ESM), numa pasta e num `package.json` próprios, com versões fixadas exatamente e lockfile; o `agendar` e o `inscrever` nunca carregam o Ink (princípio 7: a interface nunca pode ser necessária para inscrever). Node 22 como mínimo (o Ink 8 pede-o; o `engines` sobe na 1.ª fatia). Razão: o aspeto polido que o dono quer, como o Claude Code, e o ecrã de estado ao vivo da D76; o isolamento protege o dia D e limita a cadeia de dependências a quem usa a CLI. Resolve a pergunta deixada pela D38. Aceite na ronda 99 (`confirmo tudo`).
7. **D87** O instalador (S8) descarrega um Node 22 ou superior fixado para dentro da pasta da instalação, sem administrador e sem mexer no sistema, e confere-o pelo `SHASUMS256.txt` oficial; a CLI, o `agendar`, o `launchd`, o `systemd` e o Agendador de Tarefas usam esse Node, por caminho explícito. Altera a S8 e a D85 (que dizia «não o instala»). Razão: uma versão exata e igual em todas as máquinas, sem passos à mão. Aceite na ronda 99 (`confirmo tudo`).
8. **D88** A 1.ª fatia da C3.8 é a base real e não um *spike* descartável: tema, componentes comuns (campo escondido, lista de escolha, painel de estado, progresso), o ecrã de estado ao vivo da D76, recuo para texto simples sem terminal interativo, `NO_COLOR` e terminais estreitos; testes com `ink-testing-library`, vistos falhar primeiro. Portão G-10 do dono no Mac e num Windows (`cmd.exe` e Windows Terminal); se falhar, pergunta-se de novo. Razão: com o Ink escolhido, um *spike* gastava uma ronda a provar o que a base já prova. Aceite na ronda 99 (`confirmo tudo`).
9. **D89** O instalador instala logo tudo o que o bot possa precisar, dentro da pasta da instalação, sem administrador e sem trabalho do utilizador: o Node fixado (D87), as dependências da raiz e da CLI com `npm ci` pelo lockfile, e o Chromium do Playwright na própria pasta (`PLAYWRIGHT_BROWSERS_PATH`). Proposta do dono, aceite na ronda 99. **Exceção minha, aceite na ronda 102 (`ok`):** no Linux, as bibliotecas do sistema que o Chromium usa só se instalam com administrador; o instalador deteta o que falta, escreve o comando exato e não usa `sudo`. Consequência: os arranques automáticos (S4 e S5) apontam para o Node e para a pasta da instalação.
10. **D90 a D95, aspeto da CLI (R100):** modo sempre visível, cores fixas em 24 bits sobre um fundo próprio pintado (D96, que também tira o recuo de cores e o ASCII), símbolos Unicode, painel do dia D completo e hierárquico, uma cor de identidade, e dois públicos (D95, aceite na R102). Texto completo em `docs/DESIGN-CLI.md` e no ROADMAP.
