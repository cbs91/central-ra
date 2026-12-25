"""Acesso à Web API do RetroAchievements, usado pelos outros scripts.

A chave vem da variável de ambiente RA_API_KEY (no GitHub, um Secret do
repositório). Ela nunca é impressa: as mensagens de erro saem sem a URL.
Só usa biblioteca padrão do Python.
"""

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://retroachievements.org/API/"
MEDIA = "https://media.retroachievements.org"
UA = "central-ra-cassio/2.0 (+github actions)"
USUARIO = os.environ.get("RA_USUARIO", "cassiobs91")


def chave():
    k = os.environ.get("RA_API_KEY", "").strip()
    if not k:
        sys.exit("Falta a chave: defina o Secret RA_API_KEY no repositório (Settings > Secrets and variables > Actions).")
    return k


def baixar(url, tentativas=4, timeout=60):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and i < tentativas - 1:
                time.sleep(4 * (i + 1))
                continue
            raise RuntimeError(f"HTTP {e.code}") from None
        except urllib.error.URLError as e:
            if i < tentativas - 1:
                time.sleep(4)
                continue
            raise RuntimeError(f"sem conexao: {e.reason}") from None


def api(endpoint, pausa=0.35, **params):
    params["y"] = chave()
    url = BASE + endpoint + ".php?" + urllib.parse.urlencode(params)
    try:
        dados = json.loads(baixar(url).decode("utf-8"))
    except RuntimeError as e:  # mensagem sem a URL, pra chave nunca aparecer
        raise RuntimeError(f"{endpoint}: {e}") from None
    time.sleep(pausa)
    return dados


def imagem(caminho):
    """Caminho de imagem do RA (/Images/x.png, /Badge/x.png, /UserPic/x.png) vira URL completa."""
    if not caminho:
        return None
    return MEDIA + "/" + str(caminho).lstrip("/")


def ler_json(caminho, padrao=None):
    try:
        with open(caminho, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return padrao


def gravar_json(caminho, dados, compacto=True):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, "w", encoding="utf-8") as f:
        if compacto:
            json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(dados, f, ensure_ascii=False, indent=2)
            f.write("\n")


def ids_em_caca():
    return [int(x) for x in (ler_json(os.path.join(RAIZ, "caca.json"), {}) or {}).get("jogos", [])]


def resumo_github(texto):
    """Escreve no resumo do job do GitHub Actions, quando existe."""
    destino = os.environ.get("GITHUB_STEP_SUMMARY")
    if destino:
        with open(destino, "a", encoding="utf-8") as f:
            f.write(texto.rstrip() + "\n")
