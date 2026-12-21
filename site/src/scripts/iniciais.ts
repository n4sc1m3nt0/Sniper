// R531: as iniciais do nome (ou a primeira letra do email) para o círculo da conta, no topo e no painel.
export function iniciais(nome: string, email: string): string {
    const partes = nome.split(/\s+/).filter(Boolean);
    const letras = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] ?? email)[0] ?? '?';
    return letras.toLocaleUpperCase('pt-PT');
}
