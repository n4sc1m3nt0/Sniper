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

## Os valores (reais)

- **`BASE_URL` (URL público do bucket):** `https://pub-b879e03b9ca94c8093a689912c9b3642.r2.dev`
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

1. Criar e empurrar a tag `vX.Y.Z` (a `APP_VERSION` tem de bater certo).
2. Construir **e assinar** a pasta da release:
   ```
   node scripts/preparar-release.js --tag vX.Y.Z --saida release --chave /Users/rodrigonascimento/sniper-release.key
   ```
   Fica `release/` com o `sniper-vX.Y.Z.zip`, o `.sha256`, o `.sig`, o `latest.json` (com `assinatura`) e `NOTAS.md`.
3. Enviar para o R2 (com a credencial acima) o zip, o `.sha256`, o `.sig`, o `instalar.sh` **da tag**
   (`git show vX.Y.Z:instalar.sh`) e, **por último**, o `latest.json` — assim o instalador nunca vê uma versão cujos
   ficheiros ainda não chegaram. As versões antigas ficam no bucket (cada uma tem o seu nome).
4. Confirmar pelo URL público que os ficheiros descarregados têm o sha256 da pasta `release/` e que a assinatura
   confere com a `CHAVE_PUBLICA`.
5. Confirmar, de uma máquina limpa, que `curl -fsSL "$BASE_URL/instalar.sh" | bash` instala e verifica (gate do dono).

Nota: o domínio `r2.dev` é o endereço de desenvolvimento da Cloudflare, com limite de pedidos; chega para a beta. Para
o site (C6.3) liga-se um domínio próprio ao bucket e troca-se o `BASE_URL` (no instalador, no README e neste documento).

O GitHub guarda a fonte (privada) e pode continuar a ter uma release por compatibilidade; o caminho oficial de
instalação passa a ser o R2.
