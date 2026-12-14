#!/usr/bin/env bash
set -euo pipefail
# Instalador do Sniper (R480, D401): um só comando para instalar a beta e abrir a CLI.
#   curl -fsSL https://raw.githubusercontent.com/n4sc1m3nt0/Sniper/main/instalar.sh | bash
# Sem um Node.js 22 ou superior no PATH, descarrega o Node LTS oficial de nodejs.org para ~/.local/share/sniper (R487, D407; sem
# administrador, e sem mexer noutro Node), com o SHASUMS256 conferido ANTES de extrair. Descarrega o zip da release mais recente do GitHub
# (pré-releases incluídas), confere o sha256 ANTES de extrair, extrai para ~/Sniper (ou ~/Sniper-<versão> se essa já existir; nunca
# escreve por cima de nada), instala as dependências e o Chromium, cria o comando «sniper» (R484) e abre a CLI. Não lê nem envia nada teu: a conta só se pede depois, na CLI, e fica no teu computador.
# Compatível com o bash 3.2 do macOS. Variáveis para testes: SNIPER_VERSAO, SNIPER_API_URL, SNIPER_DOWNLOAD_URL, SNIPER_NODE_DIST,
# SNIPER_SEM_DEPENDENCIAS=1.

REPO="n4sc1m3nt0/Sniper"
API_URL="${SNIPER_API_URL:-https://api.github.com/repos/${REPO}/releases?per_page=10}"
DOWNLOAD_URL="${SNIPER_DOWNLOAD_URL:-https://github.com/${REPO}/releases/download}"
NODE_DIST="${SNIPER_NODE_DIST:-https://nodejs.org/dist}"

erro() { printf 'Sniper: %s\n' "$1" >&2; exit 1; }
precisa() { command -v "$1" >/dev/null 2>&1 || erro "falta o comando «$1». $2"; }

precisa curl "Instala-o e volta a correr este comando."
precisa unzip "Instala-o e volta a correr este comando."
precisa tar "Instala-o e volta a correr este comando."

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

sha256_de() {
    if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{ print $1 }'; else shasum -a 256 "$1" | awk '{ print $1 }'; fi
}
# O número principal de uma versão do Node («v24.1.0» dá 24); 0 se não for uma versão.
principal() {
    local v="${1#v}"
    v="${v%%.*}"
    case "$v" in ''|*[!0-9]*) v=0 ;; esac
    printf '%s' "$v"
}
A_MAO="Instala o Node.js 22 ou superior (LTS) em https://nodejs.org e volta a correr este comando."

# 1. O Node.js 22 ou superior (R487, D407): o do PATH, se servir; senão um que uma instalação anterior já descarregou; senão o LTS
#    oficial de nodejs.org, só para o Sniper, em ~/.local/share/sniper.
node_serve() { [ -x "$1" ] && [ "$(principal "$("$1" -v 2>/dev/null || true)")" -ge 22 ]; }
if node_serve "$(command -v node 2>/dev/null || true)"; then
    :
else
    case "$(uname -s)" in Darwin) so=darwin ;; Linux) so=linux ;; *) erro "não sei instalar o Node.js neste sistema. ${A_MAO}" ;; esac
    case "$(uname -m)" in arm64|aarch64) arq=arm64 ;; x86_64|amd64) arq=x64 ;; *) erro "não sei instalar o Node.js neste processador. ${A_MAO}" ;; esac
    pasta_node=""
    for candidata in "${HOME}/.local/share/sniper/node-v"*"-${so}-${arq}"; do
        if node_serve "${candidata}/bin/node"; then pasta_node="$candidata"; fi
    done
    if [ -n "$pasta_node" ]; then
        echo "Uso o Node.js já descarregado em ${pasta_node}."
    else
        indice="$(curl -fsSL "${NODE_DIST}/index.json")" || erro "não consegui ver as versões do Node.js em nodejs.org. Confirma a ligação à internet e tenta de novo, ou: ${A_MAO}"
        versao_lts="$(printf '%s\n' "$indice" | grep '"lts":"' | head -n 1 | grep -o '"version":"v[0-9][0-9.]*"' | sed 's/.*"\(v[0-9.]*\)"$/\1/' || true)"
        [ -n "$versao_lts" ] && [ "$(principal "$versao_lts")" -ge 22 ] || erro "não encontrei uma versão LTS do Node.js em nodejs.org. ${A_MAO}"
        nome_node="node-${versao_lts}-${so}-${arq}"
        pasta_node="${HOME}/.local/share/sniper/${nome_node}"
        [ -e "$pasta_node" ] && erro "a pasta ${pasta_node} existe mas não tem um Node.js que funcione. Apaga-a e volta a correr este comando."
        echo "Não encontrei o Node.js 22 ou superior: a descarregar o Node.js ${versao_lts} (LTS) de nodejs.org, só para o Sniper..."
        curl -fsSL "${NODE_DIST}/${versao_lts}/${nome_node}.tar.gz" -o "${tmp}/${nome_node}.tar.gz" || erro "não consegui descarregar o Node.js. ${A_MAO}"
        curl -fsSL "${NODE_DIST}/${versao_lts}/SHASUMS256.txt" -o "${tmp}/SHASUMS256.txt" || erro "não consegui descarregar o sha256 do Node.js. ${A_MAO}"
        esperado_node="$(awk -v f="${nome_node}.tar.gz" '$2 == f { print $1; exit }' "${tmp}/SHASUMS256.txt")"
        [ -n "$esperado_node" ] && [ "$esperado_node" = "$(sha256_de "${tmp}/${nome_node}.tar.gz")" ] || erro "o sha256 do Node.js não bate com o de nodejs.org: não instalei nada. Tenta de novo, ou: ${A_MAO}"
        echo "sha256 do Node.js conferido."
        mkdir "${tmp}/node"
        tar -xzf "${tmp}/${nome_node}.tar.gz" -C "${tmp}/node"
        node_serve "${tmp}/node/${nome_node}/bin/node" || erro "o Node.js descarregado não arranca neste computador. ${A_MAO}"
        mkdir -p "${HOME}/.local/share/sniper"
        mv "${tmp}/node/${nome_node}" "$pasta_node"
        echo "Node.js ${versao_lts} instalado em ${pasta_node}."
    fi
    PATH="${pasta_node}/bin:${PATH}"
    export PATH
fi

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
echo "A descarregar o Sniper ${versao}..."
curl -fsSL "${DOWNLOAD_URL}/${tag}/${nome}" -o "${tmp}/${nome}" || erro "não consegui descarregar ${nome}."
curl -fsSL "${DOWNLOAD_URL}/${tag}/${nome}.sha256" -o "${tmp}/${nome}.sha256" || erro "não consegui descarregar o sha256 de ${nome}."
esperado="$(awk '{ print $1; exit }' "${tmp}/${nome}.sha256")"
obtido="$(sha256_de "${tmp}/${nome}")"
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
