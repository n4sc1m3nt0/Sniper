# Mockup do novo aspeto da CLI

> **ARQUIVO (R144, D157).** O mockup HTML deixou de ser o alvo visual da CLI: o modelo novo é a linguagem tática, feita em React Ink de raiz (`docs/modelo/LEIA-ME.md`). Estes ficheiros e este confronto com o núcleo ficam como estavam, para consulta e para o histórico; a 1.ª versão continua presa por hash (`cli/test/mockup-v2.test.js`) e não há versões novas em HTML. O que o confronto diz sobre o **núcleo** (D132 a D141) continua a servir; o que diz sobre o **desenho** já não manda.

> **Nota (R135, R136):** o projeto passou a chamar-se **Sniper** (D143). O cabeçalho dos ecrãs da **2.ª versão** (`ASPETO-DA-CLI-v2.html`) diz agora `Sniper`, num só nome com o degradé (D146, R136). A **1.ª versão** (`ASPETO-DA-CLI.html`) fica intacta, como a D141 manda (o teste prende-a por hash), e mantém o nome antigo («InforEstudante Bot»). O ecrã claro e os fundos de realce da 2.ª versão são os de `cli/src/tema.js`, comparados em `cli/test/mockup-v2.test.js`.

Ronda 130. Referência de consulta para a reescrita da CLI (C3.8). **É o alvo visual, não o plano:** o plano está em `docs/PLANO-CLI-NOVA.md`; as decisões D132 a D141 abaixo foram aceites na R131 (as sugestões, tal como estão escritas). Enquanto isso, onde este mockup e o `docs/DESIGN-CLI.md` diferirem, a decisão correspondente diz qual manda.

## Galeria em Ink (R143, D153)

**Desde a R173 (T8, D182) a galeria `--mockup` já não existe: foi apagada com o estilo antigo; o que se segue descreve o que ela mostrava.** Antes, `npm run cli -- --mockup` abria, no terminal, o mockup em React Ink: um índice dos 20 ecrãs da 2.ª versão (↑↓ e Enter) e cada ecrã (← → muda, `i` volta ao índice, `q` sai; `--tema claro` mostra o tema claro). Os ecrãs **desenhados** usam os componentes reais com dados fixos (R143: 6, 18 e 19, que o confronto da R130 dá como iguais); os restantes mostram uma ficha com o que o mockup mostra e as decisões de que dependem. O catálogo e os dados fixos estão em `cli/src/mockup-catalogo.js`; nada daí é estado real. Os HTML ficam só como arquivo: não há versões novas em HTML.

## 2.ª versão (R133)

`ASPETO-DA-CLI-v2.html` é a 1.ª com os acertos que o núcleo obriga (D141), gerada a partir dela; a 1.ª fica como o dono a fez (o `cli/test/mockup-v2.test.js` prende-a pelo hash). Tem 20 ecrãs: os 19 mais o **2b**. O que mudou: **2** (simulação: «5 de 5 simuladas · nada gravado», sem verde; D132) e **2b** (o mesmo «tudo feito» em gravação real, com as confirmadas); **2** e **2b** em estado «terminou» (painel «Execução», «Processo parado», sem «Agora», «Próxima ronda» nem «ao vivo»; D133); **2, 2b, 3 e 4** com as seis verificações reais, a latência à parte (D135); **3, 11 e 12** com o texto da incerta que o núcleo cumpre e sem «tentativas» (D137); **7** («Falta arrancar o agendador: npm run agendar», «4 de 4 passos»); **8** (`agendador.log`); **13** (`: rel`, 1 comando); **14** («liga o computador à corrente», 5/6 com o «Computador» a falhar). **D136 (R133b):** a consola e o «Registo» dos ecrãs 2, 2b, 3, 4, 9 e 12 só têm linhas que o núcleo escreve (sem `REQ`, `T-120`, «Lista lida»; com as frases reais). **Por tratar:** os tons claros dos fundos (R134 do plano). A tabela abaixo e o resto deste ficheiro descrevem a 1.ª versão.

## O que é

- `ASPETO-DA-CLI.html`: o ficheiro que o dono fez (exportado do Claude Design), **sem uma única alteração**; guarda-se tal e qual. Abre-se com duplo clique, no browser, sem rede: tem as fontes JetBrains Mono dentro (a licença OFL vem no comentário do início do ficheiro; não a tirar). Abriu sem erros num Chromium, com os 19 ecrãs.
- 19 ecrãs de 800 px de largura, cada um um terminal desenhado em HTML. A numeração abaixo é a do mockup (não é a ordem em que aparecem na página: primeiro vêm os quatro passos do primeiro arranque).
- Como se confrontou: leitura do texto e das cores de cada ecrã contra `cli/src/` e `src/`. **Só leitura**; nada se correu contra o site real; não comparei pixels com a CLI de hoje.
- Os testes `cli/test/mockup.test.js` (4) prendem o que está confirmado: o ficheiro e os 19 ecrãs, a paleta escura igual à de `cli/src/tema.js`, o ecrã claro a diferir dela, e este índice completo. O que ainda não bate não tem teste: é uma decisão.

## Os 19 ecrãs

| Ecrã | O que mostra | Confronto |
| --- | --- | --- |
| 1 · Primeiro arranque, passo 1 | boas-vindas, passos «Conta · Turmas · Ensaio · Pronto», utilizador e palavra-passe, modo | texto novo; teclas `Tab` e `Esc salta` (o código usa `s`) → D141 |
| 5 · Primeiro arranque, passo 2: turmas | uma UC de cada vez, ordem de preferência, dia e hora, «Já escolhidas» | dia e hora não existem na proposta → D139 |
| 6 · Primeiro arranque, passo 3: ensaio | o que o ensaio faz e escreve, pedido do «sim» | bate com `ecra-ensaio.js` |
| 7 · Primeiro arranque, passo 4: pronto | resumo dos quatro passos, «Ensaio ✔ 5 de 5» | o ensaio não fica guardado → D138; «o bot fica a vigiar» → D137 |
| 2 · Estado, tudo feito (escuro) | «5 de 5 confirmadas» em simulação, verificações 6/6, agora, controlo, registo, consola | D132, D133, D134, D135, D136 |
| 3 · Estado, uma incerta, gravação real (claro) | uma gravação incerta, «a reconciliar com a lista» | texto da incerta → D137; tons claros → D140 |
| 4 · Estado, à espera da abertura (escuro) | contagem decrescente e pontos T-60, T-10, T-2 | D134, D136 |
| 8 · Detalhes técnicos (tecla d) | fase, categoria, turmas por UC; ficheiros | `logs/` não existe → D141 |
| 9 · Ensaio a correr (tecla e) | progresso por UC, painel «Segurança», registo do ensaio | linhas do registo traduzidas → D136 |
| 10 · Resumo do ensaio, com uma falha | totais, motivo da falha, «Ficou tudo como estava», «Escrito nesta pasta» | totais bate com `cli/src/ensaio.js`; motivo em português → D136 |
| 11 · Porquê isto? (tecla ?) | ajuda com símbolos, modo, barra de cima, incerta | texto da incerta → D137 |
| 12 · Consola inteira (tecla l) | registo cru, só leitura, com máscara | tecla `l` nova; máscara → D136 |
| 13 · Paleta de comandos (tecla :) | pesquisa e comando equivalente | `est` devolve 1 comando, não 5 → D141 |
| 14 · O bot parou (vermelho) | porquê, o que fazer, UCs «não vai inscrever» | texto da «Corrente» → D141; «5/6» → D135 |
| 15 · O ensaio falhou (login) | erro e registo do ensaio | bate com `ecra-ensaio.js` |
| 16 · Credenciais já preenchidas | Enter substitui, Esc mantém | bate com D110 |
| 17 · Escolher turmas, fim | ordem escolhida, `g` grava em `config.proposto.json` | bateu com o `ecra-turmas.js` antigo (apagado na R175; a leitura da proposta está em `proposta.js`) |
| 18 · Ensaio bloqueado | grupos por escolher | bate (texto igual ao de `app-estado.js`) |
| 19 · Estado, ainda sem progresso | estado vazio | bate |

## O que já bate certo

- **Paleta escura:** os sete papéis (identidade, destaque, dados, sucesso, aviso, erro, secundário) são exatamente os de `cli/src/tema.js` e do `DESIGN-CLI.md`, em todos os ecrãs escuros (testado).
- **Versão:** `v2.0.129` é o `APP_VERSION` de `version.mjs`.
- **Pontos de controlo:** T-60, T-10 e T-2 são os `PONTOS` de `src/pontosControlo.js` (linha 7).
- **Modo:** `simulação ●` e `gravação real ●` seguem `etiquetaDoModo` (`cli/src/modo-do-registo.js`, desde a R175) e a regra de `src/modo.js`.
- **Estados por UC:** `✔ ▲ ○ ✖` correspondem a confirmada, incerta, por fazer e falhada, as categorias de `src/posmortem.js` (linha 11).
- **Frases que já são as do código:** ecrãs 15 («O ensaio parou com um erro (código 1)…», e «Sessão guardada expirou (ou não existia) — a fazer login automático...», que é a linha 246 de `src/testarFluxoSemelhante.js`), 17, 18 e 19; «Faltam 47.0 segundos...» (`src/agendar.js`, linha 83, a cada segundo no último minuto).
- **Ensaio:** o resumo «N de M ensaiadas · K já inscritas · F falhas» é o que `cli/src/ensaio.js` já lê; marcar e restaurar as checkboxes de «Ver Horário», não clicar em Gravar e escrever `auth.json`, `teste-fluxo-….log` e `screenshots/` é o que `src/testarFluxoSemelhante.js` faz.
- **Paleta de comandos:** os mesmos cinco comandos e descrições de `cli/src/paleta.js`; só mostra, nunca executa (D103).
- **Ecrã 14:** existe um NO-GO por falta de corrente (`src/hostGuard.js`, linha 33), o push «VERMELHO, não vai inscrever» (`src/agendar.js`) e, antes de inscrever, nada se grava.

## O que não bate, ou que o núcleo ainda não faz

Cada ponto é uma decisão do dono, com a sugestão do Claude e a razão. Todas aceites na R131 com as sugestões escritas.

**D132 — Simulação nunca é «confirmada» (ecrã 2).** O ecrã mostra «simulação ●» com «5 de 5 confirmadas, sem avisos» e ✔ em todas. No núcleo, uma UC simulada tem `simulado: true` e a categoria é `simulada` (`src/posmortem.js`, linha 12); nunca conta como inscrição, e a CLI de hoje desenha-a como «por fazer» com «simulada, nada gravado» (`cli/src/dados-estado.js`). Sugestão: em simulação o ecrã diz «5 de 5 simuladas · nada gravado» (sem o verde de «confirmadas»), e o mockup ganha uma variante em gravação real para o «tudo feito». Razão: princípio 4 do `DESIGN-CLI.md`, ser honesta; um verde de «inscrito» numa simulação é o erro de leitura mais caro.

**D133 — Depois do último, o bot acaba (ecrã 2).** O mockup mostra «A ver se algo mudou…», «Próxima ronda 28 s», «Processo único, PID 4821» e a consola «ao vivo» com 5 de 5 feitas. No núcleo o ciclo de `src/inscrever.js` (linha 746) sai quando não há UCs pendentes, a pausa entre rondas é de 1,5 s (linha 732, não 30 s), e o agendador liberta o lock e termina. Sugestão: um estado «terminou» (sem «Agora» e sem «Próxima ronda»; «Execução terminada às HH:MM», «Processo: parado»). Razão: não mostrar «ao vivo» o que já acabou.

**D134 — Os painéis novos não têm fonte de dados (ecrãs 2, 3, 4, 14).** «Abertura · 11:30:00» com a contagem, «Verificações», «Agora», «Controlo» e «Próximo ponto» precisam de dados que o núcleo não deixa em lado nenhum: a CLI só lê `estado.json` e o fim de `agendador.log` (`cli/src/dados-estado.js`) e não lê o `config.json` (regra 2). O alvo (`diaExecucao`, `horaExecucao`), o ponto atual, o resultado de cada verificação, o desvio do relógio e a latência vivem só na memória do agendador ou em linhas de texto. Sugestão: uma ronda de núcleo própria, antes da CLI nova, em que o `agendar.js` escreve um ficheiro de estado do agendador (por exemplo `agendador.estado.json`, escrita atómica, sem segredos), com testes; a CLI só o lê. Razão: tirar estes dados do texto do registo é frágil, e ler o `config.json` quebraria a regra 2.

**D135 — As «6 verificações» não são as do núcleo (ecrãs 2, 3, 4, 14).** O mockup conta Sessão, Relógio, Latência, Notificações, Processo e Página. O go/no-go real (`src/agendar.js`, `src/pontosControlo.js`, `src/hostGuard.js`) verifica Sistema, Corrente, Rede, Disco e Sono, mais o login (`preflight --login`), os horários (`verificar`), a deriva das páginas (`deriva`) e o heartbeat. A Latência é uma medida, não uma verificação; o «Processo único» é o lock, que se vê ao arrancar. O ecrã 14 conta «5/6» com a «Corrente» a falhar, que nem está entre as seis. Sugestão: o painel mostra as verificações reais, agrupadas em seis linhas (Computador, Rede e relógio, Sessão, Horários, Página, Monitor e avisos), com a «Corrente» dentro de «Computador»; a latência passa a métrica ao lado. Razão: o «n/6» tem de ser o do go/no-go, senão o verde não quer dizer nada.

**D136 — Registo e consola (ecrãs 2, 3, 4, 9, 10, 12).** O registo do núcleo é «data ISO + mensagem», sem nível e sem linhas de pedidos (`src/agendar.js`, linha 63; os pedidos medem-se em `src/telemetria.js` e só saem no fim da execução, para `outputs/pedidos-*.json`, não para o registo). O mockup mostra `HH:MM:SS.mmm NÍVEL texto`, linhas `REQ GET [caminho] 200 109ms`, «PONTO T-120» (não existe: são T-60, T-10 e T-2), «Faltam 90.0 segundos...» (acima de 60 s o núcleo diz «Faltam 1.5 minutos. A verificar de novo em 30s...») e eventos como «Ronda concluída» e «Lista lida, sem alterações», que nenhuma linha produz. Promete ainda máscara de caminhos, ids e tópico do ntfy; hoje a CLI só corta as linhas à largura (`ultimasLinhas`). Sugestão: a CLI deduz o nível por padrões das mensagens conhecidas, traduz as importantes para o «Registo» em português, e **mascara antes de desenhar** (obrigatório antes de mostrar a consola inteira); o que o núcleo não escreve (`REQ`, «Ronda concluída», T-120) sai do mockup, ou entra com a D134. Razão: regra 2, a consola não pode mostrar segredos, e o mockup não pode mostrar o que nada produz.

**D137 — Textos que afirmam o que o núcleo não faz (ecrãs 2, 3, 7, 11).**
- «confirmada · 2 tentativas»: não há contador de tentativas por UC (o campo `tentativa` de `src/inscrever.js` é a lista de turmas gravadas; só há `gravacoesSemConfirmacao`).
- «O bot não volta a gravar sozinho» (ecrãs 3 e 11): depois de ler a lista, se não mostra nenhuma das turmas, `reconciliarIncerta` (`src/inscrever.js`, linha 225) põe a UC como pendente e volta a gravar; só pára quando a lista mostra parte das turmas ou não se consegue ler (linha 254).
- «O bot fica a vigiar e inscreve-se à hora de abertura» (ecrã 7): a CLI não arranca o agendador; é `npm run agendar` (ou o launchd).

Sugestão: tirar as «tentativas» (nas incertas fica «gravações sem confirmação: N», que existe); a incerta diz «O bot lê primeiro a lista de inscrições. Se a turma lá estiver, fica confirmada; se não estiver, tenta outra vez; se a lista mostrar só parte, pára e pede-te para ver à mão»; o ecrã 7 diz «Falta arrancar o agendador: npm run agendar» enquanto a CLI não o vir a correr (D134). Razão: regra 4 («incerta não é falhada») e honestidade; inventar um contador mexeria no `inscrever.js`, que é o caminho que grava.

**D138 — O ensaio não fica guardado (ecrãs 1, 7, 10).** O ecrã 7 marca «✔ Ensaio · 5 de 5 ensaiadas». A CLI de hoje não guarda o resultado do ensaio, e o `cli/src/onboarding.js` diz de propósito que «Ensaio» e «Pronto» nunca contam como feitos. À parte: o texto das boas-vindas do código diz «Um ensaio contra o mock» (`cli/src/ecra-boas-vindas.js`, linha 13), o que é falso: o ensaio entra no site real, como o ecrã 6 do mockup diz bem. Sugestão: a CLI guarda só o resumo do ensaio (totais e hora) num ficheiro seu em `outputs/`, e «Ensaio» conta como feito só com zero falhas; corrigir já o texto das boas-vindas. Razão: sem isso o passo 3 nunca fica ✔; e dizer «mock» a quem vai entrar no site real é o erro certo no sítio errado.

**D139 — Dia e hora por turma, e o passo por UC (ecrã 5·turmas).** O mockup mostra «quarta 14:00–16:00» em cada turma e conta «UC 4 de 5». A proposta que a CLI lê só tem códigos de turma (`src/configurar.js`, `lerPaginaUC`, linha 77), e o código conta por grupo (UC e tipo de turma), não por UC. Sugestão: ronda própria que traz o horário dos feeds já capturados (`src/horarios.js`) para a proposta; até lá o ecrã mostra só o código, e o contador diz «UC 4 de 5 · TP». É o mesmo trabalho que a D113 deixou de fora (vagas e sobreposições). Razão: o horário existe no núcleo mas não na proposta; mostrá-lo sem fonte seria inventar.

**D140 — Aspeto: tons claros, fundos pintados e degradé (vários ecrãs).** Três diferenças em relação ao `DESIGN-CLI.md`:
- Os sete tons do ecrã claro (ecrã 3) são todos diferentes dos de `cli/src/tema.js` (mais fundos: por exemplo a identidade é `#5B4FB8` e não `#6B5FC7`); os do escuro são iguais.
- O mockup pinta fundos (faixa verde, âmbar, vermelha e azul nos avisos, bloco mais escuro na consola, linha selecionada); a D122 decidiu não pintar fundo, para os terminais do Mac e do JetBrains não divergirem (o JetBrains foi retirado na R142, D154). **Revisto na R132 (D142): os fundos de realce entram, como no mockup.**
- O nome e a linha do cabeçalho têm um degradé lilás-azul (`#C4B5FD` → `#8CC8F0`), que só existe a 24 bits; a D123 rejeitou ornamentos.

Sugestão: adotar os tons claros do mockup (são mais fundos, ganham contraste em fundo branco) e escolher à mão os de 256 e 16 cores; o degradé só a 24 bits, com o lilás liso nas outras profundidades e sem cor. **A parte dos fundos foi substituída na R132 pela D142:** a CLI pinta os fundos de realce do mockup, com fundos escolhidos à mão em 256 e 16 cores e sem fundos sem cor, e o primeiro ecrã com fundos é visto no Mac e no JetBrains antes de seguir.

**D141 — Pequenos acertos ao mockup (sem decisão de design).**
- Ecrã 13: `: est` mostra «5 comandos»; a pesquisa por texto (`filtrarComandos`, D105) devolve só `estado`. Sugestão: corrigir o exemplo do mockup (por exemplo `: rel` → `relatorio`), não passar a pesquisa aproximada.
- Ecrã 8: a pasta `logs/` não existe; o registo é `agendador.log` e `outputs/execucao-*.log`. As capturas estão em `screenshots/`, certo.
- Ecrã 14: «o portátil está na bateria» é um texto novo; o núcleo diz «liga o computador à corrente» (`src/hostGuard.js`, linha 33). Sugestão: manter a frase do núcleo.
- Ecrã 1: `Esc salta`; no código salta-se com `s` (D121). Ecrã 12: a tecla `l` não existe; é nova (consola inteira, só leitura).
- Ecrã 7: «3 de 3 passos feitos» com quatro passos no cabeçalho.
- Cabeçalho: o mockup tem `✦ InforEstudante Bot` sem o contexto do ecrã («Estado», «Arranque»); a CLI de hoje mostra `InforEstudante` e o contexto.

Sugestão: o dono confirma e o Claude entrega o mockup corrigido como segunda versão, sem mexer nesta (fica como o dono a fez). Razão: o mockup é a referência; corrigi-lo é mais barato do que implementar o que o núcleo não faz.

## O que isto muda no plano

O plano de design da CLI nova (`docs/PLANO-CLI-NOVA.md`) fica com três partes: o que se implementa já porque o núcleo o permite (primeiro arranque, ecrãs de turmas, ensaio, paleta, detalhes), o que espera por uma ronda de núcleo (D134, D135, D139) e o que muda no próprio mockup (D132, D133, D137, D141).
