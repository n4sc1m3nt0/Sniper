// O que todas as páginas fazem: o botão que copia o comando e a versão mais recente, lida do latest.json deste site.
for (const botao of document.querySelectorAll<HTMLButtonElement>('[data-copiar]')) {
    botao.addEventListener('click', async () => {
        const texto = document.getElementById(botao.dataset.copiar ?? '')?.textContent ?? '';
        try {
            await navigator.clipboard.writeText(texto.trim());
            botao.textContent = 'Copiado';
        } catch {
            botao.textContent = 'Seleciona e copia';
        }
        setTimeout(() => { botao.textContent = 'Copiar'; }, 2000);
    });
}

const alvos = document.querySelectorAll<HTMLElement>('[data-versao]');
if (alvos.length) {
    fetch('/latest.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : null))
        .then((dados: { versao?: unknown } | null) => {
            const versao = typeof dados?.versao === 'string' && /^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(dados.versao) ? dados.versao : null;
            if (!versao) return;
            for (const alvo of alvos) {
                const sitio = alvo.querySelector('[data-versao-texto]');
                if (sitio) sitio.textContent = `v${versao}`;
                else alvo.textContent = `Versão mais recente: v${versao}`;
                alvo.dataset.versao = versao;
            }
        })
        .catch(() => {});
}
