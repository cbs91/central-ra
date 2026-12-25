# Central RetroAchievements

Painel de caça de conquistas do `cassiobs91`, atualizado sozinho todo dia pelo GitHub Actions e publicado no GitHub Pages.

## Como funciona

| Peça | Onde | Quem mexe |
|---|---|---|
| Coleta diária (perfil, jogos, histórico, sets em caça) | `scripts/atualizar_central.py` | workflow *Atualizar Central*, 23h47 |
| Material da curadoria (`conquistas.csv`, `comentarios.txt`) | `material/` | mesmo workflow, só para jogos novos |
| Curadoria dos painéis | `curadoria/<id>.json` | Antigravity (PC), ou Gemini + editor do GitHub |
| Validação da curadoria | `scripts/validar_curadoria.py` | workflow *Validar curadoria*, em todo PR |
| Resumo em texto, para uma IA comentar | `docs/resumo.html` | mesmo workflow |
| Site | `docs/` | workflow *Publicar site*, no fim de cada coleta |

## Configuração (uma vez)

1. **Secret da API**: Settings › Secrets and variables › Actions › New repository secret. Nome `RA_API_KEY`, valor = sua Web API Key de retroachievements.org/settings.
2. **Pages**: Settings › Pages › Source: *GitHub Actions*. (Não use *Deploy from a branch*: commit feito pelo robô não dispara a publicação.)
3. **Primeira coleta**: Actions › Atualizar Central › Run workflow.

## Painel novo, passo a passo

1. Acrescente o ID do jogo (e dos subsets) no fim da lista do `caca.json`, pelo lápis do próprio GitHub, e salve.
2. Espere o workflow terminar (ou rode na mão): ele baixa as conquistas e os comentários.
3. No Antigravity, com o repositório clonado: “monta o painel do <jogo>”. Ele segue o `AGENTS.md`, roda o validador e abre o PR. Sem o Antigravity: mande o `AGENTS.md` e a pasta `material/<id> - <jogo>` pro Gemini, cole o JSON em `curadoria/<id>.json` (Add file › Create new file) e escolha *Create a new branch and start a pull request*.
4. Se o check *Validar curadoria* ficar verde, faça o merge. O painel aparece no site em seguida.

## Rodar na sua máquina

```bash
export RA_API_KEY=...            # nunca comite a chave
python scripts/atualizar_central.py
python scripts/material_curadoria.py
python scripts/validar_curadoria.py
python scripts/montar_site.py
python -m http.server -d docs    # abre em http://localhost:8000
```

Marcas manuais dos painéis (contadores e checks que o RA não registra) ficam no navegador; há backup em *De onde vêm os números* no fim da Visão geral.
