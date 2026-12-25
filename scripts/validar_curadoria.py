"""Confere as curadorias dos painéis de caça (curadoria/<id>.json).

Regras (as mesmas do doc "Painel de caça - formato da curadoria"):
  - JSON válido, com id, titulo, console, sets, grupos e conquistas;
  - toda conquista dos sets entra uma vez só em "conquistas", sem faltar e sem id inventado;
  - todo id citado (alertas, avisos, checklists, ligadas, checklist_principal) existe nos sets;
  - "g" aponta pra um grupo que existe;
  - conquista perdível (tipo missable no RA) sem "ms" gera aviso;
  - texto rico sem HTML.

Uso:
  python scripts/validar_curadoria.py                  confere todas
  python scripts/validar_curadoria.py curadoria/x.json confere só as indicadas
Sai com código 1 se alguma tiver erro. Avisos não reprovam.
"""

import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ra_api import RAIZ, ids_em_caca, ler_json, resumo_github  # noqa: E402

PASTA = os.path.join(RAIZ, "curadoria")
TAG_HTML = re.compile(r"<\s*/?\s*[a-zA-Z][^>]*>")
CHEAT = re.compile(r"\b(cheat|cheats|código de trapaça|trapaça|gameshark|action replay)\b", re.I)


def carregar_conquistas():
    por_jogo = {}
    for c in ler_json(os.path.join(RAIZ, "docs", "data", "conquistas.json"), []) or []:
        por_jogo.setdefault(int(c["jogo_id"]), []).append(c)
    return por_jogo


def validar(caminho, por_jogo, ids_vistos=None):
    """Devolve (erros, avisos, dados) de um arquivo de curadoria."""
    erros, avisos = [], []
    nome = os.path.basename(caminho)
    try:
        with open(caminho, encoding="utf-8") as f:
            texto = f.read()
    except OSError as e:
        return [f"não deu pra abrir: {e}"], [], None
    try:
        p = json.loads(texto)
    except ValueError as e:
        dica = " O arquivo parece cortado no fim (falta fechar chaves/colchetes)." if not texto.rstrip().endswith("}") else ""
        return [f"JSON inválido: {e}.{dica}"], [], None
    if not isinstance(p, dict):
        return ["o arquivo precisa ser um único objeto JSON { ... }"], [], None

    for campo, tipo in (("id", str), ("titulo", str), ("console", str), ("sets", list), ("grupos", list), ("conquistas", list)):
        if campo not in p:
            erros.append(f'falta o campo "{campo}"')
        elif not isinstance(p[campo], tipo):
            erros.append(f'"{campo}" tem o tipo errado (esperado {tipo.__name__})')
    if erros:
        return erros, avisos, None

    if not re.fullmatch(r"[a-z0-9]+", p["id"]):
        erros.append(f'"id" deve ser um apelido curto só com letras minúsculas e números (veio "{p["id"]}")')
    if nome != p["id"] + ".json":
        erros.append(f'o arquivo deve se chamar {p["id"]}.json (igual ao "id")')
    if ids_vistos is not None:
        if p["id"] in ids_vistos:
            erros.append(f'o id "{p["id"]}" já é usado por {ids_vistos[p["id"]]}')
        ids_vistos[p["id"]] = nome

    try:
        sets = [int(s) for s in p["sets"]]
    except (TypeError, ValueError):
        return erros + ['"sets" deve ser uma lista de IDs numéricos de jogo/subset do RA'], avisos, None
    caca = set(ids_em_caca())
    sem_dados = []
    for s in sets:
        if s not in caca:
            sem_dados.append(f"o set {s} não está no caca.json: adicione lá e espere a próxima atualização da central")
        elif s not in por_jogo:
            sem_dados.append(f"o set {s} ainda não tem conquistas baixadas: rode o workflow Atualizar Central")
    if len(sets) > 1:
        nomes = p.get("nomes_sets") or {}
        faltam = [s for s in sets if str(s) not in nomes]
        if faltam:
            avisos.append(f'"nomes_sets" sem nome para {faltam}')
    if sem_dados:
        return erros + sem_dados, avisos, None

    oficiais = {}
    for s in sets:
        for c in por_jogo[s]:
            oficiais[int(c["id"])] = c
    titulos = {c["titulo"]: i for i, c in oficiais.items()}
    grupos = p["grupos"]

    vistos = {}
    for n, c in enumerate(p["conquistas"]):
        onde = f"conquistas[{n}]"
        if not isinstance(c, dict):
            erros.append(f"{onde} não é um objeto")
            continue
        cid = c.get("id")
        if not isinstance(cid, int):
            erros.append(f'{onde} ("{c.get("t", "?")}") precisa de "id" numérico do RA')
            continue
        onde = f'{onde} id {cid}'
        if cid not in oficiais:
            erros.append(f"{onde}: esse id não existe nos sets {sets} (id inventado ou de outro jogo)")
        if cid in vistos:
            erros.append(f"{onde}: repetido (já aparece em conquistas[{vistos[cid]}])")
        vistos[cid] = n
        if not isinstance(c.get("t"), str) or not c.get("t"):
            erros.append(f'{onde}: falta "t" (título)')
        elif cid in oficiais and c["t"] != oficiais[cid]["titulo"]:
            avisos.append(f'{onde}: "t" é "{c["t"]}", mas no RA o título é "{oficiais[cid]["titulo"]}"')
        g = c.get("g")
        if not isinstance(g, int) or not (0 <= g < len(grupos)):
            erros.append(f'{onde}: "g" deve ser o índice de um grupo (0 a {len(grupos) - 1})')
        for campo in ("tip", "ms", "w"):
            v = c.get(campo)
            if v is not None and not isinstance(v, str):
                erros.append(f'{onde}: "{campo}" deve ser texto')
            elif v and TAG_HTML.search(v):
                erros.append(f'{onde}: "{campo}" tem HTML; use só \\n, **negrito** e [texto](url)')
            elif v and CHEAT.search(v) and not re.search(r"bloque|não use|nao use|sem cheat|proib", v, re.I):
                avisos.append(f'{onde}: "{campo}" fala em cheat/código; isso bloqueia conquistas em hardcore')
        if cid in oficiais and oficiais[cid].get("tipo") == "missable" and not c.get("ms"):
            avisos.append(f'{onde} ("{oficiais[cid]["titulo"]}"): é perdível no RA e está sem "ms" (o card de perdíveis não avisa)')
        if c.get("ms") and "jogo novo" in c["ms"].lower():
            avisos.append(f'{onde}: "ms" diz "jogo novo" (ativa o card "Faça logo no começo de um jogo novo"); confira se é mesmo do começo do jogo')

    faltando = [i for i in oficiais if i not in vistos]
    for i in faltando:
        erros.append(f'falta a conquista id {i} ("{oficiais[i]["titulo"]}") em "conquistas"')

    def ref_ok(r, onde):
        if isinstance(r, int):
            if r not in oficiais:
                erros.append(f"{onde}: id {r} não existe nos sets")
        elif isinstance(r, str):
            if r not in titulos:
                erros.append(f'{onde}: "{r}" não é título de nenhuma conquista dos sets (prefira o id numérico)')
        else:
            erros.append(f"{onde}: referência inválida {r!r}")

    for n, a in enumerate(p.get("alertas") or []):
        if a.get("fecha") is not None:
            ref_ok(a["fecha"], f"alertas[{n}].fecha")
        if not a.get("c"):
            erros.append(f'alertas[{n}]: falta "c" (lista de conquistas)')
        for r in a.get("c") or []:
            ref_ok(r, f"alertas[{n}].c")
    for n, a in enumerate(p.get("avisos") or []):
        if a.get("some_com") is not None:
            ref_ok(a["some_com"], f"avisos[{n}].some_com")
    for dona, itens in (p.get("checklists") or {}).items():
        ref_ok(int(dona) if str(dona).isdigit() else dona, f'checklists["{dona}"]')
        for n, it in enumerate(itens or []):
            for r in it.get("a") or []:
                ref_ok(r, f'checklists["{dona}"][{n}].a')
            if "n" in it and not isinstance(it["n"], int):
                erros.append(f'checklists["{dona}"][{n}]: "n" deve ser número')
    for n, g in enumerate(p.get("ligadas") or []):
        for r in g:
            ref_ok(r, f"ligadas[{n}]")
    if p.get("checklist_principal") is not None:
        ref_ok(p["checklist_principal"], "checklist_principal")
    for campo in ("mapa", "wiki"):
        v = p.get(campo)
        if v and not str(v).startswith("https://"):
            avisos.append(f'"{campo}" deve começar com https://')
    if p.get("wiki") and not str(p["wiki"]).endswith("="):
        avisos.append('"wiki" deve terminar no parâmetro de busca (ex.: "...search?q=" ou "...&search=")')
    if p.get("truques") and TAG_HTML.search(p["truques"]):
        erros.append('"truques" tem HTML; use só \\n, **negrito** e [texto](url)')
    return erros, avisos, (p if not erros else None)


def arquivos(args):
    if args:
        return [a for a in args if a.endswith(".json")]
    return sorted(f for f in glob.glob(os.path.join(PASTA, "*.json")) if not os.path.basename(f).startswith("_"))


def main():
    por_jogo = carregar_conquistas()
    lista = arquivos(sys.argv[1:])
    if not lista:
        print("Nenhuma curadoria pra conferir.")
        return 0
    ids = {}
    falhou = False
    md = ["## Validação das curadorias", ""]
    for caminho in lista:
        erros, avisos, p = validar(caminho, por_jogo, ids)
        nome = os.path.relpath(caminho, RAIZ)
        if erros:
            falhou = True
            print(f"\n❌ {nome}: {len(erros)} erro(s)")
            md.append(f"### ❌ `{nome}`: {len(erros)} erro(s)")
        else:
            n = len(p["conquistas"])
            print(f"\n✅ {nome}: ok ({n} conquistas)")
            md.append(f"### ✅ `{nome}`: ok ({n} conquistas)")
        for e in erros:
            print(f"  ERRO  {e}")
            md.append(f"- **erro:** {e}")
        for a in avisos:
            print(f"  aviso {a}")
            md.append(f"- aviso: {a}")
        md.append("")
    resumo_github("\n".join(md))
    return 1 if falhou else 0


if __name__ == "__main__":
    sys.exit(main())
