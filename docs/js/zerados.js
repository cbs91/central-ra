// Aba Zerados: jogos com prêmio de zerado e sem maestria.
{
  const nf = (n) => new Intl.NumberFormat('pt-BR').format(+n || 0);
  const dataDe = (s) => { if (!s) return null; const t = String(s); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(' ', 'T') + 'Z'); return isNaN(d) ? null : d; };
  const pctTxt = (x) => String(Math.round(x * 10) / 10).replace('.', ',') + '%';
  const duracao = (d) => (d == null ? '—' : d < 1 ? `${Math.max(1, Math.round(d * 24))} h` : `${nf(Math.round(d))} dia${Math.round(d) === 1 ? '' : 's'}`);
  const erro = (el, txt) => { const p = document.createElement('p'); p.className = 'erro'; p.textContent = txt; el.replaceChildren(p); };

  dash.calc('zerados', {
    inputs: ['jogos', 'historico'],
    title: 'Jogos zerados',
    fn: (jogos, historico) => {
      const porJogo = d3.rollup(
        historico.filter((h) => +h.hardcore === 1),
        (v) => ({ inicio: d3.min(v, (h) => dataDe(h.data)), pontos: d3.sum(v, (h) => +h.pontos) }),
        (h) => +h.jogo_id,
      );
      return jogos
        .filter((j) => j.premio === 'beaten-hardcore' || j.premio === 'beaten-softcore')
        .map((j) => {
          const hc = j.premio === 'beaten-hardcore';
          const p = porJogo.get(+j.id);
          const fim = dataDe(j.data_premio);
          const dias = p && p.inicio && fim ? Math.max(0, (fim - p.inicio) / 864e5) : null;
          const ganhas = hc ? +j.ganhas_hc : +j.ganhas;
          const total = +j.total;
          const pct = total ? Math.round((ganhas / total) * 1000) / 10 : 0;
          return { id: +j.id, titulo: j.titulo, console: j.console, modo: hc ? 'Hardcore' : 'Softcore', data_premio: j.data_premio, ganhas, total, faltam: total - ganhas, pct, pct_txt: pctTxt(pct), pontos: p ? p.pontos : 0, dias, dias_txt: duracao(dias) };
        })
        .sort((a, b) => (dataDe(b.data_premio) || 0) - (dataDe(a.data_premio) || 0));
    },
  });

  dash.calc('zerados_resumo', {
    inputs: ['zerados'],
    title: 'Resumo dos zerados',
    fn: (z) => {
      const perto = d3.least(z.filter((r) => r.faltam > 0), (r) => r.faltam);
      const md = d3.median(z.map((r) => r.dias).filter((x) => x != null));
      const media = z.length ? d3.mean(z, (r) => r.pct) : null;
      return [{
        n: z.length,
        pct_medio_txt: media == null ? '—' : pctTxt(media),
        faltam_total: d3.sum(z, (r) => r.faltam),
        dias_txt: md == null ? '—' : duracao(md),
        mais_perto: perto ? perto.titulo : '—',
        faltam_perto: perto ? perto.faltam : 0,
      }];
    },
  });

  const campo = (name, fmt) => dash.draw(name, (el) => {
    const d = dash.data('zerados_resumo');
    rcSkel(el, d.status);
    const r = d.status === 'ok' ? (d.data || [])[0] : null;
    el.textContent = r ? fmt(r) : '—';
  });
  campo('z-n', (r) => nf(r.n));
  campo('z-k-n', (r) => nf(r.n));
  campo('z-k-pct', (r) => r.pct_medio_txt);
  campo('z-k-faltam', (r) => nf(r.faltam_total));
  campo('z-k-dias', (r) => r.dias_txt);
  campo('z-perto', (r) => r.mais_perto);
  campo('z-faltam-perto', (r) => nf(r.faltam_perto));

  dash.draw('z-bars', (el) => {
    const d = dash.data('zerados');
    if (d.status === 'error') return erro(el, 'Não deu pra carregar os jogos zerados.');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const rows = [...(d.data || [])].sort((a, b) => b.pct - a.pct);
    if (!rows.length) { const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'Nenhum jogo zerado sem maestria por enquanto.'; return el.replaceChildren(p); }
    el.replaceChildren(...rows.map((r) => {
      const row = document.createElement('div'); row.className = 'linha';
      const n1 = document.createElement('div'); n1.className = 'rc-cnome';
      const tx = document.createElement('span'); tx.textContent = r.titulo;
      n1.append(tx);
      const b = document.createElement('div'); rcBar(b, r.pct / 100); b.classList.add('rc-bar-cons');
      const n2 = document.createElement('div'); n2.className = 'n'; n2.textContent = `${nf(r.ganhas)} / ${nf(r.total)} · ${r.pct_txt}`;
      row.append(n1, b, n2);
      return row;
    }));
  });

  dash.draw('z-linhas', (tb) => {
    const d = dash.data('zerados'), jg = dash.data('jogos');
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    const ic = new Map((jg.status === 'ok' ? jg.data : []).map((j) => [+j.id, j.icone]));
    for (const r of (window.rcOrdena ? rcOrdena('z-tabela', d.data || []) : d.data || [])) {
      const tr = document.createElement('tr'); tr.dataset.key = String(r.id);
      const td1 = document.createElement('td'); td1.className = 'jg';
      const i = document.createElement('span'); i.className = 'ic'; rcImg(i, ic.get(+r.id), r.titulo);
      const nm = document.createElement('span'); nm.textContent = r.titulo;
      td1.append(i, nm);
      const td2 = document.createElement('td'); td2.className = 'col-opt'; td2.textContent = r.console;
      const td3 = document.createElement('td'); td3.textContent = r.modo;
      const td4 = document.createElement('td'); td4.className = 'num'; td4.textContent = rcData(r.data_premio);
      const td5 = document.createElement('td'); td5.className = 'num'; td5.textContent = rcNum(r.ganhas);
      const td6 = document.createElement('td'); td6.className = 'num col-opt'; td6.textContent = rcNum(r.total);
      const td7 = document.createElement('td'); td7.className = 'num'; td7.textContent = r.pct_txt;
      const td8 = document.createElement('td'); td8.className = 'num col-opt'; td8.textContent = r.dias_txt;
      tr.append(td1, td2, td3, td4, td5, td6, td7, td8);
      tb.append(tr);
    }
  });
}
