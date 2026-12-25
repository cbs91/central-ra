"""Gera docs/resumo.html: o que aconteceu nos últimos dias, em texto simples.

É a página que uma IA (Gemini, Claude) lê para comentar a caçada, sem precisar
abrir os JSONs grandes. Horários em Brasília. Só biblioteca padrão.
"""

import datetime as dt
import html
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ra_api import RAIZ, ler_json  # noqa: E402

DIAS = 10
BRT = dt.timezone(dt.timedelta(hours=-3))
TIPOS = {"missable": "PERDÍVEL", "progression": "progressão", "win_condition": "zera o jogo"}


def n(v):
    return int(v or 0)


def local(data):
    return dt.datetime.strptime(data, "%Y-%m-%d %H:%M:%S").replace(tzinfo=dt.timezone.utc).astimezone(BRT)


def main():
    d = lambda nome: ler_json(os.path.join(RAIZ, "docs", "data", nome + ".json"), []) or []
    perfil, jogos, hist, conq, rank = (d(x) for x in ("perfil", "jogos", "historico", "conquistas", "ranking"))
    p = perfil[0]
    coleta = dt.datetime.fromisoformat(p["coletado_em"]).astimezone(BRT)
    info = {(n(c["jogo_id"]), c["titulo"]): c for c in conq}
    por_jogo = {n(j["id"]): j for j in jogos}
    limite = coleta - dt.timedelta(days=DIAS)
    # o RA registra a mesma conquista em softcore e hardcore: fica só a linha hardcore
    novas, vistos = [], set()
    for h in sorted(hist, key=lambda h: (h["data"], -n(h["hardcore"]))):
        k = (n(h["jogo_id"]), h["conquista"])
        if local(h["data"]) >= limite and k not in vistos:
            vistos.add(k)
            novas.append(h)

    L = [f"CENTRAL RETROACHIEVEMENTS DE {p['usuario']}: resumo para comentar",
         f"Coletado em {coleta:%d/%m/%Y às %H:%M} (Brasília). Todos os horários abaixo são de Brasília.", "",
         "== PERFIL ==",
         f"Ranking #{p['rank']} de {p['total_ranked']} · {p['pontos_hc']} pontos hardcore · {p['truepoints']} TruePoints",
         f"{p['maestrias']} masterizados · {p['zerados_hc']} zerados em hardcore · {len(jogos)} jogos com progresso",
         f"Último status no jogo: {p.get('presenca') or 'sem registro'}", "",
         "== RANKING DIA A DIA (posição menor é melhor) =="]
    ant = None
    for r in rank[-10:]:
        dif = "" if ant is None else f" · {'subiu' if n(ant['rank']) >= n(r['rank']) else 'caiu'} {abs(n(ant['rank']) - n(r['rank']))} posições, {n(r['pontos_hc']) - n(ant['pontos_hc']):+d} pontos"
        L.append(f"{r['dia']}: #{r['rank']} · {r['pontos_hc']} pontos{dif}")
        ant = r

    L += ["", f"== CONQUISTAS DOS ÚLTIMOS {DIAS} DIAS, DA MAIS NOVA PARA A MAIS ANTIGA ({len(novas)}) ==",
          "Raridade = % dos jogadores do set que têm a conquista em hardcore (só existe para jogos com painel de caça)."]
    dia = None
    for h in reversed(novas):
        quando = local(h["data"])
        if quando.date() != dia:
            dia = quando.date()
            doDia = [x for x in novas if local(x["data"]).date() == dia]
            L += ["", f"-- {dia:%d/%m/%Y}: {len(doDia)} conquista(s), {sum(n(x['pontos']) for x in doDia)} pontos --"]
        c = info.get((n(h["jogo_id"]), h["conquista"]), {})
        extra = [f"{n(h['pontos'])} pts", f"{n(h['truepoints'])} TruePoints"]
        if n(c.get("jogadores_total")):
            extra.append(f"raridade {100 * n(c['jogadores_hc']) / n(c['jogadores_total']):.1f}%".replace(".", ","))
        tipo = TIPOS.get(h.get("tipo") or c.get("tipo") or "")
        if tipo:
            extra.append(tipo)
        if not n(h["hardcore"]):
            extra.append("SOFTCORE, não conta no hardcore")
        L.append(f"{quando:%H:%M} · {h['jogo']} · {h['conquista']}: {h['descricao']} [{' · '.join(extra)}]")

    L += ["", "== JOGOS MEXIDOS NO PERÍODO =="]
    for gid in dict.fromkeys(n(h["jogo_id"]) for h in reversed(novas)):
        j = por_jogo.get(gid)
        if j:
            L.append(f"{j['titulo']} ({j['console']}): {j['ganhas_hc']} de {j['total']}, faltam {n(j['total']) - n(j['ganhas_hc'])}"
                     f"{' · prêmio: ' + j['premio'] if j['premio'] else ''}")
            falta = [c for c in conq if n(c["jogo_id"]) == gid and c["tipo"] == "missable" and not c["ganha_hc"]]
            if falta:
                L.append("  Perdíveis que ainda faltam: " + "; ".join(c["titulo"] for c in falta[:12]) + (f" (+{len(falta) - 12})" if len(falta) > 12 else ""))
    perto = sorted((j for j in jogos if 0 < n(j["total"]) - n(j["ganhas_hc"]) <= 15), key=lambda j: n(j["total"]) - n(j["ganhas_hc"]))
    L += ["", "== MAIS PERTO DE MASTERIZAR =="]
    L += [f"{j['titulo']} ({j['console']}): faltam {n(j['total']) - n(j['ganhas_hc'])} de {j['total']}" for j in perto[:8]]

    texto = "\n".join(L) + "\n"
    pagina = ('<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8">'
              '<meta name="viewport" content="width=device-width, initial-scale=1">'
              '<meta name="robots" content="noindex, nofollow, noarchive"><title>Resumo da Central RA</title></head>'
              '<body><pre style="white-space:pre-wrap;font:15px/1.5 system-ui,sans-serif;max-width:80ch;margin:24px auto;padding:0 16px">'
              + html.escape(texto) + "</pre></body></html>\n")
    with open(os.path.join(RAIZ, "docs", "resumo.html"), "w", encoding="utf-8") as f:
        f.write(pagina)
    print(f"Resumo: {len(novas)} conquistas em {DIAS} dias")


if __name__ == "__main__":
    main()
