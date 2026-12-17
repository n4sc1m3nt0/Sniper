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
// R516 (D426): as versões já não se escrevem aqui: a página Releases desenha-se no Worker a partir do histórico do R2.

/** R514 (D420): para onde um tester escreve para sair da beta ou pedir que se apaguem os dados. O dono escolhe-o; vazio, o build recusa publicar. */
export const CONTACTO_TESTERS = 'rodrigo@rodrigonascimento.dev';
