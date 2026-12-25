// Mini-runtime que imita o "dash" do painel antigo do Claude, pra o código dos
// painéis rodar igual no GitHub Pages. Lê os JSONs de data/, calcula os
// dash.calc sob demanda e redesenha os elementos com data-draw.
// Marcas manuais (contadores e checks) ficam no localStorage deste navegador.
{
  const FONTES = ['perfil', 'jogos', 'historico', 'conquistas', 'ranking', 'curadoria'];
  const CHAVE_MARCAS = 'central-ra-marcas';
  const store = {};
  const calcs = {};
  const memo = new Map();
  const draws = new Map();
  const ons = [];

  FONTES.forEach((id) => { store[id] = { status: 'loading', data: id === 'curadoria' ? null : [] }; });

  const lerMarcas = () => { try { return JSON.parse(localStorage.getItem(CHAVE_MARCAS) || '{}') || {}; } catch { return {}; } };
  let padraoMarcas = {};
  const linhasMarcas = () => Object.entries({ ...padraoMarcas, ...lerMarcas() }).map(([id, valor]) => ({ id, valor }));
  store.marcas = { status: 'ok', data: linhasMarcas() };

  function calc(id) {
    if (memo.has(id)) return memo.get(id);
    const c = calcs[id];
    const ins = c.inputs.map((i) => data(i));
    const ruim = ins.find((x) => x.status !== 'ok');
    let r;
    if (ruim) r = { status: ruim.status === 'error' ? 'error' : 'loading', data: null };
    else {
      try { r = { status: 'ok', data: c.fn(...ins.map((x) => x.data)) }; }
      catch (e) { console.error('calc', id, e); r = { status: 'error', data: null, message: String(e) }; }
    }
    if (r.status !== 'loading') memo.set(id, r);
    return r;
  }
  function data(id) {
    if (calcs[id]) return calc(id);
    return store[id] || { status: 'missing', data: [] };
  }
  function rodar(nome) {
    const fn = draws.get(nome);
    if (!fn) return;
    for (const el of document.querySelectorAll(`[data-draw="${nome}"]`)) {
      try { fn(el); } catch (e) { console.error('draw', nome, e); }
    }
  }
  function tudo() {
    memo.clear();
    for (const nome of draws.keys()) rodar(nome);
    for (const fn of ons) { try { fn(); } catch (e) { console.error('onData', e); } }
  }

  window.dash = {
    data,
    calc: (id, def) => { calcs[id] = def; },
    loader: () => {},
    draw: (nome, fn) => { if (fn) draws.set(nome, fn); rodar(nome); },
    onData: (fn) => { ons.push(fn); try { fn(); } catch (e) { console.error('onData', e); } },
    colors: ['#e0452b', '#2f7fd8', '#e8a33d', '#3aa57a', '#8b5cf6', '#d9488f', '#14a3b8', '#7a8a99'],
    setLink: (nome) => { try { history.replaceState(null, '', nome && nome !== 'geral' ? '#' + nome : location.pathname + location.search); } catch {} },
    params: () => ({}), setParams: () => {}, resetParams: () => {}, refresh: () => {},
  };

  // marcas manuais: salvas só neste navegador
  window.centralMarcas = {
    salvar(k, valor) {
      const m = lerMarcas();
      m[k] = valor;
      try { localStorage.setItem(CHAVE_MARCAS, JSON.stringify(m)); } catch { return false; }
      store.marcas = { status: 'ok', data: linhasMarcas() };
      memo.clear();
      return true;
    },
    exportar: () => JSON.stringify({ ...padraoMarcas, ...lerMarcas() }),
    importar(txt) {
      const m = JSON.parse(txt);
      if (!m || typeof m !== 'object' || Array.isArray(m)) throw new Error('formato inválido');
      localStorage.setItem(CHAVE_MARCAS, JSON.stringify({ ...lerMarcas(), ...m }));
      store.marcas = { status: 'ok', data: linhasMarcas() };
      tudo();
    },
  };

  const versao = Date.now().toString(36);
  const pegar = (nome) => fetch(`data/${nome}.json?v=${versao}`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const carregar = () => Promise.all([
    pegar('marcas').then((m) => { padraoMarcas = m || {}; store.marcas = { status: 'ok', data: linhasMarcas() }; }).catch(() => {}),
    ...FONTES.map((id) => pegar(id)
      .then((d) => { store[id] = { status: 'ok', data: d }; })
      .catch((e) => { console.error('dados', id, e); store[id] = { status: 'error', data: id === 'curadoria' ? null : [], message: String(e) }; })),
  ]).then(tudo);

  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(tudo, 200); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', carregar);
  else setTimeout(carregar, 0);
}
