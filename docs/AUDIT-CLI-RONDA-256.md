# Auditoria C5.2, ronda 256 (só leitura, sem código): a CLI

Data: 2026-12-05. Âmbito (D200, aceite com `ok`): correção, segurança e isolamento do núcleo da CLI (`cli/`), a continuar a `docs/AUDIT-UX-CLI-RONDA-188.md` (que é de experiência). Árvore: o zip da ronda 255. **Nenhum ficheiro de código nem de teste foi alterado**; só este relatório e os docs. As reproduções correram numa pasta temporária fora do projeto, com um `.env` e um `agendador.log` escritos para o efeito (nunca se leu um ficheiro real do dono, regra 2).

## Como foi feito, e o que não foi

- **Lido por inteiro:** `cli/src/automacao.js`, `escrever-env.js`, `gravar-escolhas.js`, `credenciais.js`, `modo-do-registo.js`, `ensaio.js` (o lançador e a limpeza de linhas) e a parte de `entrada.js` que escolhe o modo e o terminal (linhas 55 a 130).
- **Lido em parte:** `dados-tatico-real.js` (modo, PID, limpeza de campos), `dados-estado.js` (leitura do fim do registo), `consola.js` (cabeçalho), `paleta.js` (cabeçalho e lista de comandos), `assistente.js` e `configurar.js` (os lançadores). Mais `grep` sobre `cli/src/` à procura de processos filhos, escritas, caminhos relativos, leituras de `process.env` e imports do núcleo.
- **Não lido:** os ecrãs (`ecra-tatico-*.js`, `pecas-taticas.js`, `mapa-ecras.js`, `onboarding.js`, `trilho.js`), o tema, o movimento, o título da janela e o `fundo-terminal.js` (só o `grep` dos processos). Não se viu a CLI num terminal real.
- **Corrido:** `npm --prefix cli test` (879 de 879) e `npm test` na raiz (722 de 722), só para ter o ponto de partida; e as duas reproduções do C1 e a leitura do registo do C5.
- **Não corrido:** o `npm audit`, o mock, o site real, o macOS (`osascript`, `pmset`, `launchctl`), o Windows e o Linux (G-7 e G-9).

## O que está bem

- **Isolamento do núcleo:** a CLI só importa do núcleo cinco módulos de leitura (`estado.js`, `posmortem.js`, `estadoAgendador.js`, `pontosControlo.js`, `modo.js`) e o `version.mjs`. Tudo o que grava, abre o site ou fala com o utilizador na conta corre como processo filho (`ensaio`, `assistente`, `configurar`), sem estado partilhado; os filhos têm as suas guardas (`recusarSeAgendadorAtivo`).
- **Nada que grava inscrições a partir da paleta:** a lista da `paleta.js` é fixa e só mostra o comando, nunca o executa (D103, D104).
- **Administrador (`osascript`):** o único comando é `pmset schedule [cancel] wakeorpoweron <data>`, validado por inteiro (comando, argumentos e a data pela expressão `DATA_PMSET`); os valores vão em aspas já validadas, por isso não há injeção. Um pedido com mais de 8 despertares ou com um item recusado não corre nenhum. A palavra-passe do administrador nunca passa pela CLI.
- **Plist:** os três caminhos têm de ser absolutos e sem controlos, e escapam-se para XML.
- **Credenciais:** `escrever-env.js` só toca nas duas linhas, escreve num temporário novo com 0600 (`wx`), troca por `rename`, não substitui um valor preenchido sem pedido e os erros levam só códigos fixos; `credenciais.js` só devolve «sim» ou «não».
- **`gravar-escolhas.js`:** recusa qualquer ficheiro que não seja `config.proposto.json`, relê-o antes de gravar e recusa se a oferta já não é a que o dono viu.
- **Texto que vem de fora:** as linhas do ensaio, do assistente, do configurar e da CONSOLA passam por `limparLinha`, e os campos do ecrã tático por `limpo`; testei a CONSOLA com um registo que traz escapes (cor, título da janela, limpar o ecrã) e a saída vem limpa.

## Achados

Gravidade: **alta** pode esconder uma gravação real ou pôr a regra 1 em causa; **média** deve ficar resolvida antes de confiar no dia D; **baixa** é arrumação.

### C1, alta: o modo que a CLI mostra não lê o `.env`

- **Evidência:** `cli/src/entrada.js:64-69` (`modoEscolhido`) decide pelo `--modo`, depois pela última linha de arranque do `agendador.log` e, sem ela, pelo `DRY_RUN` do **ambiente do processo**; a CLI não carrega o `.env` (nenhum `dotenv` em `cli/src/`; o `escrever-env` só mexe nas credenciais). O agendador e o `inscrever` carregam-no. Quem escreve `DRY_RUN=false` no `.env`, como a mensagem do núcleo manda, não o tem no ambiente.
- **Reproduzido** (pasta temporária, `.env` com `DRY_RUN=false`, sem registo): `node cli/src/principal.js` escreve `Sniper · SIMULAÇÃO`; com `DRY_RUN=false` exportado no shell escreve `GRAVAÇÃO REAL`.
- **Cenário:** é o caminho normal do dono: muda o `.env` para gravar a sério e abre a CLI antes de o bot arrancar; o registo ou não existe, ou a última corrida foi em simulação. A CLI diz SIMULAÇÃO e o agendador vai gravar a sério. É o erro que o código diz querer evitar («na dúvida mostra GRAVAÇÃO REAL», regra 1), e o que o modo sempre visível (D90) existe para impedir. O contrário (CLI a dizer gravação com o bot em simulação) é seguro e não conta.
- **Também:** o `--modo simulacao` (D100) manda sobre tudo, mesmo com dados reais; serve para o aspeto e a demonstração, mas num ecrã com dados reais mostra o modo falso sem aviso.
- **Sugestão:** o modo é o pior caso entre três fontes: o registo, o `DRY_RUN` do `.env` (só essa chave, pelo `parseEnv`, com o ambiente a mandar como o `dotenv` faz) e o ambiente; basta uma dizer gravação para a CLI dizer gravação, e a regra do núcleo (`modoDeGravacao`) decide cada fonte. (D261) O `--modo` só vale com `--demo`, ou, se o dono o quiser com dados reais, o ecrã escreve «(forçado)». Teste primeiro: o caso reproduzido acima.

### C2, média: os caminhos da CLI são relativos à pasta de onde se corre

- **Evidência:** `entrada.js:83-85` (`escreverNoEnv`: `caminho: '.env'` e `.env.example`), `credenciais.js:20` (`'.env'`), `gravar-escolhas.js` (`NOME_DA_PROPOSTA` relativo), `dados-estado.js:88` e `dados-tatico-real.js:210` (`agendador.log`), `ensaio.js:61` (`cwd = process.cwd()` para o filho). A `automacao.js`, ao contrário, usa a raiz do projeto (`raizDoProjeto`).
- **Cenário:** corrida de outra pasta (`node ~/sniper/cli/src/principal.js`), a CLI vê «sem credenciais» e, se o dono as escrever no ecrã (`c`), cria um `.env` novo nessa pasta, com a palavra-passe, fora de tudo o que a `chicla.policy.json` e o `.gitignore` cobrem; o bot não o lê. Os filhos do ensaio, assistente e configurar também arrancam nessa pasta. Com `npm run cli` na raiz não acontece. **Não corri** a escrita; está lido no código.
- **Sugestão:** resolver tudo pela raiz do projeto (a de `automacao.js`), como se fez nos retratos (N6, R254); ou a CLI recusar arrancar quando a pasta atual não tem o `package.json` do Sniper. Um teste com a pasta atual trocada.

### C3, baixa: um PID reutilizado faz o ecrã dar o agendador por vivo

- **Evidência:** `dados-tatico-real.js:39-45` (`pidVivoPorOmissao`) só vê se o PID existe (`process.kill(pid, 0)`); a CLI não usa o `iniciadoEm` do estado do agendador nem do `agendador.lock`.
- **Cenário:** o agendador morre e o sistema dá o PID a outro processo; o ecrã não acusa «parado» (só acusa com `ESRCH`) e pode mostrar EM POSIÇÃO. Falha para o lado de menos aviso, mas o aviso é o que o dono vê antes da hora H.
- **Sugestão:** reaproveitar o `inicioDoProcesso` que o `lock.js` ganhou na R255 (N4), em vez de uma segunda versão; só onde há `ps`.

### C4, baixa: as escritas da CLI trocam por `rename` sem `fsync`

- **Evidência:** `escrever-env.js:77-78`, `gravar-escolhas.js:53-54` e `automacao.js:242-244` (o plist, com um temporário de nome fixo, `.tmp`).
- **Cenário:** é a mesma classe do N3 (R253): numa falha de energia o `.env` ou a proposta podem ficar vazios. No `.env` custa as credenciais, que o dono volta a escrever; falha fechado (o bot não entra sem credenciais), por isso é arrumação.
- **Sugestão:** o mesmo `fsync` do ficheiro antes do `rename` e da pasta depois; um ajudante só, com o `sistema` injetável que já existe.

### C5, informação: o texto que vem do site não é limpo na camada de dados

- **Evidência:** `lerDadosEstado` (`dados-estado.js:88`) devolve as linhas do registo tal como estão (reproduzido: os escapes chegam ao objeto). Hoje nenhum ecrã as desenha sem passar por `limparLinha` ou `limpo` (a CONSOLA limpa; o resumo ao sair limpa; o ecrã tático usa `lerDadosTatico`), por isso **não há achado**.
- **Fica anotado** para quem ligar `registo` a um ecrã novo: limpar na leitura (camada de dados) e não só na apresentação. Não mexo sem resposta (decisão D262). **Feito na R261 (C5.3)** a pedido do dono: `lerDadosEstado` limpa o registo na leitura.

## Ordem de correção sugerida (D260)

1. **C1** primeiro, uma ronda pequena (o mais perigoso: esconde uma gravação real).
2. **C2** (caminhos pela raiz do projeto).
3. **C3 + C4** juntos, ou separados se passarem a regra dos três ficheiros.
4. **C5** só se o dono quiser a limpeza na leitura (D262).

## O que se repete a cada correção

Teste primeiro e visto a falhar; um mutante por garantia; nenhuma gravação real; e, no C1, uma verificação feita por outra coisa que o código que a produz: correr a CLI de verdade numa pasta temporária com um `.env` de teste, como aqui.
