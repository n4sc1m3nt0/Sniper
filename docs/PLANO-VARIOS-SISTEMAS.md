# Plano: suporte a macOS, Windows e Linux (C3.9)

Estado: **proposto na ronda 94, por aceitar** (decisões D81 a D84 no fim). Só documentação: nenhum código mudou. O macOS continua a ser o sistema de referência e o do dia D do dono; nada abaixo mexe nele sem a prova repetida (G-8).

## Objetivo

O bot, incluindo o `agendar` sem ninguém a ver, corre com as mesmas garantias em macOS, Windows e Linux. «Mesmas garantias» quer dizer: a guarda do computador **falha fechada** (sem prova de que está ligado à corrente e acordado, não inscreve) e avisa por push quando algo falta (A2), em qualquer sistema.

## O que depende do sistema hoje (inventário feito na ronda 94)

Confirmado por leitura do código e do `package.json`; o que está marcado «a confirmar» não foi visto numa máquina real.

| Onde | Dependência | Nota |
| --- | --- | --- |
| `src/hostGuard.js` | `pmset -g batt` (corrente), `pmset -g assertions` (o `caffeinate` segura o sono), `ps -p <pid> -o ppid= -o comm=` (cadeia de pais), recusa `plataforma !== 'darwin'` | O centro do problema. A guarda é o único código que decide se se inscreve. |
| `src/agendar.js`, `src/esperaArranque.js` | Usam a guarda; mensagens dizem «Mac» e `launchd` | Só texto, depois da guarda ser genérica. |
| `docs/AUTOMACAO-MACOS.md`, `docs/pt.inforestudante.bot.agendar.plist` | `launchd`, `pmset schedule wake`, caminhos `/CAMINHO/...` | Cada sistema precisa do seu equivalente. |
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

**S2 — Guarda por adaptadores, sem mudar o comportamento.** Separar o `hostGuard.js` em: a avaliação comum (`avaliarHost`) e um adaptador por sistema (`macos`, `linux`, `windows`), escolhido pela plataforma. Só o macOS fica implementado; os outros devolvem «não suportado», como hoje. Os nomes e mensagens passam a dizer «computador» onde for verdade (o `Sistema` em vez de `macOS`). Testes atuais passam sem alterações; mutação: trocar o adaptador e ver o teste vermelho. **Gate G-8** (o dono repete o `ensaio` e o A2 no Mac).

**S3 — Portabilidade das ferramentas.** `.gitattributes` com LF; `npm.cmd` e `node_modules/.bin/chicla` tratados nos três sistemas; encerramento limpo no Windows (sem depender do `SIGTERM`); `npm run check` verde em cada sistema. Pode ser parcialmente verificada aqui (este ambiente é Linux); o resto só com o Windows.

**S4 — Adaptador Linux.** Corrente por `/sys/class/power_supply` (um desktop sem bateria conta como ligado; sem leitura nenhuma falha fechada); manter acordado por `systemd-inhibit --what=sleep:idle` e provar que a asserção existe pela lista do `systemd-inhibit`; arranque por um serviço `systemd` de utilizador, `docs/AUTOMACAO-LINUX.md`. Fixtures reais do S1. A confirmar: que a lista do `systemd-inhibit` mostra o processo certo, como o `pmset` mostrou no Mac.

**S5 — Adaptador Windows.** Corrente por PowerShell (`Win32_Battery`; sem bateria conta como ligado, a confirmar a leitura e os códigos de estado); manter acordado: **ponto aberto**, ver D83. Arranque pelo Agendador de Tarefas com «acordar o computador», `docs/AUTOMACAO-WINDOWS.md` e um ficheiro de tarefa de exemplo. Começa por um *spike* numa máquina Windows real: sem ele não há forma honesta de provar a asserção de sono.

**S6 — O `preflight` e o runbook por sistema.** O `preflight` mostra o sistema e o resultado da guarda em todos; o `docs/RUNBOOK-DIA-D.md`, o README, o `docs/OUTRO-ALUNO.md` e o `docs/INSTALAR-NOUTRO-COMPUTADOR.md` passam a dar o passo certo para cada sistema (hoje dizem que o `agendar` é só macOS).

**S7 — Ensaio por sistema (gate).** Em cada sistema: `npm run check`, `npm run ensaio`, o arranque pelo agendador do sistema com a corrente desligada (o push do A2 chega), e a retoma quando volta a corrente, como no Mac a 2026-11-28. **Gate G-9** (por sistema).

## Estimativa

Perto de 9 a 11 rondas de código, mais os ensaios do dono. O código é pouco: o que demora é ter as máquinas, as saídas reais e os ensaios. Sem máquinas, só se fazem S1 (a parte do macOS), S2 e S3 (parcial).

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

## Decisões a aceitar (D81 a D84)

1. **D81, âmbito.** Suportar macOS, Windows 10 e 11 e Linux com `systemd` (por exemplo Ubuntu, Debian, Fedora). Fora: WSL, BSD, Linux sem `systemd`. Razão: são os que têm uma forma documentada de ler a corrente e de segurar o sono; os outros precisavam de mais um parser sem máquina para o provar.
2. **D82, ordem e proteção do Mac.** As fatias pela ordem de cima; o S2 em diante só entra na versão do dono depois do G-8; sem o G-8, o dono fica na versão da R93. Razão: a guarda decide a inscrição.
3. **D83, manter acordado no Windows sem dependência nova.** Um processo auxiliar de PowerShell que chama `SetThreadExecutionState` enquanto o bot corre, provado primeiro num *spike* numa máquina real; se não der para provar, pergunta-se de novo (por exemplo um pacote nativo, que seria uma dependência a aprovar). Razão: respeita a regra de não acrescentar dependências sem perguntar.
4. **D84, acordar o computador antes da abertura.** No macOS já está documentado (`pmset schedule wake`); em Linux e Windows só se documenta (precisa de privilégios), o bot não o faz. Razão: um programa que muda a configuração de energia do sistema pede mais confiança do que o projeto se propõe.
