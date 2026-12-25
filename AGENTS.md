# Central RetroAchievements — instruções para agentes (Antigravity e outros)

Responda e escreva sempre em **português do Brasil**, com acentos e cedilha (UTF-8).
O dono é o Cassio (usuário `cassiobs91` no RetroAchievements). Ele joga em **hardcore**.

## O que é este repositório

- `docs/` é o site (GitHub Pages): a Central RA, com visão geral, zerados, masterizados, pendentes e os **painéis de caça**.
- `docs/data/*.json` são **gerados** pelo workflow *Atualizar Central* (todo dia às 23h47). **Nunca edite à mão.**
- `curadoria/<id>.json` é a única parte escrita à mão: um arquivo por painel de caça.
- `material/<id do RA> - <jogo>/` tem `conquistas.csv` (lista oficial) e `comentarios.txt` (comentários dos jogadores). É a fonte da curadoria. Gerado pelo workflow; não edite.
- `caca.json` lista os IDs de jogo/subset do RA em caça. A ordem dele é a ordem dos painéis no site.
- `scripts/` tem os scripts Python (só biblioteca padrão). `estado/` guarda caches do workflow.
- A chave da API do RA fica **só** no Secret `RA_API_KEY`. Nunca peça, escreva, imprima nem comite chave nenhuma.

## Tarefa principal: montar a curadoria de um painel de caça

Pedido típico: "monta o painel do <jogo>" ou "monta a curadoria do 2762".

1. Confira se o ID (e os subsets que o Cassio quiser) está em `caca.json` **e** se existe a pasta `material/<id> - <jogo>/` com `conquistas.csv`.
   - Se não estiver: abra um PR **só** acrescentando o ID no fim de `caca.json` e avise o Cassio: "depois do merge, o workflow baixa as conquistas e os comentários; aí me peça a curadoria de novo". Não monte a curadoria nesse mesmo PR (a validação vai reprovar, porque ainda não há dados).
2. Leia `material/<id> - <jogo>/conquistas.csv` (e o de cada subset) e `comentarios.txt`.
3. Use as curadorias de `curadoria/*.json` como **modelo de estilo** (as melhores: `gta3.json`, `gtasa.json`, `gta2.json`, `thug2.json`).
4. Escreva `curadoria/<apelido>.json` seguindo o formato abaixo. O nome do arquivo é o `id` + `.json`.
5. Rode `python scripts/validar_curadoria.py curadoria/<apelido>.json` e corrija **todos os erros** antes do PR. Leia os avisos e resolva os que fizerem sentido.
6. Abra um PR com título `Painel: <Título do jogo>`. No corpo, liste em poucas linhas: grupos criados, perdíveis com alerta, e dúvidas para o Cassio (se houver).

O workflow *Validar curadoria* roda no PR. Depois do merge, o site publica o painel sozinho.

## Formato de `curadoria/<id>.json`

Um único objeto JSON:

- `id`: apelido curto, só letras minúsculas e números (ex.: `gtavcs`). `titulo`, `console`.
- `sets`: lista de IDs numéricos de jogo/subset do RA. `nomes_sets`: `{"2762": "Jogo base", ...}` (obrigatório quando há mais de um set).
- `mapa` e `wiki` (opcionais): links `https://`. `wiki` termina no parâmetro de busca (ex.: `https://gta.fandom.com/wiki/Special:Search?go=Go&search=`).
- `grupos`: lista de nomes de grupo, na ordem de exibição. Grupos que começam com `História` alimentam o card "Próxima missão".
- `truques`: texto rico com dicas gerais do jogo.
- `alertas`: `[{"t": "Antes de X", "fecha": <id>, "c": [<ids>]}]`. Conquistas que se perdem quando a conquista `fecha` sai. Para missão que não dá pra repetir, `fecha` é a conquista de zerar o jogo.
- `avisos`: `[{"t": "...", "d": "...", "some_com": <id>}]`. Recado que some quando a conquista indicada sai.
- `checklists`: `{"<id da conquista dona>": [{"h": "Seção"}, {"l": "Item", "a": [<ids que marcam sozinho>], "n": 50}]}`. Item sem `a` e sem `n` vira check manual; com `n` vira contador.
- `checklist_principal`: id da conquista de 100%, se houver.
- `ligadas`: `[[<ids>]]`, grupos de conquistas que saem juntas.
- `conquistas`: lista na ordem de exibição, **uma entrada por conquista dos sets**:
  `{"id": <id>, "t": "Título", "g": <índice do grupo>, "w": "Missão", "wm": 1, "ms": "Só durante a missão X", "map": 1, "tip": "texto rico"}`.
  Só `id`, `t` e `g` são obrigatórios. `t` é o título exato do RA.

Texto rico (`tip`, `truques`): quebras de linha com `\n`, `**negrito**` e links `[texto](https://url)`. **Nada de HTML.**

## Regras da curadoria

- Toda conquista do `conquistas.csv` entra em `conquistas`, sem faltar e sem inventar. Use sempre o **id numérico** do CSV; nunca invente id.
- Comentário de RA tem muito "ez" e pouca dica: aproveite só o que ajuda de verdade a pegar a conquista. Não copie comentários inteiros; resuma em português.
- **Nada de método com cheat, código ou save state**: isso bloqueia conquistas em hardcore.
- **Armadilha:** só escreva "jogo novo" num `ms` quando a conquista é mesmo do começo de um jogo novo (ativa o card "Faça logo no começo de um jogo novo"). Para "precisa rejogar missão", escreva "só com save anterior ou recomeçando o jogo".
- Conquista perdível (`tipo` = `missable` no CSV, ou que depende de momento único) precisa de `ms` e, quando fizer sentido, entrar num `alertas`.
- Painel completo só vale para jogo com perdíveis ou pontos de atenção.
- JSON com indentação de 2 espaços, `ensure_ascii` desligado (acentos de verdade, não `ç`).

## Outras tarefas comuns

- **Acrescentar jogo em caça**: PR mudando só `caca.json`.
- **Completar perdíveis sem `ms`**: rode o validador sem argumentos; os avisos "é perdível no RA e está sem ms" listam o que falta. Leia os comentários do jogo em `material/` e escreva o `ms` de cada uma.
- **Mexer no site**: o código fica em `docs/` (HTML, CSS e `docs/js/*.js`, que usam o mini-runtime `docs/dash.js`). Teste abrindo `docs/index.html` com um servidor local (`python -m http.server -d docs`).

## Não faça

- Não edite `docs/data/`, `material/` nem `estado/` (são gerados).
- Não mude os workflows em `.github/workflows/` sem o Cassio pedir.
- Não comite chave, token ou senha. Não crie arquivos fora das pastas acima sem necessidade.
