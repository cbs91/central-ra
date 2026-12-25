"""
Central do RetroAchievements: coleta os dados pela Web API e grava os JSONs
que o site lê, em docs/data/.

Arquivos gerados (uma lista de linhas cada):
  perfil.json, jogos.json, historico.json, conquistas.json, ranking.json
Estado guardado no repositório (pra não buscar tudo de novo):
  estado/ra_historico_cache.json  histórico de desbloqueios já baixado
  estado/ultimo_resumo.txt        o que mudou na última coleta

Imagens não são mais embutidas: o site carrega direto de media.retroachievements.org.
Uso: python scripts/atualizar_central.py   (com RA_API_KEY no ambiente)
Versão GitHub Actions, adaptada do script do PC (29/11/2026).
"""

import datetime as dt
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ra_api import (RAIZ, USUARIO, api, gravar_json, ids_em_caca, imagem,  # noqa: E402
                    ler_json, resumo_github)

DADOS = os.path.join(RAIZ, "docs", "data")
ESTADO = os.path.join(RAIZ, "estado")
CACHE_HIST = os.path.join(ESTADO, "ra_historico_cache.json")


def log(msg):
    print(msg, flush=True)


def coletar_progresso():
    jogos, o = [], 0
    while True:
        r = api("API_GetUserCompletionProgress", u=USUARIO, c=500, o=o)
        lote = r.get("Results", [])
        jogos += lote
        if not lote or len(jogos) >= r.get("Total", 0):
            return jogos
        o += len(lote)


def coletar_historico(desde):
    """Histórico completo, em janelas de 60 dias. O que já passou fica em cache."""
    cache = ler_json(CACHE_HIST, None) or {"ate": None, "itens": []}
    agora = int(time.time())
    inicio = (cache["ate"] - 2 * 86400) if cache["ate"] else desde
    vistos = {(i["AchievementID"], i.get("HardcoreMode")) for i in cache["itens"]}
    t, janela = inicio, 60 * 86400
    while t < agora:
        fim = min(t + janela, agora)
        for i in api("API_GetAchievementsEarnedBetween", u=USUARIO, f=t, t=fim) or []:
            k = (i["AchievementID"], i.get("HardcoreMode"))
            if k not in vistos:
                vistos.add(k)
                cache["itens"].append(i)
        t = fim
        cache["ate"] = t
    gravar_json(CACHE_HIST, cache)
    return cache["itens"]


def coletar_caca():
    """Set completo (com status e raridade) de cada jogo listado em caca.json."""
    linhas = []
    for gid in ids_em_caca():
        g = api("API_GetGameInfoAndUserProgress", u=USUARIO, g=gid)
        jogadores = g.get("NumDistinctPlayersHardcore") or g.get("NumDistinctPlayers") or 0
        for a in (g.get("Achievements") or {}).values():
            badge = a.get("BadgeName")
            linhas.append({
                "jogo_id": gid, "jogo": g.get("Title"), "id": a.get("ID"),
                "titulo": a.get("Title"), "descricao": a.get("Description"),
                "pontos": a.get("Points") or 0, "truepoints": a.get("TrueRatio") or 0,
                "tipo": a.get("type") or a.get("Type") or "", "ordem": a.get("DisplayOrder") or 0,
                "ganha_hc": a.get("DateEarnedHardcore") or "", "ganha": a.get("DateEarned") or "",
                "jogadores_hc": a.get("NumAwardedHardcore") or 0, "jogadores_total": jogadores,
                "badge": imagem(f"/Badge/{badge}.png") if badge else None,
            })
    linhas.sort(key=lambda r: (r["jogo_id"], r["ordem"], r["id"]))
    return linhas


def gravar_ranking(p):
    """Um retrato por dia (o último do dia vale) de rank, pontos e prêmios."""
    linhas = ler_json(os.path.join(DADOS, "ranking.json"), []) or []
    dia = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).strftime("%Y-%m-%d")  # horário de Brasília
    nova = {"dia": dia, "coletado_em": p["coletado_em"], "rank": p["rank"], "total_ranked": p["total_ranked"],
            "pontos_hc": p["pontos_hc"], "truepoints": p["truepoints"], "maestrias": p["maestrias"],
            "zerados_hc": p["zerados_hc"]}
    linhas = [l for l in linhas if l.get("dia") != dia] + [nova]
    linhas.sort(key=lambda l: l["dia"])
    return linhas


def resumo_mudancas(antes, jogos, hist):
    """Texto com o que mudou desde a coleta anterior."""
    linhas = ["=== RESUMO ==="]
    if not antes.get("jogos") or antes.get("historico") is None:
        linhas.append("Sem coleta anterior pra comparar.")
        return "\n".join(linhas)
    velhos = {int(j["id"]): j for j in antes["jogos"]}
    caca = set(ids_em_caca())
    nomes = {"mastered": "MASTERIZADO", "beaten-hardcore": "zerado (HC)",
             "completed": "completo (soft)", "beaten-softcore": "zerado (soft)"}
    mud = []
    for j in jogos:
        v = velhos.get(int(j["id"]))
        if v and (int(v["ganhas_hc"]) != int(j["ganhas_hc"]) or (v["premio"] or "") != (j["premio"] or "")):
            extra = f" · novo prêmio: {nomes.get(j['premio'], j['premio'])}" if (v["premio"] or "") != (j["premio"] or "") else ""
            mud.append(f"- {j['titulo']}: {v['ganhas_hc']} -> {j['ganhas_hc']} de {j['total']} (faltam {int(j['total']) - int(j['ganhas_hc'])}){extra}")
    linhas.append("Jogos que mudaram:" if mud else "Nenhum jogo mudou.")
    linhas += mud
    vistos = {(h["data"], h["conquista"]) for h in antes["historico"]}
    novas = sorted((h for h in hist if (h["data"], h["conquista"]) not in vistos), key=lambda h: h["data"])
    if novas:
        linhas.append(f"Conquistas novas ({len(novas)}), horário UTC:")
        linhas += [f"- {h['data']} · {h['jogo']} · {h['conquista']} ({h['pontos']} pts)" for h in novas[-15:]]
        if len(novas) > 15:
            linhas.append(f"  (+{len(novas) - 15} mais antigas)")
    novos = [j for j in jogos if int(j["id"]) not in velhos]
    if not novos:
        linhas.append("Nenhum jogo novo.")
    for j in novos:
        alerta = ""
        try:
            info = api("API_GetGameInfoAndUserProgress", g=j["id"], u=USUARIO)
            achs = list((info.get("Achievements") or {}).values())
            perd = [a for a in achs if (a.get("type") or a.get("Type")) == "missable"]
            pend = [a for a in perd if not a.get("DateEarnedHardcore")]
            alerta = f" · {len(perd)} perdíveis ({len(pend)} pendentes)"
            if len(perd) >= 5:
                alerta += " · ATENÇÃO: muitas armadilhas, vale montar painel"
        except RuntimeError as e:
            alerta = f" · não deu pra checar perdíveis ({e})"
        linhas.append(f"- JOGO NOVO: {j['titulo']} ({j['console']}, id {j['id']}) {j['ganhas_hc']}/{j['total']}{alerta}"
                      + (" · já está no caca.json" if int(j["id"]) in caca else ""))
    return "\n".join(linhas)


def main():
    t0 = time.time()
    log(f"Usuário: {USUARIO}")
    log("1/5 Perfil e ranking...")
    perfil = api("API_GetUserProfile", u=USUARIO)
    resumo = api("API_GetUserSummary", u=USUARIO, g=10, a=0)
    log("2/5 Progresso de todos os jogos...")
    jogos_ra = coletar_progresso()
    log(f"    {len(jogos_ra)} jogos")
    log("3/5 Prêmios...")
    premios = api("API_GetUserAwards", u=USUARIO)
    log("4/5 Histórico de conquistas...")
    membro = dt.datetime.strptime(perfil["MemberSince"], "%Y-%m-%d %H:%M:%S")
    historico = coletar_historico(int(membro.replace(tzinfo=dt.timezone.utc).timestamp()))
    log(f"    {len(historico)} desbloqueios")
    log("5/5 Sets dos jogos em caça...")
    conquistas = coletar_caca()
    log(f"    {len(conquistas)} conquistas")

    agora = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    perfil_l = [{
        "usuario": perfil.get("User"), "membro_desde": perfil.get("MemberSince"),
        "pontos_hc": perfil.get("TotalPoints"), "pontos_sc": perfil.get("TotalSoftcorePoints"),
        "truepoints": perfil.get("TotalTruePoints"), "rank": resumo.get("Rank"),
        "total_ranked": resumo.get("TotalRanked"), "presenca": perfil.get("RichPresenceMsg"),
        "ultimo_jogo_id": perfil.get("LastGameID"), "maestrias": premios.get("MasteryAwardsCount"),
        "zerados_hc": premios.get("BeatenHardcoreAwardsCount"), "coletado_em": agora,
        "foto": imagem(perfil.get("UserPic")),
    }]
    jogos = [{
        "id": j.get("GameID"), "titulo": j.get("Title"), "console": j.get("ConsoleName"),
        "total": j.get("MaxPossible") or 0, "ganhas_hc": j.get("NumAwardedHardcore") or 0,
        "ganhas": j.get("NumAwarded") or 0, "premio": j.get("HighestAwardKind") or "",
        "data_premio": j.get("HighestAwardDate") or "", "ultima": j.get("MostRecentAwardedDate") or "",
        "icone": imagem(j.get("ImageIcon")),
    } for j in jogos_ra]
    hist = sorted(({
        "data": i.get("Date"), "pontos": i.get("Points") or 0, "truepoints": i.get("TrueRatio") or 0,
        "hardcore": i.get("HardcoreMode"), "conquista": i.get("Title"), "descricao": i.get("Description"),
        "jogo_id": i.get("GameID"), "jogo": i.get("GameTitle"), "console": i.get("ConsoleName"),
        "tipo": i.get("Type") or "",
    } for i in historico), key=lambda h: h["data"] or "")

    antes = {n: ler_json(os.path.join(DADOS, n + ".json")) for n in ("jogos", "historico")}
    ranking = gravar_ranking(perfil_l[0])
    for nome, linhas in (("perfil", perfil_l), ("jogos", jogos), ("historico", hist),
                         ("conquistas", conquistas), ("ranking", ranking)):
        gravar_json(os.path.join(DADOS, nome + ".json"), linhas)

    texto = resumo_mudancas(antes, jogos, hist)
    texto += f"\nPosição no ranking: #{perfil_l[0]['rank']} de {perfil_l[0]['total_ranked']}"
    log("\n" + texto)
    os.makedirs(ESTADO, exist_ok=True)
    with open(os.path.join(ESTADO, "ultimo_resumo.txt"), "w", encoding="utf-8") as f:
        f.write(texto + "\n")
    resumo_github("## Central atualizada\n\n```\n" + texto + "\n```")
    log(f"Pronto em {time.time() - t0:.0f}s.")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as e:
        sys.exit(f"Falhou: {e}")
