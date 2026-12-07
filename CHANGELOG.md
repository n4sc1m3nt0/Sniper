<!-- CHANGELOG_FINGERPRINT: seq=336 file=SNIPER_PROJECT_STATUS-336.md app_sha256_12=d384498ef5a2 changelog_sha256_12=a0f72f8f437c (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-289-300.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-301-315.md`

## Round 336 — A3: o fim do onboarding leva ao iA (v2.0.336)

O dono disse `avança` (sem decisões abertas): a **A3** do desenho da R333 (D315, D316, D313).

- `cli/src/app.js`: `seguirOnboarding` (o Enter do arranque, no primeiro arranque) abre o iA (`abrirIA`, R335) quando há iA e não é a hora H (D160); o iA começa pelo que falta (a conta). Sem conta marca o Estado em demonstração antes, por isso o Esc (das credenciais ou do iA) leva ao Estado em demonstração (D307); com conta, o Esc leva ao Estado real. Sem iA, ou na hora H, o fim do onboarding é o de antes (turmas, ensaio, Estado).
- `cli/src/ecra-arranque.js`: a página «Como funciona» começa com a frase simples «O Sniper ajuda-te a preparar tudo, passo a passo.» (sem jargão e sem o nome iA, D313).
- Testes: `cli/test/a3-o-fim-do-onboarding-leva-ao-ia.test.js` (6: sem conta, escrever a conta e seguir para o aviso sem lançar nada, conta completa, sem iA, hora H, a frase da página); 4 vistos a falhar antes (os outros 2 são guardas que já passavam); 2 mutantes vermelhos (sem o desvio para o iA, 3 testes; sem a frase, 1 teste).
- `docs/DESIGN-iA.md`: A3 marcada como feita; `ROADMAP.md`: linha da R336.
- **Não mudou (de propósito):** o ecrã do arranque (a lista de passos) e a ordem das páginas.
- **Corrido / não corrido:** ver o estado da ronda 336.
- **Notado fora da tarefa:** com o iA, os passos «Turmas» e «Ensaio» do arranque deixam de ser o fim do onboarding; continuam a abrir-se a partir das Configurações (D308).

## Round 335 — A2: o iA pede a conta quando falta (v2.0.335)

O dono disse `instala npm chicla e avança` (sem decisões abertas): a **A2** do desenho da R333 (D315, D316).

- `cli/src/app.js`: `abrirIA` (usada pelo Enter no Estado, pela tecla `i` e pelo clique) relê só «sim ou não» das credenciais; se faltam (ou estão incompletas) abre o fluxo das credenciais, o mesmo das Configurações, com `anterior = 'ia'`; ao gravar com a conta completa segue para o aviso do iA, que continua sem lançar nada sem o «sim». O Esc e um erro de gravação voltam ao Estado. Sem `escreverCredenciais` ou `relerCredenciais`, ou se a leitura falha, o iA abre como antes (nunca se fica preso). `aoTerminarCredenciais` trata o regresso.
- `cli/src/mapa-ecras.js`: a linha das credenciais diz que o Enter sem conta as pede. `docs/DESIGN-iA.md`: A2 marcada como feita.
- A conta não se deixa em ecrã nem em registo: o fluxo é o das credenciais (palavra-passe só numa referência, sem eco); a CLI não lê o `.env` (regra 2) e só recebe «sim ou não».
- Testes: `cli/test/a2-ia-pede-a-conta.test.js` (10: Enter e `i` sem conta, conta incompleta, escrever e seguir para o aviso sem lançar nada, a palavra-passe nunca no quadro, Esc, Esc no aviso volta ao Estado, conta completa abre logo, sem escrever ou reler abre como antes, leitura que falha, gravação que falha); 6 vistos a falhar antes (os outros 4 são guardas que já passavam); 1 mutante vermelho (ignorar a conta incompleta, 6 testes).
- **Não mudou (de propósito):** o ecrã das credenciais, o rodapé e o clique.
- **Corrido / não corrido:** ver o estado da ronda 335.
- **Notado fora da tarefa:** o teste «uma frase com a palavra do iA escrita num ecrã tem de passar pela peça» também lê o texto do mapa de ecrãs; por isso a frase nova do mapa não leva a palavra.

## Round 334 — A1: o Enter do Estado abre o iA (v2.0.334)

O dono disse `avança` (sem decisões abertas): a **A1** do desenho da R333 (D315, D316).

- `cli/src/app.js`: `acaoDaTecla` devolve `abrir-assistente` para o Enter no estado quando há iA e não é a hora H (D160); senão `abrir-detalhes`, como antes. A tecla `i` e o `d` não mudaram.
- `cli/src/ecra-ajuda.js`: `teclasDaAjuda` diz «o Enter abre o iA» (com o iA disponível, fora da hora H) ou «abre o detalhe dele», nas duas disposições da ajuda; `cli/src/pecas.js`: o nome de qualquer tecla passa por `comIA`, para o «iA» dessa frase levar a cor do iA (R271); `cli/src/mapa-ecras.js` e `docs/DESIGN-CLI.md`: a linha do Assistente diz «Enter no estado».
- **Visto ao ler o código:** o Enter já tinha um uso, abrir o detalhe do alvo escolhido (D192, R207). Pela D316 (aceite) passa a abrir o iA quando o iA existe; o detalhe continua em `d`, que faz o mesmo (o alvo escolhido segue-se pelo nome). Sem o iA, ou na hora H, nada muda para quem usa o Enter.
- Testes: `cli/test/a1-enter-abre-o-ia.test.js` (8: o `acaoDaTecla` com e sem iA e na hora H, o Enter só a partir do estado, o ecrã do iA abre sem lançar nada sem o «sim», `d` e Enter sem iA abrem os detalhes, a ajuda larga e estreita, o mapa); 4 vistos a falhar antes (os outros 4 são guardas que já passavam); 6 mutantes vermelhos (Enter sempre detalhe, sem a guarda da hora H, Enter sempre iA, ajuda a ignorar a hora H, ajuda sempre detalhe, «iA» da ajuda sem a cor).
- `docs/DESIGN-iA.md`: a fatia A1 marcada como feita; `ROADMAP.md`: linha da R334.
- **Não mudou (de propósito):** o rodapé do Estado (já tem `i iA`) e o clique, que não têm Enter.
- **Corrido / não corrido:** ver o estado da ronda 334.
- **Notado fora da tarefa:** nada.

## Round 333 — o iA como componente principal (só docs) (v2.0.333)

O dono pediu para tornar o iA num componente principal do Sniper e o método principal de utilização, e não um assistente opcional; disse `ok` às cinco decisões propostas. **D315 a D319 aceites.** Ronda só de docs: nenhum código nem teste mudou.

- `docs/DESIGN-iA.md`: secção 10 nova, com o que muda (o iA é o caminho por omissão; Enter do Estado e Enter final das boas-vindas abrem o iA; Esc leva sempre ao Estado em demonstração; Turmas, Configurações e Automação ficam como controlo manual avançado), o que não muda (sem modelo de linguagem, D198 e D215; ações com efeito real pela D209; este agente nunca grava a sério), o cuidado que vem da R332 (texto do iA nas boas-vindas simples e sem jargão) e as fatias **A1 a A9** com a ordem proposta.
- `ROADMAP.md`: D315 a D319; as D204, D266, D307 e D308 ficam marcadas como revistas; a linha da R333 no plano.
- Ficheiros de estado e changelog da ronda.
- **Corrido:** ver o estado da ronda 333 (as verificações do `check`). **Não corrido:** nada de código foi tocado, por isso o iA principal não foi experimentado em nenhum ecrã, nem a CLI num Terminal.app, o mock end-to-end, o macOS ou o CI.
- **Notado fora da tarefa:** nada.

## Round 332 — as boas-vindas como saudação de assistente (v2.0.332)

O dono achou o onboarding da R331 parecido com o roadmap («ninguém quer saber das regras do desenvolvimento do iA») e pediu uma saudação como a de um setup wizard. **D312 a D314 aceites** com `Excelente, avança`.

- `cli/src/ecra-arranque.js`: `PAGINAS_DE_BOAS_VINDAS` passa a «Bem-vindo ao Sniper», «Como funciona» (1. escolhes as turmas; 2. o Sniper espera pela hora e inscreve-te; 3. acompanhas em direto; nota: em simulação nada é gravado) e «O que vais precisar» (utilizador e palavra-passe, só neste computador). Sai a página «O iA» e sai o guia do iA da página dos passos (D313; `GUIA_DO_IA` e `comAssistente` das boas-vindas desaparecem). As regras de desenvolvimento saem das boas-vindas (D314). A descrição do passo Conta diz «guardados só neste computador»; a do Ensaio fica, porque a D138 manda dizer que entra no site real.
- `cli/src/app.js`: já não passa `comAssistente` às boas-vindas. A linha do iA nas Configurações (R331) fica.
- Testes: `u14a-paginas-das-boas-vindas.test.js` (texto novo, sem jargão nem iA, três passos numerados) e `u16b-...test.js` (o iA não aparece em nenhuma das quatro páginas, nem na App com o iA ligado); 7 vistos a falhar antes, 5 mutantes vermelhos.
- **Corrido:** `cli` 1118/1118, raiz 970/970, mock 36/36, `tsc` limpo, `npm run check`. **Não corrido:** a CLI num Terminal.app, o mock end-to-end, o macOS, o CI.

## Round 331 — U16b: o iA nas boas-vindas e nas Configurações (v2.0.331)

O dono disse `instala npm chicla e avança` (sem decisões abertas). Tarefa: a **U16b** (D309), a segunda metade da U16; a **U16 fica feita**.

- **Leitura da D309 (dizer ao dono):** «o iA como guia opcional no onboarding» foi tomado como uma dica na página dos passos das boas-vindas, porque nas boas-vindas e no arranque nada abre por cima (D191) e o iA entra no site real (D160), o que ainda não faz sentido sem credenciais. A linha do topo das Configurações diz como chegar ao iA (Esc e depois `i`) em vez de repetir a «próxima ajuda» do Estado. Se o dono queria o iA a correr mesmo dentro do onboarding, é uma ronda própria.
- `cli/src/ecra-configuracoes.js`: `EcraConfiguracoes` aceita `comAssistente`; com ele, por baixo do título, a linha `iA  Para pedir ajuda ao iA: Esc volta ao Estado e i abre-o.` (`LINHA_DO_IA`, `TextoIA` na cor do iA). Não é uma linha da lista (`LINHAS_DAS_CONFIGURACOES` continua com cinco) e as regiões `linha:N` medem só as cinco.
- `cli/src/ecra-arranque.js`: `EcraBoasVindas` aceita `comAssistente`; na página dos passos, depois dos passos, o guia `iA  Opcional: depois dos passos, no Estado, carrega em i e o iA ajuda a preparar a proposta de turmas.` (`GUIA_DO_IA`). Só nesta página, não nas três de texto.
- `cli/src/app.js`: passa `comAssistente: Boolean(lancarAssistente)` às boas-vindas e às Configurações. A tecla `i` não mudou: continua a abrir o iA só no Estado.
- Testes: `cli/test/u16b-ia-no-onboarding-e-nas-configuracoes.test.js` (16; os 5 que contam vistos a falhar antes; os outros 11 são guardas que já passavam). Confere 80×24, 100×30 e 120×34 (o ecrã nunca ganha linhas), a cor do iA, a ausência sem iA, a App e que a tecla `i` não abre nada por cima nas Configurações. Sete mutantes vermelhos.
- **Corrido:** `cli` 1119/1119, raiz 970/970, mock 36/36, `tsc` limpo, `npm run check` inteiro. **Não corrido:** a CLI num Terminal.app, o mock end-to-end, o macOS, o CI no GitHub.

## Round 330 — U16a: o painel do iA no Estado (v2.0.330)

O dono disse `avança` (sem decisões abertas). Tarefa: a **U16a** (D309: «um painel permanente no ecrã principal com a próxima ajuda»).

- **Leitura da D309 (dizer ao dono):** a «próxima ajuda» é a primeira que umas regras puras acham sobre o que o Estado já sabe, sem IO novo e sem modelo de linguagem (D198), por esta ordem: a Conta por fazer, as Turmas por escolher, uma verificação da prontidão que falhou (e a tecla `d`), e por fim «Tudo em ordem» (só com a prontidão toda lida; senão «Sem avisos por agora»). Promete a tecla `i` só quando o iA está disponível. Se o dono queria outro conteúdo ou outro sítio, é uma mudança pequena.
- `cli/src/proxima-ajuda.js` (novo): `proximaAjuda`, pura.
- `cli/src/app.js`: o Estado ganha `ajudaDoIA`; o painel `iA` (título na cor do iA) fica na coluna da esquerda, por baixo da SITUAÇÃO (nos ecrãs largos, onde há linhas livres), e numa linha «iA  …» no compacto; `linhasDoIA` tira ao registo só as linhas que o painel acrescentar de facto, e o ecrã nunca ganha linhas. O texto sai cortado numa linha (`truncate-end`).
- Testes: `cli/test/u16a-painel-do-ia.test.js` (13, vistos a falhar antes; dois mutantes vermelhos: o título sem a cor do iA e a regra da Conta apagada). Confere 80×24, 100×30 e 120×34, também com o cartão «Por configurar» ao mesmo tempo.
- **Não mexido:** o iA como guia no onboarding e a linha do iA no topo das Configurações (U16b).

## Round 329 — a `notaArranque` sai (v2.0.329)

O dono disse `corrige a notaArranque` (o código morto notado nas R327 e R328).

- `cli/src/app.js`: sai o estado `notaArranque` e as suas duas limpezas; o `EcraArranque` já não recebe `nota`.
- `cli/src/ecra-arranque.js`: `EcraArranque` perde o parâmetro `nota` e a linha que o mostrava (a nota «Faz primeiro as credenciais» deixou de existir na R327; nenhum teste a usava).
- Sem testes novos: é remoção de código que nada chamava; a prova é a suite inteira e o `tsc` limpos. Nada de comportamento mudou.

## Round 328 — U14b-2: o cartão «Por configurar» (v2.0.328)

O dono disse `avança` (sem decisões abertas). Tarefa: a **U14b-2**, a segunda metade da U14b (D307); a **U14b fica feita**.

- `cli/src/onboarding.js`: `porConfigurar({ credenciais, turmasPorEscolher })` devolve o que falta, `Conta` (credenciais incompletas, «carrega em c») e `Turmas` (grupos por escolher, «c › Turmas»); só «sim ou não» e contagens. O ensaio não entra (a CLI não sabe se já correu).
- `cli/src/app.js`: o Estado mostra o cartão `POR CONFIGURAR` na coluna da direita (no compacto, uma linha «POR CONFIGURAR  Conta · Turmas  (c)») e o registo encolhe as linhas que o cartão ocupa (`linhasDoCartao`); só na sessão do primeiro arranque (a que tem boas-vindas), e desaparece quando não falta nada. A cada regresso ao Estado relê-se a proposta para contar as turmas por escolher (as credenciais já se relêem ao abrir as Configurações e ao acabar o fluxo delas).
- Testes: `cli/test/u14b2-cartao-por-configurar.test.js` (10, 6 vistos a falhar antes; um mutante vermelho: o cartão também fora do primeiro arranque). Os testes de 80×24, 100×30 e 120×34 confirmam que o ecrã continua com as mesmas linhas.
- **Notado, não corrigido:** `notaArranque` continua código morto (ver a R327).

## Round 327 — U14b-1: o Estado em demonstração (v2.0.327)

O dono disse `avança` (sem decisões abertas). Tarefa: a **U14b**, partida em duas porque passa da regra; esta é a primeira metade (D307).

- **Leitura da D307 (dizer ao dono):** tomei «o Enter final» como o último Enter do onboarding, o do arranque. O fluxo guiado fica como estava (boas-vindas, arranque, turmas, ensaio); só deixa de ser obrigatório: **sem as credenciais completas, o Enter do arranque vai ao Estado em demonstração** em vez de ficar preso numa nota. Se o dono queria o Enter da última boa-vinda a ir logo à demonstração (sem arranque), diz-se e muda-se.
- `cli/src/app.js`: `DEMONSTRACAO` (o estado de exemplo «espera», com `demonstracao: true` e a dica «Carrega em c para configurar.»); o Estado mostra-o enquanto `emDemo` e as credenciais não estiverem completas (relidas ao abrir as Configurações com `c`). A leitura real não se mistura.
- `cli/src/pecas.js`: o `Cabecalho` mostra o selo `DEMONSTRAÇÃO` (tom de aviso) quando o estado o pede.
- Testes: `cli/test/u14b1-estado-em-demonstracao.test.js` (5, 4 vistos a falhar antes; um mutante vermelho: a demonstração que nunca acaba). Atualizados `u8-onboarding` e `ecra-arranque` (já não há a nota «Faz primeiro as credenciais»).
- **Notado, não corrigido:** `notaArranque` já nunca é posta (só limpa) e o `EcraArranque` ainda sabe mostrá-la: código morto até a U14b-2 decidir. A demonstração acaba só pelas credenciais; as turmas por escolher entram no cartão «Por configurar» (U14b-2).

## Round 326 — U14a: as boas-vindas em quatro páginas (v2.0.326)

O dono disse `instala npm chicla e avança`. **D311 aceite com a sugestão:** Turmas e Automação não entram na paleta `:` (a D103 mantém-se). Tarefa: a **U14a** (D307).

- `cli/src/ecra-arranque.js`: `PAGINAS_DE_BOAS_VINDAS` (três páginas de texto: «O que é o Sniper», «O que faz e o que não faz», «O iA») e `TOTAL_PAGINAS_DE_BOAS_VINDAS` (4, com a dos passos de sempre); `EcraBoasVindas` ganha `pagina` (sem ela mostra a última, como antes), a linha «Página n de 4 ● ○ ○ ○» e o rodapé «Enter seguinte», «← anterior», «s salta», «q sair» (na última, «Enter começa»). O iA passa por `comIA`.
- `cli/src/app.js`: `acaoDaTecla` ganha `paginaDeBoasVindas` e as ações `pagina-seguinte` e `pagina-anterior`: Enter e → avançam, ← e Esc recuam (na primeira, o Esc fecha como antes), o Enter da última continua para o arranque; o Esc do arranque volta à última página. Sem `paginaDeBoasVindas` tudo fica como era.
- `cli/src/mapa-ecras.js`: a coluna «sai» das Boas-vindas.
- Testes: `cli/test/u14a-paginas-das-boas-vindas.test.js` (19, vistos a falhar antes; um mutante vermelho: o Enter da última a «avançar»). Atualizados `ecra-arranque`, `u2b-titulo-da-janela` e `u8-onboarding` (quatro Enter em vez de um para chegar ao arranque).
- **Não mexido:** o Enter final para o Estado em demonstração e o cartão «Por configurar» (U14b); o iA como guia opcional (U16b).

## Round 325 — U15b: as teclas `t` e `a` saem do Estado (v2.0.325)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa da secção «Próxima tarefa», a U15b). `npm ci` na raiz e na `cli/` (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (627/627).
- **Feito (U15b, D308):** `cli/src/app.js`: `t` e `a` saem de `TECLAS_DO_MODELO`, de `teclasVivas` e do `acaoDaTecla` (a tecla já não abre nada), e `abrir-turmas` e `abrir-automacao` saem de `ACOES_DO_CLIQUE`; o `q` do rodapé compacto já não precisa de encurtar. `cli/src/ecra-ajuda.js` (a secção TECLAS), `cli/src/pecas.js` (o rodapé da ajuda e dos Detalhes), `cli/src/regioes.js` (`TECLAS_CLICAVEIS`) e `cli/src/mapa-ecras.js` (Turmas e Automação sem tecla; «Enter na linha … das Configurações»). Turmas e Automação abrem-se só pelas Configurações (U15a), e o Esc volta lá. Docs: `README.md`, `docs/AUTOMACAO-MACOS.md`, `docs/DESIGN-CLI.md` (quadro e nota).
- **Testes:** 4 novos (`cli/test/u15b-teclas-t-e-a-saem.test.js`), vistos a falhar antes; cerca de 55 testes antigos atualizados (os que abriam as turmas ou a automação com `t`/`a` passam pelas Configurações: `cli/test/ajudas/abrir-turmas.js`; os que afirmavam a tecla viram «já não abre»). 2 mutantes vermelhos (a `t` de volta ao `acaoDaTecla`; a `t` de volta ao rodapé).
- **Fora da regra das «três ficheiros»:** a ronda mexeu em 5 ficheiros de código (a mudança é a mesma, uma tecla que sai de cinco sítios) e em muitos de teste; foi dito.
- **Notado, não corrigido:** o trilho das Turmas abertas pelas Configurações diz «ESTADO › TURMAS» (as Credenciais e a Automação dizem «ESTADO › CONFIGURAÇÕES › …»); a paleta `:` não tem Turmas nem Automação (ver D311 no estado).
- **Corrido:** `cli` 1058/1058, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 324 — U15a: as Configurações ganham a linha Turmas (v2.0.324)

- **Pedido do dono:** antes do site, melhorar o Sniper: onboarding mais explicativo e sem configuração obrigatória, turmas e automação dentro das Configurações, e o iA mais proeminente; depois `ok` às decisões, com o **painel permanente no ecrã principal** para o iA. **D307 a D310 aceites** pelo dono com `ok` (a D309 com uma mudança dele): **D307** onboarding mais explicativo e sem configuração obrigatória (boas-vindas em 3 ou 4 páginas; o Enter final leva ao Estado em demonstração, com marca visível; o Estado ganha um cartão «Por configurar»); **D308** tudo nas Configurações (linhas Conta, Modo, Hora H, Turmas, Automação; as teclas `t` e `a` saem do rodapé e ficam nas Configurações e na paleta `:`); **D309** o iA como peça central: **um painel permanente no ecrã principal** (pedido do dono, no lugar do cartão que eu sugeria) com a próxima ajuda, mais o iA como guia opcional no onboarding e uma linha do iA no topo das Configurações (o que o iA pode fazer não muda, D205 a D207); **D310** a ordem: **U15** (Configurações), **U14** (onboarding), **U16** (iA), depois a **C6.3**. Rondas: U15a (a linha Turmas), U15b (as teclas `t` e `a` saem do rodapé, da ajuda e do mapa), U14a (as páginas das boas-vindas), U14b (o Enter vai ao Estado em demonstração; o cartão «Por configurar»), U16a (o painel do iA no Estado), U16b (o iA no onboarding e nas Configurações).
- **Feito (U15a):** `cli/src/ecra-configuracoes.js`: a linha **Turmas** entre a Hora H e a Automação (5 linhas). O Enter abre a mesma escolha de turmas de hoje (só com leitor e fora da hora H, D160; senão a linha diz «indisponível» ou «perto da hora H: fechadas» e não abre nada); o painel da direita diz o que a linha faz. `cli/src/app.js`: passa `comTurmas` e `janela`, abre as turmas a partir das Configurações com o Esc a voltar lá (`voltarOu`); a tecla `t` do Estado não mudou (U15b).
- **Testes:** 6 novos (`cli/test/u15a-turmas-nas-configuracoes.test.js`), 4 vistos a falhar antes; 5 testes antigos atualizados (4 para 5 linhas, a Automação passa do índice 3 ao 4). 5 mutantes vermelhos; o 6.º (`abrir-turmas` a limpar o «anterior») é equivalente: nenhum caminho o deixa preso.
- **Corrido:** `cli` 1059/1059, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 323 — U12d-5: a roda percorre as listas e a ajuda fala do rato (v2.0.323)

- **Pedido do dono:** `avança` (sem decisões abertas: a **U12d-5**, a última da U12d). `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `cli/src/clique.js`: `acaoDaRoda({ evento, ecra })` dá `-1` (cima) ou `1` (baixo) em qualquer sítio do ecrã, só no Estado, nos Detalhes, nas Configurações e nas Turmas; esquerda, direita, Shift, Alt, Ctrl e os outros ecrãs não dão nada. `cli/src/app.js`: no Estado e nos Detalhes a roda faz as mesmas ações das setas (`alvo-anterior`, `alvo-seguinte`); nas Configurações e nas Turmas chama o `rodaRef` que o ecrã regista (cursor com limites, sem dar a volta; nas Turmas nunca marca, avança nem grava, e com a pergunta de saída aberta não faz nada; nas Configurações tira o aviso e nunca abre). `cli/src/ecra-ajuda.js`: com o rato ligado (`comRato`, que a `App` dá quando recebe `rato`) a ajuda ganha a linha «Rato», que só diz o que ele faz: clicar numa tecla do rodapé ou numa linha, e a roda percorre a lista. Com isto a **U12d** fica feita.
- **Testes:** 12 novos (`cli/test/u12d5-roda-e-ajuda.test.js`), 8 vistos a falhar antes; em cada ecrã o quadro depois de rodar é igual ao de carregar ↓, e a roda para cima volta ao topo; a ajuda cabe a 80×24 e a 100×30. 9 mutantes vermelhos (três só depois de reforçar os testes).
- **Corrido:** `cli` 1053/1053, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono: ver se a roda e os cliques chegam como se espera no Terminal.app, no iTerm2 e no JetBrains), o macOS, o CI.

## Round 322 — U12d-4: o clique numa turma move o cursor e nunca marca (v2.0.322)

- **Pedido do dono:** `avança` (sem decisões abertas: a **U12d-4**, as Turmas). `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `cli/src/clique.js`: nas Turmas (`ecra` `'turmas'`) o clique numa região `turma:N` dá `{ tipo: 'turma', indice }`; o resto não dá nada. `cli/src/ecra-escolher-turmas.js`: o `FluxoTurmas` regista num `cliqueRef` o que faz o clique: move o cursor para a turma do grupo aberto (índice real) e limpa a nota da última tecla; um índice fora do grupo, sem grupos, ou com a pergunta de saída aberta, não faz nada (não confirma nem cancela). `cli/src/app.js`: passa o `cliqueRef` e encaminha o pedido. **Nunca marca, desmarca, avança nem grava** (D305): o Espaço marca, o Enter avança, o `g` grava.
- **Testes:** 7 novos (`cli/test/u12d4-cliques-nas-turmas.test.js`), 5 vistos a falhar antes; o quadro depois de clicar na turma 3 é igual ao de carregar ↓ três vezes; clicar duas vezes na mesma turma não a marca; o Espaço depois do clique marca a turma apontada. 6 mutantes vermelhos.
- **Corrido:** `cli` 1041/1041, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 321 — U12d-3: o clique numa linha de alvo dos Detalhes escolhe o alvo (v2.0.321)

- **Pedido do dono:** `ok` (sem decisões abertas: a **U12d-3**, os Detalhes). `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `cli/src/clique.js`: com os Detalhes à vista (`ecra` `'detalhes'`) o clique numa região `alvo:N` dá `{ tipo: 'alvo', indice }` (o índice real, mesmo com a lista cortada) e a `App` escolhe o alvo como ↑↓; as teclas do rodapé só valem no Estado; linhas e turmas não dão nada. Nunca abre nem muda de ecrã (D305). Só `clique.js` mudou no código.
- **Testes:** 5 novos (`cli/test/u12d3-cliques-nos-detalhes.test.js`), 3 vistos a falhar antes; o quadro depois de clicar no alvo 1 é igual ao de carregar ↓; o Esc volta ao Estado com a mesma escolha. 4 mutantes vermelhos.
- **Corrido:** `cli` 1034/1034, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 320 — U12d-2: o clique numa linha das Configurações move o cursor (v2.0.320)

- **Pedido do dono:** `ok` (**D305 e D306 aceites** com as sugestões escritas; a tarefa foi a **U12d-2**). `bump-round --verify` e `check-manifest` limpos à chegada.
- **Feito:** `cli/src/clique.js`: nas Configurações (`ecra` `'configuracoes'`) o clique numa região `linha:N` dá `{ tipo: 'linha', indice }`; as mesmas guardas (só esquerdo carregado, sem modificadores); `linha:N` fora das Configurações, e alvos, teclas e turmas dentro delas, não dão nada. `cli/src/ecra-configuracoes.js`: o `FluxoConfiguracoes` regista num `cliqueRef` o que faz o clique (move o cursor e tira o aviso «só para ver», como qualquer tecla; um índice fora da lista não faz nada). `cli/src/app.js`: passa o `cliqueRef` e encaminha o pedido. **Um clique nunca abre** (D305): o Enter é que abre.
- **Testes:** 8 novos (`cli/test/u12d2-cliques-nas-configuracoes.test.js`), 4 vistos a falhar antes; o quadro depois de clicar na linha 3 é igual ao de carregar ↓ três vezes; clicar nas Credenciais ou na Automação, duas vezes, não abre nada; o Enter depois do clique abre a linha escolhida. 7 mutantes vermelhos.
- **Corrido:** `cli` 1029/1029, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 319 — U12d-1: os cliques no Estado fazem o que faz a tecla (v2.0.319)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a **U12d**, partida; feita só a **U12d-1**, o Estado). `npm ci` na `cli/` e `npm install` na raiz (chicla 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (614/614).
- **Feito:** `cli/src/clique.js` (novo, puro): `acaoDoClique({ evento, regioes, ecra })` diz o que um clique quer, `{ tipo: 'tecla', tecla }` ou `{ tipo: 'alvo', indice }`, e `null` para tudo o resto. Só o botão esquerdo carregado, sem Shift, Alt nem Ctrl; só com o Estado à vista (`ecra` `null`); só as teclas de `TECLAS_CLICAVEIS` (agora exportada de `regioes.js`) e as linhas `alvo:N`. Na `App` (`cli/src/app.js`) o corpo do `useInput` passou a `aplicar(acao, tecla, chave)` e a tecla e o clique chegam lá pelo mesmo caminho: o clique numa tecla do rodapé pede ao `acaoDaTecla` (por isso `t`, `e` e `i` recusam como a tecla recusa) e só corre se a ação estiver em `ACOES_DO_CLIQUE` (só `abrir-*` e `alternar-*`); o clique numa linha de alvo escolhe-o, como ↑↓, e uma linha que já não existe não faz nada. O `aoRato` continua a ver todos os eventos.
- **Não faz (de propósito):** um clique nunca sai (`q`), nunca escolhe com as setas, nunca escreve, e nunca faz nada fora do ecrã (D268); clicar na linha de um alvo não abre os detalhes (D305). Configurações, Detalhes, Turmas e a roda ficam para as fatias seguintes (D306).
- **Testes:** 12 novos (`cli/test/u12d1-cliques-no-estado.test.js`); o `acaoDoClique` visto a falhar antes (o módulo não existia) e o resto contra o quadro desenhado: o quadro depois de clicar em `?`, `d`, `:`, `t`, `e` ou `i` é igual ao de carregar a tecla, e o de clicar num alvo igual ao de carregar ↓. 8 mutantes vermelhos (botão esquerdo, só no Estado, modificadores, índice do alvo, sem ligação do clique, `?` fora da lista, `q` clicável, `sair` na lista).
- **Corrido:** `cli` 1021/1021 (1009 + 12), `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono: ver se o Terminal.app, o iTerm2 e o JetBrains mandam o clique como se espera), o macOS, o CI.
- **Notado, não mexido:** a ajuda `?` e o resumo das teclas ainda não dizem que há rato; entra quando o rato abranger os outros ecrãs (U12d-5).

## Round 318 — U12c-4c: as regiões das turmas do grupo aberto nas Turmas (v2.0.318)

- **Pedido do dono:** `avança` (sem decisões abertas: a **U12c-4c**, as Turmas; fecha a U12c-4).
- **Feito:** `cli/src/ecra-escolher-turmas.js`: o `EcraTurmas` mede as linhas de turmas do grupo aberto depois de desenhar (uma `Box` com `ref` à volta delas; o desenho não mudou) e entrega as regiões em `aoMedirRegioes`, com o id `turma:N` e o índice **real** da turma na oferta do grupo (a lista está em janela, `janelaEmTorno`); as linhas «… +N acima/abaixo» nunca são região. Só há regiões enquanto se escolhe: na revisão final, sem proposta, no ecrã pequeno demais e ao desmontar a lista é vazia. O `FluxoTurmas` e a `App` passam o callback.
- **Ainda sem efeito:** nada usa as regiões; um clique nunca marca, confirma, salta nem grava (U12d). Os ecrãs com campo de texto continuam sem rato (D193).
- **Testes:** 6 novos (`cli/test/u12c4c-regioes-das-turmas.test.js`), vistos a falhar antes: a 80×24, 100×30 e 120×30 cada região cobre a linha da turma (a 80 colunas há margem de uma, a 100 ou mais a coluna da lista já a traz); com 40 turmas e o cursor na 21.ª a janela corta dos dois lados e o id é o índice real; vazio sem proposta, na revisão final, a 60×20 e ao desmontar; na `App` as Turmas trocam as regiões do Estado e voltam a dá-las ao fechar. 7 mutantes vermelhos (índice real, limpeza ao fechar, `x`, `y`, os dois callbacks, a ligação da `medida` no largo).
- **Corrido:** `cli` 1009/1009, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 317 — U12c-4b: as regiões das linhas da lista de alvos nos Detalhes (v2.0.317)

- **Pedido do dono:** `avança` (sem decisões abertas: a **U12c-4b**, os Detalhes).
- **Feito:** `cli/src/ecra-detalhes.js`: o `EcraDetalhes` mede a lista de alvos depois de desenhar (uma `Box` com `ref` à volta das linhas; o desenho não mudou) e entrega as regiões em `aoMedirRegioes` (vazias ao desmontar, sem alvos e no ecrã pequeno demais). Como a lista pode estar cortada (as incertas e as falhadas sobem à vista, `alvosVisiveis`), o id leva o **índice real** do alvo na lista do estado (`alvo:N`), e a linha «… mais N» nunca é região. `cli/src/regioes.js`: `regioesDosAlvos` aceita `indices`. `cli/src/app.js`: a `App` passa o callback aos Detalhes.
- **Ainda sem efeito:** nada usa as regiões (U12d). Falta a **U12c-4c** (Turmas).
- **Testes:** 7 novos (`cli/test/u12c4b-regioes-dos-detalhes.test.js`), vistos a falhar antes: a 80×24, 100×30 e 120×30 cada região cobre a linha do alvo; com 14 alvos a 80×24 a incerta (índice 11) sobe e leva o id 11; sem alvos, 60×20 e desmontar dão lista vazia; na `App` os Detalhes trocam as regiões do Estado e voltam a dá-las ao fechar. 6 mutantes vermelhos (índice real, limpeza ao fechar, `x`, `y`, o callback da `App`, `indices`); um sétimo, a reposição dos índices antes do ecrã pequeno demais, era equivalente (sem nó medido não há região) e a linha saiu.
- **Corrido:** `cli` 1003/1003, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

## Round 316 — U12c-4a: as regiões das linhas das Configurações (v2.0.316)

- **Pedido do dono:** `avança` (sem decisões abertas: a **U12c-4**, partida por ecrãs; esta é a **U12c-4a**, as Configurações).
- **Feito:** `cli/src/ecra-configuracoes.js`: o `EcraConfiguracoes` mede as quatro linhas depois de desenhar (uma `Box` com `ref` à volta delas; o desenho não mudou) e entrega as regiões `linha:0` a `linha:3` em `aoMedirRegioes` (vazias ao desmontar e no ecrã pequeno demais). `cli/src/regioes.js`: `regioesDosAlvos` aceita um `prefixo` para o id (por omissão `alvo`). `cli/src/app.js`: a `App` passa o `aoMedirRegioes` às Configurações, por isso o 2.º argumento do `aoRato` traz as linhas das Configurações enquanto abertas e as do Estado ao fechar.
- **Ainda sem efeito:** nada usa as regiões; o modo e a hora H são só de leitura e continuam a nunca abrir nada (U12d). Faltam os Detalhes e as Turmas (U12c-4b e U12c-4c).
- **Testes:** 6 novos (`cli/test/u12c4a-regioes-das-configuracoes.test.js`), vistos a falhar antes: a 80×24, 100×30 e 120×30 cada região começa na margem da linha e cobre o nome; 60×20 e desmontar dão lista vazia; na `App` as Configurações trocam as regiões do Estado e voltam a dá-las ao fechar. 7 mutantes vermelhos; **um sobreviveu à primeira versão** (o `x` desviado: a expressão aceitava a margem opcional) e fechou-se com a expectativa exata.
- **Corrido:** `cli` 996/996, `tsc` limpo, `npm run check` inteiro. **Não corrido:** `npm test` da raiz (não mexida; 970/970 na R315), o mock, a CLI num terminal a sério (gate do dono), o macOS, o CI.

