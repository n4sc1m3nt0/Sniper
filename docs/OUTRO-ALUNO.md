# Guia para outro aluno

Para quem recebe este projeto de um colega e o quer usar **na sua própria conta** do InforEstudante (Universidade de Coimbra). Os detalhes estão no [README](../README.md); a ordem dos passos, de D-7 a D+1, no [runbook](RUNBOOK-DIA-D.md).

## Antes de começar

1. O bot inscreve-te **a ti**, na **tua** conta. Nunca uses as credenciais de outra pessoa nem os ficheiros `.env`, `auth.json` ou `config.json` de um colega: são dele.
2. Confirma que o regulamento da tua faculdade permite automatizar a inscrição. É por tua conta e risco; o projeto não é oficial.
3. Foi feito e testado com um aluno e as UCs dele. Noutro curso ou faculdade o site pode ter diferenças que ninguém viu: por isso o bot só simula até tu decidires o contrário.

## Instalar

1. Instala o [Node.js](https://nodejs.org) 18 ou superior.
2. Na pasta do projeto: `npm install` e depois `npx playwright install chromium`.
3. Confirma que tudo está bem com `npm test`.

## Configurar

1. Copia `.env.example` para `.env` e preenche só o teu utilizador e a tua palavra-passe. Deixa `DRY_RUN=true`.
2. Copia `config.example.json` para `config.json`.
3. Corre `npm run configurar`: lê a tua lista de UCs (só leitura, uma de cada vez, com pausa) e escreve `config.proposto.json` com os nomes exatos e as turmas oferecidas. Nunca toca no `config.json`.
4. Passa para o `config.json`, à mão, o que queres, e substitui cada «PREENCHER» pelas turmas por ordem de preferência. Define o dia e a hora em que as inscrições abrem. O bot não arranca com «PREENCHER» por resolver.

## Testar sem risco

1. `npm run preflight` verifica a configuração, as credenciais e o relógio; com `-- --login` testa também o login, as UCs e as turmas reais, sem gravar.
2. `npm run verificar` e `npm run otimizar` só leem: avisam de sobreposições de horário e sugerem turmas.
3. `npm run mock` arranca um site de brincar na tua máquina, para ensaiares sem tocar no real.
4. O bot **simula por omissão**: faz tudo menos o clique final em «Gravar». O arranque diz «SIMULAÇÃO» no registo e no push.

## O que nunca partilhar

Estes ficheiros têm a tua palavra-passe, a tua sessão ou os teus dados pessoais. Não os envies a ninguém, não os ponhas no GitHub, num zip nem numa conversa:

- `.env` (credenciais)
- `auth.json` (a tua sessão)
- `config.json` (as tuas UCs e turmas)
- `estado.json` (o estado de cada inscrição)
- `capturas/`, `screenshots/`, `debug/` e os registos `*.log`

O `.gitignore` e as entregas já os deixam de fora. Se algum deles chegou a sair da tua máquina, muda a palavra-passe do InforEstudante.

## No dia

Segue o [runbook](RUNBOOK-DIA-D.md), que também explica como se passa da simulação à gravação real e como voltar atrás. Não procures atalhos: um aviso vermelho bloqueia a inscrição de propósito.

## Se algo correr mal

1. `npm run estado` mostra a fase de cada UC. Uma UC **incerta** (gravou e não confirmou) verifica-se à mão no site antes de qualquer nova tentativa.
2. `npm run relatorio -- --posmortem` diz o que correu mal e o que fazer, por ordem de urgência.
3. Para pedir ajuda a alguém, `npm run diagnostico` cria um zip com o texto mascarado e sem imagens. Lê-o antes de o enviares.
