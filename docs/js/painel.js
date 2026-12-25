// Abas da central e painel de caça de cada jogo (curadoria + conquistas do RA).
{
  // ---------- estado da interface (não é dado) ----------
  const UI = { aba: 'geral', sub: 'painel', modo: 'pend', busca: '', set: 0, dicas: new Set(), grupos: new Set(), cks: new Set(['gta3.ck0', 'gtasa.ck0']) };
  window.pcUI = UI;
  const FIXAS = [['geral', 'Visão geral'], ['zerados', 'Zerados'], ['masterizados', 'Masterizados'], ['pendentes', 'Pendentes'], ['paineis', 'Painéis']];

  // ---------- leitura dos dados ----------
  const paineis = () => { const d = dash.data('curadoria'); return d.status === 'ok' && d.data && Array.isArray(d.data.paineis) ? d.data.paineis : []; };
  const painelAtual = () => paineis().find((p) => p.id === UI.aba) || null;
  const conquistasDe = (p) => { const d = dash.data('conquistas'); if (d.status !== 'ok') return []; const s = new Set(p.sets.map(Number)); return d.data.filter((a) => s.has(+a.jogo_id)); };
  const marca = (k) => { const d = dash.data('marcas'); if (d.status !== 'ok') return 0; const r = d.data.find((x) => x.id === k); return r ? +r.valor || 0 : 0; };
  const feita = (a) => !!(a && (a.ganha_hc || a.ganha));

  // ---------- helpers de DOM ----------
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const link = (href, txt, cls) => { const a = el('a', cls || 'pc-lk', txt); if (/^https?:\/\//.test(href)) { a.href = href; a.target = '_blank'; a.rel = 'noopener'; } return a; };
  // texto da curadoria: linhas com **negrito** e [texto](url)
  const rico = (txt) => {
    const box = el('div', 'pc-rico');
    String(txt || '').split('\n').forEach((linha) => {
      const p = el('div');
      const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
      let i = 0, m;
      while ((m = re.exec(linha))) {
        if (m.index > i) p.append(document.createTextNode(linha.slice(i, m.index)));
        if (m[1]) p.append(el('b', null, m[1])); else p.append(link(m[3], m[2]));
        i = re.lastIndex;
      }
      if (i < linha.length) p.append(document.createTextNode(linha.slice(i)));
      box.append(p);
    });
    return box;
  };
  const pctTxt = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',') + '%';

  // ---------- salvar marcas (contadores e checks manuais, só neste navegador) ----------
  function salvar(k, valor) {
    window.centralMarcas.salvar(k, valor);
    dash.draw('painel');
  }

  // ---------- navegação ----------
  function irPara(aba, sub) {
    if ((aba || 'geral') !== UI.aba) { UI.busca = ''; UI.set = 0; UI.modo = 'pend'; }
    UI.aba = aba || 'geral';
    if (sub) UI.sub = sub;
    const fixa = FIXAS.some((f) => f[0] === UI.aba);
    for (const s of document.querySelectorAll('[data-aba]')) s.hidden = s.getAttribute('data-aba') !== UI.aba;
    for (const s of document.querySelectorAll('#caca')) s.hidden = fixa;
    try { dash.setLink(UI.aba); } catch {}
    dash.draw('abas');
    if (!fixa) dash.draw('painel');
  }
  window.pcIr = irPara;
  const buscar = (t) => { UI.busca = t; UI.modo = 'todas'; UI.sub = 'conq'; dash.draw('painel'); for (const s of document.querySelectorAll('#caca')) s.scrollIntoView({ block: 'start' }); };

  dash.draw('abas', (box) => {
    const emJogo = !FIXAS.some((f) => f[0] === UI.aba);
    box.replaceChildren(...FIXAS.map(([id, nome]) => {
      const ativa = UI.aba === id || (id === 'paineis' && emJogo);
      const b = el('button', 'pc-aba' + (ativa ? ' on' : ''), nome);
      b.type = 'button';
      b.setAttribute('aria-pressed', ativa ? 'true' : 'false');
      b.onclick = () => irPara(id);
      return b;
    }));
    for (const a of document.querySelectorAll('[data-painel]')) a.onclick = (ev) => { ev.preventDefault(); irPara(a.getAttribute('data-painel'), 'painel'); window.scrollTo(0, 0); };
  });

  // ---------- peças do painel ----------
  function chip(a, porTitulo) {
    const c = el('button', 'pc-chip' + (feita(a) ? ' ok' : '') + (!feita(a) && a && a.tipo === 'missable' ? ' miss' : ''));
    c.type = 'button';
    c.textContent = (feita(a) ? '✓ ' : a && a.tipo === 'missable' ? '⚠ ' : '') + (a ? a.titulo : porTitulo);
    c.onclick = () => buscar(a ? a.titulo : String(porTitulo));
    return c;
  }

  let TIP = null, HOST = null;
  function dicaConq(t, p, a, cur, ok) {
    t.replaceChildren();
    const lin = (txt, cls) => t.append(el('div', cls || null, txt));
    t.append(el('b', null, a.titulo));
    if (a.descricao) lin(a.descricao);
    lin(p.sets.length > 1 ? `${p.titulo} · ${nomeSet(p, a.jogo_id)}` : p.titulo, 'rc-hm');
    const pts = +a.pontos || 0, tp = +a.truepoints || 0;
    lin(`${pts} pts · ${tp} TruePoints` + (pts ? ` · raridade ${String(Math.round(tp / pts * 10) / 10).replace('.', ',')}×` : ''), 'rc-hm');
    if (+a.jogadores_total) lin(`${pctTxt(100 * (+a.jogadores_hc) / (+a.jogadores_total))} dos jogadores em hardcore (${(+a.jogadores_hc).toLocaleString('pt-BR')} de ${(+a.jogadores_total).toLocaleString('pt-BR')})`, 'rc-hm');
    const tipos = { missable: 'Perdível', progression: 'Progressão', win_condition: 'Zera o jogo' };
    if (tipos[a.tipo]) lin(tipos[a.tipo], 'rc-hm');
    if (cur && cur.w) lin(`Onde: ${cur.w}`, 'rc-hm');
    if (cur && cur.ms && !ok) lin('⚠ ' + cur.ms, 'rc-hm');
    lin(ok ? `Desbloqueada em ${rcData(a.ganha_hc || a.ganha, true)} (${a.ganha_hc ? 'hardcore' : 'softcore'})` : 'Ainda não desbloqueada', 'rc-hm');
  }
  function linhaConquista(p, a, cur, idx) {
    const ok = feita(a);
    const wrap = el('div', 'pc-ach' + (ok ? ' ok' : ''));
    const row = el('div', 'pc-row');
    const ic = el('div', 'pc-badge');
    if (rcSrcOk(a.badge)) { const im = el('img'); im.src = a.badge; im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; ic.append(im); }
    const tx = el('div', 'pc-tx');
    const t = el('div', 'pc-t', a.titulo);
    if (a.tipo === 'missable') t.append(el('span', 'pc-tag miss' + (ok ? ' past' : ''), 'perdível'));
    if (a.tipo === 'progression') t.append(el('span', 'pc-tag', 'progressão'));
    if (a.tipo === 'win_condition') t.append(el('span', 'pc-tag', 'zera o jogo'));
    if (p.sets.length > 1 && idx.mostrarSet) t.prepend(el('span', 'pc-set', nomeSet(p, a.jogo_id)));
    tx.append(t, el('div', 'pc-d', a.descricao || ''));
    if (cur && cur.ms && !ok) tx.append(el('div', 'pc-ms', '⚠ ' + cur.ms));
    const meta = el('div', 'pc-meta');
    if (ok) meta.append(el('span', 'pc-okd', '✓ ' + rcData(a.ganha_hc || a.ganha, true)));
    if (+a.jogadores_total) meta.append(el('span', null, pctTxt(100 * (+a.jogadores_hc) / (+a.jogadores_total)) + ' dos jogadores (HC)'));
    if (cur && cur.w && p.wiki) meta.append(link(p.wiki + encodeURIComponent(cur.w + (cur.wm ? ' (mission)' : '')), '📖 ' + cur.w));
    if (cur && cur.map && p.mapa) meta.append(link(p.mapa, '🗺️ Mapa'));
    if (cur && cur.tip) {
      const b = el('button', 'pc-lk pc-dicab', UI.dicas.has(a.id) ? '💡 Esconder dicas' : '💡 Dicas');
      b.type = 'button';
      b.onclick = () => { UI.dicas.has(a.id) ? UI.dicas.delete(a.id) : UI.dicas.add(a.id); dash.draw('painel'); };
      meta.append(b);
    }
    tx.append(meta);
    const pts = el('span', 'pc-pts' + (+a.pontos >= 10 ? ' x' : +a.pontos >= 3 ? ' h' : ''), String(a.pontos));
    row.append(ic, tx, pts);
    if (TIP) rcHover(HOST, TIP, row, (t) => dicaConq(t, p, a, cur, ok));
    wrap.append(row);
    if (cur && cur.tip && UI.dicas.has(a.id)) { const d = rico(cur.tip); d.classList.add('pc-dica'); wrap.append(d); }
    const lig = idx.ligadas.get(+a.id);
    if (lig && lig.size) { const cs = el('div', 'pc-chips pc-lig'); cs.append(el('span', 'pc-mut', '🔗 ligadas:')); [...lig].forEach((x) => cs.append(chip(idx.porId.get(x), x))); wrap.append(cs); }
    const ckNome = chaveCk(p, a);
    if (ckNome) wrap.append(checklist(p, ckNome, idx));
    return wrap;
  }

  function checklist(p, nome, idx) {
    const ci = Object.keys(p.checklists).indexOf(nome);
    const itens = p.checklists[nome];
    const box = el('div', 'pc-ck');
    let feitos = 0, total = 0;
    const linhas = itens.map((it, i) => {
      if (it.h) return el('div', 'pc-ckh', it.h);
      total++;
      const k = `${p.id}.ck${ci}.${i}`;
      const autoA = (it.a || []).map(idx.ref).find((x) => feita(x));
      const auto = autoA ? autoA.titulo : null;
      const v = marca(k);
      const ok = !!auto || (it.n ? v >= it.n : (!(it.a || []).length && v > 0));
      if (ok) feitos++;
      const r = el('div', 'pc-cki' + (ok ? ' ok' : ''));
      const ck = el('button', 'pc-ckb');
      ck.type = 'button';
      ck.setAttribute('aria-label', (ok ? 'Desmarcar ' : 'Marcar ') + it.l);
      const manual = !(it.a || []).length && !it.n;
      if (manual) ck.onclick = () => salvar(k, v > 0 ? 0 : 1);
      else ck.disabled = true;
      const tx = el('div', 'pc-tx');
      tx.append(el('div', null, it.l));
      if (it.n) {
        const cnt = el('div', 'pc-cnt');
        const menos = el('button', null, '−'), mais = el('button', null, '+');
        menos.type = mais.type = 'button';
        menos.setAttribute('aria-label', 'Diminuir ' + it.l); mais.setAttribute('aria-label', 'Aumentar ' + it.l);
        const inp = el('input'); inp.type = 'number'; inp.min = '0'; inp.max = String(it.n); inp.inputMode = 'numeric';
        inp.value = String(auto ? it.n : v); inp.setAttribute('aria-label', it.l);
        const set = (x) => salvar(k, Math.max(0, Math.min(it.n, x)));
        menos.onclick = () => set(v - 1); mais.onclick = () => set(v + 1);
        inp.onchange = () => set(parseInt(inp.value, 10) || 0);
        if (auto) menos.disabled = mais.disabled = inp.disabled = true;
        cnt.append(menos, inp, el('span', 'pc-mut', '/ ' + it.n), mais);
        if (p.mapa) cnt.append(link(p.mapa, '🗺️ Mapa'));
        tx.append(cnt);
      }
      if (auto) tx.append(el('div', 'pc-okd', '✓ via ' + auto));
      else if ((it.a || []).length) { const cs = el('div', 'pc-chips'); it.a.forEach((r) => cs.append(chip(idx.ref(r), r))); tx.append(cs); }
      r.append(ck, tx);
      return r;
    });
    const head = el('button', 'pc-ckt');
    head.type = 'button';
    const aberto = UI.cks.has(p.id + '.ck' + ci);
    head.textContent = (aberto ? '▾ ' : '▸ ') + `Checklist: ${feitos}/${total}`;
    head.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    head.onclick = () => { aberto ? UI.cks.delete(p.id + '.ck' + ci) : UI.cks.add(p.id + '.ck' + ci); dash.draw('painel'); };
    box.append(head);
    if (aberto) box.append(...linhas);
    return box;
  }

  function indices(p, lista) {
    const porTitulo = new Map(lista.map((a) => [a.titulo, a]));
    const porId = new Map(lista.map((a) => [+a.id, a]));
    const ref = (r) => (typeof r === 'number' ? porId.get(r) : porTitulo.get(r));
    const curId = new Map(), curTit = new Map();
    (p.conquistas || []).forEach((c) => { if (c.id) curId.set(+c.id, c); else curTit.set(c.t, c); });
    const curDe = (a) => (a ? curId.get(+a.id) || curTit.get(a.titulo) : null);
    const ligadas = new Map();
    (p.ligadas || []).forEach((g) => { const ids = g.map(ref).filter(Boolean).map((a) => +a.id); ids.forEach((x) => { if (!ligadas.has(x)) ligadas.set(x, new Set()); ids.forEach((y) => { if (y !== x) ligadas.get(x).add(y); }); }); });
    const ordem = (p.conquistas || []).map((c) => (c.id ? porId.get(+c.id) : porTitulo.get(c.t))).filter(Boolean);
    return { porTitulo, porId, ref, curDe, ligadas, ordem, mostrarSet: false };
  }
  const nomeSet = (p, id) => (p.nomes_sets && p.nomes_sets[String(id)]) || String(id);
  const chaveCk = (p, a) => { if (!p.checklists) return null; if (p.checklists[String(a.id)]) return String(a.id); if (p.checklists[a.titulo]) return a.titulo; return null; };

  function card(titulo, ...filhos) { const c = el('div', 'pc-card'); if (titulo) c.append(el('h3', null, titulo)); c.append(...filhos); return c; }

  function abaPainel(p, lista, idx) {
    const out = [];
    // alertas
    const al = el('div', 'pc-alw');
    (p.alertas || []).forEach((x) => {
      const pend = x.c.map(idx.ref).filter((a) => a && !feita(a));
      if (!pend.length) return;
      const perdida = x.fecha && feita(idx.ref(x.fecha));
      const b = el('div', 'pc-al' + (perdida ? ' lost' : ''));
      b.append(el('b', null, (perdida ? '❌ Provavelmente perdidas · ' : '⏳ ') + x.t));
      const cs = el('div', 'pc-chips'); pend.forEach((a) => cs.append(chip(a))); b.append(cs);
      al.append(b);
    });
    (p.avisos || []).forEach((x) => {
      if (x.some_com && feita(idx.ref(x.some_com))) return;
      const b = el('div', 'pc-al'); b.append(el('b', null, x.t), el('div', 'pc-d', x.d)); al.append(b);
    });
    const hostis = [];
    (p.gangues || []).forEach((x) => {
      if (x.depois.some((t) => feita(idx.ref(t)))) { hostis.push(x.v.split(' ')[0] + ' (' + x.w + ')'); return; }
      const pend = x.c.map(idx.ref).filter((a) => a && !feita(a));
      if (!pend.length) return;
      const b = el('div', 'pc-al gh');
      b.append(el('b', null, '⚔️ ' + x.v + ' depois de ' + x.m), el('div', 'pc-d', x.w + '. ' + x.x));
      const cs = el('div', 'pc-chips'); pend.forEach((a) => cs.append(chip(a))); b.append(cs);
      al.append(b);
    });
    if (hostis.length) { const b = el('div', 'pc-al lost'); b.append(el('b', null, '🔫 Já hostis com você'), el('div', 'pc-d', hostis.join(' · ') + '. Evite atravessar esses bairros de carro fraco.')); al.append(b); }
    if (al.childNodes.length) out.push(card('Alertas', al));

    if (p.truques) {
      const d = el('details', 'pc-card pc-trk');
      d.open = UI.grupos.has('__truques');
      d.addEventListener('toggle', () => { d.open ? UI.grupos.add('__truques') : UI.grupos.delete('__truques'); });
      d.append(el('summary', null, '🧰 Truques que os jogadores usam no set inteiro'), rico(p.truques));
      out.push(d);
    }

    // próxima missão da história, na ordem da curadoria
    const aDe = (c) => (c.id ? idx.porId.get(+c.id) : idx.porTitulo.get(c.t));
    const historia = (p.conquistas || []).filter((c) => c.w && String(p.grupos[c.g] || '').startsWith('História'));
    const missoes = [];
    historia.forEach((c) => { if (!missoes.includes(c.w)) missoes.push(c.w); });
    const jogada = (w) => historia.some((c) => c.w === w && feita(aDe(c))); // ganhou qualquer conquista da missão = já passou por ela
    const prox = missoes.find((w) => !jogada(w));
    if (prox) {
      const doms = (p.conquistas || []).filter((c) => c.w === prox).map(aDe).filter(Boolean);
      const exc = (p.conquistas || []).some((c) => c.w === prox && c.ms && c.ms.includes('Excludente'));
      const aviso = el('div', 'pc-al'); aviso.append(el('b', null, '💾 Salve antes de começar.'));
      if (exc) aviso.append(document.createTextNode(' Tem conquistas excludentes: faça uma, recarregue e faça a outra.'));
      out.push(card('🎯 Próxima missão: ' + prox, aviso, ...doms.map((a) => linhaConquista(p, a, idx.curDe(a), idx))));
    }
    const principal = p.checklist_principal != null ? String(p.checklist_principal) : 'Everything We Got';
    Object.keys(p.checklists || {}).sort((x, y) => (x === principal ? -1 : y === principal ? 1 : 0)).forEach((nome) => { const a = idx.ref(/^\d+$/.test(nome) ? +nome : nome); if (a) out.push(card(nome === principal ? 'Rumo aos 100%' : 'Checklist · ' + a.titulo, linhaConquista(p, a, idx.curDe(a), idx))); });
    const novo = (p.conquistas || []).filter((c) => c.ms && c.ms.includes('jogo novo')).map(aDe).filter((a) => a && !feita(a));
    if (novo.length) out.push(card('⚠ Faça logo no começo de um jogo novo', ...novo.map((a) => linhaConquista(p, a, idx.curDe(a), idx))));
    return out;
  }

  function abaConquistas(p, listaTodas, idx) {
    let lista = listaTodas;
    const out = [];
    const ferr = el('div', 'pc-ferr');
    const seg = el('div', 'pc-seg');
    [['pend', 'Pendentes'], ['todas', 'Todas'], ['feitas', 'Concluídas']].forEach(([m, nome]) => {
      const b = el('button', UI.modo === m ? 'on' : '', nome); b.type = 'button';
      b.setAttribute('aria-pressed', UI.modo === m ? 'true' : 'false');
      b.onclick = () => { UI.modo = m; dash.draw('painel'); };
      seg.append(b);
    });
    const busca = el('input', 'pc-busca'); busca.type = 'search'; busca.placeholder = 'Buscar conquista, missão ou dica…'; busca.value = UI.busca; busca.setAttribute('aria-label', 'Buscar conquista');
    busca.oninput = () => { UI.busca = busca.value; clearTimeout(busca._t); busca._t = setTimeout(() => { dash.draw('painel'); const n = document.querySelector('.pc-busca'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
    ferr.append(seg, busca);
    out.push(ferr);
    if (p.sets.length > 1) {
      const ss = el('div', 'pc-chips pc-sets');
      [0].concat(p.sets).forEach((sid) => {
        const b = el('button', 'pc-chip' + (UI.set === sid ? ' on' : ''), sid ? nomeSet(p, sid) : 'Todos os sets'); b.type = 'button';
        b.onclick = () => { UI.set = sid; dash.draw('painel'); };
        ss.append(b);
      });
      out.push(ss);
      idx.mostrarSet = !UI.set;
      if (UI.set) lista = lista.filter((a) => +a.jogo_id === +UI.set);
    }
    const q = UI.busca.trim().toLowerCase();
    const vis = (a) => UI.modo === 'todas' || (UI.modo === 'pend' ? !feita(a) : feita(a));
    const casa = (a) => { if (!q) return true; const c = idx.curDe(a) || {}; return [a.titulo, a.descricao, c.w, c.tip, c.ms].join(' ').toLowerCase().includes(q); };
    const grupos = p.grupos || [];
    const porGrupo = new Map();
    const naLista = new Set(lista.map((a) => +a.id));
    idx.ordem.forEach((a) => { if (!naLista.has(+a.id)) return; const c = idx.curDe(a); const g = grupos[c.g] || 'Outras'; if (!porGrupo.has(g)) porGrupo.set(g, []); porGrupo.get(g).push(a); });
    lista.forEach((a) => { if (!idx.curDe(a)) { if (!porGrupo.has('Outras')) porGrupo.set('Outras', []); porGrupo.get('Outras').push(a); } });
    if (q) {
      const res = lista.filter((a) => vis(a) && casa(a));
      out.push(res.length ? card(`${res.length} resultado${res.length > 1 ? 's' : ''}`, ...res.slice(0, 80).map((a) => linhaConquista(p, a, idx.curDe(a), idx))) : el('p', 'pc-vazio', 'Nada encontrado.'));
      return out;
    }
    let algum = false;
    porGrupo.forEach((as, g) => {
      const v = as.filter(vis);
      if (!v.length) return;
      algum = true;
      const fe = as.filter(feita).length;
      const d = el('details', 'pc-grp' + (fe === as.length ? ' full' : ''));
      d.open = UI.grupos.has(g);
      d.addEventListener('toggle', () => { d.open ? UI.grupos.add(g) : UI.grupos.delete(g); });
      const s = el('summary');
      const bar = el('span', 'pc-mini'); rcBar(bar, fe / as.length, 'var(--color-ok)');
      s.append(el('span', 'pc-nm', g), bar, el('span', 'pc-ct', `${fe}/${as.length}`));
      d.append(s, ...v.map((a) => linhaConquista(p, a, idx.curDe(a), idx)));
      out.push(d);
    });
    if (!algum) out.push(el('p', 'pc-vazio', UI.modo === 'pend' ? 'Nada pendente aqui 🏁' : 'Nada por aqui ainda.'));
    return out;
  }

  dash.draw('painel', (box) => {
    const p = painelAtual();
    const dc = dash.data('conquistas'), dcur = dash.data('curadoria');
    if (dc.status === 'error' || dcur.status === 'error') { box.replaceChildren(el('p', 'erro', 'Não deu pra carregar os dados do painel.')); return; }
    if (!p || dc.status !== 'ok') { box.replaceChildren(); return; }
    TIP = rcTip(); HOST = box;
    const lista = conquistasDe(p);
    const idx = indices(p, lista);
    const fe = lista.filter(feita);
    const pts = d3.sum(fe, (a) => +a.pontos), ptsT = d3.sum(lista, (a) => +a.pontos);
    const head = el('div', 'pc-head');
    const jg = dash.data('jogos');
    const info = jg.status === 'ok' ? jg.data.find((j) => p.sets.map(Number).includes(+j.id)) : null;
    const ic = el('div', 'pc-icone'); rcImg(ic, info && info.icone, p.titulo);
    const ht = el('div', 'pc-tx');
    ht.append(el('h2', 'pc-h', p.titulo), el('div', 'pc-mut', p.console + ' · painel de caça RetroAchievements'));
    head.append(ic, ht);
    const stats = el('div', 'pc-stats');
    const st = (rot, a, b) => { const s = el('div', 'rc-card'); s.append(el('div', 'lbl', rot), el('div', 'big', `${rcNum(a)} / ${rcNum(b)}`)); const br = el('div'); rcBar(br, b ? a / b : 0); s.append(br); return s; };
    stats.append(st('Conquistas', fe.length, lista.length), st('Pontos', pts, ptsT));
    const pendPerd = lista.filter((a) => a.tipo === 'missable' && !feita(a)).length;
    const s3 = el('div', 'rc-card'); s3.append(el('div', 'lbl', 'Perdíveis pendentes'), el('div', 'big', rcNum(pendPerd)), el('div', 'nota', 'marcadas como perdíveis pelo RA'));
    stats.append(s3);
    if (p.sets.length > 1) p.sets.forEach((sid) => { const l = lista.filter((a) => +a.jogo_id === +sid); const f = l.filter(feita).length; const c = st(nomeSet(p, sid), f, l.length); c.classList.add('pc-setcard'); c.onclick = () => { UI.sub = 'conq'; UI.set = sid; UI.busca = ''; dash.draw('painel'); }; stats.append(c); });
    const subs = el('div', 'pc-subs');
    [['painel', 'Painel'], ['conq', 'Conquistas']].forEach(([k, nome]) => { const b = el('button', 'pc-aba' + (UI.sub === k ? ' on' : ''), nome); b.type = 'button'; b.onclick = () => { UI.sub = k; dash.draw('painel'); }; subs.append(b); });
    const corpo = UI.sub === 'painel' ? abaPainel(p, lista, idx) : abaConquistas(p, lista, idx);
    const nota = el('p', 'pc-nota', 'As conquistas se marcam sozinhas pelo RA na próxima atualização da central. Contadores e checks manuais ficam salvos neste navegador (backup no fim da Visão geral).');
    const voltar = el('button', 'pc-lk', '← Painéis'); voltar.type = 'button'; voltar.onclick = () => { irPara('paineis'); window.scrollTo(0, 0); };
    box.replaceChildren(voltar, head, stats, subs, ...corpo, nota, TIP);
  });

  // abre direto no painel quando o link tem #id
  dash.onData(() => {
    if (UI._inicio) return;
    const h = (location.hash || '').slice(1);
    if (h && (FIXAS.some((f) => f[0] === h) || paineis().some((p) => p.id === h))) { UI._inicio = true; irPara(h); }
    else if (paineis().length) UI._inicio = true;
  });
  window.addEventListener('hashchange', () => {
    const h = (location.hash || '').slice(1) || 'geral';
    if (h !== UI.aba && (FIXAS.some((f) => f[0] === h) || paineis().some((p) => p.id === h))) irPara(h);
  });
}
