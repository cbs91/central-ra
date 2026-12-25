// Ordenação das tabelas, cartões dos painéis, ranking, sets revisados, parados e animações.
{
  const nf = (n) => new Intl.NumberFormat('pt-BR').format(+n || 0);
  const dataDe = (s) => { if (!s) return null; const t = String(s); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(' ', 'T') + 'Z'); return isNaN(d) ? null : d; };
  const MESES_PARADO = 6; // jogo pendente sem conquista nova há esse tanto de meses conta como parado
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const erro = (box, txt) => box.replaceChildren(el('p', 'erro', txt));

  // ---------- ordenação das tabelas Masterizados, Zerados e Pendentes ----------
  const TABS = { 'm-tabela': 'm-linhas', 'z-tabela': 'z-linhas', 'p-tabela': 'p-linhas' };
  const ORD = {};
  const CHAVE = { dias_txt: 'dias', pct_txt: 'pct' };
  const TEXTO = new Set(['titulo', 'console', 'modo']);
  window.rcOrdena = (tab, rows) => {
    const o = ORD[tab];
    if (!o) return rows;
    const k = CHAVE[o.campo] || o.campo;
    return [...rows].sort((a, b) => {
      const va = a[k], vb = b[k];
      if (va == null || va === '') return 1;
      if (vb == null || vb === '') return -1;
      const c = TEXTO.has(k) || k === 'data_premio' || k === 'ultima' ? String(va).localeCompare(String(vb), 'pt-BR') : (+va) - (+vb);
      return c * o.dir;
    });
  };
  for (const [tab, draw] of Object.entries(TABS)) {
    for (const t of document.querySelectorAll('#' + tab)) {
      for (const th of t.querySelectorAll('th[data-field]')) {
        th.tabIndex = 0;
        const vai = () => {
          const campo = th.getAttribute('data-field');
          const o = ORD[tab];
          ORD[tab] = { campo, dir: o && o.campo === campo ? -o.dir : (TEXTO.has(campo) ? 1 : -1) };
          for (const x of t.querySelectorAll('th[data-field]')) {
            const on = x === th;
            x.classList.toggle('ord-asc', on && ORD[tab].dir === 1);
            x.classList.toggle('ord-desc', on && ORD[tab].dir === -1);
            x.setAttribute('aria-sort', on ? (ORD[tab].dir === 1 ? 'ascending' : 'descending') : 'none');
          }
          dash.draw(draw);
        };
        th.addEventListener('click', vai);
        th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vai(); } });
      }
    }
  }

  // ---------- cartões dos painéis de caça, a partir da curadoria ----------
  dash.calc('paineis_prog', {
    inputs: ['curadoria', 'conquistas'],
    title: 'Progresso dos painéis de caça',
    fn: (curadoria, conquistas) => ((curadoria && curadoria.paineis) || []).map((p) => {
      const sets = new Set((p.sets || []).map(Number));
      const l = conquistas.filter((a) => sets.has(+a.jogo_id));
      return { id: p.id, titulo: p.titulo, console: p.console, jogo_id: +(p.sets || [])[0], sets: sets.size, feitas: l.filter((a) => a.ganha_hc || a.ganha).length, total: l.length };
    }),
  });
  dash.draw('paineis-cards', (box) => {
    const d = dash.data('paineis_prog'), jg = dash.data('jogos');
    if (d.status === 'error') return erro(box, 'Não deu pra carregar os painéis.');
    if (d.status !== 'ok') { box.replaceChildren(); return; }
    const ic = new Map((jg.status === 'ok' ? jg.data : []).map((j) => [+j.id, j.icone]));
    box.replaceChildren(...(d.data || []).map((r) => {
      const a = el('a', 'rc-card rc-painel'); a.href = '#' + r.id; a.setAttribute('data-painel', r.id); a.id = 'painel-' + r.id;
      a.onclick = (ev) => { ev.preventDefault(); if (window.pcIr) window.pcIr(r.id, 'painel'); window.scrollTo(0, 0); };
      const i = el('span', 'ic'); rcImg(i, ic.get(r.jogo_id), r.titulo);
      const meio = el('span'); meio.style.minWidth = '0'; meio.style.flex = '1';
      const sm = el('small', null, `${r.console} · ${nf(r.feitas)} de ${nf(r.total)}` + (r.sets > 1 ? ` conquistas em ${r.sets} sets` : ' conquistas'));
      const b = el('span'); b.style.display = 'block'; rcBar(b, r.total ? r.feitas / r.total : 0);
      meio.append(el('b', null, r.titulo), sm, b);
      a.append(i, meio);
      return a;
    }));
  });

  // ---------- evolução no ranking ----------
  dash.calc('ranking_resumo', {
    inputs: ['ranking'],
    title: 'Variação no ranking',
    fn: (rk) => {
      const r = [...rk].sort((a, b) => String(a.dia).localeCompare(String(b.dia)));
      if (!r.length) return [];
      const a = r[0], z = r[r.length - 1];
      return [{ rank: +z.rank, subiu: (+a.rank) - (+z.rank), pontos: (+z.pontos_hc) - (+a.pontos_hc), desde: a.dia, dias: r.length }];
    },
  });
  const diaBR = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');
  const rk = (name, fmt, cor) => dash.draw(name, (e) => {
    const d = dash.data('ranking_resumo');
    rcSkel(e, d.status);
    const r = d.status === 'ok' ? (d.data || [])[0] : null;
    e.textContent = r ? fmt(r) : '—';
    if (cor) e.style.color = r && r.subiu > 0 ? 'var(--color-ok)' : r && r.subiu < 0 ? 'var(--color-bad)' : '';
  });
  rk('rk-agora', (r) => '#' + nf(r.rank));
  rk('rk-var', (r) => (r.subiu > 0 ? '▲ ' : r.subiu < 0 ? '▼ ' : '') + nf(Math.abs(r.subiu)), true);
  rk('rk-pts', (r) => (r.pontos >= 0 ? '+' : '') + nf(r.pontos));
  rk('rk-desde', (r) => diaBR(r.desde));
  dash.draw('rk-graf', (box) => {
    const d = dash.data('ranking');
    if (d.status === 'error') return erro(box, 'Não deu pra carregar o histórico do ranking.');
    if (d.status !== 'ok') { box.replaceChildren(); return; }
    const dados = [...(d.data || [])].sort((a, b) => String(a.dia).localeCompare(String(b.dia))).map((r) => ({ ...r, t: new Date(r.dia + 'T12:00:00') }));
    if (dados.length < 2) {
      box.replaceChildren(el('p', 'sub', `Começou a contar em ${diaBR(dados[0] && dados[0].dia)}. O gráfico aparece a partir do segundo dia com atualização (um retrato por dia).`));
      return;
    }
    const W = box.clientWidth || 600, H = 220, m = { t: 12, r: 12, b: 26, l: 64 };
    const x = d3.scaleTime().domain(d3.extent(dados, (r) => r.t)).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain(d3.extent(dados, (r) => +r.rank)).nice().range([m.t, H - m.b]); // posição menor fica em cima
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Linha com a posição no ranking geral a cada dia; quanto mais alto, melhor');
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => '#' + nf(v)))
      .call((g) => g.select('.domain').remove()).call((g) => g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 110))).tickFormat(d3.timeFormat('%d/%m')))
      .call((g) => g.select('.domain').style('stroke', 'var(--cds-chart-axis)'));
    svg.append('path').datum(dados).attr('fill', 'none').style('stroke', dash.colors[0]).attr('stroke-width', 2).attr('d', d3.line().x((r) => x(r.t)).y((r) => y(+r.rank)));
    const tip = el('div', 'rc-tip'); tip.hidden = true;
    svg.append('g').selectAll('circle').data(dados).join('circle').attr('cx', (r) => x(r.t)).attr('cy', (r) => y(+r.rank)).attr('r', 4).style('fill', dash.colors[0])
      .on('pointerenter click', (ev, r) => {
        tip.replaceChildren(el('b', null, diaBR(r.dia)), el('span', null, ` · #${nf(r.rank)} · ${nf(r.pontos_hc)} pts · ${nf(r.maestrias)} maestrias`));
        tip.hidden = false;
        const bx = box.getBoundingClientRect();
        tip.style.left = Math.min(Math.max(0, ev.clientX - bx.left - tip.offsetWidth / 2), bx.width - tip.offsetWidth) + 'px';
        tip.style.top = Math.max(0, ev.clientY - bx.top - 44) + 'px';
      })
      .on('pointerleave', () => { tip.hidden = true; });
    box.replaceChildren(svg.node(), tip);
  });

  // ---------- sets revisados (masterizados que ganharam conquistas novas) ----------
  dash.calc('sets_revisados', {
    inputs: ['jogos'],
    title: 'Sets revisados',
    fn: (jogos) => jogos.filter((j) => j.premio === 'mastered' && +j.ganhas_hc < +j.total)
      .map((j) => ({ id: +j.id, titulo: j.titulo, console: j.console, ganhas: +j.ganhas_hc, total: +j.total, faltam: (+j.total) - (+j.ganhas_hc) }))
      .sort((a, b) => a.faltam - b.faltam),
  });

  // ---------- pendentes parados ----------
  dash.calc('parados', {
    inputs: ['pendentes'],
    title: 'Jogos parados',
    fn: (p) => {
      const corte = d3.timeMonth.offset(new Date(), -MESES_PARADO);
      return p.filter((r) => { const u = dataDe(r.ultima); return u && u < corte; })
        .map((r) => ({ id: r.id, titulo: r.titulo, console: r.console, ganhas: r.ganhas, total: r.total, faltam: r.faltam, pct: r.pct, ultima: r.ultima, dias: Math.round((Date.now() - dataDe(r.ultima)) / 864e5) }))
        .sort((a, b) => b.dias - a.dias);
    },
  });
  dash.draw('parado-meses', (e) => { e.textContent = String(MESES_PARADO); });

  const lista = (name, src, vazio, linha) => dash.draw(name, (box) => {
    const d = dash.data(src), jg = dash.data('jogos');
    if (d.status === 'error') return erro(box, 'Não deu pra carregar os jogos.');
    if (d.status !== 'ok') { box.replaceChildren(); return; }
    const rows = d.data || [];
    if (!rows.length) return box.replaceChildren(el('p', 'sub', vazio));
    const ic = new Map((jg.status === 'ok' ? jg.data : []).map((j) => [+j.id, j.icone]));
    box.replaceChildren(...rows.map((r) => {
      const row = el('div', 'rc-item');
      const i = el('div', 'rc-ic'); rcImg(i, ic.get(+r.id), r.titulo);
      const meio = el('div'); meio.style.minWidth = '0';
      const b = el('div'); rcBar(b, r.total ? r.ganhas / r.total : 0);
      meio.append(el('div', 't', r.titulo), el('div', 'c', r.console), b);
      row.append(i, meio, el('div', 'n', linha(r)));
      return row;
    }));
  });
  lista('revisados', 'sets_revisados', 'Nenhum set revisado: todas as suas maestrias estão em 100%.', (r) => `faltam ${nf(r.faltam)} · ${nf(r.ganhas)}/${nf(r.total)}`);
  const tempo = (d) => (d >= 365 ? `${String(Math.round(d / 36.5) / 10).replace('.', ',')} ano${d >= 548 ? 's' : ''}` : `${Math.round(d / 30)} meses`);
  lista('parados', 'parados', 'Nenhum jogo parado: tudo que está pendente teve conquista recente.', (r) => `parado há ${tempo(r.dias)} · ${String(r.pct).replace('.', ',')}%`);

  // ---------- parar animações (preferência só deste navegador) ----------
  const CHAVE_ANIM = 'rc-calmo';
  let calmo = false;
  try { calmo = localStorage.getItem(CHAVE_ANIM) === '1'; } catch {}
  const aplica = () => {
    for (const r of document.querySelectorAll('.rc')) r.classList.toggle('rc-calmo', calmo);
    for (const b of document.querySelectorAll('#anim-toggle')) b.setAttribute('aria-pressed', calmo ? 'true' : 'false');
    for (const s of document.querySelectorAll('#anim-toggle .anim-off')) s.hidden = calmo;
    for (const s of document.querySelectorAll('#anim-toggle .anim-on')) s.hidden = !calmo;
  };
  for (const b of document.querySelectorAll('#anim-toggle')) b.addEventListener('click', () => { calmo = !calmo; try { localStorage.setItem(CHAVE_ANIM, calmo ? '1' : '0'); } catch {} aplica(); });
  aplica();
}
