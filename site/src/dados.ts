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
        versao: '2.1.0-beta.497', data: '16 de dezembro de 2026',
        pontos: [
            '`sniper atualizar`: descarrega a versão nova, confere a assinatura, passa-lhe a tua conta e a configuração e deixa a anterior guardada para voltares atrás.',
            'O rodapé avisa quando há versão nova. Para isso, o Sniper pergunta ao site qual é a última versão, sem enviar nada teu.',
            'Perto de uma abertura, a atualização recusa-se a mexer no que quer que seja.'
        ]
    },
    {
        versao: '2.1.0-beta.496', data: '16 de dezembro de 2026',
        pontos: [
            'A versão aparece no rodapé do ecrã de estado, quando cabe.',
            'Depois de instalar pelo `curl`, o terminal abre com o fundo do Sniper pintado de margem a margem.'
        ]
    },
    {
        versao: '2.1.0-beta.495', data: '15 de dezembro de 2026',
        pontos: ['Instalação num só comando, com o sha256 e a assinatura conferidos antes de extrair.']
    }
];
