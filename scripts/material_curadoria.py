"""Prepara o material pra montar a curadoria de um painel de caça.

Para cada jogo (ou subset) de caca.json, grava em material/<id> - <jogo>/:
  conquistas.csv   lista oficial de conquistas (sai de docs/data/conquistas.json)
  comentarios.txt  comentários dos jogadores em cada conquista (fonte das dicas)

Os comentários só são baixados quando ainda não existem (são muitas chamadas
à API). Para baixar de novo: python scripts/material_curadoria.py --forcar 2772 37786
"""

import csv
import glob
import io
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ra_api import RAIZ, api, ids_em_caca, ler_json  # noqa: E402

MATERIAL = os.path.join(RAIZ, "material")
CAMPOS = ["id", "titulo", "descricao", "pontos", "tipo", "ganha_hc", "jogadores_hc", "jogadores_total", "ordem"]


def pega(d, *nomes, padrao=None):
    for n in nomes:
        if n in d:
            return d[n]
    return padrao


def limpa(nome):
    return re.sub(r"[^\w\- ]+", "", nome or "").strip()[:80] or "jogo"


def grava(caminho, texto):
    try:
        with open(caminho, encoding="utf-8", newline="") as f:
            if f.read() == texto:
                return False
    except FileNotFoundError:
        pass
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        f.write(texto)
    return True


def pasta_do_jogo(gid, titulo):
    existentes = glob.glob(os.path.join(MATERIAL, f"{gid} - *"))
    if existentes:
        return existentes[0]
    p = os.path.join(MATERIAL, f"{gid} - {limpa(titulo)}")
    os.makedirs(p, exist_ok=True)
    return p


def comentarios(ach_id):
    todos, offset = [], 0
    while True:
        resp = api("API_GetComments", pausa=0.6, t=2, i=ach_id, c=500, o=offset)
        lote = pega(resp, "Results", "results", padrao=[]) or []
        todos.extend(lote)
        total = pega(resp, "Total", "total", padrao=len(todos)) or 0
        if not lote or len(todos) >= total:
            return todos
        offset += len(lote)


def baixar_comentarios(gid, lista):
    titulo = lista[0]["jogo"] if lista else f"jogo {gid}"
    out = [f"{titulo} - comentarios do RetroAchievements - jogo {gid}\n"]
    for n, a in enumerate(sorted(lista, key=lambda c: int(c.get("ordem") or 0)), 1):
        print(f"  [{n}/{len(lista)}] {a['titulo']}", flush=True)
        try:
            coms = comentarios(a["id"])
        except RuntimeError as e:
            coms = []
            out.append(f"!! erro ao baixar comentarios: {e}")
        coms = [c for c in coms if pega(c, "User", "user") != "Server"]  # log automático do servidor
        out.append("=" * 70)
        out.append(f"{a['titulo']} ({a['pontos']} pts) - id {a['id']}\n{a.get('descricao') or ''}")
        out.append(f"{len(coms)} comentario(s)\n")
        for c in coms:
            data = (pega(c, "Submitted", "submitted", padrao="") or "")[:10]
            texto = (pega(c, "CommentText", "commentText", padrao="") or "").strip()
            out.append(f"- ({data}) {texto}")  # sem o nome do autor: o repositório é público
        out.append("")
        time.sleep(0.2)
    return "\n".join(out) + "\n"


def main():
    forcar = set()
    if "--forcar" in sys.argv:
        forcar = {int(x) for x in sys.argv[sys.argv.index("--forcar") + 1:] if x.isdigit()}
    conquistas = ler_json(os.path.join(RAIZ, "docs", "data", "conquistas.json"), []) or []
    por_jogo = {}
    for c in conquistas:
        por_jogo.setdefault(int(c["jogo_id"]), []).append(c)
    os.makedirs(MATERIAL, exist_ok=True)
    mudou = 0
    for gid in ids_em_caca():
        lista = por_jogo.get(gid)
        if not lista:
            print(f"{gid}: sem conquistas em docs/data/conquistas.json (rode o atualizar_central.py antes)")
            continue
        pasta = pasta_do_jogo(gid, lista[0]["jogo"])
        buf = io.StringIO()
        w = csv.DictWriter(buf, fieldnames=CAMPOS, extrasaction="ignore", lineterminator="\n")
        w.writeheader()
        for c in sorted(lista, key=lambda c: (int(c.get("ordem") or 0), int(c["id"]))):
            w.writerow({k: ("" if c.get(k) is None else c.get(k)) for k in CAMPOS})
        mudou += grava(os.path.join(pasta, "conquistas.csv"), buf.getvalue())
        arq = os.path.join(pasta, "comentarios.txt")
        if gid in forcar or not os.path.exists(arq):
            print(f"{gid} - {lista[0]['jogo']}: baixando comentários...", flush=True)
            mudou += grava(arq, baixar_comentarios(gid, lista))
    print(f"Material: {mudou} arquivo(s) atualizado(s) em material/")


if __name__ == "__main__":
    main()
