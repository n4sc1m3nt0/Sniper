# Design do site — o melhor possível (R359, só docs)

Pedido do dono na ronda 359: «um website profissional completo», sem compromissos; onde uma regra já definida atrapalhar, muda-se a regra. Este documento **substitui a secção 10 («A página») e o que a secção 11 diz de `site/` e `vercel.json`** do `docs/DESIGN-SITE-E-RELEASE.md`; o resto desse desenho (repositório público de releases, assinatura, publicar, ensaio) **não muda**. **D351 a D359 aceites com `ok` na R359** (CLAUDE.md §1b), menos a mudança dos ficheiros de regras, que se pede à parte (secção 9).

## 1. O que se quer

Um aluno chega, percebe em 30 segundos o que o Sniper faz, **vê-o a funcionar**, confia e instala em um minuto. O dono publica uma versão e o site atualiza-se sozinho. O site tem de parecer um produto, não uma página de projeto: coerente com a CLI, rápido, acessível e sem nada que o visitante não pediu.

## 2. Decisões desta ronda

- **D351 — a tecnologia.** **Astro** (saída estática) com **ilhas** de JavaScript, **MDX** e **TypeScript**, em vez de HTML à mão. Razão: várias páginas com o mesmo cabeçalho e rodapé, notas de versão geradas do Markdown, tema, imagens de partilha e mapa do site de raiz, sem servidor nem funções (D344). O Next.js e uma aplicação de página única ficam recusados: servidor e dependências a mais, e o site não precisa de estado no servidor. **Dependências do `site/` pedidas já** (o `ok` à D351 cobre esta lista; qualquer outra pede-se à parte): `astro`, `@astrojs/mdx`, `@astrojs/sitemap`, `@astrojs/rss`, `typescript`, `@axe-core/playwright`. Versões fixadas e `package-lock.json` no `site/`; nada disto entra no zip dos utilizadores.
- **D352 — as páginas.** Início; Como funciona; Instalar; Segurança; Versões (e uma página por versão); FAQ; Documentação. Mais `404`, `sitemap.xml`, `feed.xml` (Atom), `/.well-known/security.txt`, `robots.txt` e as imagens de partilha. **Sem página de termos nem avisos legais** (pedido do dono).
- **D353 — o tamanho das rondas.** Para `site/` (e só para ele) a regra «cerca de três ficheiros e 200 linhas» (CLAUDE.md §2) é substituída por: **uma fatia por ronda, até cerca de dez ficheiros**, com os testes da secção 7 como guarda. Mudar o CLAUDE.md pede um `ok` à parte.
- **D354 — a política do Chicla.** O `chicla.policy.json` ignora `site/node_modules` e `site/dist` (e o `site/.astro`); o `site/package-lock.json` entra no manifesto. Mudar a política pede um `ok` à parte.
- **D355 — cabeçalhos.** O `vercel.json` deixa de ser «só redirecionamentos»: passa a ter também **cabeçalhos de segurança** (CSP estrita, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, HSTS, `X-Robots-Tag`). Continua sem funções, sem variáveis de ambiente e sem segredos (D5).
- **D356 — a visibilidade.** **Público mas não listado**: `noindex` na página e no cabeçalho, `robots.txt` a recusar, sem ligações públicas. Limite dito: só cobre **o site**; o repositório `sniper-releases` e o zip são públicos e o GitHub indexa repositórios públicos; quem tiver o endereço entra. Mudar depois é retirar o `noindex`.
- **D357 — a língua.** Só português.
- **D358 — a medição.** Sem analytics. Os descarregamentos contam-se pelo contador de cada ficheiro da release no GitHub.
- **D359 — dada pelo dono na R359.** **JavaScript onde quiser** (desaparece a regra «funciona sem JavaScript»); **sem avisos legais**. Duas coisas ficam por segurança e não por gosto: as impressões digitais das chaves e os comandos de verificação escrevem-se **em HTML puro**, para se conferirem sem executar nada que o próprio site sirva; e a página «Como funciona» diz numa frase o que o produto faz (entra na conta real do utilizador, começa em simulação), porque é o que ele faz com as credenciais.

## 3. As páginas

- **Início.** Faixa de abertura com a **demonstração do iA** (secção 5) e a linha de instalação; três pilares (o iA prepara, agenda e vigia; o bot grava; os teus dados não saem do teu computador); o passo a passo em quatro ecrãs; a versão atual e a data (do `latest.json`); ligação para Instalar.
- **Como funciona.** O percurso da primeira vez à hora H, com os ecrãs reais: conta, turmas, ensaio, automação, vigia. A frase da D359.
- **Instalar.** Separadores por sistema (o certo escolhido sozinho), a linha de comando com botão de copiar, requisitos, o que o instalador faz, **verificar à mão** (impressões digitais, hash, assinatura, em HTML puro), atualizar, voltar atrás, desinstalar. Windows só depois do G-9 (D155).
- **Segurança.** O que sai da máquina (nada, D198); o modelo de ameaças em linguagem simples (quem assina, o que a assinatura prova e o que não prova, o que acontece se uma chave se perder ou for roubada, a versão mínima); as duas impressões digitais; o que é público e o que não é (D356).
- **Versões.** Linha do tempo com as notas do aluno (D340), a versão atual e a mínima, as retiradas, `feed.xml`; uma página por versão.
- **FAQ.** Perguntas reais dos alunos (a escrever na R5g a partir do `docs/`).
- **Documentação.** Os docs de utilizador escolhidos (a lista fixa-se na R5g); nada do histórico das rondas, do ROADMAP nem das auditorias.

## 4. O aspeto

- **Os mesmos tokens da CLI**: a cor do iA (`#FF8A3D`), os tons do claro e do escuro. Uma só fonte, exportada para `site/src/styles/tokens.css` por um script, com um teste que falha se os dois divergirem (onde estão hoje os tokens vê-se na R5a).
- **Contraste:** o laranja não chega a texto sobre fundo claro; o tema claro usa o tom escuro já definido para a CLI no claro. Metas: **WCAG 2.2 AA** em todos os pares de cores, foco visível, navegação só por teclado.
- **Claro e escuro** (segue o sistema, com escolha manual guardada no navegador), animação desligada com `prefers-reduced-motion`.
- **Tipografia:** uma fonte sem serifa e uma monoespaçada, variáveis, **alojadas por nós** (licença aberta, a fixar na R5a); sem pedir nada a serviços de fontes.
- **Dois pontos de partida:** a interface é a da CLI (terminal) dentro de molduras; fora delas, páginas com muito espaço, texto curto e um só apelo à ação.

## 5. A demonstração

- A galeria `npm run cli -- --mockup` (D153) tem os 20 ecrãs com os componentes reais. Um script (`scripts/capturar-demo.js`) grava a sequência do percurso como **quadros** (texto com cores e posição, em JSON) e a página reproduz-os com um **leitor próprio**, pequeno, sem serviços de terceiros.
- Interativa: pausar, avançar, escolher o ecrã; teclado completo. Sem JavaScript (ou antes de carregar) mostra um quadro estático.
- Para as imagens de partilha e as capturas fixas usa-se o mesmo pipeline (quadros → SVG → PNG).
- **Por ver:** o peso final dos quadros e se o mockup se grava de forma determinística (R5b).

## 6. A ligação à release

- O site **não guarda a versão**: lê o `latest.json` (assinado) e um `versoes.json` com o histórico e as notas, ambos servidos como assets da release do `sniper-releases`. As notas vêm todas de `docs/releases/vX.Y.Z.md` (D340): o `preparar-release.js` junta-as ao `latest.json` e ao `versoes.json` (R2 do desenho da release).
- **Mudança face ao desenho anterior:** `/latest.json` e `/versoes.json` passam de `redirects` a **`rewrites` para o GitHub** (proxy da Vercel, mesma origem, sem funções), porque um `fetch` da página a um redirecionamento para o GitHub pode falhar por CORS e a CSP só deixa `connect-src 'self'`. O `/install` continua um redirecionamento. **Por ver (G-27):** o CORS e a cache do GitHub, que `releases/latest/download/` não conta para o limite de pedidos da API, e o comportamento do `rewrite` externo.
- **Cópia de arranque:** a build leva uma cópia de `docs/releases/` como texto estático para quando o `fetch` falha; `check-site.js` confere que a cópia é a dos ficheiros. **Por ver:** a Vercel tem de construir a partir da raiz do repositório (e não de `site/`) para ler `docs/releases/`; ajusta-se no G-14.
- A página **mostra** se o `latest.json` está assinado, mas **não é a âncora de confiança**: quem a serve é a mesma Vercel. A âncora são as impressões digitais (HTML puro) e a CLI/instalador, que têm as chaves embebidas.

## 7. Testes e orçamentos (`npm run check` e o CI)

- **`site/scripts/check-site.js` sobre `dist/`**: HTML válido, todas as ligações internas e âncoras, um só `h1` por página, `lang="pt-PT"`, `title` e `description`, **nenhum pedido a um domínio que não é nosso** (o teste carrega as páginas com a rede bloqueada), CSP sem `unsafe-inline`, **sem chaves privadas nem segredos** (o mesmo varrimento do Chicla), cópia das notas igual à dos ficheiros.
- **Acessibilidade:** `axe` (`@axe-core/playwright`) em todas as páginas, nos dois temas, em 375 px e 1280 px; zero violações.
- **Regressão visual:** capturas de ecrã do Playwright (já no projeto) por página, tema e largura, comparadas com as aprovadas.
- **Orçamentos:** a página inicial, sem fontes nem quadros da demonstração, até **100 KB** comprimidos; JavaScript total de uma página até **60 KB** comprimidos; **CLS 0**; **Lighthouse ≥ 95** nas quatro categorias em móvel (medido pelo dono na pré-visualização, G-14).
- **Os espaços «por preencher»** (impressões digitais, comando de instalação, versão): a página tem-nos marcados desde a R5c; `check-site.js` **falha com eles só a partir do G-27** (uma variável do `check` diz em que fase está o projeto).
- Os mutantes à mão do projeto: ligação partida, imagem sem texto alternativo, pedido a um domínio de fora, segredo em `dist/`, espaço por preencher com o G-27 ligado: cada um tem de pôr um teste a vermelho.

## 8. Fatias (ordem sugerida; com a D353, até cerca de dez ficheiros cada)

1. **R5a** a base: `site/` com o Astro, o `package.json` e o lockfile, os tokens, o cabeçalho, o rodapé, o tema, as fontes, `check-site.js` e o varrimento; o `vercel.json` com cabeçalhos; a entrada no `npm run check` e no CI.
2. **R5b** a demonstração: `scripts/capturar-demo.js`, o leitor e a página inicial.
3. **R5c** Instalar e Segurança (com os espaços marcados).
4. **R5d** Versões: a cópia das notas, o `latest.json` e o `versoes.json` de teste (um ficheiro de exemplo, nunca assinado), o `feed.xml`.
5. **R5e** Como funciona.
6. **R5f** acabamento: imagens de partilha, `security.txt`, 404, mapa do site, orçamentos, `axe` e capturas.
7. **R5g** FAQ e Documentação (a lista dos docs de utilizador).
8. Depois, no desenho da release: **R1** a **R4** (assinatura, notas, release, zip curado), **R6** (instalador), **R7** (CLI), **R9** a **R10**; a **R8** pede o `ok` à D349.

A R5 vai à frente das R1 a R4: o site pode crescer com ficheiros de exemplo, e fixa o que o instalador e a CLI têm de cumprir. Responde à **D335**: a próxima tarefa de código é a **R5a**.

## 9. O que muda nas regras, e o que fica como está

| O quê | Antes | Depois | Quem decide |
| --- | --- | --- | --- |
| `site/index.html` estático (D336) | um ficheiro | projeto Astro em `site/` | D351, aceite |
| «funciona sem JavaScript» (DESIGN-SITE-E-RELEASE §10) | regra do desenho | desaparece; só as impressões digitais e os comandos de verificação ficam em HTML puro | D359, aceite |
| `vercel.json` «só redirecionamentos» | só redirecionamentos | redirecionamentos, `rewrites` de dois ficheiros e cabeçalhos | D355, aceite |
| CLAUDE.md §2 (três ficheiros, 200 linhas) | para todas as rondas | exceção para `site/` (D353) | **`ok` à parte** |
| `chicla.policy.json` | sem `site/node_modules` nem `site/dist` | ignora-os (D354) | **`ok` à parte** |
| Dependências novas (CLAUDE.md §2: pedir antes) | nenhuma no `site/` | a lista da D351 | D351, aceite |
| Sem recursos de terceiros, sem analytics, sem segredos na Vercel (D5), `site/` fora do zip dos utilizadores | vale | **vale** | — |
| Página de termos e avisos legais | previstos | saem (D359) | D359, aceite |

**As duas mudanças de ficheiros de regras (CLAUDE.md §2 e a política) são feitas na R5a**, depois de o dono dar o `ok` à parte; até lá nada se constrói em `site/`.

## 10. O que não se viu

- Nada foi construído nem testado; a Vercel, o GitHub e o Astro não foram tocados nem instalados.
- O CORS e a cache do GitHub para o `latest.json`, o `rewrite` externo da Vercel, a raiz do projeto na Vercel (`docs/releases/` fora de `site/`), o peso dos quadros da demonstração, e se o mockup se grava de forma determinística.
- Onde estão hoje os tokens da CLI e se se exportam sem mexer no tema.
- Se o Playwright e o Chromium correm neste ambiente para as capturas e o `axe` (a R5a diz).
- Os valores dos orçamentos da secção 7 são propostas por medir.
