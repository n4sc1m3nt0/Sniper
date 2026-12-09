<!-- CHANGELOG_FINGERPRINT: seq=357 file=SNIPER_PROJECT_STATUS-357.md app_sha256_12=0c29135cd9b5 changelog_sha256_12=f28a2bf92d11 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-289-300.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-301-315.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-316-327.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-328-339.md`

## Round 357 — só docs: o desenho do site e da release (v2.0.357)

O dono planeou o site e a release (HTML no projeto, Vercel, releases do GitHub, `curl` com a última versão e uma mensagem de atualização), pediu «uma maneira *no compromise* de garantir a melhor experiência possível para o utilizador, mantendo o nosso workflow do Chicla e a integração» e, à proposta, disse `ok`. `bump-round --verify` e `check-manifest` limpos à chegada (660/660). Só docs: nenhum ficheiro de código nem de teste mudou.

- **`docs/DESIGN-SITE-E-RELEASE.md` (novo):** o desenho completo. Instalar numa linha e sem pré-requisitos (o Node fixado da D87); atualizar sem riscos (aviso de versão nova sem dados pessoais, nunca sozinha nem perto da hora H, troca atómica, volta atrás, preserva os ficheiros pessoais do `chicla.policy.json`); **assinatura ed25519 do dono, offline**, com a chave pública na CLI e no instalador, para que comprometer a Vercel ou o GitHub não produza uma atualização aceite; notas da versão para o aluno em `docs/releases/`; a página; as funções `api/` que leem a release privada com um token só de leitura que vive só na Vercel; o encaixe no workflow do Chicla (rascunho pelo CI, assinatura e publicação do dono); oito fatias (R1 a R8) e os gates.
- **Decisões:** **D336 a D343 aceites** (`ok`, CLAUDE.md §1b), registadas no `ROADMAP.md`. A **D199** passa a «aceite com o caminho 2 (R263), refinada nas D336 e D337». Três coisas continuam à parte e só com o `ok` do dono: a R8 (muda o `chicla.policy.json`), todos os gates, e a publicação de qualquer release.
- **Docs que mudam:** `ROADMAP.md` (C6.2, C6.3, Fase 8, D199 e a entrada da R357), `docs/PLANO-iA-E-LANCAMENTO.md` (nota no início da secção 3: o texto da R191 fica como história) e o ficheiro de estado (gates **G-25** chaves, **G-26** token na Vercel, **G-27** o ensaio da primeira release; **G-14** revisto; «Next up»).
- **Corrido:** `npm run check` e os testes da raiz. **Não corrido:** o macOS, a CLI num Terminal.app (G-24), o mock end-to-end, o CI. Nada foi construído nem testado do site, da Vercel ou do GitHub; o redirecionamento do `latest.zip` com uma release privada e o `releases/latest` com um token só de leitura estão por ver (G-27). Nenhum gate marcado; nada gravado a sério (regra 1).
- **Notado, não corrigido:** o G-23 (a tag `v2.0.263` e quatro ficheiros) fica desatualizado face à assinatura; o G-27 substitui-o quando a R3 estiver feita. A rotação da chave e a retirada de uma versão com problema de segurança ficam por desenhar.

## Round 356 — só docs: os gates, a «Next up» e as decisões antigas postas em dia (v2.0.356)

O dono pediu `vê o que está em aberto` e, à lista, `faz uma ronda de docs para corrigir`. `bump-round --verify` e `check-manifest` limpos à chegada (660/660). Só docs: nenhum ficheiro de código nem de teste mudou.

- **Gates (ficheiro de estado):** o **G-16** e o **G-20** mandavam correr `npm run assistente`, que desde a R355 é `npm run autopiloto` (falha minha da R355, que deixou o ficheiro de estado de fora da renomeação); corrigidos, com a nota do nome antigo. O **G-24** (a fase de armar no Terminal.app, com um `.env` de teste), referido nas R349 a R354 mas sem linha, ganha-a.
- **«Next up» e Snapshot:** a «Next up» estava parada na R324 (dizia que a próxima era a U15b): passa a **D335** (a próxima tarefa; sugestão: o G-24), com o texto antigo como histórico. O Snapshot, parado na R332, ganha as linhas das R340 a R356 (tiradas dos títulos do CHANGELOG; as R333 a R339 ficam nos arquivos).
- **Decisões antigas (`ROADMAP.md`, `docs/DESIGN-CLI.md`):** D311 (R326), D323 (R341), D324 (R342), D326 (R346) e D328 a D332 (R351) estavam como «aberta» ou «por aceitar» e já tinham sido aceites; passam a «aceite na R…». A «Por decidir (D311)» do `DESIGN-CLI.md` passa a «Decidido». As datas das aceitações vêm das entradas do CHANGELOG e do ficheiro de estado; a D311 pelo ficheiro de estado (R326).
- **Corrido:** `npm run check` e os testes da raiz. **Não corrido:** o macOS, a CLI num Terminal.app (G-24), o mock end-to-end, o CI. Nenhum gate marcado; nada gravado a sério (regra 1).
- **Notado, não corrigido:** o texto de `ROADMAP.md` e do ficheiro de estado das rondas ≤355 continua a dizer «assistente» (é o nome de então); e o ecrã do iA na CLI não repete o aviso de que o autopiloto só prepara e quem grava é o bot (nota da R355).

## Round 355 — o iA passa a «Intelligent Autopilot» e o «assistente» a «autopiloto» (v2.0.355)

O dono perguntou o que achava de mudar o nome do iA para *Intelligent Autopilot* («deixou de ser tanto um assistente e mais um autopiloto com capacidades inteligentes») e, à resposta, disse `Renomeia tudo`; depois pediu `entrega a ronda já`. `npm install` (chicla 0.4.0, `cli/` com `npm ci`); `bump-round --verify` e `check-manifest` limpos à chegada (660/660). A sigla **iA** não muda: só a expansão (era *Intelligent Auto*, D204).

- **Código:** «assistente» passa a «autopiloto» em `src/` e `cli/src/`: ficheiros (`src/autopiloto.js`, `src/autopiloto-cli.js`, `cli/src/autopiloto.js`, `cli/src/ecra-autopiloto.js`), identificadores (`EcraAutopiloto`, `FluxoAutopiloto`, `comAutopiloto`, `lancarAutopiloto`...), o script `npm run autopiloto` (era `npm run assistente`), a tecla/ecrã `autopiloto` no mapa, na paleta e no trilho, os títulos («AUTOPILOTO · …») e os textos. A regex de cor do iA em `cli/src/pecas.js` passa a `[Aa]utopiloto|AUTOPILOTO|iA`.
- **Docs:** `README.md` (com uma frase nova: o iA prepara, agenda e vigia, o utilizador autoriza com um «sim» e quem grava é o bot; continua a não ser inteligência artificial), `ROADMAP.md`, `docs/DESIGN-iA.md`, `docs/PLANO-iA-E-LANCAMENTO.md`, `docs/DESIGN-CLI.md`, `docs/PLANO-VARIOS-SISTEMAS.md`.
- **Testes:** os ficheiros e as frases dos testes seguem o nome novo (nenhum teste novo: é uma renomeação, as guardas existentes é que a vigiam, incluindo o da cor do iA, que apanhou a regex esquecida). Raiz 981/981, `cli` 1261/1261 (a 1.ª corrida deu 1260: a falha era a regex da cor; corrigida, a suite completa voltou a correr e deu 1261), `tsc` e `npm run check` limpos.
- **Fica como estava (histórico):** `CHANGELOG.md` (rondas anteriores), `docs/archive/`, `docs/AUDIT-*` e as entradas antigas do ficheiro de estado continuam a dizer «assistente» e «Intelligent Auto». A frase genérica «assistente de instalação» das boas-vindas fica (não é o iA).
- **Não corrido:** o macOS, a CLI num Terminal.app (G-24), o mock end-to-end, o CI. Nenhum gate marcado; nada gravado a sério (regra 1).
- **Notado, não corrigido:** o nome «autopiloto» promete mais autonomia do que o produto tem (o iA nunca grava e só arma a gravação real com um «sim»); a frase nova do README fixa-o, mas o ecrã do iA na CLI não repete o aviso em palavras novas. Se o dono quiser, é uma ronda à parte.

## Round 354 — A6-2d: o resultado de armar, os textos e a documentação (v2.0.354)

O dono disse `avança` (aceita a **D334** com a sugestão escrita: manter a fase de armar fora da corrida em que se pôs simulação). `bump-round --verify` e `check-manifest` limpos à chegada (659/659). **Com esta ronda a A6 e o plano do iA (A1 a A9) ficam feitos.**

- **`cli/src/ecra-assistente.js`:** armado, a página mostra o aviso de que agora é a sério (na hora H o bot inscreve e grava; o iA não grava nada), o Mac ligado à corrente e com a tampa aberta (com a automação ligada) ou «corre `npm run agendar` bem antes da hora H» (sem ela), e como voltar à simulação (correr o iA outra vez e responder «sim» à fase do modo). O «já estava» e as falhas não levam o aviso. Trocados os textos que diziam que gravar a sério não é com o assistente (`TEXTO_DO_MODO.gravacao`, `modo-ok`) e a linha `a3` do aviso, que agora lista a gravação real entre as escritas com «sim» próprio.
- **`cli/src/ecra-ajuda.js`:** a ajuda `?` em simulação diz «O iA arma a gravação real.» numa só linha (a versão com «só com um «sim» próprio» partia em duas e deslocava a coluna do rato, e a 80×24 saía cortada); a palavra do iA passa pela peça `comIA` (U13b). A frase da gravação real ficou como estava. **`README.md`:** o iA pode armar a gravação real, só com «sim» próprio, e como voltar; continua a dizer que nunca grava uma inscrição.
- **Testes:** `cli/test/a6d-resultado-de-armar-e-textos.test.js`, 9 (8 vistos a falhar antes, 1 guarda; um deles falha se as frases antigas voltarem); 8 mutantes vermelhos. `cli` 1261/1261 (1252 + 9; em quatro partes), raiz 981/981, `tsc` e `npm run check` limpos. Três testes antigos apanharam a primeira versão da ajuda (a coluna do rato e a cor do iA); corrigi o código, não os testes.
- **Não corrido:** o macOS, a CLI num Terminal.app (G-24: ver a fase de armar no Terminal), o mock end-to-end, o CI. Os gates do dono não foram tocados e nenhum ficou marcado; nada gravado a sério (regra 1).
- **Notado:** não encontrei uma próxima tarefa de código na fila: o que fica do iA são gates do dono. As secções «Snapshot» e «Next up» do ficheiro de estado continuam paradas (R324).

## Round 353 — A6-2c: o ecrã pede o «sim» para armar a gravação real (v2.0.353)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A6-2c**). `bump-round --verify` e `check-manifest` limpos à chegada (658/658).

- **`cli/src/ecra-assistente.js`:** a fase de armar no «feito», depois do modo e da automação (D332): `Armar` mostra as linhas da A6-2a (`linhasDoPedido`: modo, hora H, conta, se o bot grava sozinho, o pedido) e o campo; o Enter só chama `armarGravacao` com «sim» escrito (maiúsculas contam); outra resposta fecha o pedido em simulação sem chamar nada (frase «faltou o sim»); o campo vazio não conta como resposta; o Esc volta sem armar; o `q` é letra do campo e o rodapé diz `Ctrl+C sair`. Fechado o pedido, a página mostra só o resultado: «DRY_RUN=false escrito no .env…» ou a frase fixa do código (`fraseDaFalhaAoArmar`). Sem os props da A6-2b ou sem a fase, o ecrã é o de antes.
- **Escolhas desta ronda (sem decisão do dono):** (1) a página de armar substitui o resto do «feito» (config escrito, modo, automação): é o que a faz caber em 80×24 e evita frases que se contradizem; a hora do despertar da automação deixa de se ver nesta página (a frase «grava sozinho na hora H» fica). (2) O resultado desta ronda é mínimo: o aviso de que grava a sério, o Mac ligado à corrente e como voltar atrás são da A6-2d. (3) O rodapé usa «Esc volta» (o vocabulário do Esc, D304, não tem «volta sem armar»; não mexi na regra).
- **Notado, não corrigido (D334, aberta):** com o `.env` a dizer `DRY_RUN=false` e o dono a pôr simulação no iA, o núcleo da A6-2a não abre a fase de armar nessa corrida (`modoEnv: 'gravacao'` fica excluído, como diz o teste do núcleo); para armar corre-se o iA outra vez. Fixado num teste.
- **Testes:** `cli/test/a6c-ecra-pede-o-sim.test.js`, 13 (9 vistos a falhar antes; 4 são guardas); 10 mutantes: 9 vermelhos e 1 equivalente (passar a `conta` inteira ao `linhasDoPedido`, que só lê o utilizador). `cli` 1252/1252 (1239 + 13; em quatro partes), raiz 981/981, `tsc` e `npm run check` limpos. Um teste antigo (`d304-palavras-do-esc`) apanhou a primeira versão do rodapé.
- **Não corrido:** a A6-2d (os textos que ainda dizem que gravar a sério não é com o assistente continuam), o macOS, a CLI num Terminal.app (G-24), o mock end-to-end, o CI. Nenhum gate marcado; nada gravado a sério (regra 1).

## Round 352 — A6-2b: a ligação do armar ao iA, sem desenho (v2.0.352)

O dono disse `instala npm chicla e avança` (aceita a **D333**: com a automação falhada a fase de armar não aparece). `npm ci` na raiz e em `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (657/657).

- **`cli/src/entrada.js`:** a app recebe `lerConta` (`lerConta('.env')`) e `armarGravacao` (`escreverModoGravacaoReal({ caminho: '.env', sim: true })`), os dois injetáveis como os outros e só fora da demonstração. O `sim: true` está numa só linha de código de toda a CLI, e é esta.
- **`cli/src/app.js`** passa os dois props ao `FluxoAssistente`; **`cli/src/ecra-assistente.js`** lê a conta uma só vez, quando o config.json é escrito (só com os dois props), e guarda-a em `e.current.conta`; tem `armar` (guarda `{ mudou }` ou `{ erro }` em `e.current.armado`), que **nenhuma tecla chama ainda** (a A6-2c liga-a ao «sim» escrito). Sem os props o ecrã é o de antes (teste: o mesmo quadro).
- **`cli/src/armar-gravacao.js`:** `armarEResultado(armar)` (só o código do erro, cortado a 40; nunca a mensagem).
- **Desvio do desenho (R350):** a tabela dizia `principal.js` e `app.js`; o `principal.js` só chama `executar`, e as ligações vivem na `entrada.js`, como as do modo e da automação. Corrigido na tabela.
- **Testes:** `cli/test/a6b2-ligacao-do-armar.test.js`, 9 (6 vistos a falhar antes; os outros 3 são guardas); 8 mutantes, 1 sobreviveu à 1.ª versão (a App sem passar os props ao fluxo) e deu o 9.º teste. `cli` 1239/1239 (1230 + 9; em quatro partes), raiz 981/981, `tsc` e `npm run check` limpos.
- **Não corrido:** a A6-2c e a A6-2d (o ecrã não mudou: a conta lida ainda não aparece e nada arma), o macOS, a CLI num Terminal.app (G-24), o mock end-to-end, o CI. Nenhum gate marcado; nada gravado a sério (regra 1).
- **Notado, não corrigido:** `e.current.armado` e `armar` ficam sem leitor até à A6-2c; as secções «Snapshot» e «Next up» do ficheiro de estado continuam paradas (R324).

## Round 351 — A6-2a: o núcleo puro da fase de armar a gravação real (v2.0.351)

O dono disse `instala npm chicla e avança` (aceita as sugestões D328 a D332). `npm ci` na raiz e em `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (655/655).

- **Novo `cli/src/armar-gravacao.js`** (puro; não escreve nada, quem escreve `DRY_RUN=false` continua a ser só `escreverModoGravacaoReal`): `armarPorPedir` (quando a fase existe; D329, D332), `linhasDoPedido` (modo, hora H, horas por UC, conta, frase do bot, pedido do «sim»; sem a automação ligada a frase não promete gravar sozinho), `fraseDaFalhaAoArmar` (uma frase fixa por código, nunca o motivo bruto) e `contaDoTexto`/`lerConta` (D331, exceção à D106: só o utilizador; a palavra-passe lê-se lá dentro e não sai).
- **Escolha desta ronda (D333, aberta):** com a automação falhada a fase de armar não existe.
- **Testes:** `cli/test/a6b-armar-gravacao-nucleo.test.js`, 15, vistos a falhar antes; 14 mutantes vermelhos (dois sobreviveram à 1.ª versão: «a instalar com o estado já ligado» e os controlos C1; viraram testes). `cli` 1230/1230 (em quatro partes), raiz 981/981, `tsc` e `npm run check` limpos.
- **Não corrido:** a A6-2b a A6-2d (nada chama o módulo; o ecrã não mudou), o macOS, a CLI num Terminal.app (G-24), o mock end-to-end, o CI. Nenhum gate marcado; nada gravado a sério (regra 1).

## Round 350 — só docs: a A6-2 dividida em fatias (v2.0.350)

O dono pediu `instala npm chicla e faz uma ronda de docs a dividir a próxima tarefa em fatias`. `chicla` 0.4.0 instalado; `bump-round --verify` e `check-manifest` limpos à chegada (655/655). Só documentação: nenhum ficheiro de código nem de teste mudou, e nada foi corrido (nem o bot, nem os testes).

- A **A6-2** (a fase do ecrã do iA que arma a gravação real) fica em quatro fatias: **A6-2a** núcleo puro (regra, linhas do pedido, frases fixas por código), **A6-2b** ligação com props opcionais, **A6-2c** o ecrã que pede o «sim», **A6-2d** resultado, volta atrás e troca dos textos. Detalhe em `docs/DESIGN-iA.md`, secção 10, e `ROADMAP.md` (R350).
- **Visto na leitura:** `cli/src/credenciais.js` só devolve «sim ou não» (D106), por isso mostrar a conta pede um leitor novo (D331); `ecra-assistente.js` diz duas vezes que gravar a sério não é com o assistente (a A6-2d troca-as); o pior caso 80×24 já tem a fase do modo e a da automação.
- **Decisões abertas:** **D328** e **D329** (da R349), **D330** as quatro fatias (sim), **D331** mostrar o utilizador da conta, nunca a palavra-passe (sim; alternativa: «a conta do .env»), **D332** a fase de armar depois da automação (sim).
- **Não corrido:** tudo o que é código (esta ronda não o toca), o macOS, o CI. Esta ronda não marca nenhum gate.

## Round 349 — A6-1: o núcleo que arma a gravação real, só com «sim» (v2.0.349)

O dono disse `ok, 1: A6` (a tarefa seguinte, depois de a ronda 348 lhe perguntar). A A6 faz duas coisas perigosas (escrever `DRY_RUN=false` e o ecrã que o pede); como a A4c (D323), parte-se: esta ronda é só a **A6-1**, o núcleo. **D328 e D329 abertas** (abaixo). Este agente não correu o bot nem gravou nada a sério (regra 1): os testes só usam pastas temporárias.

- `cli/src/escrever-env.js`: `escreverModoGravacaoReal({ caminho, sim, sistema })` e `aplicarModoGravacaoReal(texto)`: o **único** caminho que escreve `DRY_RUN=false` (uma só linha de código; um teste conta-a). Exige `sim === true` exato (nenhum outro valor conta: `'sim'`, `1`, `{}`, `undefined`...) e recusa **antes de ler** com `sem-confirmacao`; recusa com `sem-env` se não há `.env` (nunca o cria) e com `sem-credenciais` se o utilizador ou a palavra-passe estão por preencher; já em `false` escrito não escreve nada (`{ mudou: false }`). Escreve pelo mesmo caminho durável das credenciais (temporário 600, `fsync`, `rename`); os erros trazem só um código fixo.
- A troca da linha do `DRY_RUN` passa a uma função privada (`trocarLinhasDoModo`) que `aplicarModoSimulacao` (A4c-1) e `aplicarModoGravacaoReal` usam; `aplicarModoSimulacao` continua sem receber valor, por isso continua sem caminho para `false`. O caminho de volta («desarmar») é o `escreverModoSimulacao` que já existia; um teste prova a ida e volta byte a byte.
- Nada se liga ainda ao ecrã do iA: isso é a **A6-2**. Os três códigos novos (`sem-confirmacao`, `sem-env`, `sem-credenciais`) ainda não têm texto de ecrã; é da A6-2.
- Testes: `cli/test/a6a-modo-gravacao-no-env.test.js` (14), todos vistos a falhar antes. Verificação independente: o `dotenv` do bot, o `parseEnv` do Node e a regra do núcleo `modoDeGravacao` (D28) leem `false` / «grava a sério» em dez valores de partida (`true`, `TRUE`, aspas, vazio, `1`, comentário no fim...) e só o `DRY_RUN` muda. **7 mutantes vermelhos** (`sim` truthy, sem verificar a conta, cria o `.env`, escreve `true`, escreve sem mudança, a simulação a escrever `false`, só a 1.ª linha).
- **Corrido:** `cli` 1215/1215 (1201 + 14; em quatro partes), raiz 981/981, `tsc` limpo, `npm run check` limpo (com `DRY_RUN=true`).
- **Não corrido:** a A6-2 (não existe), o macOS, a CLI num Terminal.app (G-24), o mock end-to-end, o CI.
- **Notado, não corrigido:** `cli/test/u12d5-roda-e-ajuda.test.js` («Estado: duas voltas da roda para baixo...») falhou uma vez na parte 4 quando corri com `--test-concurrency=4` (carga do computador desta sessão); sozinho passa (3 de 3, também com o código de antes desta ronda) e a parte 4 inteira passou 230/230 com a concorrência por omissão. Provavelmente um teste sensível ao tempo; não mexi.
- **Decisões abertas:** **D328** a A6 parte-se em A6-1 (feita) e A6-2 (a fase do ecrã do iA); sugestão: sim; razão: o ecrã é uma ronda própria, como a A4c. **D329** o que a A6-2 mostra e quando pede o «sim»: só depois da proposta escrita e do modo `DRY_RUN=true` resolvido, com o modo atual, a hora H (e as horas por UC, se as houver), a conta (só o utilizador, nunca a palavra-passe) e a frase de que o bot grava na hora H sozinho; um «sim» próprio, que só vale para esta ação; qualquer outra resposta deixa em simulação; sugestão: sim; razão: é o que a D209 e a D318 pedem, sem pôr nada à frente do «sim».

## Round 348 — A9: a documentação diz que o iA é o caminho principal (v2.0.348)

O dono escolheu a **A9** (opção b) em vez da A6; a A6, que arma a gravação real, fica para depois de ele ver o iA no Terminal.app. **Aceite com o `avança`: D327** (o `iA ●` fica visível também em demonstração).

- `README.md`: secção nova «O iA, o caminho principal» (como se abre, o que faz, o «sim» em cada passo, simulação por omissão, o iA nunca grava uma inscrição, o controlo manual continua), em linguagem simples e sem jargão do desenvolvimento; a linha do `npm run cli` fala do iA.
- `docs/PLANO-iA-E-LANCAMENTO.md`: o parágrafo «É um assistente, não um modo persistente» passa a «É o caminho principal de utilização» (D315, que revê só a parte «assistente opcional» da D204); mantém o que a D204 fixa (o «sim», sem modelo de linguagem, nunca grava uma inscrição, `src/modo.js` intocado). `docs/DESIGN-iA.md`: secção 1 com o parágrafo do caminho principal; linha da A9 marcada como feita. ROADMAP com a entrada da R348.
- `cli/src/ecra-ajuda.js`: a linha da tecla `i` da ajuda `?` passa de «assistente (lê a lista de UCs)» a «iA (caminho principal)» (continua toda na cor do iA).
- Testes: `cli/test/a9-ajuda-ia-caminho-principal.test.js` (2) e `test/a9-docs-ia-principal.test.js` (5), todos vistos a falhar antes; o `cli/test/u13b1-ia-no-rodape-e-na-ajuda.test.js` ajustado só no texto da linha (a regra, o laranja do nome e nada de laranja fora dele, não mudou). 6 mutantes vermelhos (jargão no README, sem «nunca grava», plano com a frase antiga, plano sem «sem modelo de linguagem» — este só depois de apertar o teste, que antes olhava para o plano todo —, plano a dizer que grava, ajuda com o texto antigo).
- **Corrido:** `cli` 1201/1201 (1199 + 2; em quatro partes). **Não corrido:** a CLI num Terminal.app (G-24: ver a linha `i` da ajuda), o macOS, o mock end-to-end, o CI.

## Round 347 — A8b: o cabeçalho mostra `iA ●` (v2.0.347)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A8b**).

- `cli/src/pecas.js`: `SinalDoIAContext` e o `IndicadorDoIA`; o `Cabecalho` (o de todos os ecrãs) mostra `iA ●` na cor do iA (U13), em negrito, **depois do modo e do selo de demonstração e antes do trilho**: a 80 colunas o que se corta é o trilho, nunca o indicador nem a hora. É texto, não só cor.
- `cli/src/app.js`: `const [sinal] = useState(() => sinalDoIA(lerAutomacao))` lê UMA vez ao arrancar; o `executarAutomacao` que o iA e o ecrã da Automação recebem passa por um invólucro que relê o sinal depois de cada ação (`instalar` ou `remover`), com sucesso ou sem ele (o computador pode ter mudado a meio, e uma exceção não rebenta a App). Nunca se lê ao ritmo do relógio. Sem `lerAutomacao` (fora do macOS) não há indicador.
- Testes: `cli/test/a8b-ia-no-cabecalho.test.js` (8): o Estado com ligada e desligada, sem leitor, uma só leitura ao arrancar apesar do relógio a 40 ms, depois de o iA instalar, depois de remover pela Automação, uma ação que falha, 80 colunas com trilho comprido, a cor do iA e o texto; 7 vistos a falhar antes (o 2.º é uma guarda); **9 mutantes vermelhos** (sem indicador, sem cor, sem reler, só reler com sucesso, o iA sem invólucro, a Automação sem invólucro, leitura ao ritmo do relógio, sempre ligado, indicador depois do trilho).
- **Dois testes antigos mexidos, com razão:** `cli/test/ecra-automacao-fluxo.test.js` contava 2 leituras do computador (as 2 aberturas do ecrã) e passa a contar 4 (+ a do arranque e a da ação), escrito no próprio teste; `cli/test/u13b3-ia-sempre-a-laranja.test.js` (o vigia «uma frase com o iA tem de passar pela peça») passa a não exigir que o `pecas.js` se importe a si próprio e, em troca, exige que o `iA ●` passe por `TextoIA` (mutante: com `Text` o vigia falha).
- **Corrido:** `cli` 1199/1199 (1191 + 8; em quatro partes, o computador desta sessão continua lento), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o macOS a sério (comandos falsos), a cor num Terminal.app a sério (junta-se à **G-24**: ver o `iA ●` laranja no cabeçalho depois de instalar), o mock end-to-end, o CI.
- **Notado, não decidido:** em modo demonstração o indicador também aparece se a automação do computador estiver mesmo ligada (é o estado real do Mac, não dado de demonstração). Se preferires que a demonstração o esconda, é uma linha.

## Round 346 — A8a: o sinal do `iA ●` no núcleo (v2.0.346)

O dono disse `ok` (aceita a **D326**: o `iA ●` quer dizer «a automação do computador está ligada», lido ao arrancar e depois de cada ação, nunca de segundo a segundo, sem campo de origem novo). Sem decisões novas.

- `cli/src/automacao.js`: `automacaoLigada(estado)` (agente instalado e carregado e despertar agendado) e `sinalDoIA(ler)` (lê UMA vez com a `lerAutomacao` que lhe derem, devolve só `{ ligada }`, falha fechada com plano recusado, estado nulo, lixo, leitura que rebenta ou sem leitor; nunca lança). A regra «já está instalada» do iA (`cli/src/ecra-assistente.js`) passa a usar a mesma `automacaoLigada`: deixa de haver duas cópias.
- Nada se liga ainda ao cabeçalho: isso é a **A8b**. O sinal só faz as leituras que a `lerAutomacao` já fazia (`launchctl print`, `pmset -g sched`), nunca pede privilégios.
- Testes: `cli/test/a8a-sinal-da-automacao.test.js` (4: a regra, o sinal e as falhas, o sistema falso só com leituras e sem privilégios, Linux e Windows sem correr comandos) e um caso novo em `cli/test/a5-ia-oferece-automacao.test.js` (agente instalado mas não carregado: ainda se oferece). Vistos a falhar antes; 6 mutantes vermelhos (sem «carregado», sem o plano `ok`, a lançar, com chave a mais, regra duplicada no ecrã, duas leituras); 2 deles sobreviveram à primeira versão e deram dois casos novos.
- **Corrido:** `cli` 1191/1191 (1187 + 4; corrido em quatro partes, porque o computador desta sessão está mais lento e a suite inteira já não cabe numa só chamada), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o macOS a sério (comandos falsos), o mock end-to-end, o CI.

## Round 345 — A8 vista, só docs: os ficheiros de estado não dizem o que o iA armou (v2.0.345)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A8**). A A8 estava «por ver»; nesta ronda viu-se e **não se mexeu em código**.

- `docs/DESIGN-iA.md` (A8, junto à tabela): o que se leu em `src/` e `cli/src/`. **Armado:** a gravação real já aparece no cabeçalho (D90). **Agendado:** só `estadoDaAutomacao` o sabe, com `launchctl print` e `pmset -g sched` (síncronos, só macOS; não se leem de segundo a segundo). **A vigiar:** o agendador ativo vê-se pelo `lock.js`, que a CLI só usa para recusar. **Quem armou:** nada guarda se foi o iA ou o controlo manual. Por isso o que se pode dizer com verdade é «a automação do computador está ligada», não «o iA armou». A linha da A8 passa a «visto: falta uma fatia de núcleo (A8a) e a **D326**».
- **Nova decisão D326** (em «Open decisions» do ficheiro de estado e no ROADMAP): o que o indicador `iA ●` significa e quando se lê.
- **Corrido:** só o `bump-round --verify`, o `check-manifest` e o `npm run check` (docs e versão). **Não corrido:** os testes do `cli` (nenhum código mudou), a raiz, o macOS, o CI.

## Round 344 — D325: o aviso do iA diz o que escreve (v2.0.344)

O dono disse `ok` (aceita a **D325**). Sem decisões novas.

- `cli/src/ecra-assistente.js`: a linha do aviso «Não escreve nada (só o auth.json da sessão) e nunca toca no config.json» passa a «Agora só escreve o auth.json da sessão. Depois, cada escrita (o config.json, DRY_RUN=true no .env, a automação do computador) pede um «sim» próprio. Recusa se o agendador estiver ativo.» (a antiga deixou de ser verdade com o «sim» do config, do modo e da automação).
- Testes: `cli/test/d325-aviso-do-ia-diz-a-verdade.test.js` (1), visto a falhar antes; 2 mutantes vermelhos (texto antigo; sem o `.env` na lista). `cli/test/ecra-assistente.test.js`: uma expectativa ajustada ao texto novo.
- **Corrido:** `cli` 1187/1187 (1186 + 1), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o mock end-to-end, a CLI num Terminal.app, o macOS, o CI.

## Round 343 — A5: o iA oferece a automação com «sim» próprio (v2.0.343)

O dono disse `avança` (sem decisões abertas: a tarefa de «Next up», a **A5**).

- `cli/src/ecra-assistente.js`: no ecrã «CONFIG ESCRITO», depois do config.json escrito e de o modo estar resolvido (A4c-2), se há automação neste computador (`lerAutomacao` com plano `ok`) o iA mostra o que ela muda (os passos do plano e a hora H) e pede «sim» próprio para instalar. O «sim» chama `executarAutomacao('instalar')` uma só vez: o iA nunca passa `remover` nem outro valor (o `remover` é do ecrã da Automação). A trabalhar, o Esc e o `q` ficam desligados (a janela do macOS pode demorar); o resultado diz o despertar, ou uma frase fixa por passo que falhou (nunca o motivo bruto). Com tudo já instalado diz-o e não pede nada; sem automação, com plano recusado, ou sem o config escrito, nada muda. O rodapé do campo diz `Enter instala (só com sim)` e `Esc volta` (palavra que já existe na D304).
- `cli/src/app.js`: passa `lerAutomacao` e `executarAutomacao` ao iA (uma linha).
- Testes: `cli/test/a5-ia-oferece-automacao.test.js` (11, um deles com a `App`): 7 vistos a falhar antes (os outros são guardas: sem automação, sem config, `lerAutomacao` que rebenta); 8 mutantes vermelhos (App sem as funções, `remover` em vez de `instalar`, sem exigir o «sim», Esc a meio, sem esperar pelo modo, oferta com tudo instalado, `q` a meio, motivo bruto no ecrã).
- **Corrido:** `cli` 1186/1186 (1175 + 11), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), a instalação a sério no macOS (os testes usam um `executarAutomacao` falso, regras 1 e 2), o mock end-to-end, a CLI num Terminal.app (junta-se à **G-24**: ver a oferta no fim do iA), o CI.
- **Notado, não corrigido:** o aviso do iA (a3) ainda diz «Não escreve nada (só o auth.json da sessão)», o que deixou de ser verdade com o «sim» do modo (R341) e da automação.

## Round 342 — D324: o `q` sai no ecrã «feito» do iA (v2.0.342)

O dono disse `instala npm chicla e avança` (a D324 estava aberta e o `avança` aceita a sugestão escrita, CLAUDE.md §1b; precedente: R299). Sem decisões novas.

- `cli/src/ecra-assistente.js`: o `q` sai também na fase `feito` quando não há campo à espera de «sim» (`(fase === 'proposta' || fase === 'feito') && !comCampo(s)`). Com o campo do modo aberto o rodapé continua a dizer `Ctrl+C sair` e o `q` continua a ser uma letra do campo. Nada mais mudou: o rodapé já dizia a verdade, faltava a tecla.
- Testes: `cli/test/d324-q-sai-no-feito.test.js` (3): sem campo o rodapé diz `q sair` e o `q` sai; com o campo aberto o `q` não sai; depois de escrever `DRY_RUN=true` o campo fecha e o `q` sai. 2 vistos a falhar antes (o 3.º é uma guarda que já passava); 2 mutantes vermelhos (a fase `feito` fora da condição; a condição sem a guarda `!comCampo`).
- **Corrido:** `cli` 1175/1175 (1172 + 3), `tsc` limpo.
- **Não corrido:** a raiz (não mexida), o mock end-to-end, a CLI num Terminal.app (junta-se à **G-24**), o macOS, o CI.

## Round 341 — A4c-2: o iA diz o modo do `.env` e escreve `DRY_RUN=true` com «sim» próprio (v2.0.341)

O dono disse `avança` (aceita a **D323**: a A4c parte-se em A4c-1 e A4c-2). Sem decisões novas abertas.

- `cli/src/ecra-assistente.js`: depois de o config.json ser escrito, se o `.env` não tem a simulação escrita, o ecrã «CONFIG ESCRITO» diz o modo (`DRY_RUN=false`: «GRAVARIA A SÉRIO»; sem `DRY_RUN`; ou valor que não se reconhece) e pede «sim» próprio para escrever `DRY_RUN=true`. O Enter sem «sim» não escreve; o Esc volta sem escrever; com «sim» chama `escreverModo()` uma só vez, sem passar valor nenhum (só `true`, D322). Uma falha mostra só o código e diz que o `.env` ficou como estava. Com `DRY_RUN=true` já escrito, com o config.json por escrever ou sem os leitores do modo, o ecrã é o de antes.
- `cli/src/entrada.js`: `estadoDoModoNoEnv` (a regra do núcleo, D28) e a ligação de `lerModoEnv` e `escreverModo` (`escreverModoSimulacao`, A4c-1); `cli/src/app.js` passa-os ao iA. Fora da demonstração.
- Testes: `cli/test/a4c2-modo-no-ia.test.js` (9), 5 vistos a falhar antes (4 guardas); 6 mutantes vermelhos (passar `false`, pedir sempre, sem exigir o «sim», `false` lido como simulação, mensagem do erro no ecrã) e **1 redundante** (falar do modo sem o config escrito: a guarda do ecrã já o cobre).
- **A A4 fica feita** (A4a, A4b, A4c-1, A4c-2).
- **Notado, não corrigido:** no ecrã «feito» (sem campo) o rodapé diz `q sair` mas o `q` não faz nada (`useInput` não inclui a fase `feito`); visto com um teste descartável.

## Round 340 — A4c-1: o núcleo que escreve `DRY_RUN=true` no `.env` (v2.0.340)

O dono disse `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a **A4c**; D322). A A4c parte-se em **A4c-1** (esta, o núcleo) e **A4c-2** (a fase do ecrã do iA), **D323**. `npm install` na raiz, `npm ci` em `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (644/644).

- `cli/src/escrever-env.js`: `aplicarModoSimulacao(texto)` (pura) e `escreverModoSimulacao({ caminho })`. Não recebem valor nenhum: o único que escrevem é `true`, por isso não há caminho para escrever `false` (passar a gravar a sério é a A6, com «sim» próprio). Toda a linha ativa do `DRY_RUN` (com `export`, espaços, aspas ou comentário no fim) passa a `DRY_RUN=true`; uma linha comentada fica; sem linha acrescenta-se uma (LF ou CRLF); o resto do ficheiro fica byte a byte igual. Já em `true`, escrito assim, não escreve nada. Sem `.env`, cria um só com essa linha (600). Pelo mesmo caminho das credenciais (temporário 600, `fsync`, `rename`; `gravarEnv`, tirado de `escreverCredenciais` sem mudar o que ela faz); os erros trazem só um código fixo.
- Testes: `cli/test/a4c1-modo-simulacao-no-env.test.js` (10), vistos a falhar antes (a função não existia); a verificação é independente do código que escreve: o `dotenv` do bot, o `parseEnv` do Node e a regra do núcleo (`modoDeGravacao`, D28) leem o ficheiro e as outras variáveis não mudam. 6 mutantes vermelhos (escrever `false`, só a primeira linha, escrever sempre, deixar o temporário, apanhar comentários, permissões 644).
- **Não feito:** a fase do ecrã do iA (A4c-2): nada chama ainda `escreverModoSimulacao`; a CLI e o iA não mudaram.

