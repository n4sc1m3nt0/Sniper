// O que o site diz e que tem fonte noutro lado: confere-se em `scripts/verificar.mjs` contra o repositório.
export const COMANDO = 'curl -fsSL https://rodrigonascimento.dev/instalar.sh | bash';
export const CHAVE_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAvmIY9t0qrY0ceKrXnVBOu2y3PQNG28tACzZwpbmIo50=
-----END PUBLIC KEY-----`;
/** sha256 da chave pública em DER (SPKI). */
export const IMPRESSAO = '603facb21d49b23043c1dac9874341666da9c1c8c8a9328bf6a27dcaf2046ceb';
export const GARANTIAS = 17;
export const SEGUNDOS = '0,7';

/** O que mudou em cada versão, para quem usa (o CHANGELOG é de quem desenvolve; D418). A mais recente primeiro. */
export const VERSOES: { versao: string; data: string; pontos: string[] }[] = [
    {
        versao: '2.1.0-beta.509', data: '16 de dezembro de 2026',
        pontos: [
            'O nome passa a «sniper», em minúsculas, em todo o lado: no cabeçalho da CLI, nas boas-vindas, nos avisos e nos relatórios.',
            'As instalações novas ficam em `~/sniper`, e o `sniper atualizar` põe cada versão nova em `sniper-<versão>`, ao lado da anterior. Num Mac com uma `~/Sniper` antiga, o instalador não escreve por cima dela.',
            'O site conta quantas vezes se descarrega o instalador e cada versão, sem guardar o IP, o país nem o browser. A página Segurança explica o que se conta.'
        ]
    },
    {
        versao: '2.1.0-beta.497', data: '16 de dezembro de 2026',
        pontos: [
            '`sniper atualizar`: descarrega a versão nova, confere a assinatura, passa-lhe a tua conta e a configuração e deixa a anterior guardada para voltares atrás.',
            'O rodapé avisa quando há versão nova. Para isso, o sniper pergunta ao site qual é a última versão, sem enviar nada teu.',
            'Perto de uma abertura, a atualização recusa-se a mexer no que quer que seja.'
        ]
    },
    {
        versao: '2.1.0-beta.496', data: '16 de dezembro de 2026',
        pontos: [
            'A versão aparece no rodapé do ecrã de estado, quando cabe.',
            'Depois de instalar pelo `curl`, o terminal abre com o fundo do sniper pintado de margem a margem.'
        ]
    },
    {
        versao: '2.1.0-beta.495', data: '15 de dezembro de 2026',
        pontos: ['Instalação num só comando, com o sha256 e a assinatura conferidos antes de extrair.']
    }
];

/** As releases do canal beta, só para os beta testers (D419); a mais recente primeiro. As nightlies não se listam: há uma por noite. */
export const VERSOES_BETA: { versao: string; data: string; pontos: string[] }[] = [
    {
        versao: '2.1.0-beta.515', data: '16 de dezembro de 2026',
        pontos: [
            'A primeira beta só para testers. O `sniper atualizar` passa a seguir o teu canal (stable, beta ou nightly) e diz-te quando a tua chave deixou de valer.',
            '`sniper enviar-diagnostico`: mostra-te o fim dos registos sem o teu nome, o número, os emails nem os caminhos do teu computador e, se disseres que sim, envia-os ao dono. Recebes um código para lhe mandar.',
            'O cabeçalho da CLI fica `sniper  │  ● MODO`. Os títulos passam a texto normal; só as etiquetas, como GRAVAÇÃO REAL ou EM POSIÇÃO, ficam em maiúsculas.'
        ]
    }
];

/** R514 (D420): para onde um tester escreve para sair da beta ou pedir que se apaguem os dados. O dono escolhe-o; vazio, o build recusa publicar. */
export const CONTACTO_TESTERS = 'rodrigo@rodrigonascimento.dev';
