# Instalar noutro computador (release privada)

Para instalar o bot noutro computador teu, ou para um colega o instalar no dele. Os passos de configuração e de teste sem risco estão em [OUTRO-ALUNO.md](OUTRO-ALUNO.md); aqui fica só o que é específico de mudar de máquina. A release é o zip que o `scripts/preparar-release.js` constrói com `git archive` a partir da tag: não leva segredos, e não deve ser servida num endereço aberto a quem não conheças.

## O que vem na release e o que não vem

- **Vem:** o código, os testes, as fixtures anonimizadas, os exemplos (`.env.example`, `config.example.json`) e os documentos.
- **Nunca vem, e cada pessoa cria o seu:** `.env`, `config.json` (ou `configs/<perfil>.json`), `auth.json`, `estado.json`, `capturas/`, `outputs/` e os registos. São da conta de quem os criou; não os copies de uma máquina para outra nem de um colega.
- O `auth.json` é uma sessão da conta. Na máquina nova faz um login novo (`npm run login-manual`) em vez de o copiares.

## Com um comando (macOS e Linux)

**Ainda não há uma versão stable**, por isso ainda não há instalação pública: por agora, o sniper é só para os beta testers. Inscreve-te em https://rodrigonascimento.dev/testers; quando o acesso for aprovado (o dono aprova no painel `/dev` do site, também a si próprio), instalas com o comando abaixo. O instalador mostra um código: confirma-o na tua conta, em https://rodrigonascimento.dev/ligar, e o computador fica ligado. Não há chaves para copiar.

```bash
curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash
```

Quando houver uma versão stable, o comando público é:

```bash
curl -fsSL https://rodrigonascimento.dev/instalar.sh | bash
```

O instalador traz o Node.js se faltar, descarrega a release mais recente, confere o sha256 e a assinatura antes de extrair, instala em `~/sniper` e abre a CLI. Depois segue do passo 3 abaixo (o `.env`, o `config.json` e o login).

## Passos (à mão)

1. Instala o [Node.js](https://nodejs.org) 22 ou superior.
2. Descompacta a release, entra na pasta e corre `npm install` e depois `npx playwright install chromium`.
3. Cria o `.env` e o `config.json` a partir dos exemplos (ver [OUTRO-ALUNO.md](OUTRO-ALUNO.md), «Configurar»). Deixa `DRY_RUN=true`.
4. `npm run login-manual` e faz o login à mão.
5. `npm run check` (testes, tipos e o resto das verificações do projeto) e `npm run preflight -- --login`.
6. Para os alertas, preenche o ntfy e, se quiseres, o email no `.env` e no `config.json`, e testa com `npm run preflight -- --ntfy --email`. Cada pessoa usa o seu tópico e a sua chave; não reutilizes os de outra.

## O que só funciona no macOS hoje

- **Os comandos de leitura e de simulação** (`preflight`, `verificar`, `otimizar`, `ics`, `mock`, `ensaio`, `relatorio`) usam só o Node e o Playwright.
- **O `agendar`, que corre sozinho no dia D, só arranca no macOS.** A guarda do computador (`src/hostGuard.js`, com o adaptador do macOS em `src/hostMacos.js`) pergunta ao macOS se está ligado à corrente (`pmset`) e se o `caffeinate` está a manter o computador acordado, e recusa tudo o resto. Num Windows ou Linux o `agendar` não arranca; correr `inscrever-agora` à mão continua possível.
- **O arranque automático** (`docs/AUTOMACAO-MACOS.md`) usa o `launchd`. O ficheiro `docs/pt.sniper.agendar.plist` traz caminhos `/CAMINHO/...` que tens de substituir pelos da nova máquina (o `node`, a pasta do projeto e a pasta de registos); o documento diz como e como confirmar com `plutil -lint`.

## Antes do dia D, na máquina nova

- Repete o ensaio: `npm run ensaio` e, no macOS, o arranque pelo `launchd` com o carregador desligado, para ver o aviso do A2 chegar.
- Só uma máquina de cada vez corre o `agendar` na mesma conta: o bloqueio (`agendador.lock`) é local, não protege duas máquinas. Mantém a outra desligada ou sem o `agendar` carregado.
