"""Junta as curadorias válidas em docs/data/curadoria.json, que o site lê.

A ordem dos painéis segue a ordem dos jogos no caca.json (pelo primeiro set
de cada painel). Curadoria com erro fica de fora, com aviso, sem derrubar o site.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ra_api import RAIZ, gravar_json, ids_em_caca, resumo_github  # noqa: E402
from validar_curadoria import arquivos, carregar_conquistas, validar  # noqa: E402


def main():
    por_jogo = carregar_conquistas()
    ordem = {gid: i for i, gid in enumerate(ids_em_caca())}
    paineis, fora, ids = [], [], {}
    for caminho in arquivos([]):
        erros, _, p = validar(caminho, por_jogo, ids)
        if erros:
            fora.append((os.path.basename(caminho), erros[0], len(erros)))
        else:
            paineis.append(p)
    paineis.sort(key=lambda p: ordem.get(int(p["sets"][0]), 10**6))
    gravar_json(os.path.join(RAIZ, "docs", "data", "curadoria.json"), {"paineis": paineis})
    print(f"Site: {len(paineis)} painel(is) publicados: {', '.join(p['id'] for p in paineis)}")
    if fora:
        linhas = [f"- `{n}` ficou de fora ({k} erro(s)); primeiro: {e}" for n, e, k in fora]
        print("\n".join(linhas))
        resumo_github("## Painéis fora do site\n\n" + "\n".join(linhas))


if __name__ == "__main__":
    main()
