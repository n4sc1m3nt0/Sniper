# Distribuição por R2

> Escrito na R489 (D409) e completado na R490 com os valores reais. O objetivo: distribuir o Sniper sem o
> repositório ser público, mantendo a instalação fácil por `curl` (incluindo para o dono se instalar noutro
> computador seu). A fonte fica num repositório privado; cada release é construída e **assinada** localmente e
> enviada para um bucket **Cloudflare R2** com URL público. O `curl` vai buscar o zip a esse URL e confere o
> **sha256** (chegou inteiro) e a **assinatura Ed25519** (veio de quem tem a chave privada). O URL esconde o
> repositório; a assinatura impede que um zip trocado no caminho passe por bom. Protege a *cadeia de entrega*,
> não os *bytes* — não é obfuscação (o dono descartou esse caminho).

## Estado

- **Feito e testado** (R489): `scripts/assinatura.js` (Ed25519 em Node puro, falha fechado) e a assinatura
  **opcional** no `scripts/preparar-release.js` (`--chave <pem>` grava o `.sig` e põe `assinatura` no `latest.json`;
  sem chave nada muda).
- **Feito** (R490): o par de chaves gerado, os valores reais aqui gravados (abaixo).
- **Feito** (R491): o `instalar.sh` vai buscar a release ao R2 (`$BASE_URL/latest.json` e os ficheiros ao lado) e
  confere o sha256 **e** a assinatura com a `CHAVE_PUBLICA` embutida, antes de extrair; a assinatura é obrigatória
  (`test/r491-instalar-r2.test.js`). O `curl` do `README.md` e do `docs/INSTALAR-NOUTRO-COMPUTADOR.md` aponta ao R2.
  A primeira release no R2 é a v2.1.0-beta.491, enviada com o `wrangler` (abaixo).
- **Feito** (R492): o lançamento num só comando, `npm run lancar`
  (`scripts/lancar-r2.js`, `test/r492-lancar-r2.test.js`).
- **Feito** (R493): o root `rodrigonascimento.dev` serve a release (o Worker, `test/r493-worker-root.test.js`).

## Os valores (reais)

- **`BASE_URL`:** `https://rodrigonascimento.dev` (R493, D411) — o root, onde também vive o site. Um Worker da
  Cloudflare (`site/worker.mjs`, `site/wrangler.json`) serve `/instalar.sh`, `/latest.json`, `/NOTAS.md` e os
  `sniper-v*.zip*` do bucket `sniper-releases` e o resto dos ficheiros estáticos do site. O bucket não tem endereço
  público próprio: o `r2.dev` e o `sniper.rodrigonascimento.dev` (R492) estão desligados. O Worker publica-se com
  `npx wrangler deploy --config site/wrangler.json` (só quando o Worker ou o site mudam; uma release não precisa).
- **Chave pública Ed25519** (vai embutida no `instalar.sh` como `CHAVE_PUBLICA`):

  ```
  -----BEGIN PUBLIC KEY-----
  MCowBQYDK2VwAyEAvmIY9t0qrY0ceKrXnVBOu2y3PQNG28tACzZwpbmIo50=
  -----END PUBLIC KEY-----
  ```

- **Chave privada** (segredo do dono, **nunca** no git, num zip nem numa conversa — regra 2): está em
  `/Users/rodrigonascimento/sniper-release.key` no Mac do dono, só de leitura para ele (`chmod 600`). É com ela que
  se assina cada release. Se se perder, gera-se um par novo (ver abaixo) e troca-se a `CHAVE_PUBLICA` no instalador.

Gerar um par novo (só se for preciso; escreve a privada fora do repositório e imprime a pública):

```
node -e "const a=require('./scripts/assinatura.js'); const p=a.gerarParDeChaves(); require('fs').writeFileSync('/Users/rodrigonascimento/sniper-release.key', p.privadaPem, {mode:0o600}); console.log(p.publicaPem)"
```

## A credencial de escrita do R2

Para escrever no bucket é preciso uma credencial da conta Cloudflare do dono. Há dois caminhos:

1. **O `wrangler` com login OAuth** (usado na R491): `npx --yes wrangler@latest login` abre o browser e o dono aprova;
   depois `npx wrangler r2 object put sniper-releases/<nome> --file <nome> --content-type <tipo> --remote`. Não há
   segredo na conversa nem no repositório (o `wrangler` guarda a sessão na pasta dele). O bucket chama-se
   `sniper-releases`. O conector Cloudflare da sessão escreve no bucket («Upload Object» da API), mas os bytes têm de
   ir dentro do pedido: serve para ficheiros pequenos, não para o zip.
2. **Um token S3 do R2** (alternativa, se o conector não estiver disponível): no painel da Cloudflare, **R2 → Manage
   R2 API Tokens → Create API token**, com **Object Read & Write** limitado ao bucket. O dono põe o Access Key ID e o
   Secret num perfil `[sniper-r2]` do `~/.aws/credentials` (o agente nunca lê o Secret), e o envio faz-se com o
   `rclone` ou o `aws` CLI contra `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.

O `wrangler` não se instala: corre por `npx`, fora do `package.json`. As GitHub Actions estão sem faturação, por isso o envio
é sempre local, não por CI; e a CI do projeto mantém-se sem segredos (o `release.yml` não publica).

## O procedimento de lançar uma release (o agente, autónomo, à ordem do dono)

Depois do commit e do push da ronda (CLAUDE.md §4), um só comando:

```
npm run lancar
```

O `scripts/lancar-r2.js` faz tudo pela ordem e para ao primeiro problema, sem enviar nada:

1. confere a chave privada (`~/sniper-release.key`, ou `SNIPER_CHAVE_PRIVADA`), o ramo `main` limpo e igual ao
   `origin/main`, a tag `v<APP_VERSION>` (nova, ou já no HEAD) e a sessão do `wrangler`;
2. cria a tag, clona-a para uma pasta temporária e corre lá `npm ci`, `npm run check` e os testes da CLI, com
   `DRY_RUN=true` (no macOS, com o `caffeinate`, para o Mac não adormecer a meio);
3. constrói e assina a release (`scripts/preparar-release.js --chave`) e confere a assinatura com a chave do
   `instalar.sh` da tag;
4. recusa sobrepor no R2 um zip desta versão com outros bytes; empurra a tag; envia o zip, o `.sha256`, o `.sig`, o
   `NOTAS.md`, o `instalar.sh` e, por último, o `latest.json` (estes dois e as notas sem cache; os ficheiros com versão,
   imutáveis);
5. descarrega cada ficheiro do URL público e confere que é igual, byte a byte, ao enviado.

Se o `wrangler` não tiver sessão, o comando para e pede `npx wrangler login` (abre o browser; o dono aprova). O teste
numa máquina limpa (`curl -fsSL "$BASE_URL/instalar.sh" | bash`, com as dependências e a CLI) é um gate do dono.

Nota: o site (C6.3, R5a) entra no mesmo Worker: o Astro constrói para a pasta dos ficheiros estáticos e os caminhos
da release continuam a ir ao R2 (o `run_worker_first` do `site/wrangler.json` garante que um ficheiro do site com o
mesmo nome não os tapa).

O GitHub guarda a fonte (privada) e pode continuar a ter uma release por compatibilidade; o caminho oficial de
instalação passa a ser o R2.

## A contagem dos descarregamentos (R505)

O Worker escreve um ponto no Analytics Engine (dataset `sniper_descarregamentos`, ligação `CONTAGEM`) por cada GET do `instalar.sh`, do `latest.json` e de cada `sniper-v<versão>.zip`. Os campos são só estes: `blob1` é o tipo (`instalador`, `latest`, `zip`), `blob2` a versão do zip e `blob3` a origem (`curl` é o instalador, `node` é a CLI ou o `sniper atualizar`, `outro` é um browser). Não há IP, país nem User-Agent.

Lê-se pela API de SQL da Cloudflare (`POST /accounts/<conta>/analytics_engine/sql`, com um token com «Account Analytics: Read»):

```sql
SELECT blob1 AS tipo, blob2 AS versao, blob3 AS origem, SUM(_sample_interval) AS vezes
FROM sniper_descarregamentos
WHERE timestamp > NOW() - INTERVAL '30' DAY
GROUP BY tipo, versao, origem
ORDER BY vezes DESC
```

Uma instalação nova é um `zip` com origem `curl`; uma atualização é um `zip` com origem `node`. O `latest` com origem `node` conta as vezes que a CLI abriu e perguntou pela versão nova. Os dados ficam 3 meses.
