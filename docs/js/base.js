// Visão geral: resumo, utilitários comuns, KPIs, gráficos e a tabela de jogos.
{
  const pct = (a, b) => (b ? a / b : 0);
  dash.calc('resumo', {
    inputs: ['perfil', 'jogos'],
    title: 'Resumo geral',
    fn: (perfil, jogos) => {
      const p = perfil[0] || {};
      return [{
        jogos: jogos.length,
        conquistas_hc: d3.sum(jogos, (j) => +j.ganhas_hc),
        ratio: Math.round(((+p.truepoints || 0) / (+p.pontos_hc || 1)) * 100) / 100,
        top_pct: Math.round(((+p.rank || 0) / (+p.total_ranked || 1)) * 1000) / 10,
      }];
    },
  });
  dash.calc('progresso', {
    inputs: ['jogos'],
    title: 'Progresso por jogo',
    fn: (jogos) => jogos.map((j) => ({ id: j.id, pct: Math.round(pct(+j.ganhas_hc, +j.total) * 1000) / 10, faltam: (+j.total) - (+j.ganhas_hc) })),
  });
  dash.calc('quase_la', {
    inputs: ['jogos'],
    title: 'Quase lá',
    fn: (jogos) => jogos
      .map((j) => ({ id: j.id, titulo: j.titulo, console: j.console, ganhas_hc: +j.ganhas_hc, total: +j.total, faltam: (+j.total) - (+j.ganhas_hc), pct: Math.round(pct(+j.ganhas_hc, +j.total) * 1000) / 10, premio: j.premio }))
      .filter((j) => j.total > 0 && j.faltam > 0 && j.pct >= 50)
      .sort((a, b) => a.faltam - b.faltam || b.pct - a.pct),
  });
  dash.calc('por_mes', {
    inputs: ['historico'],
    title: 'Pontos por mês',
    fn: (historico) => {
      const mesLocal = (s) => { const t = String(s); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(' ', 'T') + 'Z'); return isNaN(d) ? t.slice(0, 7) : d3.timeFormat('%Y-%m')(d); };
      const m = d3.rollup(historico, (v) => ({ pontos: d3.sum(v, (h) => +h.pontos), conquistas: v.length }), (h) => mesLocal(h.data));
      if (!m.size) return [];
      const meses = [...m.keys()].sort();
      const out = [];
      let [y, mo] = meses[0].split('-').map(Number);
      const [yf, mf] = meses[meses.length - 1].split('-').map(Number);
      while (y < yf || (y === yf && mo <= mf)) {
        const k = `${y}-${String(mo).padStart(2, '0')}`;
        const v = m.get(k) || { pontos: 0, conquistas: 0 };
        out.push({ mes: k, pontos: v.pontos, conquistas: v.conquistas });
        mo++; if (mo > 12) { mo = 1; y++; }
      }
      return out;
    },
  });
  dash.calc('por_console', {
    inputs: ['jogos'],
    title: 'Progresso por console',
    fn: (jogos) => [...d3.rollup(jogos, (v) => ({ jogos: v.length, ganhas: d3.sum(v, (j) => +j.ganhas_hc), total: d3.sum(v, (j) => +j.total) }), (j) => j.console)]
      .map(([console, v]) => ({ console, ...v, pct: Math.round(pct(v.ganhas, v.total) * 1000) / 10 }))
      .sort((a, b) => b.ganhas - a.ganhas),
  });
}

{
  const nf = new Intl.NumberFormat('pt-BR');
  window.rcNum = (v) => nf.format(+v || 0);
  window.rcData = (s, comHora) => {
    if (!s) return '—';
    const d = new Date(String(s).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
    if (isNaN(d)) return '—';
    return comHora ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR');
  };
  // imagens: data: (dados antigos) ou direto do servidor de mídia do RA
  window.rcSrcOk = (src) => typeof src === 'string' && (src.startsWith('data:image/') || src.startsWith('https://media.retroachievements.org/'));
  window.rcImg = (el, src, alt) => {
    el.replaceChildren();
    if (rcSrcOk(src)) {
      const i = document.createElement('img'); i.src = src; i.alt = alt || ''; i.loading = 'lazy'; i.referrerPolicy = 'no-referrer'; el.append(i);
    }
  };
  window.rcBar = (el, frac, cor) => {
    el.replaceChildren();
    el.classList.add('rc-bar');
    const i = document.createElement('i');
    i.style.width = Math.max(0, Math.min(100, frac * 100)) + '%';
    i.style.background = cor || dash.colors[0];
    el.append(i);
  };
  window.rcSelo = (premio, ganhas, total) => {
    const s = document.createElement('span');
    s.className = 'selo';
    const rev = premio === 'mastered' && +ganhas < +total;
    const nomes = { mastered: 'Masterizado', completed: 'Completo (soft)', 'beaten-hardcore': 'Zerado (HC)', 'beaten-softcore': 'Zerado (soft)' };
    if (!premio) return null;
    s.textContent = (nomes[premio] || premio) + (rev ? ' · set novo' : '');
    s.classList.add(premio === 'mastered' || premio === 'completed' ? 'm' : 'b');
    if (rev) { s.classList.add('r'); s.title = 'O set ganhou conquistas depois do prêmio'; }
    return s;
  };
  window.rcSkel = (el, st) => { if (st !== 'loading') el.classList.remove('dash-skeleton'); };
  window.rcTip = () => { const t = document.createElement('div'); t.className = 'rc-tip rc-hov'; t.hidden = true; t.setAttribute('role', 'tooltip'); return t; };
  window.rcHover = (host, tip, alvo, fill) => {
    const mostra = () => {
      tip._alvo = alvo; fill(tip); tip.hidden = false;
      const hb = host.getBoundingClientRect(), ab = alvo.getBoundingClientRect();
      tip.style.left = Math.max(0, Math.min(ab.left - hb.left, hb.width - tip.offsetWidth)) + 'px';
      tip.style.top = (ab.bottom - hb.top + 6) + 'px';
    };
    const esconde = () => { if (tip._alvo === alvo) tip.hidden = true; };
    alvo.tabIndex = 0;
    alvo.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mostra(); });
    alvo.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') esconde(); });
    alvo.addEventListener('click', (e) => { if (e.pointerType === 'mouse' || e.target.closest('button, a, input, summary')) return; if (!tip.hidden && tip._alvo === alvo) tip.hidden = true; else mostra(); });
    alvo.addEventListener('keyup', (e) => { if (e.key === 'Tab') mostra(); if (e.key === 'Escape') esconde(); });
    alvo.addEventListener('blur', esconde);
  };
  window.rcConqTip = (tip, h) => {
    tip.replaceChildren();
    const lin = (txt, cls) => { const x = document.createElement('div'); if (cls) x.className = cls; x.textContent = txt; tip.append(x); };
    const b = document.createElement('b'); b.textContent = h.conquista; tip.append(b);
    if (h.descricao) lin(h.descricao);
    lin(`${h.jogo} · ${h.console}`, 'rc-hm');
    const pts = +h.pontos || 0, tp = +h.truepoints || 0;
    lin(`${rcNum(pts)} pts · ${rcNum(tp)} TruePoints` + (pts ? ` · raridade ${String(Math.round(tp / pts * 10) / 10).replace('.', ',')}×` : ''), 'rc-hm');
    const tipos = { missable: 'Perdível', progression: 'Progressão', win_condition: 'Zera o jogo' };
    if (tipos[h.tipo]) lin(tipos[h.tipo], 'rc-hm');
    lin(`Desbloqueada em ${rcData(h.data, true)}${+h.hardcore === 0 ? ' (softcore)' : ' (hardcore)'}`, 'rc-hm');
  };
}

{
  const perfil = () => dash.data('perfil');
  const campo = (name, f, fmt) => dash.draw(name, (el) => {
    const d = dash.data(f === 'resumo' ? 'resumo' : 'perfil');
    rcSkel(el, d.status);
    const linha = d.status === 'ok' ? (d.data || [])[0] : null;
    el.textContent = linha ? fmt(linha) : '—';
  });
  campo('usuario', 'perfil', (p) => p.usuario || '—');
  campo('membro', 'perfil', (p) => rcData(p.membro_desde));
  campo('presenca', 'perfil', (p) => (p.presenca ? 'Último status no RA: ' + p.presenca : '—'));
  campo('pontos', 'perfil', (p) => rcNum(p.pontos_hc));
  campo('pontos-sc', 'perfil', (p) => rcNum(p.pontos_sc));
  campo('true', 'perfil', (p) => rcNum(p.truepoints));
  campo('rank', 'perfil', (p) => '#' + rcNum(p.rank));
  campo('ranked', 'perfil', (p) => rcNum(p.total_ranked));
  campo('mast', 'perfil', (p) => rcNum(p.maestrias));
  campo('zer', 'perfil', (p) => rcNum(p.zerados_hc));
  campo('maestrias-frase', 'perfil', (p) => rcNum(p.maestrias));
  campo('coletado', 'perfil', (p) => rcData(p.coletado_em, true));
  campo('ratio', 'resumo', (r) => String(r.ratio).replace('.', ','));
  campo('top', 'resumo', (r) => String(r.top_pct).replace('.', ','));
  campo('njogos', 'resumo', (r) => rcNum(r.jogos));
  campo('nconq', 'resumo', (r) => rcNum(r.conquistas_hc));
  dash.onData(() => {
    for (const el of document.querySelectorAll('.rc-kpis .big')) rcSkel(el, perfil().status);
  });
  dash.draw('foto', (el) => {
    const d = perfil();
    const p = d.status === 'ok' ? d.data[0] : null;
    rcImg(el, p && p.foto, p ? 'Foto de ' + p.usuario : '');
  });
  dash.draw('prox', (el) => {
    const q = dash.data('quase_la');
    if (q.status !== 'ok') { el.textContent = '—'; return; }
    const j = (q.data || [])[0];
    el.textContent = j ? `${j.titulo} (faltam ${j.faltam})` : 'nenhum jogo acima de 50%';
  });
}

{
  const icones = () => { const d = dash.data('jogos'); return new Map((d.status === 'ok' ? d.data : []).map((j) => [+j.id, j.icone])); };
  const erro = (el, txt) => { const p = document.createElement('p'); p.className = 'erro'; p.textContent = txt; el.replaceChildren(p); };

  dash.draw('quase', (el) => {
    const q = dash.data('quase_la');
    if (q.status === 'error') return erro(el, 'Não deu pra carregar os jogos.');
    if (q.status !== 'ok') { el.replaceChildren(); return; }
    const ic = icones();
    const itens = (q.data || []).slice(0, 8).map((j) => {
      const row = document.createElement('div'); row.className = 'rc-item';
      const i = document.createElement('div'); i.className = 'rc-ic'; rcImg(i, ic.get(+j.id), j.titulo);
      const meio = document.createElement('div'); meio.style.minWidth = '0';
      const t = document.createElement('div'); t.className = 't'; t.textContent = j.titulo;
      const c = document.createElement('div'); c.className = 'c'; c.textContent = j.console;
      const b = document.createElement('div'); rcBar(b, j.pct / 100);
      meio.append(t, c, b);
      const n = document.createElement('div'); n.className = 'n';
      n.textContent = `faltam ${j.faltam} · ${String(j.pct).replace('.', ',')}%`;
      row.append(i, meio, n);
      return row;
    });
    if (!itens.length) { const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'Nenhum jogo entre 50% e 99% agora.'; return el.replaceChildren(p); }
    el.replaceChildren(...itens);
  });

  dash.draw('mes', (el) => {
    const d = dash.data('por_mes');
    if (d.status === 'error') return erro(el, 'Não deu pra carregar o histórico.');
    if (d.status !== 'ok' || !d.data || !d.data.length) { el.replaceChildren(); return; }
    const W = el.clientWidth || 600;
    const dados = W < 520 ? d.data.slice(-18) : d.data;
    const H = 240, m = { t: 10, r: 8, b: 26, l: 40 };
    const x = d3.scaleBand().domain(dados.map((r) => r.mes)).range([m.l, W - m.r]).padding(0.18);
    const y = d3.scaleLinear().domain([0, d3.max(dados, (r) => r.pontos) || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Barras com os pontos ganhos em cada mês');
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(d3.format('~s')))
      .call((g) => g.select('.domain').remove()).call((g) => g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'));
    const anos = dados.filter((r) => r.mes.endsWith('-01') || r === dados[0]);
    svg.append('g').selectAll('text').data(anos).join('text')
      .attr('x', (r) => x(r.mes)).attr('y', H - 8).text((r) => r.mes.slice(0, 4));
    const tip = document.createElement('div'); tip.className = 'rc-tip'; tip.hidden = true;
    const nomesMes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    svg.append('g').selectAll('rect').data(dados).join('rect')
      .attr('x', (r) => x(r.mes)).attr('width', x.bandwidth())
      .attr('y', (r) => y(r.pontos)).attr('height', (r) => Math.max(0, y(0) - y(r.pontos)))
      .attr('rx', 2).style('fill', dash.colors[0])
      .on('pointerenter pointermove', (ev, r) => {
        const [yy, mm] = r.mes.split('-');
        tip.replaceChildren();
        const b = document.createElement('b'); b.textContent = `${nomesMes[+mm - 1]}/${yy}`;
        const s = document.createElement('span'); s.textContent = ` · ${rcNum(r.pontos)} pts · ${rcNum(r.conquistas)} conquistas`;
        tip.append(b, s); tip.hidden = false;
        const bx = el.getBoundingClientRect();
        const px = ev.clientX - bx.left;
        tip.style.left = Math.min(Math.max(0, px - tip.offsetWidth / 2), bx.width - tip.offsetWidth) + 'px';
        tip.style.top = Math.max(0, ev.clientY - bx.top - 44) + 'px';
      })
      .on('pointerleave', () => { tip.hidden = true; });
    el.replaceChildren(svg.node(), tip);
  });

  dash.draw('cons', (el) => {
    const d = dash.data('por_console');
    if (d.status === 'error') return erro(el, 'Não deu pra carregar os jogos.');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    // identidade visual de cada fabricante
    const marca = {
      'PlayStation': 'linear-gradient(90deg,#E2231A 0 25%,#F5B400 25% 50%,#00A99D 50% 75%,#2E3192 75%)',
      'PlayStation 2': 'linear-gradient(90deg,#001E5A,#0070D1)',
      'Genesis/Mega Drive': 'linear-gradient(180deg,#0060A8 0 65%,#E60012 65%)',
      'Master System': 'repeating-linear-gradient(90deg,#D7141A 0 7px,#111 7px 9px)',
      'NES/Famicom': 'linear-gradient(180deg,#B21F24 0 55%,#E8DCC0 55%)',
      'SNES/Super Famicom': 'linear-gradient(90deg,#E4001B 0 25%,#FFC20E 25% 50%,#00A651 50% 75%,#1B3F94 75%)',
      'Dreamcast': 'linear-gradient(90deg,#FF8A3D,#E5531A)',
      'Arcade': 'linear-gradient(90deg,#FF2E88,#7B2EFF,#00E5FF)',
    };
    el.replaceChildren(...(d.data || []).map((c, k) => {
      const row = document.createElement('div'); row.className = 'linha';
      const cor = marca[c.console] || dash.colors[k % dash.colors.length];
      const n1 = document.createElement('div'); n1.className = 'rc-cnome';
      const sw = document.createElement('span'); sw.className = 'rc-sw'; sw.style.background = cor;
      const tx = document.createElement('span'); tx.textContent = `${c.console} (${c.jogos})`;
      n1.append(sw, tx);
      const b = document.createElement('div'); rcBar(b, c.pct / 100, cor); b.classList.add('rc-bar-cons');
      const n2 = document.createElement('div'); n2.className = 'n'; n2.textContent = `${rcNum(c.ganhas)} / ${rcNum(c.total)} · ${String(c.pct).replace('.', ',')}%`;
      row.append(n1, b, n2);
      return row;
    }));
  });

  dash.draw('rec', (el) => {
    const d = dash.data('historico');
    if (d.status === 'error') return erro(el, 'Não deu pra carregar o histórico.');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const ic = icones();
    const ult = [...(d.data || [])].sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 12);
    const tip = rcTip();
    el.replaceChildren(...ult.map((h) => {
      const row = document.createElement('div'); row.className = 'rc-item';
      const i = document.createElement('div'); i.className = 'rc-ic'; rcImg(i, ic.get(+h.jogo_id), h.jogo);
      const meio = document.createElement('div'); meio.style.minWidth = '0';
      const t = document.createElement('div'); t.className = 't'; t.textContent = h.conquista;
      const c = document.createElement('div'); c.className = 'c'; c.textContent = `${h.jogo} · ${h.descricao || ''}`;
      meio.append(t, c);
      const n = document.createElement('div'); n.className = 'n'; n.textContent = `${h.pontos} pts · ${rcData(h.data, true)}`;
      row.append(i, meio, n);
      rcHover(el, tip, row, (t) => rcConqTip(t, h));
      return row;
    }), tip);
  });
}

{
  const estado = { busca: '', console: '', ord: 'ultima', dir: -1 };
  dash.draw('sel-console', (sel) => {
    const d = dash.data('jogos');
    const cons = d.status === 'ok' ? [...new Set(d.data.map((j) => j.console))].sort() : [];
    sel.replaceChildren(new Option('Todos os consoles', ''), ...cons.map((c) => new Option(c, c)));
    sel.value = estado.console;
    sel.onchange = () => { estado.console = sel.value; dash.draw('linhas'); };
  });
  for (const inp of document.querySelectorAll('#busca')) {
    inp.addEventListener('input', () => { estado.busca = inp.value.trim().toLowerCase(); dash.draw('linhas'); });
  }
  for (const th of document.querySelectorAll('#tabela th[data-ord]')) {
    th.addEventListener('click', () => {
      const k = th.getAttribute('data-ord');
      estado.dir = estado.ord === k ? -estado.dir : (k === 'titulo' || k === 'console' ? 1 : -1);
      estado.ord = k;
      dash.draw('linhas');
    });
  }
  dash.draw('linhas', (tb) => {
    const d = dash.data('jogos'), pr = dash.data('progresso');
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    const pm = new Map((pr.status === 'ok' ? pr.data : []).map((p) => [+p.id, p.pct]));
    let rows = d.data.map((j) => ({ ...j, pct: pm.get(+j.id) ?? 0 }));
    if (estado.console) rows = rows.filter((j) => j.console === estado.console);
    if (estado.busca) rows = rows.filter((j) => String(j.titulo).toLowerCase().includes(estado.busca));
    const k = estado.ord;
    rows.sort((a, b) => {
      const va = a[k], vb = b[k];
      const c = typeof va === 'number' || k === 'ganhas_hc' || k === 'total' || k === 'pct' ? (+va) - (+vb) : String(va || '').localeCompare(String(vb || ''), 'pt-BR');
      return c * estado.dir;
    });
    for (const j of rows) {
      const tr = document.createElement('tr'); tr.dataset.key = String(j.id);
      const td1 = document.createElement('td'); td1.className = 'jg';
      const ic = document.createElement('span'); ic.className = 'ic'; rcImg(ic, j.icone, j.titulo);
      const nm = document.createElement('span'); nm.textContent = j.titulo;
      td1.append(ic, nm);
      const td2 = document.createElement('td'); td2.className = 'col-opt'; td2.textContent = j.console;
      const td3 = document.createElement('td'); td3.className = 'num'; td3.textContent = rcNum(j.ganhas_hc);
      const td3b = document.createElement('td'); td3b.className = 'num col-opt'; td3b.textContent = rcNum(j.total);
      const td4 = document.createElement('td'); td4.className = 'num'; td4.textContent = String(j.pct).replace('.', ',') + '%';
      const td5 = document.createElement('td'); const s = rcSelo(j.premio, j.ganhas_hc, j.total); if (s) td5.append(s);
      const td6 = document.createElement('td'); td6.className = 'num col-opt'; td6.textContent = rcData(j.ultima);
      tr.append(td1, td2, td3, td3b, td4, td5, td6);
      tb.append(tr);
    }
  });
}

{
  const pinta = () => { for (const el of document.querySelectorAll('.rc')) el.style.setProperty('--rc-acc', dash.colors[0]); };
  pinta();
  dash.onData(pinta);
}

// backup das marcas manuais (ficam no localStorage)
{
  const msg = (t) => { for (const s of document.querySelectorAll('#marcas-msg')) s.textContent = t; };
  const caixa = document.getElementById('marcas-txt');
  const copiar = document.getElementById('marcas-copiar');
  const colar = document.getElementById('marcas-colar');
  if (copiar) copiar.addEventListener('click', async () => {
    const txt = window.centralMarcas.exportar();
    try { await navigator.clipboard.writeText(txt); msg('Backup copiado.'); }
    catch { caixa.hidden = false; caixa.value = txt; caixa.select(); msg('Copie o texto acima.'); }
  });
  if (colar) colar.addEventListener('click', () => {
    if (caixa.hidden) { caixa.hidden = false; caixa.value = ''; caixa.focus(); msg('Cole o backup e clique de novo.'); return; }
    try { window.centralMarcas.importar(caixa.value.trim()); caixa.hidden = true; msg('Marcas restauradas.'); }
    catch { msg('Esse texto não é um backup válido.'); }
  });
}
