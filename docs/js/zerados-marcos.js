// Marcos e recordes dos jogos zerados sem maestria.
{
  const nf = (n) => new Intl.NumberFormat('pt-BR').format(+n || 0);
  const dataDe = (s) => { if (!s) return null; const t = String(s); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(' ', 'T') + 'Z'); return isNaN(d) ? null : d; };
  const duracao = (d) => (d == null ? '—' : d < 1 ? `${Math.max(1, Math.round(d * 24))} h` : `${nf(Math.round(d))} dia${Math.round(d) === 1 ? '' : 's'}`);
  const plural = (n, a, b) => `${nf(n)} ${n === 1 ? a : b}`;

  dash.calc('zerados_marcos', {
    inputs: ['zerados'],
    title: 'Marcos dos zerados',
    fn: (z) => {
      const out = [];
      const add = (o) => out.push({ ok: true, prog: null, data: '', jogo_id: null, detalhe: '', ...o });
      const jogo = (g, id, titulo, valor, detalhe, extra) => add({ id, grupo: g, titulo, valor: valor.titulo, detalhe, data: valor.data_premio, jogo_id: valor.id, ...extra });
      if (!z.length) return out;
      const porData = z.filter((r) => dataDe(r.data_premio)).sort((a, b) => dataDe(a.data_premio) - dataDe(b.data_premio));
      for (const n of [1, 3, 5, 10, 15, 25, 50]) {
        const r = porData[n - 1];
        if (r) jogo('Marcos de zerados', 'n' + n, n === 1 ? '1º zerado' : `${nf(n)}º zerado`, r, `${r.console} · ${r.modo}`);
        else { add({ id: 'n' + n, grupo: 'Marcos de zerados', titulo: `${nf(n)}º zerado`, valor: `faltam ${nf(n - porData.length)}`, detalhe: `${nf(porData.length)} até agora`, ok: false, prog: porData.length / n }); break; }
      }
      if (porData.length) jogo('Recordes dos zerados', 'u', 'Último zerado', porData[porData.length - 1], `${porData[porData.length - 1].console} · ${porData[porData.length - 1].modo}`);
      const comDias = z.filter((r) => r.dias != null).sort((a, b) => a.dias - b.dias);
      if (comDias.length) {
        const f = comDias[0], l = comDias[comDias.length - 1];
        jogo('Recordes dos zerados', 'rap', 'Zerado mais rápido', f, `${duracao(f.dias)} da 1ª conquista ao prêmio`);
        if (l !== f) jogo('Recordes dos zerados', 'len', 'Zerado mais demorado', l, `${duracao(l.dias)} da 1ª conquista ao prêmio`);
      }
      const falta = z.filter((r) => r.faltam > 0);
      if (falta.length) {
        const p = d3.least(falta, (r) => r.faltam), lo = d3.greatest(falta, (r) => r.faltam);
        jogo('Recordes dos zerados', 'perto', 'Mais perto da maestria', p, `faltam ${nf(p.faltam)} · ${p.pct_txt} feito`);
        if (lo !== p) jogo('Recordes dos zerados', 'longe', 'Mais longe da maestria', lo, `faltam ${nf(lo.faltam)} · ${lo.pct_txt} feito`);
      }
      const mx = d3.greatest(z, (r) => r.total), mn = d3.least(z.filter((r) => r.total > 0), (r) => r.total);
      if (mx) jogo('Recordes dos zerados', 'maior', 'Maior set zerado', mx, `${nf(mx.total)} conquistas no set`);
      if (mn && mn !== mx) jogo('Recordes dos zerados', 'menor', 'Menor set zerado', mn, `${nf(mn.total)} conquistas no set`);
      const pt = d3.greatest(z, (r) => r.pontos);
      if (pt && pt.pontos > 0) jogo('Recordes dos zerados', 'pts', 'Mais pontos ganhos', pt, `${nf(pt.pontos)} pontos em hardcore`);
      const antigo = porData[0];
      if (antigo) jogo('Recordes dos zerados', 'velho', 'Zerado mais antigo', antigo, `há ${duracao((Date.now() - dataDe(antigo.data_premio)) / 864e5)}`);
      const hc = z.filter((r) => r.modo === 'Hardcore').length;
      add({ id: 'modo', grupo: 'Recordes dos zerados', titulo: 'Em hardcore', valor: `${nf(hc)} de ${nf(z.length)}`, detalhe: z.length - hc ? `${nf(z.length - hc)} em softcore` : 'todos em hardcore' });
      d3.rollups(z, (v) => v, (r) => r.console).sort((a, b) => b[1].length - a[1].length).forEach(([c, v]) => {
        add({ id: 'c-' + c, grupo: 'Por console', titulo: c, valor: plural(v.length, 'zerado', 'zerados'), detalhe: v.map((r) => r.titulo).join(' · '), jogo_id: v[0].id });
      });
      d3.rollups(porData, (v) => v, (r) => dataDe(r.data_premio).getFullYear()).sort((a, b) => b[0] - a[0]).forEach(([y, v]) => {
        add({ id: 'y-' + y, grupo: 'Por ano', titulo: String(y), valor: plural(v.length, 'zerado', 'zerados'), detalhe: v.map((r) => r.titulo).join(' · '), jogo_id: v[0].id });
      });
      return out;
    },
  });

  dash.draw('zm-marcos', (el) => {
    const d = dash.data('zerados_marcos'), jg = dash.data('jogos');
    if (d.status === 'error') { const p = document.createElement('p'); p.className = 'erro'; p.textContent = 'Não deu pra calcular os marcos dos zerados.'; el.replaceChildren(p); return; }
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(); return; }
    if (!d.data.length) { const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'Sem jogos zerados ainda.'; el.replaceChildren(p); return; }
    const ic = new Map((jg.status === 'ok' ? jg.data : []).map((j) => [+j.id, j.icone]));
    const ordem = ['Marcos de zerados', 'Recordes dos zerados', 'Por console', 'Por ano'];
    const grupos = d3.groups(d.data, (r) => r.grupo).sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]));
    el.replaceChildren(...grupos.map(([g, rows]) => {
      const box = document.createElement('div'); box.className = 'mc-grupo';
      const h = document.createElement('h3'); h.textContent = g;
      const grid = document.createElement('div'); grid.className = 'mc-grid';
      rows.forEach((r) => {
        const c = document.createElement('div'); c.className = 'mc-card' + (r.ok ? '' : ' off');
        const fig = document.createElement('div'); fig.className = 'mc-ic';
        if (r.jogo_id && ic.get(+r.jogo_id)) rcImg(fig, ic.get(+r.jogo_id), r.valor);
        else fig.textContent = r.ok ? '★' : '…';
        const tx = document.createElement('div');
        const l = document.createElement('div'); l.className = 'mc-lbl'; l.textContent = r.titulo;
        const v = document.createElement('div'); v.className = 'mc-val'; v.textContent = r.valor;
        const de = document.createElement('div'); de.className = 'mc-det'; de.textContent = r.detalhe;
        tx.append(l, v, de);
        if (r.data) { const dt = document.createElement('div'); dt.className = 'mc-data'; dt.textContent = 'Zerado em ' + rcData(r.data); tx.append(dt); }
        if (!r.ok && r.prog != null) { const b = document.createElement('div'); rcBar(b, r.prog); tx.append(b); }
        c.append(fig, tx);
        grid.append(c);
      });
      box.append(h, grid);
      return box;
    }));
  });
}
