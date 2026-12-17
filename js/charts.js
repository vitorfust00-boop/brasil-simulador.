/* =========================================================
   charts.js — gráficos de linha em SVG, sem bibliotecas externas
   ========================================================= */
function graficoLinha({ series, anos, formato, eleicoes = [], altura = 170, largura = 520 }) {
  const m = { t: 10, r: 12, b: 24, l: 48 };
  const W = largura, H = altura, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const todos = series.flatMap((s) => s.valores.filter((x) => x != null && isFinite(x)));
  if (!todos.length || anos.length < 2) return `<p class="nota">Avance o tempo para ver a evolução.</p>`;
  let min = Math.min(...todos), max = Math.max(...todos);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.08; min -= pad; max += pad;
  const x = (i) => m.l + (i / (anos.length - 1)) * iw;
  const y = (val) => m.t + ih - ((val - min) / (max - min)) * ih;
  const ticks = 4;
  let svg = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img">`;
  for (let k = 0; k <= ticks; k++) {
    const val = min + ((max - min) * k) / ticks, yy = y(val);
    svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" stroke="#e6ebe7" />`;
    svg += `<text x="${m.l - 6}" y="${yy + 3.5}" font-size="10" text-anchor="end" fill="#6b7785">${formato(val)}</text>`;
  }
  // marcas de eleição
  eleicoes.forEach((a) => {
    const i = anos.indexOf(a);
    if (i < 0) return;
    svg += `<line x1="${x(i)}" x2="${x(i)}" y1="${m.t}" y2="${m.t + ih}" stroke="#f2c230" stroke-dasharray="3 3" />`;
  });
  // eixo x
  const passo = Math.max(1, Math.ceil(anos.length / 7));
  anos.forEach((a, i) => {
    if (i % passo === 0 || i === anos.length - 1)
      svg += `<text x="${x(i)}" y="${H - 6}" font-size="10" text-anchor="middle" fill="#6b7785">${a}</text>`;
  });
  series.forEach((s) => {
    const pts = s.valores.map((v, i) => (v == null || !isFinite(v) ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`)).filter(Boolean);
    svg += `<polyline fill="none" stroke="${s.cor}" stroke-width="2.2" stroke-linejoin="round" points="${pts.join(" ")}" />`;
    // ponto inicial = dado de referência (real/estimativa); restante = projeção fictícia
    if (s.valores[0] != null) svg += `<circle cx="${x(0)}" cy="${y(s.valores[0])}" r="4" fill="#fff" stroke="${s.cor}" stroke-width="2" />`;
    const u = s.valores.length - 1;
    svg += `<circle cx="${x(u)}" cy="${y(s.valores[u])}" r="3.2" fill="${s.cor}" />`;
  });
  svg += `</svg>`;
  if (series.length > 1) {
    svg += `<div class="legenda">${series.map((s) => `<span><i style="background:${s.cor}"></i>${s.nome}</span>`).join("")}</div>`;
  }
  return svg;
}
