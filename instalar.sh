#!/usr/bin/env bash
set -euo pipefail
# Instalador do Sniper (R480, D401): um só comando para instalar a beta e abrir a CLI.
#   curl -fsSL https://raw.githubusercontent.com/n4sc1m3nt0/Sniper/main/instalar.sh | bash
# Precisa só do Node.js 22 ou superior. Descarrega o zip da release mais recente do GitHub (pré-releases incluídas), confere o sha256 ANTES
# de extrair, extrai para ~/Sniper (ou ~/Sniper-<versão> se essa já existir; nunca escreve por cima de nada), instala as dependências e o
# Chromium, cria o comando «sniper» (R484) e abre a CLI. Não lê nem envia nada teu: a conta só se pede depois, na CLI, e fica no teu computador.
# Compatível com o bash 3.2 do macOS. Variáveis para testes: SNIPER_VERSAO, SNIPER_API_URL, SNIPER_DOWNLOAD_URL, SNIPER_SEM_DEPENDENCIAS=1.

REPO="n4sc1m3nt0/Sniper"
API_URL="${SNIPER_API_URL:-https://api.github.com/repos/${REPO}/releases?per_page=10}"
DOWNLOAD_URL="${SNIPER_DOWNLOAD_URL:-https://github.com/${REPO}/releases/download}"

erro() { printf 'Sniper: %s\n' "$1" >&2; exit 1; }
precisa() { command -v "$1" >/dev/null 2>&1 || erro "falta o comando «$1». $2"; }

# 1. O Node.js 22 ou superior.
command -v node >/dev/null 2>&1 || erro "falta o Node.js. Instala a versão 22 (LTS) em https://nodejs.org e volta a correr este comando."
versao_node="$(node -v 2>/dev/null || true)"
major="${versao_node#v}"
major="${major%%.*}"
case "$major" in ''|*[!0-9]*) major=0 ;; esac
[ "$major" -ge 22 ] || erro "o Node.js ${versao_node:-desconhecido} é antigo: o Sniper precisa da versão 22 ou superior. Instala-a em https://nodejs.org e volta a correr este comando."
precisa curl "Instala-o e volta a correr este comando."
precisa unzip "Instala-o e volta a correr este comando."

# 2. A versão: a pedida em SNIPER_VERSAO, ou a release mais recente (a primeira da lista, pré-releases incluídas).
if [ -n "${SNIPER_VERSAO:-}" ]; then
    tag="v${SNIPER_VERSAO#v}"
else
    lista="$(curl -fsSL "$API_URL")" || erro "não consegui ver as releases no GitHub. Confirma a ligação à internet e tenta de novo."
    tag="$(printf '%s\n' "$lista" | grep -o '"tag_name": *"[^"]*"' | head -n 1 | sed 's/.*"\([^"]*\)"$/\1/')"
    [ -n "$tag" ] || erro "não encontrei nenhuma release do Sniper no GitHub."
fi
case "$tag" in v[0-9]*.[0-9]*.[0-9]*) ;; *) erro "versão inválida: ${tag}." ;; esac
versao="${tag#v}"
nome="sniper-v${versao}.zip"

# 3. A pasta: ~/Sniper, ou ~/Sniper-<versão>; nunca uma que já exista.
destino="${HOME}/Sniper"
[ -e "$destino" ] && destino="${HOME}/Sniper-${versao}"
[ -e "$destino" ] && erro "a pasta ${destino} já existe. Não escrevo por cima: muda-lhe o nome ou apaga-a, e volta a correr este comando."

# 4. Descarregar e conferir o sha256 antes de extrair.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
echo "A descarregar o Sniper ${versao}..."
curl -fsSL "${DOWNLOAD_URL}/${tag}/${nome}" -o "${tmp}/${nome}" || erro "não consegui descarregar ${nome}."
curl -fsSL "${DOWNLOAD_URL}/${tag}/${nome}.sha256" -o "${tmp}/${nome}.sha256" || erro "não consegui descarregar o sha256 de ${nome}."
esperado="$(awk '{ print $1; exit }' "${tmp}/${nome}.sha256")"
if command -v sha256sum >/dev/null 2>&1; then
    obtido="$(sha256sum "${tmp}/${nome}" | awk '{ print $1 }')"
else
    obtido="$(shasum -a 256 "${tmp}/${nome}" | awk '{ print $1 }')"
fi
[ -n "$esperado" ] && [ "$esperado" = "$obtido" ] || erro "o sha256 do zip não bate com o da release: não instalei nada. Tenta de novo; se repetir, avisa quem te enviou o Sniper."
echo "sha256 conferido."

# 5. Extrair para uma pasta temporária e só depois pôr no sítio.
unzip -q "${tmp}/${nome}" -d "${tmp}/sniper"
mv "${tmp}/sniper" "$destino"
echo "Sniper ${versao} instalado em ${destino}."

# 5b. O comando «sniper» (R484, D405): ~/.local/bin/sniper e, se faltar, o PATH no ficheiro do shell. Se falhar, abre-se pela pasta.
abrir="cd \"${destino}\" && npm run cli"
if [ -f "${destino}/scripts/instalar-comando.js" ]; then
    if node "${destino}/scripts/instalar-comando.js"; then
        abrir="sniper"
    else
        echo "Não criei o comando sniper; abre o Sniper com: ${abrir}"
    fi
fi

# 6. As dependências, o Chromium e a CLI.
if [ "${SNIPER_SEM_DEPENDENCIAS:-}" = "1" ]; then
    echo "Para abrir: cd \"${destino}\" && npm install && npx playwright install chromium && npm run cli"
    exit 0
fi
cd "$destino"
echo "A instalar as dependências (pode demorar uns minutos)..."
npm install --no-fund --no-audit
echo "A instalar o Chromium (o browser que o Sniper usa)..."
npx playwright install chromium
echo "Pronto. Da próxima vez, num terminal novo, escreve: ${abrir}"
if [ -r /dev/tty ]; then
    npm run cli < /dev/tty
else
    echo "Para abrir agora: cd \"${destino}\" && npm run cli"
fi
