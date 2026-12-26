# Guia para outro aluno

Para quem recebe este projeto de um colega e o quer usar **na sua própria conta** do InforEstudante (Universidade de Coimbra). Os detalhes estão no [README](../README.md); a ordem dos passos, de D-7 a D+1, no [runbook](RUNBOOK-DIA-D.md).

## Antes de começar

1. O bot inscreve-te **a ti**, na **tua** conta. Nunca uses as credenciais de outra pessoa nem os ficheiros `.env`, `auth.json` ou `config.json` de um colega: são dele.
2. Confirma que o regulamento da tua faculdade permite automatizar a inscrição. É por tua conta e risco; o projeto não é oficial.
3. Foi feito e testado com um aluno e as UCs dele. Noutro curso ou faculdade o site pode ter diferenças que ninguém viu: por isso o bot só simula até tu decidires o contrário.

## Instalar

1. Instala o [Node.js](https://nodejs.org) 22 ou superior.
2. Na pasta do projeto: `npm install` (instala também a CLI guiada) e depois `npx playwright install chromium`.
3. Abre a CLI: `npm run cli`.

## Configurar, com o iA

Tudo se faz na CLI, sem editar ficheiros à mão:

1. **Boas-vindas e conta.** No primeiro arranque a CLI explica o que vai fazer e pede o teu utilizador e a tua palavra-passe do InforEstudante. Ficam no `.env`, só neste computador; a palavra-passe nunca aparece no ecrã.
2. **O iA** (tecla `i`, ou Enter no ecrã de estado). Entra na tua conta **só para ler**: a lista de inscrições já é a tua, por isso encontra sozinho as tuas UCs, sem precisares de dizer o curso nem o ano. Lê as turmas e os horários de cada UC e propõe uma turma por tipo de aula, sem sobreposições, com a razão de cada escolha e as alternativas.
3. **O teu «sim».** Nada se escreve sem escreveres `sim`: nem a configuração, nem o modo, nem a automação. A gravação real também só se arma com um «sim» próprio, e até lá o bot **simula** (faz tudo menos o clique final em «Gravar»).

Comandos avançados, para quem prefere o terminal: `npm run autopiloto` (a mesma proposta do iA, em texto) e `npm run preflight -- --login` (verifica a conta, as UCs e as turmas, sem gravar).

Se o iA não perceber alguma coisa do teu curso (uma UC de fora, uma forma de turma que não conhece), corre `npm run compatibilidade` e envia o ficheiro que ele escreve em `outputs/` a quem mantém o Sniper: diz só a forma do que o site te mostrou, sem nomes, códigos, docentes nem horários.

## Testar sem risco

1. O bot **simula por omissão**. O cabeçalho da CLI, o registo e o push dizem «SIMULAÇÃO».
2. `npm run mock` arranca um site de brincar na tua máquina, para ensaiares sem tocar no real.
3. `npm run preflight` verifica a configuração, as credenciais e o relógio.

## O que nunca partilhar

Estes ficheiros têm a tua palavra-passe, a tua sessão ou os teus dados pessoais. Não os envies a ninguém, não os ponhas no GitHub, num zip nem numa conversa:

- `.env` (credenciais)
- `auth.json` (a tua sessão)
- `config.json` (as tuas UCs e turmas)
- `estado.json` (o estado de cada inscrição)
- `capturas/`, `screenshots/`, `debug/` e os registos `*.log`

O `.gitignore` e as entregas já os deixam de fora. Se algum deles chegou a sair da tua máquina, muda a palavra-passe do InforEstudante.

## No dia

Segue o [runbook](RUNBOOK-DIA-D.md), que também explica como se passa da simulação à gravação real e como voltar atrás. Um aviso amarelo diz o que falhou, e o bot continua a tentar; um vermelho quer dizer que o site recusou a tua palavra-passe: corrige-a logo.

## Se algo correr mal

1. `npm run estado` mostra a fase de cada UC. Uma UC **incerta** (gravou e não confirmou) verifica-se à mão no site antes de qualquer nova tentativa.
2. `npm run relatorio -- --posmortem` diz o que correu mal e o que fazer, por ordem de urgência.
3. Para pedir ajuda a alguém, `npm run diagnostico` cria um zip com o texto mascarado e sem imagens. Lê-o antes de o enviares.
