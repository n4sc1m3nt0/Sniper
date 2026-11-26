# Audit final, ronda 71 (só leitura, sem código)

Data: 2026-11-26. Âmbito: o D56 (ROADMAP, fase 1). Nenhum ficheiro de código foi alterado nesta ronda; só este relatório, o ROADMAP, o estado e o CHANGELOG.

## Como foi feito, e o que não foi

- Li o código de `src/agendar.js`, `src/hostGuard.js`, `src/modo.js` e os sítios de `src/inscrever.js` que gravam; corri `npm audit`, varri a árvore por segredos e comparei a documentação com o código nos pontos abaixo.
- A evidência do Mac vem do que o dono colou a 2026-11-26 (`npm run check`, `ensaio-caos`, `ensaio`, `configurar`, `preflight -- --login`, o LaunchAgent, `ps` e `pmset`). Não a repeti: não tenho macOS.
- **Não verificado:** o histórico do git (o zip não traz `.git`; os comandos para o dono estão no fim), a versão do macOS do dono (o `node` é o 26.10.0 do Homebrew), e qualquer coisa contra o site real.
- **Não li** `.env`, `auth.json`, `estado.json`, `config.json`, logs, `screenshots/`, `debug/` nem `capturas/`.

## O que está bem

- **Caminhos que gravam:** só `clicarConfirmar` (`src/inscrever.js`) clica em «Gravar». As duas rotas (`opcoes` e `perfis`) passam por ela. `DRY_RUN` só grava com `false` escrito (`src/modo.js`, D28); qualquer outro valor simula. Nenhum outro ficheiro de `src/` tem o clique.
- **`npm audit`:** 0 vulnerabilidades (9 pacotes).
- **Segredos na árvore:** nenhum padrão de URL de monitor, tópico ntfy, chave privada ou chave de API; nenhum `.env`, `auth.json`, `estado.json`, `config.json` nem `.pem`/`.key` no zip.
- **Configuração:** os campos documentados no README existem em `src/config.js` (`timeoutEsperaMinutos` global e por UC incluídos). Só conferi os principais; não percorri campo a campo.

## Achados

Gravidade: **alta** impede o dia D ou falha em silêncio; **média** engana ou dá trabalho; **baixa** é arrumação.

### A1 — alta — o Caffeinate falha sempre num Mac real (o `hostGuard` procura o processo pai errado)

- **Evidência (Mac do dono, Terminal, `caffeinate -i node …`):** o pai do `node` é `/bin/zsh`, não o `caffeinate`. O `pmset -g assertions` mostra o `caffeinate` como processo **irmão** (pid 74961) com `PreventUserIdleSystemSleep` «on behalf of node (pid 74960)». O `node` ficou com o pid de quem lançou o `caffeinate`. O sono está mesmo impedido; o `hostGuard` é que olha para o sítio errado.
- **Código:** `src/hostGuard.js` sobe a cadeia de pais com `ps` à procura de `comm` = `caffeinate`.
- **Efeito:** NO-GO em todos os arranques, também ligado à corrente e a seguir o `docs/AUTOMACAO-MACOS.md`.
- **Porque os testes não viram:** `test/host.test.js` simula um `ps` em que o `caffeinate` é pai. Nenhum teste viu a saída de um Mac real.
- **Documentação:** `docs/AUTOMACAO-MACOS.md` (linha 30) diz «o processo pai é `caffeinate`».
- **Sugestão (ronda de correção e bot inteligente):** verificar a asserção em vez do pai: `pmset -g assertions`, uma linha «asserting on behalf of … (pid <o pid do bot>)» do tipo `PreventUserIdleSystemSleep` (ou `PreventSystemSleep`). Ou o próprio bot segura a sua asserção (`caffeinate -i -w <pid>` e confirma que o filho vive), o que o torna independente de quem o lançou (Terminal, `npm`, launchd). O teste novo usa a saída real, anonimizada, como fixture (regra 3). **Incerto:** não sei se o formato do `pmset` é estável entre versões do macOS, nem como se comporta debaixo do launchd (não correu até ao fim).

### A2 — alta — um NO-GO no arranque é silencioso e definitivo

- **Evidência:** `src/agendar.js`, linhas 159-160 (relógio do servidor) e 164-167 (host): escrevem no log e fazem `return`. O processo termina com código 0 (o launchd mostrou `last exit code = 0`), por isso o `KeepAlive/SuccessfulExit=false` do plist não o relança. Sem push, e o heartbeat só arranca em T-60 (linha 177), que nunca chega.
- **Efeito:** com o A1 corrigido, uma falha passageira à hora do arranque (Mac a bateria, rede em baixo) mata o agendador, possivelmente semanas antes do dia D, sem avisar ninguém. Hoje, com o A1, acontece sempre.
- **Sugestão:** à partida, esperar e repetir a verificação (por exemplo a cada minuto) até T-60, com um único push a dizer o que falta; só desistir no T-60, onde o semáforo já avisa por push. Para o bot inteligente: nunca sair em silêncio nem assumir como foi lançado.

### A3 — média — o LaunchAgent do modelo não carrega com o projeto em `~/Documents`

- **Evidência:** `launchctl bootstrap` deu «Input/output error» (5) com os logs em `~/Documents/…`; com os logs em `/tmp` carregou. Plist válido (`plutil`), sem placeholders, serviço não desativado, ficheiros presentes.
- **Documentação:** `docs/AUTOMACAO-MACOS.md` e `docs/pt.inforestudante.bot.agendar.plist` põem os logs na pasta do projeto e não avisam das pastas protegidas do macOS.
- **Sugestão:** modelo com logs em `~/Library/Logs/inforestudante-bot/` (pasta criada à mão) e um aviso no documento. **Por testar:** o `WorkingDirectory` em `~/Documents` pode falhar em tempo de execução («Operation not permitted»); a alternativa é o projeto fora dessa pasta. Uma execução completa sob o launchd continua por ver.
- **Atualização (ronda 74):** o `WorkingDirectory` em `~/Documents` **funciona** sob o launchd: no teste do dono com os logs em `/tmp`, o agendador leu o `config.json`, obteve o lock e correu as verificações, tudo dentro da pasta do projeto. O problema era só os ficheiros de log do launchd dentro de `~/Documents`. Corrigido na ronda 74 (plist e documento). Continua por ver uma execução completa sob o launchd com o A1 e o A2 corrigidos.

### A4 — média — o `ensaio` diz «FALHOU» quando a 1.ª opção já é a turma inscrita (D66)

- **Evidência:** 5 UCs «FALHOU (turma alvo não encontrada)», 1 «OK» (Análise Matemática II). As turmas «não encontradas» (TP2, TP2, TP9, TP1, TP2) são as linhas `[desativada] [marcada]`, que o ensaio nunca toca (`src/testarFluxoSemelhante.js`, usa `uc.opcoes[0]`).
- **Efeito:** o ensaio só exerceu 1 UC de 6 e o resultado engana.
- **Sugestão:** dizer «já inscrito» em vez de falha, e/ou ensaiar a primeira opção com checkbox ativa. O ensaio não mexeu em nada (restaurou o «Ver Horário» em todas) e não clicou em «Gravar».
- **Atualização (ronda 76, D73):** corrigido só o primeiro ponto: a linha `[desativada] [marcada]` da turma alvo passa a «JÁ INSCRITO (…não ensaiada)» e o resumo conta quantas UCs foram mesmo ensaiadas. Uma turma alvo desativada e **não** marcada continua a ser falha (não é «já inscrito»). A segunda opção (ensaiar a opção seguinte) não foi feita. Por ver numa corrida real do `ensaio` no Mac.

### A5 — baixa — zips e ficheiros de trabalho na raiz sem regra

- **Evidência:** o `chicla check-manifest` aponta `Arquivo.zip`, `agendador.log`, `fixtures-real-2026-11-26.zip`, `otimizacao-*.json` e `teste-fluxo-*.log` fora do manifesto, e 6 ficheiros do manifesto ainda fora do git (`docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/status/status-archive-done-3-3.md`, `docs/archive/status/status-archive-done-6-6.md`, `docs/pt.inforestudante.bot.agendar.plist`, `test/host.test.js`, `test/vigia-transicoes.test.js`).
- **Código:** o `.gitignore` cobre `*.log` e `otimizacao-*.json`, mas só `diagnostico-*.zip`; um `git add .` levaria os outros zips. O `chicla.policy.json` também não os nomeia.
- **Sugestão:** `*.zip` no `.gitignore`. A mudança ao `chicla.policy.json` é regra do projeto: só com o `ok` do dono.
- **Atualização (ronda 77, D71):** feito: `*.zip` no `.gitignore` (substitui `diagnostico-*.zip`) e `test/gitignore-zips.test.js`. O `chicla.policy.json` não mudou (D74 aberta). Os ficheiros ainda fora do git (lista acima) são do dono: `git add` dos que quiser.

## Por correr ou por fechar (do dono, nada marcado feito aqui)

- G-4 (primeira gravação real, se a D1 a permitir) e G-5 (go/no-go do dia D): abertas.
- LaunchAgent: uma execução completa sob o launchd; e o teste da corrente em casa, ligado à corrente, depois do A1 corrigido (fora de casa só se vê o ramo de falha).
- Medir quanto demora abrir uma página com o limite de 2 pedidos/s (nota 2): não há comando dedicado e o `preflight` não a mede.
- `pmset schedule wakeorpoweron` (acordar o Mac): não foi ensaiado.
- `vigia` no site real: o CHANGELOG das rondas 57 e 58 diz que não foi corrido; não sei se o dono o correu depois.
- Uma execução real de `inscrever` nunca foi feita, por desenho (D1).

## Histórico do git, para o dono correr (os comandos só imprimem hashes e contagens, nunca valores)

```bash
git log --all --oneline -- .env auth.json estado.json config.json
git log --all -p -S'hc-ping.com/' --oneline | grep -c 'hc-ping.com/[A-Za-z0-9-]'
git log --all -p -S'ntfy.sh/' --oneline | grep -c 'ntfy.sh/[A-Za-z0-9_-]'
```

Se algum devolver hashes ou uma contagem acima de 0, para e diz-me só isso; não colar o conteúdo.

## Ordem proposta para a correção

Cada ronda cabe na regra «cerca de 3 ficheiros e 200 linhas»; o D56 falava numa única ronda de correção, o que não cabe. Ver a decisão D69.

1. **R72:** A1 (`hostGuard`, teste com a saída real do `pmset`, uma linha no documento).
2. **R73:** A2 (esperar e repetir no arranque, push uma vez).
3. **R74:** A3 (modelo do plist e documento).
4. **Depois:** A4 e A5.
