// Abas Masterizados e Pendentes.
{
  const nf = (n) => new Intl.NumberFormat('pt-BR').format(+n || 0);
  const dataDe = (s) => { if (!s) return null; const t = String(s); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(' ', 'T') + 'Z'); return isNaN(d) ? null : d; };
  const pctTxt = (x) => String(Math.round(x * 10) / 10).replace('.', ',') + '%';
  const duracao = (d) => (d == null ? '—' : d < 1 ? `${Math.max(1, Math.round(d * 24))} h` : `${nf(Math.round(d))} dia${Math.round(d) === 1 ? '' : 's'}`);
  const erro = (el, txt) => { const p = document.createElement('p'); p.className = 'erro'; p.textContent = txt; el.replaceChildren(p); };

  dash.calc('masterizados', {
    inputs: ['jogos', 'historico'],
    title: 'Jogos masterizados',
    fn: (jogos, historico) => {
      const porJogo = d3.rollup(historico.filter((h) => +h.hardcore === 1), (v) => ({ inicio: d3.min(v, (h) => dataDe(h.data)), pontos: d3.sum(v, (h) => +h.pontos), n: v.length }), (h) => +h.jogo_id);
      return jogos.filter((j) => j.premio === 'mastered').map((j) => {
        const p = porJogo.get(+j.id), fim = dataDe(j.data_premio);
        const dias = p && p.inicio && fim ? Math.max(0, (fim - p.inicio) / 864e5) : null;
        return { id: +j.id, titulo: j.titulo, console: j.console, data_premio: j.data_premio, total: +j.total, ganhas: +j.ganhas_hc, pontos: p ? p.pontos : 0, dias, dias_txt: duracao(dias) };
      }).sort((a, b) => (dataDe(b.data_premio) || 0) - (dataDe(a.data_premio) || 0));
    },
  });
  dash.calc('masterizados_resumo', {
    inputs: ['masterizados'],
    title: 'Resumo dos masterizados',
    fn: (m) => {
      const md = d3.median(m.map((r) => r.dias).filter((x) => x != null));
      return [{ n: m.length, conquistas: d3.sum(m, (r) => r.total), pontos: d3.sum(m, (r) => r.pontos), dias_txt: md == null ? '—' : duracao(md) }];
    },
  });
  dash.calc('pendentes', {
    inputs: ['jogos'],
    title: 'Jogos pendentes',
    fn: (jogos) => jogos.filter((j) => j.premio !== 'mastered' && j.premio !== 'beaten-hardcore' && j.premio !== 'beaten-softcore').map((j) => {
      const total = +j.total, ganhas = +j.ganhas_hc, pct = total ? Math.round(ganhas / total * 1000) / 10 : 0;
      return { id: +j.id, titulo: j.titulo, console: j.console, ganhas, total, faltam: total - ganhas, pct, pct_txt: pctTxt(pct), ultima: j.ultima };
    }).sort((a, b) => b.pct - a.pct),
  });
  dash.calc('pendentes_resumo', {
    inputs: ['pendentes'],
    title: 'Resumo dos pendentes',
    fn: (p) => {
      const perto = d3.least(p.filter((r) => r.faltam > 0), (r) => r.faltam);
      return [{ n: p.length, faltam: d3.sum(p, (r) => Math.max(0, r.faltam)), pct_txt: p.length ? pctTxt(d3.mean(p, (r) => r.pct)) : '—', perto: perto ? perto.titulo : '—', faltam_perto: perto ? perto.faltam : 0 }];
    },
  });

  const campo = (name, src, fmt) => dash.draw(name, (el) => {
    const d = dash.data(src);
    rcSkel(el, d.status);
    const r = d.status === 'ok' ? (d.data || [])[0] : null;
    el.textContent = r ? fmt(r) : '—';
  });
  campo('m-k-n', 'masterizados_resumo', (r) => nf(r.n));
  campo('m-k-conq', 'masterizados_resumo', (r) => nf(r.conquistas));
  campo('m-k-pts', 'masterizados_resumo', (r) => nf(r.pontos));
  campo('m-k-dias', 'masterizados_resumo', (r) => r.dias_txt);
  campo('p-k-n', 'pendentes_resumo', (r) => nf(r.n));
  campo('p-k-faltam', 'pendentes_resumo', (r) => nf(r.faltam));
  campo('p-k-pct', 'pendentes_resumo', (r) => r.pct_txt);
  campo('p-k-perto', 'pendentes_resumo', (r) => r.perto);

  const celula = (tr, txt, cls) => { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = txt; tr.append(td); };
  const jogoCel = (tr, ic, r) => { const td = document.createElement('td'); td.className = 'jg'; const i = document.createElement('span'); i.className = 'ic'; rcImg(i, ic.get(+r.id), r.titulo); const nm = document.createElement('span'); nm.textContent = r.titulo; td.append(i, nm); tr.append(td); };
  const icones = () => { const jg = dash.data('jogos'); return new Map((jg.status === 'ok' ? jg.data : []).map((j) => [+j.id, j.icone])); };

  dash.draw('m-linhas', (tb) => {
    const d = dash.data('masterizados');
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    const ic = icones();
    for (const r of (window.rcOrdena ? rcOrdena('m-tabela', d.data || []) : d.data || [])) {
      const tr = document.createElement('tr'); tr.dataset.key = String(r.id);
      jogoCel(tr, ic, r);
      celula(tr, r.console, 'col-opt');
      celula(tr, rcData(r.data_premio), 'num');
      celula(tr, rcNum(r.total), 'num');
      celula(tr, rcNum(r.pontos), 'num col-opt');
      celula(tr, r.dias_txt, 'num col-opt');
      tb.append(tr);
    }
  });
  dash.draw('p-linhas', (tb) => {
    const d = dash.data('pendentes');
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    const ic = icones();
    for (const r of (window.rcOrdena ? rcOrdena('p-tabela', d.data || []) : d.data || [])) {
      const tr = document.createElement('tr'); tr.dataset.key = String(r.id);
      jogoCel(tr, ic, r);
      celula(tr, r.console, 'col-opt');
      celula(tr, rcNum(r.ganhas), 'num');
      celula(tr, rcNum(r.total), 'num col-opt');
      celula(tr, rcNum(r.faltam), 'num');
      celula(tr, r.pct_txt, 'num');
      celula(tr, rcData(r.ultima), 'num col-opt');
      tb.append(tr);
    }
  });
  dash.draw('m-bars', (el) => {
    const d = dash.data('masterizados');
    if (d.status === 'error') return erro(el, 'Não deu pra carregar os masterizados.');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const porC = d3.rollups(d.data || [], (v) => v.length, (r) => r.console).sort((a, b) => b[1] - a[1]);
    const max = d3.max(porC, (x) => x[1]) || 1;
    el.replaceChildren(...porC.map(([c, n], k) => {
      const row = document.createElement('div'); row.className = 'linha';
      const n1 = document.createElement('div'); n1.className = 'rc-cnome'; const tx = document.createElement('span'); tx.textContent = c; n1.append(tx);
      const b = document.createElement('div'); rcBar(b, n / max, dash.colors[k % dash.colors.length]); b.classList.add('rc-bar-cons');
      const n2 = document.createElement('div'); n2.className = 'n'; n2.textContent = `${nf(n)} jogo${n === 1 ? '' : 's'}`;
      row.append(n1, b, n2);
      return row;
    }));
  });
}
