// Marcos de caçador, calendário e recordes.
{
  const dataDe = (s) => { if (!s) return null; const t = String(s); const d = new Date(t.includes('T') ? t : t.replace(' ', 'T') + 'Z'); return isNaN(d) ? null : d; };
  const diaDe = (d) => d3.timeFormat('%Y-%m-%d')(d);
  const nf = (n) => new Intl.NumberFormat('pt-BR').format(n);
  const duracao = (dias) => (dias < 1 ? `${Math.max(1, Math.round(dias * 24))} h` : `${nf(Math.round(dias))} dia${Math.round(dias) === 1 ? '' : 's'}`);
  const pick = (h) => h && ({ conquista: h.conquista, descricao: h.descricao || '', jogo: h.jogo, console: h.console, pontos: +h.pontos || 0, truepoints: +h.truepoints || 0, tipo: h.tipo || '', data: h.data, hardcore: +h.hardcore });
  dash.calc('marcos', {
    inputs: ['historico', 'jogos'],
    title: 'Marcos de caçador',
    fn: (historico, jogos) => {
      const hc = historico.filter((h) => +h.hardcore === 1).map((h) => ({ ...h, t: dataDe(h.data) })).filter((h) => h.t).sort((a, b) => a.t - b.t);
      const out = [];
      const add = (o) => out.push({ ok: true, prog: null, data: '', jogo_id: null, detalhe: '', ...o });
      // marcos de quantidade
      for (const n of [1, 100, 250, 500, 1000, 1500, 2000, 3000, 5000]) {
        const h = hc[n - 1];
        if (h) add({ id: 'q' + n, grupo: 'Marcos de conquistas', titulo: n === 1 ? 'Primeira conquista' : `${nf(n)}ª conquista`, valor: h.conquista, detalhe: h.jogo, data: h.data, jogo_id: +h.jogo_id, dica: pick(h) });
        else { add({ id: 'q' + n, grupo: 'Marcos de conquistas', titulo: `${nf(n)}ª conquista`, valor: `faltam ${nf(n - hc.length)}`, detalhe: `${nf(hc.length)} em hardcore até agora`, ok: false, prog: hc.length / n }); break; }
      }
      // marcos de pontos
      const alvos = [1000, 2500, 5000, 10000, 15000, 20000, 30000];
      let acc = 0, i = 0;
      for (const h of hc) {
        acc += +h.pontos || 0;
        while (i < alvos.length && acc >= alvos[i]) { add({ id: 'p' + alvos[i], grupo: 'Marcos de pontos', titulo: `${nf(alvos[i])} pontos`, valor: h.conquista, detalhe: h.jogo, data: h.data, jogo_id: +h.jogo_id, dica: pick(h) }); i++; }
      }
      if (i < alvos.length) add({ id: 'p' + alvos[i], grupo: 'Marcos de pontos', titulo: `${nf(alvos[i])} pontos`, valor: `faltam ${nf(alvos[i] - acc)}`, detalhe: 'pelo histórico de desbloqueios', ok: false, prog: acc / alvos[i] });
      // masterizações (a "platina" do RA)
      const porJogo = d3.group(hc, (h) => +h.jogo_id);
      const mast = jogos.filter((j) => j.premio === 'mastered' && dataDe(j.data_premio)).map((j) => {
        const hs = porJogo.get(+j.id) || [];
        const fim = dataDe(j.data_premio), ini = hs.length ? hs[0].t : null;
        const pts = d3.sum(hs, (h) => +h.pontos), tp = d3.sum(hs, (h) => +h.truepoints);
        return { j, fim, ini, ratio: pts ? tp / pts : 0, dias: ini ? Math.max(0, (fim - ini) / 864e5) : null, c1: pick(hs[0]), c2: pick(d3.greatest(hs.filter((h) => h.t <= +fim + 6e4), (h) => h.t) || hs[hs.length - 1]), info: { jogo: j.titulo, console: j.console, n: hs.length, pontos: pts, truepoints: tp } };
      });
      const m = (id, titulo, x, detalhe, span) => x && add({ id, grupo: 'Masterizações', titulo, valor: x.j.titulo, detalhe, data: span ? '' : x.j.data_premio, jogo_id: +x.j.id, ini: x.c1, fim: x.c2, span: !!span, jogo_info: x.info });
      if (mast.length) {
        const porData = [...mast].sort((a, b) => a.fim - b.fim);
        const porDif = [...mast].sort((a, b) => b.ratio - a.ratio);
        const comDias = mast.filter((x) => x.dias != null).sort((a, b) => b.dias - a.dias);
        const rat = (x) => `${String(Math.round(x.ratio * 100) / 100).replace('.', ',')} TruePoints por ponto`;
        m('m1', 'Primeira masterização', porData[0], `${nf(porData.length)} no total`);
        m('m2', 'Última masterização', porData[porData.length - 1], `${nf(porData.length)} no total`);
        m('m3', 'Masterização mais difícil', porDif[0], rat(porDif[0]));
        if (porDif[1]) m('m4', 'Segunda mais difícil', porDif[1], rat(porDif[1]));
        if (comDias.length) {
          m('m5', 'Masterização mais longa', comDias[0], `${duracao(comDias[0].dias)} da 1ª conquista à maestria`, true);
          m('m6', 'Masterização mais rápida', comDias[comDias.length - 1], `${duracao(comDias[comDias.length - 1].dias)} da 1ª conquista à maestria`, true);
        }
      }
      [...mast].sort((a, b) => b.fim - a.fim).forEach((x) => add({ id: 'ml-' + x.j.id, grupo: 'Todas as masterizações', titulo: x.j.console, valor: x.j.titulo, detalhe: x.dias != null ? `masterizado em ${duracao(x.dias)}` : 'masterizado', jogo_id: +x.j.id, ini: x.c1, fim: x.c2, span: true, jogo_info: x.info }));
      if (mast.some((x) => x.dias != null)) { const md = d3.median(mast.filter((x) => x.dias != null), (x) => x.dias); add({ id: 'm7', grupo: 'Masterizações', titulo: 'Tempo típico até a maestria', valor: duracao(md), detalhe: 'mediana entre a 1ª conquista e a maestria' }); }
      const zer = jogos.filter((j) => j.premio === 'beaten-hardcore' && dataDe(j.data_premio)).sort((a, b) => dataDe(a.data_premio) - dataDe(b.data_premio));
      if (zer.length) {
        add({ id: 'z1', grupo: 'Masterizações', titulo: 'Primeiro zerado (HC)', valor: zer[0].titulo, detalhe: `${nf(zer.length)} zerados sem masterizar`, data: zer[0].data_premio, jogo_id: +zer[0].id });
        add({ id: 'z2', grupo: 'Masterizações', titulo: 'Último zerado (HC)', valor: zer[zer.length - 1].titulo, detalhe: `${nf(zer.length)} zerados sem masterizar`, data: zer[zer.length - 1].data_premio, jogo_id: +zer[zer.length - 1].id });
      }
      // resumo no estilo dos perfis de troféus
      if (hc.length) {
        const comProg = jogos.filter((j) => +j.total > 0 && +j.ganhas_hc > 0);
        const media = comProg.length ? d3.mean(comProg, (j) => (+j.ganhas_hc) / (+j.total)) : 0;
        const naoGanhas = d3.sum(comProg, (j) => (+j.total) - (+j.ganhas_hc));
        const diasTotal = Math.max(1, (Date.now() - hc[0].t) / 864e5);
        const pct = (x) => String(Math.round(x * 1000) / 10).replace('.', ',') + '%';
        add({ id: 's1', grupo: 'Resumo', titulo: 'Jogos com progresso', valor: nf(comProg.length), detalhe: `${nf(jogos.filter((j) => j.premio === 'mastered').length)} masterizados · ${nf(jogos.filter((j) => j.premio === 'beaten-hardcore').length)} só zerados` });
        add({ id: 's2', grupo: 'Resumo', titulo: 'Conclusão média', valor: pct(media), detalhe: 'média do % de cada jogo começado' });
        add({ id: 's3', grupo: 'Resumo', titulo: 'Conquistas por fazer', valor: nf(naoGanhas), detalhe: 'nos jogos que você já começou' });
        add({ id: 's4', grupo: 'Resumo', titulo: 'Ritmo', valor: `${String(Math.round(hc.length / diasTotal * 100) / 100).replace('.', ',')} por dia`, detalhe: `desde ${hc[0].t.toLocaleDateString('pt-BR')}` });
      }
      // marcos de masterização numerados
      const mastOrd = jogos.filter((j) => j.premio === 'mastered' && dataDe(j.data_premio)).sort((a, b) => dataDe(a.data_premio) - dataDe(b.data_premio));
      for (const n of [1, 5, 10, 25, 50, 100]) {
        const j = mastOrd[n - 1];
        if (j) { const x = mast.find((y) => y.j === j); add({ id: 'mm' + n, grupo: 'Marcos de masterização', titulo: n === 1 ? '1ª masterização' : `${nf(n)}ª masterização`, valor: j.titulo, detalhe: j.console, data: j.data_premio, jogo_id: +j.id, ini: x && x.c1, fim: x && x.c2, jogo_info: x && x.info }); }
        else { add({ id: 'mm' + n, grupo: 'Marcos de masterização', titulo: `${nf(n)}ª masterização`, valor: `faltam ${nf(n - mastOrd.length)}`, detalhe: `${nf(mastOrd.length)} até agora`, ok: false, prog: mastOrd.length / n }); break; }
      }
      // marcos de jogos começados (1ª conquista de cada jogo)
      const inicios = d3.rollups(hc, (v) => v[0], (h) => +h.jogo_id).map((x) => x[1]).sort((a, b) => a.t - b.t);
      for (const n of [1, 10, 25, 50, 75, 100]) {
        const h = inicios[n - 1];
        if (h) add({ id: 'g' + n, grupo: 'Marcos de jogos', titulo: n === 1 ? 'Primeiro jogo' : `${nf(n)}º jogo começado`, valor: h.jogo, detalhe: h.console, data: h.data, jogo_id: +h.jogo_id, dica: pick(h) });
        else { add({ id: 'g' + n, grupo: 'Marcos de jogos', titulo: `${nf(n)}º jogo começado`, valor: `faltam ${nf(n - inicios.length)}`, detalhe: `${nf(inicios.length)} até agora`, ok: false, prog: inicios.length / n }); break; }
      }
      if (inicios.length) { const h = inicios[inicios.length - 1]; add({ id: 'g-ult', grupo: 'Marcos de jogos', titulo: 'Jogo mais recente', valor: h.jogo, detalhe: h.console, data: h.data, jogo_id: +h.jogo_id, dica: pick(h) }); }
      // por console
      const porConsole = d3.rollups(hc, (v) => v, (h) => h.console).sort((a, b) => b[1].length - a[1].length);
      porConsole.forEach(([c, v]) => {
        const js = jogos.filter((j) => j.console === c);
        const mst = js.filter((j) => j.premio === 'mastered').length;
        const top = d3.greatest(d3.rollups(v, (w) => w.length, (h) => +h.jogo_id), (x) => x[1]);
        add({ id: 'c-' + c, grupo: 'Por console', titulo: c, valor: `${nf(v.length)} conquistas`, detalhe: `${((n) => nf(n) + (n === 1 ? ' jogo' : ' jogos'))(new Set(v.map((h) => +h.jogo_id)).size)}${mst ? ` · ${nf(mst)} masterizado${mst > 1 ? 's' : ''}` : ''} · desde ${v[0].t.toLocaleDateString('pt-BR')}`, jogo_id: top ? top[0] : null });
      });
      // recordes
      if (hc.length) {
        const porDia = d3.rollups(hc, (v) => ({ n: v.length, pts: d3.sum(v, (h) => +h.pontos), jogo: d3.greatest(d3.rollups(v, (w) => w.length, (h) => h.jogo), (x) => x[1])[0], t: v[0].t }), (h) => diaDe(h.t));
        const melhor = d3.greatest(porDia, (x) => x[1].n);
        add({ id: 'r1', grupo: 'Recordes', titulo: 'Melhor dia', valor: `${nf(melhor[1].n)} conquistas`, detalhe: `${nf(melhor[1].pts)} pontos · quase tudo em ${melhor[1].jogo}`, data: d3.timeFormat('%Y-%m-%d 12:00:00')(melhor[1].t) });
        const dias = porDia.map((x) => x[0]).sort();
        let best = { n: 1, ini: dias[0], fim: dias[0] }, cur = { n: 1, ini: dias[0] };
        for (let k = 1; k < dias.length; k++) {
          const diff = Math.round((new Date(dias[k] + 'T12:00:00') - new Date(dias[k - 1] + 'T12:00:00')) / 864e5);
          cur = diff === 1 ? { n: cur.n + 1, ini: cur.ini } : { n: 1, ini: dias[k] };
          if (cur.n > best.n) best = { n: cur.n, ini: cur.ini, fim: dias[k] };
        }
        const sIni = hc.find((h) => diaDe(h.t) === best.ini), sFim = [...hc].reverse().find((h) => diaDe(h.t) === best.fim);
        add({ id: 'r2', grupo: 'Recordes', titulo: 'Maior sequência de dias', valor: `${nf(best.n)} dias seguidos`, detalhe: best.n > 1 ? `${nf(hc.filter((h) => { const k = diaDe(h.t); return k >= best.ini && k <= best.fim; }).length)} conquistas no período` : 'sem sequência ainda', ini: pick(sIni), fim: pick(sFim), span: best.n > 1 });
        const meses = d3.rollups(hc, (v) => d3.sum(v, (h) => +h.pontos), (h) => d3.timeFormat('%Y-%m')(h.t));
        const mm = d3.greatest(meses, (x) => x[1]);
        const nomesMes = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
        add({ id: 'r3', grupo: 'Recordes', titulo: 'Mês mais produtivo', valor: `${nf(mm[1])} pontos`, detalhe: `${nomesMes[+mm[0].slice(5) - 1]} de ${mm[0].slice(0, 4)}` });
        const normais = hc.filter((h) => !/Challenge League|\[Event|Events?\]/i.test(h.jogo || '') && h.console !== 'Events');
        const rara = d3.greatest(normais.filter((h) => +h.pontos > 0), (h) => (+h.truepoints) / (+h.pontos));
        if (rara) add({ id: 'r4', grupo: 'Recordes', titulo: 'Conquista mais rara', valor: rara.conquista, detalhe: `${rara.jogo} · ${nf(rara.truepoints)} TruePoints por ${nf(rara.pontos)} pontos`, data: rara.data, jogo_id: +rara.jogo_id, dica: pick(rara) });
        const valiosa = d3.greatest(normais, (h) => +h.truepoints);
        if (valiosa && valiosa !== rara) add({ id: 'r5', grupo: 'Recordes', titulo: 'Conquista mais valiosa', valor: valiosa.conquista, detalhe: `${valiosa.jogo} · ${nf(valiosa.truepoints)} TruePoints`, data: valiosa.data, jogo_id: +valiosa.jogo_id, dica: pick(valiosa) });
        const melhorPts = d3.greatest(porDia, (x) => x[1].pts);
        if (melhorPts[0] !== melhor[0]) add({ id: 'r1b', grupo: 'Recordes', titulo: 'Melhor dia em pontos', valor: `${nf(melhorPts[1].pts)} pontos`, detalhe: `${nf(melhorPts[1].n)} conquistas · quase tudo em ${melhorPts[1].jogo}`, data: d3.timeFormat('%Y-%m-%d 12:00:00')(melhorPts[1].t) });
        let seca = { dias: 0 };
        for (let k = 1; k < hc.length; k++) { const g = (hc[k].t - hc[k - 1].t) / 864e5; if (g > seca.dias) seca = { dias: g, de: hc[k - 1], ate: hc[k] }; }
        if (seca.de) add({ id: 'r7', grupo: 'Recordes', titulo: 'Maior seca', valor: duracao(seca.dias) + ' sem conquistas', detalhe: `voltou com ${seca.ate.jogo}`, jogo_id: +seca.ate.jogo_id, ini: pick(seca.de), fim: pick(seca.ate), span: true, rotIni: 'Última antes', rotFim: 'Voltou com' });
        const desde = (Date.now() - hc[hc.length - 1].t) / 864e5;
        add({ id: 'r8', grupo: 'Recordes', titulo: 'Última conquista', valor: hc[hc.length - 1].conquista, detalhe: `${hc[hc.length - 1].jogo} · há ${duracao(desde)}`, data: hc[hc.length - 1].data, jogo_id: +hc[hc.length - 1].jogo_id, dica: pick(hc[hc.length - 1]) });
        const anos = d3.rollups(hc, (v) => ({ n: v.length, pts: d3.sum(v, (h) => +h.pontos) }), (h) => h.t.getFullYear());
        const ano = d3.greatest(anos, (x) => x[1].pts);
        add({ id: 'r9', grupo: 'Recordes', titulo: 'Ano mais produtivo', valor: String(ano[0]), detalhe: `${nf(ano[1].pts)} pontos · ${nf(ano[1].n)} conquistas` });
        const semana = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
        const dsem = d3.greatest(d3.rollups(hc, (v) => v.length, (h) => h.t.getDay()), (x) => x[1]);
        add({ id: 'r10', grupo: 'Recordes', titulo: 'Dia da semana favorito', valor: semana[dsem[0]], detalhe: `${nf(dsem[1])} conquistas (${String(Math.round(dsem[1] / hc.length * 1000) / 10).replace('.', ',')}% do total)` });
        const hora = d3.greatest(d3.rollups(hc, (v) => v.length, (h) => h.t.getHours()), (x) => x[1]);
        add({ id: 'r11', grupo: 'Recordes', titulo: 'Horário de caça', valor: `${hora[0]}h às ${(hora[0] + 1) % 24}h`, detalhe: `${nf(hora[1])} conquistas nesse horário` + (hora[0] < 5 ? ' · coruja confirmada 🦉' : '') });
        const facil = d3.least(normais.filter((h) => +h.pontos > 0), (h) => (+h.truepoints) / (+h.pontos));
        if (facil) add({ id: 'r12', grupo: 'Recordes', titulo: 'Conquista mais comum', valor: facil.conquista, detalhe: `${facil.jogo} · ${nf(facil.truepoints)} TP por ${nf(facil.pontos)} pt${+facil.pontos === 1 ? '' : 's'} (a mais ganha por todo mundo)`, data: facil.data, jogo_id: +facil.jogo_id, dica: pick(facil) });
        const top = d3.greatest(jogos, (j) => +j.ganhas_hc);
        add({ id: 'r6', grupo: 'Recordes', titulo: 'Jogo com mais conquistas', valor: top.titulo, detalhe: `${nf(top.ganhas_hc)} de ${nf(top.total)} em hardcore`, jogo_id: +top.id });
      }
      return out;
    },
  });

  dash.calc('calendario', {
    inputs: ['historico'],
    title: 'Calendário de conquistas',
    fn: (historico) => {
      const m = d3.rollup(historico.filter((h) => +h.hardcore === 1).map((h) => dataDe(h.data)).filter(Boolean), (v) => v.length, (d) => diaDe(d));
      const hoje = new Date(); hoje.setHours(12, 0, 0, 0);
      const ini = d3.timeDay.offset(d3.timeWeek.floor(hoje), -52 * 7);
      return d3.timeDays(ini, d3.timeDay.offset(hoje, 1)).map((d) => ({ dia: diaDe(d), n: m.get(diaDe(d)) || 0 }));
    },
  });

  dash.draw('calendario', (el) => {
    const d = dash.data('calendario');
    if (d.status !== 'ok' || !d.data || !d.data.length) { el.replaceChildren(); return; }
    const W = el.clientWidth || 700;
    const semanas = Math.ceil(d.data.length / 7);
    const cel = Math.max(6, Math.min(14, Math.floor((W - 30) / semanas) - 2));
    const pad = 2, esq = 24, topo = 16;
    const H = topo + 7 * (cel + pad);
    const max = d3.max(d.data, (r) => r.n) || 1;
    const ini = new Date(d.data[0].dia + 'T12:00:00');
    const svg = d3.create('svg').attr('viewBox', `0 0 ${esq + semanas * (cel + pad)} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', 'Calendário com a quantidade de conquistas por dia no último ano');
    const pos = (r) => { const dt = new Date(r.dia + 'T12:00:00'); const w = Math.floor(d3.timeDay.count(ini, dt) / 7); return [esq + w * (cel + pad), topo + dt.getDay() * (cel + pad)]; };
    const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    svg.append('g').selectAll('text').data(d.data.filter((r) => r.dia.endsWith('-01'))).join('text').attr('x', (r) => pos(r)[0]).attr('y', 11).text((r) => meses[+r.dia.slice(5, 7) - 1]);
    svg.append('g').selectAll('text').data([['seg', 1], ['qua', 3], ['sex', 5]]).join('text').attr('x', 0).attr('y', (x) => topo + x[1] * (cel + pad) + cel - 1).text((x) => x[0]);
    const info = document.createElement('div'); info.className = 'mc-calinfo';
    const total = d3.sum(d.data, (r) => r.n), ativos = d.data.filter((r) => r.n).length;
    const resumo = `${new Intl.NumberFormat('pt-BR').format(total)} conquistas em ${ativos} dias com caça no último ano. Passe o mouse ou toque num dia.`;
    info.textContent = resumo;
    svg.append('g').selectAll('rect').data(d.data).join('rect')
      .attr('x', (r) => pos(r)[0]).attr('y', (r) => pos(r)[1]).attr('width', cel).attr('height', cel).attr('rx', 2)
      .style('fill', (r) => (r.n ? dash.colors[0] : 'var(--cds-chart-grid)'))
      .style('opacity', (r) => (r.n ? 0.3 + 0.7 * Math.sqrt(r.n / max) : 1))
      .on('pointerenter click', (ev, r) => { info.textContent = `${r.dia.split('-').reverse().join('/')}: ${r.n} conquista${r.n === 1 ? '' : 's'}`; })
      .on('pointerleave', () => { info.textContent = resumo; });
    el.replaceChildren(svg.node(), info);
  });

  const MAST = new Set(['Marcos de masterização', 'Masterizações', 'Todas as masterizações']);
  const desenha = (el, so) => {
    const d = dash.data('marcos'), jg = dash.data('jogos');
    if (d.status === 'error') { const p = document.createElement('p'); p.className = 'erro'; p.textContent = 'Não deu pra calcular os marcos.'; el.replaceChildren(p); return; }
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(); return; }
    const ic = new Map((jg.status === 'ok' ? jg.data : []).map((j) => [+j.id, j.icone]));
    const ordem = ['Resumo', 'Marcos de conquistas', 'Marcos de pontos', 'Marcos de masterização', 'Masterizações', 'Recordes', 'Marcos de jogos', 'Todas as masterizações', 'Por console'];
    const fechados = new Set(['Todas as masterizações', 'Por console']);
    const tip = rcTip();
    const preenche = (t, r) => {
      if (r.dica) return rcConqTip(t, r.dica);
      t.replaceChildren();
      const lin = (txt, cls) => { const x = document.createElement('div'); if (cls) x.className = cls; x.textContent = txt; t.append(x); };
      const b = document.createElement('b'); b.textContent = r.jogo_info ? r.jogo_info.jogo : r.titulo; t.append(b);
      if (r.jogo_info) lin(`${r.jogo_info.console} · ${nf(r.jogo_info.n)} conquistas · ${nf(r.jogo_info.pontos)} pts · ${nf(r.jogo_info.truepoints)} TruePoints`, 'rc-hm');
      else lin(`${r.valor} · ${r.detalhe}`, 'rc-hm');
      if (r.ini) lin(`${r.rotIni || '1ª conquista'}: ${r.ini.conquista} (${rcData(r.ini.data, true)})`);
      if (r.fim) lin(`${r.rotFim || 'Última conquista'}: ${r.fim.conquista} (${rcData(r.fim.data, true)})`);
    };
    const grupos = d3.groups(d.data.filter((r) => r.id !== 'z1' && r.id !== 'z2'), (r) => r.grupo).filter(([g]) => MAST.has(g) === so).sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]));
    el.replaceChildren(...grupos.map(([g, rows]) => {
      const box = document.createElement(fechados.has(g) ? 'details' : 'div'); box.className = 'mc-grupo';
      const h = document.createElement(fechados.has(g) ? 'summary' : 'h3'); h.textContent = fechados.has(g) ? `${g} (${rows.length})` : g;
      const grid = document.createElement('div'); grid.className = 'mc-grid';
      rows.forEach((r) => {
        const c = document.createElement('div'); c.className = 'mc-card' + (r.ok ? '' : ' off');
        const fig = document.createElement('div'); fig.className = 'mc-ic';
        if (r.jogo_id && ic.get(r.jogo_id)) rcImg(fig, ic.get(r.jogo_id), r.detalhe);
        else fig.textContent = r.ok ? '★' : '…';
        const tx = document.createElement('div'); tx.className = 'mc-tx';
        const l = document.createElement('div'); l.className = 'mc-lbl'; l.textContent = r.titulo;
        const v = document.createElement('div'); v.className = 'mc-val'; v.textContent = r.valor;
        const de = document.createElement('div'); de.className = 'mc-det'; de.textContent = r.detalhe;
        tx.append(l, v, de);
        if (r.span && r.ini && r.fim) {
          for (const [rot, h] of [[r.rotIni || '1ª conquista', r.ini], [r.rotFim || 'Última', r.fim]]) { const dt = document.createElement('div'); dt.className = 'mc-data mc-span'; const k = document.createElement('span'); k.textContent = rot + ': '; dt.append(k, rcData(h.data, true)); tx.append(dt); }
        }
        if (r.data) { const dt = document.createElement('div'); dt.className = 'mc-data'; dt.textContent = (r.id === 'r1' || r.id === 'r1b') ? rcData(r.data) : rcData(r.data, true); tx.append(dt); }
        if (!r.ok && r.prog != null) { const b = document.createElement('div'); rcBar(b, r.prog); tx.append(b); }
        c.append(fig, tx);
        if (r.ok && (r.dica || r.ini || r.jogo_info)) rcHover(el, tip, c, (t) => preenche(t, r));
        grid.append(c);
      });
      box.append(h, grid);
      return box;
    }), tip);
  };
  dash.draw('marcos', (el) => desenha(el, false));
  dash.draw('marcos-mast', (el) => desenha(el, true));
}
