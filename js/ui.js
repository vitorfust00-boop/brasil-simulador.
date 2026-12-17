/* =========================================================
   ui.js — interface do simulador
   ========================================================= */
let ST = null;               // estado da partida atual
let abaAtual = "painel";
let filtroArea = "Todas";
let filtroEventos = "todos";
let relA = null, relB = null;
const CHAVE_AUTO = "sbg2_auto";
const CHAVE_SLOTS = "sbg2_slots";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- Formatação ---------- */
const nf = (n, d = 1) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
function fmtValor(chave, v) {
  if (v == null || !isFinite(v)) return "—";
  const f = INDICADORES[chave]?.fmt;
  switch (f) {
    case "tri": return v >= 1000 ? `R$ ${nf(v / 1000, 2)} tri` : `R$ ${nf(v, 0)} bi`;
    case "reais": return `R$ ${nf(v, 0)}`;
    case "pct0": return `${nf(v, 0)}%`;
    case "pct1": return `${nf(v, 1)}%`;
    case "pct2": return `${nf(v, 2)}%`;
    case "pct2s": return `${v >= 0 ? "+" : ""}${nf(v, 2)}%`;
    case "dec3": return nf(v, 3);
    case "dec2": return nf(v, 2);
    case "dec1": return nf(v, 1);
    default: return nf(v, 1);
  }
}
function fmtEixo(chave) {
  const f = INDICADORES[chave]?.fmt;
  return (v) => {
    if (f === "tri") return v >= 1000 ? nf(v / 1000, 1) + "tri" : nf(v, 0) + "bi";
    if (f === "reais") return v >= 10000 ? nf(v / 1000, 0) + "mil" : nf(v, 0);
    if (f === "dec3") return nf(v, 2);
    return nf(v, Math.abs(v) < 10 ? 1 : 0);
  };
}
function variacao(chave, atual, anterior) {
  if (anterior == null || atual == null) return "";
  const d = atual - anterior;
  const ind = INDICADORES[chave];
  const pctLike = ["pct0", "pct1", "pct2", "pct2s"].includes(ind.fmt);
  let txt;
  if (ind.fmt === "tri" || ind.fmt === "reais") txt = `${d >= 0 ? "+" : ""}${nf((d / anterior) * 100, 1)}%`;
  else if (pctLike) txt = `${d >= 0 ? "+" : ""}${nf(d, 1)} p.p.`;
  else txt = `${d >= 0 ? "+" : ""}${nf(d, ind.fmt === "dec3" ? 3 : 2)}`;
  let cls = "neutro";
  if (ind.bom && Math.abs(d) > 1e-6) cls = (ind.bom === "alto") === d > 0 ? "melhor" : "pior";
  return `<span class="${cls}">${txt}</span>`;
}
function tagOrigem(reg, chave) {
  if (reg.origem === "inicial") {
    const t = DADOS_INICIAIS[chave]?.tipo || "estimativa";
    return `<span class="tag ${t}" title="${esc(DADOS_INICIAIS[chave]?.nota || "")}">${t === "real" ? "Real" : "Estimativa"}</span>`;
  }
  return `<span class="tag ficticio" title="Valor calculado pela simulação">Fictício</span>`;
}

/* ---------- Utilidades de interface ---------- */
function toast(msg) {
  const d = document.createElement("div");
  d.className = "toast"; d.textContent = msg;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 3200);
}
function abrirModal(html) { $("#modal").innerHTML = html; $("#modalFundo").classList.remove("oculto"); }
function fecharModal() { $("#modalFundo").classList.add("oculto"); }
$("#modalFundo").addEventListener("click", (e) => { if (e.target.id === "modalFundo" && ST) fecharModal(); });

const ultimo = () => ST.historico[ST.historico.length - 1];
const penultimo = () => ST.historico[ST.historico.length - 2];
const anosElei = () => ST.eleicoes.map((e) => e.ano);

/* ---------- Salvamento ---------- */
function salvarAuto() { try { localStorage.setItem(CHAVE_AUTO, JSON.stringify(ST)); } catch (e) { /* armazenamento cheio ou indisponível */ } }
function lerSlots() { try { return JSON.parse(localStorage.getItem(CHAVE_SLOTS) || "{}"); } catch (e) { return {}; } }
function gravarSlots(s) { try { localStorage.setItem(CHAVE_SLOTS, JSON.stringify(s)); return true; } catch (e) { toast("Não foi possível salvar: armazenamento do navegador cheio."); return false; } }

/* ---------- Cabeçalho ---------- */
function renderTopo() {
  const g = ST.governo, p = partido(g.partido);
  $("#anoAtual").textContent = ST.ano;
  $("#govInfo").innerHTML = `<b>${esc(g.presidente)}</b> · ${p.sigla} ` +
    (g.doJogador ? `<span class="selo gov">Seu governo</span>` : `<span class="selo opo">Seu partido (${ST.jogador.partido}) na oposição</span>`);
  const apoio = apoioCongresso(ST) * 100;
  const prox = ST.ano + ((2030 - ST.ano) % 4 + 4) % 4;
  $("#medidores").innerHTML = [
    ["Aprovação", ST.v.aprov], ["Capital político", ST.v.capital], ["Base no Congresso", apoio],
  ].map(([n, val]) => `<div class="medidor">${n} <b>${nf(val, 0)}%</b><span class="barra"><i style="width:${clamp(val, 0, 100)}%"></i></span></div>`).join("") +
    `<div class="medidor">Agenda do ano <b>${ST.agendaAno}/${LIMITE_AGENDA}</b></div><div class="medidor">Próxima eleição <b>${prox}</b></div>`;
}

/* ---------- Painel ---------- */
const KPIS_PAINEL = ["cresc", "infl", "desemp", "selic", "dividaPIB", "resultado", "pobreza", "gini", "educ", "expVida", "homicidios", "aprov"];
function cardKPI(chave, reg, ant) {
  return `<div class="card kpi"><div class="rotulo"><span>${INDICADORES[chave].nome}</span>${tagOrigem(reg, chave)}</div>
    <div class="valor">${fmtValor(chave, reg[chave])}</div><div class="var">${ant ? variacao(chave, reg[chave], ant[chave]) + ` <span class="neutro">vs ${ant.ano}</span>` : `<span class="neutro">ponto de partida</span>`}</div></div>`;
}
function alertas() {
  const r = ultimo(), out = [];
  if (r.dividaPIB > 120) out.push(["ruim", `A dívida chegou a ${nf(r.dividaPIB, 0)}% do PIB. Acima de 140%, o país entra em colapso fiscal.`]);
  else if (r.dividaPIB > 95) out.push(["ruim", `Dívida alta (${nf(r.dividaPIB, 0)}% do PIB): juros sobem e o risco de crise de confiança cresce.`]);
  if (r.infl > 8) out.push(["ruim", `Inflação de ${nf(r.infl, 1)}%: o Banco Central, que é autônomo, vai manter os juros altos.`]);
  if (r.desemp > 10) out.push(["ruim", `Desemprego de ${nf(r.desemp, 1)}% pressiona a aprovação e a pobreza.`]);
  if (ST.v.aprov < 25) out.push(["ruim", "Aprovação muito baixa: risco de crise institucional e de impeachment se a base no Congresso encolher."]);
  if (!ST.governo.doJogador) out.push(["info", `Seu partido está na oposição. O governo ${ST.governo.partido} decide as políticas até a próxima eleição; você acompanha as consequências.`]);
  if (r.resultado > 0 && r.dividaPIB < 80) out.push(["bom", "Contas no azul e dívida sob controle: há espaço para investir."]);
  return out.map(([c, t]) => `<div class="aviso ${c}">${t}</div>`).join("");
}
function renderPainel() {
  const r = ultimo(), a = penultimo();
  const evs = ST.eventos.slice(-6).reverse();
  const hist = ST.historico;
  const anos = hist.map((h) => h.ano);
  $("#sec-painel").innerHTML = `
    ${alertas()}
    <div class="grade">${KPIS_PAINEL.map((k) => cardKPI(k, r, a)).join("")}</div>
    <div class="grade-2" style="margin-top:1rem">
      <div class="card"><div class="graf-titulo"><span>Crescimento, inflação e desemprego</span><span class="nota">% · linhas amarelas = eleições</span></div>
        ${graficoLinha({ anos, eleicoes: anosElei(), formato: (v) => nf(v, 0), series: [
          { nome: "Crescimento", cor: "#127a4a", valores: hist.map((h) => h.cresc) },
          { nome: "Inflação", cor: "#b3363b", valores: hist.map((h) => h.infl) },
          { nome: "Desemprego", cor: "#1f3b73", valores: hist.map((h) => h.desemp) }] })}</div>
      <div class="card"><h3>Acontecimentos recentes</h3>
        ${evs.length ? evs.map(htmlEvento).join("") : `<p class="nota">Nada ainda.</p>`}
        <div class="acoes"><button class="btn peq" onclick="irPara('acontecimentos')">Ver todos</button></div></div>
    </div>
    <div class="card" style="margin-top:1rem">
      <h3>Como jogar</h3>
      <p class="nota" style="margin:0">Proponha políticas (até ${LIMITE_AGENDA} por ano), ajuste o orçamento e avance o tempo. Cada ano intermediário é processado:
      economia, contas públicas, acontecimentos, aprovação e eleições a cada quatro anos. O Banco Central é autônomo, os estados e municípios
      não obedecem ao presidente e o Congresso pode rejeitar suas propostas. Nenhuma estratégia melhora tudo ao mesmo tempo.</p>
    </div>`;
}

/* ---------- Economia e Social ---------- */
function tabelaIndicadores(chaves) {
  const r = ultimo(), a = penultimo(), ini = ST.historico[0];
  return `<div class="card tabela-rolagem"><table><thead><tr><th>Indicador</th><th class="num">${ini.ano}</th><th class="num">${r.ano}</th><th class="num">Últ. ano</th><th>Unidade</th></tr></thead><tbody>
    ${chaves.map((k) => `<tr><td>${INDICADORES[k].nome}</td><td class="num">${fmtValor(k, ini[k])} ${tagOrigem(ini, k)}</td>
      <td class="num"><b>${fmtValor(k, r[k])}</b></td><td class="num">${a ? variacao(k, r[k], a[k]) : "—"}</td><td class="nota">${INDICADORES[k].un}</td></tr>`).join("")}
  </tbody></table></div>`;
}
function gradeGraficos(chaves) {
  const hist = ST.historico, anos = hist.map((h) => h.ano);
  return `<div class="grade-2" style="margin-top:1rem">${chaves.map((k) => `<div class="card"><div class="graf-titulo"><span>${INDICADORES[k].nome}</span><span class="nota">${INDICADORES[k].un}</span></div>
    ${graficoLinha({ anos, eleicoes: anosElei(), formato: fmtEixo(k), series: [{ nome: INDICADORES[k].nome, cor: "#1f3b73", valores: hist.map((h) => h[k]) }] })}</div>`).join("")}</div>`;
}
const CH_ECO = ["pib", "cresc", "infl", "desemp", "salMin", "selic", "divida", "dividaPIB", "arrec", "gastos", "resultado", "exportacoes", "importacoes"];
const CH_SOC = ["pobreza", "gini", "educ", "alfab", "mortInf", "expVida", "insegAlim", "acessoSaude", "saneamento", "homicidios", "infra", "populacao"];
function renderEconomia() {
  $("#sec-economia").innerHTML = `<div class="aviso info">A taxa Selic é definida pelo Banco Central, que tem autonomia: o governo influencia os juros indiretamente, pela inflação e pela situação da dívida.</div>
    ${tabelaIndicadores(CH_ECO)}${gradeGraficos(["pib", "dividaPIB", "selic", "resultado", "salMin", "exportacoes"])}`;
}
function renderSocial() {
  $("#sec-social").innerHTML = `${tabelaIndicadores(CH_SOC)}${gradeGraficos(["pobreza", "gini", "educ", "mortInf", "expVida", "homicidios", "saneamento", "infra"])}`;
}

/* ---------- Orçamento ---------- */
function renderOrcamento() {
  const r = ultimo(), v = ST.v, m = ST.mods;
  const custoPol = custoPoliticas(ST);
  const discr = somaOrc(ST);
  const proposto = ST.orcamentoProposto;
  const podeEditar = ST.governo.doJogador && !proposto;
  const valores = proposto ? proposto : ST.orcamento;
  $("#sec-orcamento").innerHTML = `
    <div class="grade-2">
      <div class="card"><h3>Contas da União (${r.ano})</h3>
        <table><tbody>
          <tr><td>Arrecadação federal</td><td class="num">${fmtValor("arrec", r.arrec)}</td><td class="num nota">${nf(v.cargaFed, 1)}% do PIB</td></tr>
          <tr><td>Despesas obrigatórias (Previdência, pessoal, benefícios)</td><td class="num"></td><td class="num nota">${nf(v.obrig + m.gastoBase, 1)}% do PIB</td></tr>
          <tr><td>Despesas discricionárias (orçamento abaixo)</td><td class="num"></td><td class="num nota">${nf(discr, 2)}% do PIB</td></tr>
          <tr><td>Custo das políticas em vigor</td><td class="num"></td><td class="num nota">${nf(custoPol, 2)}% do PIB</td></tr>
          <tr><td><b>Resultado primário</b></td><td class="num"><b>${fmtValor("resultado", r.resultado)}</b></td><td class="num nota">do PIB</td></tr>
          <tr><td>Dívida bruta</td><td class="num">${fmtValor("divida", r.divida)}</td><td class="num nota">${nf(r.dividaPIB, 1)}% do PIB</td></tr>
          <tr><td>Juros (Selic)</td><td class="num">${fmtValor("selic", r.selic)}</td><td class="num nota">definidos pelo BC</td></tr>
        </tbody></table>
        <p class="nota">Para estabilizar a dívida, o resultado primário precisa compensar a diferença entre os juros e o crescimento da economia.</p>
      </div>
      <div class="card"><h3>Proposta orçamentária (PLOA) — % do PIB</h3>
        ${proposto ? `<div class="aviso ${proposto.aprovada ? "bom" : "ruim"}">A proposta deste ano foi ${proposto.aprovada ? "aprovada e vale a partir do próximo ano" : "rejeitada pelo Congresso"}.</div>` : ""}
        ${!ST.governo.doJogador ? `<div class="aviso info">O orçamento é proposto pelo governo ${ST.governo.partido}.</div>` : ""}
        <form id="formOrc">
        ${Object.entries(ORCAMENTO_BASE).map(([k, o]) => `<div class="slider-linha"><label for="orc_${k}">${o.nome}</label><span class="v" id="orcv_${k}">${nf(valores[k], 2)}%</span>
          <input type="range" id="orc_${k}" name="${k}" min="${o.min}" max="${o.max}" step="0.05" value="${valores[k]}" ${podeEditar ? "" : "disabled"}></div>`).join("")}
        </form>
        <p class="nota" id="orcTotal"></p>
        <div class="acoes"><button class="btn prim" id="btnOrc" ${podeEditar ? "" : "disabled"}>Enviar ao Congresso</button></div>
      </div>
    </div>
    <div class="card"><h3>Regra do salário mínimo</h3>
      <p class="nota">Atual: <b>${REGRAS_SALARIO[ST.regraSalario].nome}</b>. Salário mínimo: <b>${fmtValor("salMin", r.salMin)}</b>. Mudanças exigem lei aprovada pelo Congresso e contam na agenda do ano.</p>
      ${Object.entries(REGRAS_SALARIO).map(([k, rg]) => `<div style="margin:.5rem 0"><b>${rg.nome}</b><br><span class="nota">${rg.desc}</span><br>
        <button class="btn peq" data-regra="${k}" ${ST.regraSalario === k || !ST.governo.doJogador ? "disabled" : ""}>${ST.regraSalario === k ? "Em vigor" : "Propor"}</button></div>`).join("")}
    </div>`;
  const form = $("#formOrc");
  const atualizarTotal = () => {
    const novo = Object.fromEntries([...form.elements].map((el) => [el.name, Number(el.value)]));
    Object.entries(novo).forEach(([k, val]) => ($("#orcv_" + k).textContent = nf(val, 2) + "%"));
    const tot = Object.values(novo).reduce((a, b) => a + b, 0);
    const d = tot - discr;
    $("#orcTotal").innerHTML = `Total discricionário: <b>${nf(tot, 2)}% do PIB</b> (${d >= 0 ? "+" : ""}${nf(d, 2)} p.p. em relação ao atual; ≈ ${fmtValor("pib", Math.abs(d) * r.pib / 100)} ${d >= 0 ? "a mais" : "a menos"} por ano).`;
    return novo;
  };
  form.addEventListener("input", atualizarTotal);
  atualizarTotal();
  $("#btnOrc").addEventListener("click", () => {
    const res = enviarOrcamento(ST, atualizarTotal());
    if (res.erro) return toast(res.erro);
    toast(res.aprovada ? `Orçamento aprovado (Câmara ${res.simCam}/513).` : `Orçamento rejeitado (Câmara ${res.simCam}/513).`);
    salvarAuto(); renderTudo();
  });
  document.querySelectorAll("[data-regra]").forEach((b) => b.addEventListener("click", () => {
    const res = mudarRegraSalario(ST, b.dataset.regra);
    if (res.erro) return toast(res.erro);
    toast(res.aprovada ? "Nova regra aprovada." : "O Congresso rejeitou a mudança.");
    salvarAuto(); renderTudo();
  }));
}

/* ---------- Políticas ---------- */
const NOMES_VAR = {
  educ: "educação", alfab: "alfabetização", nairu: "desemprego estrutural", acessoSaude: "acesso à saúde", mortInf: "mortalidade infantil",
  expVida: "expectativa de vida", pobreza: "pobreza", gini: "desigualdade", insegAlim: "insegurança alimentar", gastoBase: "despesa obrigatória",
  premio: "prêmio de risco (juros)", pot: "crescimento potencial", cargaFed: "arrecadação", dividaPct: "dívida", infra: "infraestrutura",
  saneamento: "saneamento", homicidios: "homicídios", expPP: "exportações", impPP: "importações", regional: "desigualdade regional",
};
const BOM_SUBIR = new Set(["educ", "alfab", "acessoSaude", "expVida", "pot", "cargaFed", "infra", "saneamento", "expPP", "regional"]);
function resumoEfeitos(def) {
  const faixa = { curto: [], medio: [], longo: [] };
  def.efeitos.forEach((e) => {
    const sobe = e.d > 0;
    const bom = BOM_SUBIR.has(e.v) ? sobe : !sobe;
    const nome = e.v === "regional" ? "convergência regional" : NOMES_VAR[e.v] || e.v;
    const txt = `<span class="${e.v === "impPP" ? "neutro" : bom ? "melhor" : "pior"}">${sobe ? "↑" : "↓"} ${nome}</span>`;
    if (e.de <= 2) faixa.curto.push(txt);
    if (e.ate >= 3 && e.de <= 8) faixa.medio.push(txt);
    if (e.ate >= 9) faixa.longo.push(txt);
  });
  const lin = (n, arr) => `<div><span>${n}:</span> ${arr.length ? [...new Set(arr)].join(", ") : "—"}</div>`;
  return `<div class="efeitos">${lin("Curto prazo (0–2 anos)", faixa.curto)}${lin("Médio prazo (3–8 anos)", faixa.medio)}${lin("Longo prazo (9+ anos)", faixa.longo)}</div>`;
}
const DESC_TIPO = { Decreto: "Decreto (Executivo)", MP: "Medida provisória", PL: "Projeto de lei (maioria simples)", PLP: "Lei complementar (maioria absoluta)", PEC: "Emenda constitucional (3/5 nas duas Casas)" };
function renderPoliticas() {
  const areas = ["Todas", "Em vigor", ...new Set(POLITICAS.map((p) => p.area))];
  const ativas = new Map(ST.politicas.filter((p) => p.ativa).map((p) => [p.id, p]));
  let lista = POLITICAS;
  if (filtroArea === "Em vigor") lista = POLITICAS.filter((p) => ativas.has(p.id));
  else if (filtroArea !== "Todas") lista = POLITICAS.filter((p) => p.area === filtroArea);
  const pib = ultimo().pib;
  const gov = ST.governo.doJogador;
  $("#sec-politicas").innerHTML = `
    ${!gov ? `<div class="aviso info">Seu partido está na oposição: você pode consultar o catálogo e acompanhar as políticas do governo ${ST.governo.partido}, mas não propor.</div>` : ""}
    <div class="aviso info">Agenda do ano: ${ST.agendaAno}/${LIMITE_AGENDA} propostas. Negociar com o Congresso custa 15 de capital político e liberação de emendas, e melhora a chance de aprovação.</div>
    <div class="filtros">${areas.map((a) => `<button class="chip ${a === filtroArea ? "ativo" : ""}" data-area="${esc(a)}">${esc(a)}</button>`).join("")}</div>
    <div class="grade-2">${lista.map((p) => {
      const at = ativas.get(p.id);
      const custoR = p.custo * pib / 100;
      return `<div class="card pol ${at ? "ativa" : ""}">
        <h3><span>${p.nome}</span><span class="tag ${at ? "real" : "ficticio"}">${at ? "Em vigor" : p.area}</span></h3>
        <div class="meta"><span>${DESC_TIPO[p.tipo]}</span><span>Custo: <b>${p.custo === 0 ? "neutro" : (p.custo > 0 ? "" : "economia de ") + nf(Math.abs(p.custo), 2) + "% do PIB/ano"}</b>${p.custo ? ` (≈ ${fmtValor("pib", Math.abs(custoR))})` : ""}</span><span>Implantação: <b>${p.impl} ${p.impl > 1 ? "anos" : "ano"}</b></span>${p.duracao ? `<span>Temporária: ${p.duracao} anos</span>` : ""}</div>
        <div class="nota">${p.desc}</div>
        ${resumoEfeitos(p)}
        ${at ? `<div class="nota">Aprovada em ${at.anoAprov} pelo governo ${at.autor} · ${ST.ano - at.anoAprov} ano(s) em vigor.</div>` : ""}
        <div class="viab" id="viab_${p.id}"></div>
        <div class="acoes">${at
          ? (gov ? `<button class="btn peq perigo" data-revogar="${p.id}">Revogar</button>` : "")
          : (gov ? `<button class="btn peq" data-viab="${p.id}">Verificar viabilidade</button>
             <button class="btn peq prim" data-propor="${p.id}">${p.tipo === "Decreto" ? "Assinar" : "Enviar"}</button>
             ${p.tipo !== "Decreto" ? `<button class="btn peq azul" data-negociar="${p.id}">Negociar e enviar</button>` : ""}` : "")}</div>
      </div>`;
    }).join("") || `<p class="nota">Nenhuma política nesta lista.</p>`}</div>`;
  document.querySelectorAll("[data-area]").forEach((b) => b.addEventListener("click", () => { filtroArea = b.dataset.area; renderPoliticas(); }));
  document.querySelectorAll("[data-viab]").forEach((b) => b.addEventListener("click", () => {
    const pol = POLITICAS.find((x) => x.id === b.dataset.viab);
    const vb = viabilidade(ST, pol);
    const fiscal = pol.custo > 0.1 && ultimo().dividaPIB > 95 ? " Atenção: com a dívida alta, o custo pesa nas contas." : "";
    $("#viab_" + pol.id).innerHTML = `<b>${vb.texto}</b> (≈ ${nf(vb.prob * 100, 0)}% de chance).${fiscal}`;
  }));
  const propor = (id, neg) => {
    const res = proporPolitica(ST, id, neg);
    if (res.erro) return toast(res.erro);
    const pol = POLITICAS.find((x) => x.id === id);
    if (pol.tipo === "Decreto") toast("Decreto assinado.");
    else toast(res.aprovada ? `Aprovada! Câmara ${res.simCam}/${res.exigCam}, Senado ${res.simSen}/${res.exigSen}.` : `Rejeitada. Câmara ${res.simCam}/${res.exigCam}, Senado ${res.simSen}/${res.exigSen}.`);
    salvarAuto(); renderTudo();
  };
  document.querySelectorAll("[data-propor]").forEach((b) => b.addEventListener("click", () => propor(b.dataset.propor, false)));
  document.querySelectorAll("[data-negociar]").forEach((b) => b.addEventListener("click", () => propor(b.dataset.negociar, true)));
  document.querySelectorAll("[data-revogar]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("Revogar esta política? Os custos param, mas os efeitos em andamento também.")) return;
    revogarPolitica(ST, b.dataset.revogar); salvarAuto(); renderTudo();
  }));
}

/* ---------- Congresso ---------- */
function renderCongresso() {
  const bancadas = ST.congresso.bancadas;
  const barra = (casa, total) => `<div class="hemiciclo">${bancadas.map((b) => `<div title="${b.sigla}: ${b[casa]}" style="width:${(b[casa] / total) * 100}%;background:${partido(b.sigla).cor};opacity:${b.base ? 1 : 0.45}"></div>`).join("")}</div>`;
  const baseCam = bancadas.filter((b) => b.base).reduce((a, b) => a + b.camara, 0);
  const baseSen = bancadas.filter((b) => b.base).reduce((a, b) => a + b.senado, 0);
  $("#sec-congresso").innerHTML = `
    <div class="grade-2">
      <div class="card"><h3>Câmara dos Deputados (513)</h3>${barra("camara", 513)}
        <p class="nota">Base do governo: <b>${baseCam}</b> deputados (${nf(baseCam / 5.13, 0)}%). Cores fortes = base; claras = oposição ou independentes.</p></div>
      <div class="card"><h3>Senado Federal (81)</h3>${barra("senado", 81)}
        <p class="nota">Base do governo: <b>${baseSen}</b> senadores.</p></div>
    </div>
    <div class="card tabela-rolagem"><h3>Bancadas e coalizão</h3><table><thead><tr><th>Partido</th><th class="num">Câmara</th><th class="num">Senado</th><th>Posição</th></tr></thead><tbody>
      ${bancadas.map((b) => { const p = partido(b.sigla); return `<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${p.cor};margin-right:.4rem"></span><b>${p.sigla}</b> · ${p.nome}</td><td class="num">${b.camara}</td><td class="num">${b.senado}</td><td>${b.sigla === ST.governo.partido ? "Partido do governo" : b.base ? "Coalizão" : "Oposição"}</td></tr>`; }).join("")}
    </tbody></table></div>
    <div class="card"><h3>Regras de votação</h3>
      <table><tbody>
        <tr><td>Projeto de lei (PL) e medida provisória</td><td>maioria (257 deputados e 41 senadores, simplificado)</td></tr>
        <tr><td>Lei complementar (PLP)</td><td>maioria absoluta: 257 deputados e 41 senadores</td></tr>
        <tr><td>Emenda constitucional (PEC)</td><td>3/5: 308 deputados e 49 senadores</td></tr>
        <tr><td>Decreto</td><td>ato do Executivo, sem votação</td></tr>
      </tbody></table>
      <p class="nota">A adesão de cada bancada depende da afinidade ideológica com a proposta, de estar ou não na coalizão, da aprovação do governo e da negociação.
      O Centro Federativo (CFB) apoia governos com aprovação acima de cerca de 32%. Comissões e emendas detalhadas chegam na versão 2.2.</p></div>`;
}

/* ---------- Regiões ---------- */
function renderRegioes() {
  const r = ultimo(), ini = ST.historico[0];
  const linha = (reg, i) => {
    const a = ini.regioes[i];
    return `<tr><td><b>${reg.nome}</b></td><td class="num">R$ ${nf(reg.pibpc, 0)}</td><td class="num">${nf(reg.pobreza, 1)}% <span class="nota">(${nf(a.pobreza, 1)}%)</span></td>
      <td class="num">${nf(reg.saneamento, 1)}%</td><td class="num">${nf(reg.educ, 2)}</td><td class="num">${nf(reg.infra, 0)}</td></tr>`;
  };
  $("#sec-regioes").innerHTML = `
    <div class="aviso info">Versão 2.0: as cinco grandes regiões acompanham a evolução nacional e convergem lentamente. Os 26 estados, o Distrito Federal, governadores e municípios entram na versão 2.1.</div>
    <div class="card tabela-rolagem"><h3>Desenvolvimento regional em ${r.ano}</h3><table><thead><tr><th>Região</th><th class="num">PIB per capita</th><th class="num">Pobreza (${ini.ano})</th><th class="num">Saneamento</th><th class="num">Educação</th><th class="num">Infra</th></tr></thead>
    <tbody>${r.regioes.map(linha).join("")}</tbody></table>
    <p class="nota">Valores regionais são estimativas do jogo, derivadas de proporções aproximadas entre regiões (IBGE).</p></div>
    <div class="card"><div class="graf-titulo"><span>Pobreza por região</span><span class="nota">%</span></div>
      ${graficoLinha({ anos: ST.historico.map((h) => h.ano), eleicoes: anosElei(), formato: (v) => nf(v, 0), series: REGIOES.map((rg, i) => ({
        nome: rg.nome, cor: ["#3a9a5b", "#e07a5f", "#f2c230", "#1f3b73", "#8d99ae"][i], valores: ST.historico.map((h) => h.regioes[i].pobreza) })) })}</div>`;
}

/* ---------- Acontecimentos ---------- */
const ICONES = { economia: "📉", desastre: "🌧️", saude: "🏥", infra: "⚡", ambiente: "🌳", social: "✊", diplomacia: "🌐", ciencia: "🔬", politica: "🏛️", eleicao: "🗳️", demografia: "👥" };
function htmlEvento(e) {
  return `<div class="evento"><div><span class="a">${e.ano}</span><span class="t">${ICONES[e.tipo] || "•"} ${esc(e.titulo)}</span></div><div class="x">${esc(e.texto)}</div></div>`;
}
function renderAcontecimentos() {
  const tipos = ["todos", ...new Set(ST.eventos.map((e) => e.tipo))];
  const lista = ST.eventos.filter((e) => filtroEventos === "todos" || e.tipo === filtroEventos).slice().reverse();
  $("#sec-acontecimentos").innerHTML = `
    <div class="filtros">${tipos.map((t) => `<button class="chip ${t === filtroEventos ? "ativo" : ""}" data-tipo="${t}">${t === "todos" ? "Todos" : (ICONES[t] || "") + " " + t}</button>`).join("")}</div>
    <div class="card">${lista.length ? lista.slice(0, 300).map(htmlEvento).join("") : `<p class="nota">Nenhum acontecimento.</p>`}</div>`;
  document.querySelectorAll("[data-tipo]").forEach((b) => b.addEventListener("click", () => { filtroEventos = b.dataset.tipo; renderAcontecimentos(); }));
}

/* ---------- Eleições ---------- */
function renderEleicoes() {
  const prox = ST.ano + ((2030 - ST.ano) % 4 + 4) % 4;
  const aprov = ST.v.aprov;
  const intencao = clamp(33 + (aprov - 45) * 0.75, 8, 70);
  const blocos = ST.eleicoes.slice().reverse().map((e) => {
    const barras = (lista, campo) => lista.map((c) => { const p = partido(c.partido); return `<div style="display:flex;align-items:center;gap:.5rem;margin:.2rem 0;font-size:.85rem">
      <span style="width:42%">${esc(c.nome)} (${c.partido})${c.situacao ? " · situação" : ""}</span>
      <span style="flex:1;background:#eef1ee;border-radius:4px;height:14px;overflow:hidden"><i style="display:block;height:100%;width:${c[campo]}%;background:${p.cor}"></i></span>
      <b style="width:3.5rem;text-align:right">${nf(c[campo], 1)}%</b></div>`; }).join("");
    return `<div class="card"><h3>Eleição de ${e.ano} — ${e.vencedor.partido === ST.jogador.partido ? "🏆 vitória do seu partido" : "derrota do seu partido"}</h3>
      <p class="nota">Aprovação do governo na eleição: ${nf(e.aprovGoverno, 0)}%.</p>
      <b>1º turno</b>${barras(e.candidatos, "v1")}
      ${e.segundoTurno ? `<b>2º turno</b>${barras(e.segundoTurno, "v2")}` : ""}
      <p>Eleito: <b>${esc(e.vencedor.nome)} (${e.vencedor.partido})</b></p></div>`;
  }).join("");
  $("#sec-eleicoes").innerHTML = `
    <div class="card"><h3>Próxima eleição: ${prox}</h3>
      <p>Intenção de voto estimada no candidato do governo (${ST.governo.partido}): <b>${nf(intencao, 0)}%</b> no 1º turno.</p>
      <p class="nota">Eleições a cada quatro anos, com dois turnos. O presidente pode se reeleger uma vez; depois, o partido lança outro nome.
      Se o seu partido perder, você acompanha o outro governo e volta a disputar na eleição seguinte. Candidatos e partidos são fictícios.</p></div>
    ${blocos || `<p class="nota">Nenhuma eleição realizada ainda.</p>`}`;
}

/* ---------- Relatórios ---------- */
const CH_REL = [
  ["Evolução econômica", ["pib", "cresc", "desemp", "infl", "salMin"]],
  ["Situação fiscal", ["dividaPIB", "resultado", "selic"]],
  ["Educação", ["educ", "alfab"]],
  ["Pobreza e desigualdade", ["pobreza", "gini", "insegAlim"]],
  ["Saúde e qualidade de vida", ["mortInf", "expVida", "acessoSaude", "saneamento", "homicidios"]],
  ["Infraestrutura", ["infra"]],
];
function renderRelatorios() {
  const anos = ST.historico.map((h) => h.ano);
  if (relA == null || !anos.includes(relA)) relA = anos[0];
  if (relB == null || !anos.includes(relB)) relB = anos[anos.length - 1];
  const A = ST.historico.find((h) => h.ano === relA), B = ST.historico.find((h) => h.ano === relB);
  const op = (sel) => anos.map((a) => `<option ${a === sel ? "selected" : ""}>${a}</option>`).join("");
  const polEntre = ST.politicas.filter((p) => p.anoAprov >= relA && p.anoAprov < relB).map((p) => `${POLITICAS.find((x) => x.id === p.id).nome} (${p.anoAprov}, ${p.autor}${p.ativa ? "" : ", revogada"})`);
  const eventosEntre = ST.eventos.filter((e) => e.ano > relA && e.ano <= relB && !["politica", "eleicao"].includes(e.tipo));
  const regA = A.regioes, regB = B.regioes;
  const mandatos = ST.mandatos.filter((m) => m.inicio <= ST.ano - 1 || ST.historico.some((h) => h.ano >= m.inicio));
  $("#sec-relatorios").innerHTML = `
    <div class="card"><h3>Relatório comparativo</h3>
      <div class="acoes" style="align-items:center">Brasil em <select id="relA" class="btn peq">${op(relA)}</select> versus Brasil em <select id="relB" class="btn peq">${op(relB)}</select></div></div>
    <div class="card tabela-rolagem"><table><thead><tr><th>Indicador</th><th class="num">${relA}</th><th class="num">${relB}</th><th class="num">Mudança</th></tr></thead><tbody>
      ${CH_REL.map(([area, ks]) => `<tr><td colspan="4" style="background:#f4f6f3"><b>${area}</b></td></tr>` + ks.map((k) => `<tr><td>${INDICADORES[k].nome}</td><td class="num">${fmtValor(k, A[k])} ${tagOrigem(A, k)}</td><td class="num">${fmtValor(k, B[k])}</td><td class="num">${variacao(k, B[k], A[k])}</td></tr>`).join("")).join("")}
      <tr><td colspan="4" style="background:#f4f6f3"><b>Desenvolvimento regional</b></td></tr><tr><td>Distância de pobreza Nordeste − Sul</td><td class="num">${nf(regA[1].pobreza - regA[4].pobreza, 1)} p.p.</td><td class="num">${nf(regB[1].pobreza - regB[4].pobreza, 1)} p.p.</td>
        <td class="num">${variacao("pobreza", regB[1].pobreza - regB[4].pobreza, regA[1].pobreza - regA[4].pobreza)}</td></tr>
    </tbody></table></div>
    <div class="grade-2">
      <div class="card"><h3>Políticas aprovadas no período</h3>${polEntre.length ? `<ul>${polEntre.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="nota">Nenhuma.</p>`}</div>
      <div class="card"><h3>Principais acontecimentos (${eventosEntre.length})</h3>${eventosEntre.slice(-8).reverse().map(htmlEvento).join("") || `<p class="nota">Nenhum.</p>`}</div>
    </div>
    <div class="card tabela-rolagem"><h3>Relatório por mandato</h3><table><thead><tr><th>Mandato</th><th>Presidente</th><th class="num">Cresc. médio</th><th class="num">Inflação média</th><th class="num">Desemprego (fim)</th><th class="num">Dívida/PIB (início → fim)</th><th class="num">Pobreza (início → fim)</th><th class="num">Políticas</th></tr></thead><tbody>
      ${mandatos.map((m) => {
        const anosM = ST.historico.filter((h) => h.ano >= m.inicio && h.ano <= m.fim && h.origem !== "inicial");
        if (!anosM.length) return "";
        const antes = ST.historico.find((h) => h.ano === m.inicio - 1) || anosM[0];
        const fim = anosM[anosM.length - 1];
        const med = (k) => anosM.reduce((a, h) => a + h[k], 0) / anosM.length;
        return `<tr><td>${m.inicio}–${fim.ano}${fim.ano < m.fim ? "*" : ""}</td><td>${esc(m.presidente)} (${m.partido})${m.doJogador ? " ⭐" : ""}</td><td class="num">${nf(med("cresc"), 1)}%</td><td class="num">${nf(med("infl"), 1)}%</td>
          <td class="num">${nf(fim.desemp, 1)}%</td><td class="num">${nf(antes.dividaPIB, 0)} → ${nf(fim.dividaPIB, 0)}%</td><td class="num">${nf(antes.pobreza, 1)} → ${nf(fim.pobreza, 1)}%</td><td class="num">${m.politicas.length}</td></tr>`;
      }).join("")}
    </tbody></table><p class="nota">⭐ governos do seu partido · * mandato em andamento ou interrompido.</p></div>
    ${gradeGraficos(["pib", "dividaPIB", "pobreza", "educ", "expVida", "aprov"])}`;
  $("#relA").addEventListener("change", (e) => { relA = Number(e.target.value); renderRelatorios(); });
  $("#relB").addEventListener("change", (e) => { relB = Number(e.target.value); renderRelatorios(); });
}

/* ---------- Partidas (salvar, carregar, exportar, comparar) ---------- */
function renderPartidas() {
  const slots = lerSlots();
  const nomes = Object.keys(slots);
  const linhaSlot = (n) => { const s = slots[n]; const u = s.historico[s.historico.length - 1];
    return `<tr><td><b>${esc(n)}</b><br><span class="nota">${s.ano} · ${s.governo.partido} · dívida ${nf(u.dividaPIB, 0)}% · pobreza ${nf(u.pobreza, 1)}%</span></td>
      <td class="num"><button class="btn peq" data-carregar="${esc(n)}">Carregar</button> <button class="btn peq perigo" data-apagar="${esc(n)}">Apagar</button></td></tr>`; };
  const opSlots = nomes.map((n) => `<option>${esc(n)}</option>`).join("");
  $("#sec-partidas").innerHTML = `
    <div class="grade-2">
      <div class="card"><h3>Partida atual</h3>
        <p class="nota">${esc(ST.nomePartida)} · semente ${ST.seed} · salvamento automático a cada ação.</p>
        <div class="campo"><label for="nomeSlot">Salvar como</label><input id="nomeSlot" value="${esc(ST.nomePartida + " — " + ST.ano)}"></div>
        <div class="acoes"><button class="btn prim" id="btnSalvar">Salvar</button><button class="btn" id="btnExportar">Exportar JSON</button>
          <label class="btn">Importar JSON<input type="file" id="arqImportar" accept=".json,application/json" hidden></label>
          <button class="btn perigo" id="btnNova">Nova partida</button></div></div>
      <div class="card"><h3>Partidas salvas</h3>${nomes.length ? `<table><tbody>${nomes.map(linhaSlot).join("")}</tbody></table>` : `<p class="nota">Nenhuma partida salva neste navegador.</p>`}</div>
    </div>
    <div class="card"><h3>Comparar cenários</h3>
      <p class="nota">Compare o ano mais recente de duas partidas salvas (ou da atual) para ver como estratégias diferentes mudaram o país.</p>
      <div class="acoes" style="align-items:center"><select id="cmpA" class="btn peq"><option value="__atual">Partida atual</option>${opSlots}</select> × <select id="cmpB" class="btn peq"><option value="__atual">Partida atual</option>${opSlots}</select>
        <button class="btn peq azul" id="btnComparar">Comparar</button></div><div id="cmpRes"></div></div>
    <div class="card tabela-rolagem"><h3>Histórico de decisões</h3>
      ${ST.decisoes.length ? `<table><thead><tr><th>Ano</th><th>Decisão</th><th>Instrumento</th><th>Resultado</th></tr></thead><tbody>${ST.decisoes.slice().reverse().map((d) => `<tr><td>${d.ano}</td><td>${esc(d.item)}${d.negociou ? " <span class='nota'>(negociada)</span>" : ""}</td><td>${d.tipo}</td><td>${d.acao}</td></tr>`).join("")}</tbody></table>` : `<p class="nota">Nenhuma decisão tomada ainda.</p>`}</div>`;
  $("#btnSalvar").addEventListener("click", () => {
    const n = $("#nomeSlot").value.trim(); if (!n) return toast("Dê um nome à partida.");
    const s = lerSlots(); s[n] = ST; if (gravarSlots(s)) { toast("Partida salva."); renderPartidas(); }
  });
  $("#btnExportar").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(ST, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `simulador-brasil-${ST.ano}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $("#arqImportar").addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const obj = JSON.parse(rd.result);
        if (!obj.historico || !obj.v || !obj.governo) throw new Error("formato");
        ST = obj; salvarAuto(); renderTudo(); toast("Partida importada.");
      } catch (err) { toast("Arquivo inválido: não é uma partida deste simulador."); }
    };
    rd.readAsText(f);
  });
  $("#btnNova").addEventListener("click", () => telaInicial(true));
  document.querySelectorAll("[data-carregar]").forEach((b) => b.addEventListener("click", () => { ST = lerSlots()[b.dataset.carregar]; salvarAuto(); renderTudo(); toast("Partida carregada."); }));
  document.querySelectorAll("[data-apagar]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm(`Apagar a partida salva "${b.dataset.apagar}"? Isso não pode ser desfeito.`)) return;
    const s = lerSlots(); delete s[b.dataset.apagar]; gravarSlots(s); renderPartidas();
  }));
  $("#btnComparar").addEventListener("click", () => {
    const pega = (n) => (n === "__atual" ? ST : lerSlots()[n]);
    const a = pega($("#cmpA").value), b = pega($("#cmpB").value);
    const ua = a.historico[a.historico.length - 1], ub = b.historico[b.historico.length - 1];
    const ks = ["pib", "cresc", "desemp", "infl", "dividaPIB", "pobreza", "gini", "educ", "expVida", "mortInf", "homicidios", "infra"];
    $("#cmpRes").innerHTML = `<div class="tabela-rolagem" style="margin-top:.6rem"><table><thead><tr><th>Indicador</th><th class="num">${esc(a.nomePartida)} (${ua.ano})</th><th class="num">${esc(b.nomePartida)} (${ub.ano})</th></tr></thead><tbody>
      ${ks.map((k) => `<tr><td>${INDICADORES[k].nome}</td><td class="num">${fmtValor(k, ua[k])}</td><td class="num">${fmtValor(k, ub[k])}</td></tr>`).join("")}
      <tr><td>Políticas em vigor</td><td class="num">${a.politicas.filter((p) => p.ativa).length}</td><td class="num">${b.politicas.filter((p) => p.ativa).length}</td></tr></tbody></table></div>`;
  });
}

/* ---------- Fontes ---------- */
function renderFontes() {
  $("#sec-fontes").innerHTML = `
    <div class="card"><h3>Como os dados são identificados</h3>
      <p><span class="tag real">Real</span> dado publicado por instituição oficial &nbsp; <span class="tag estimativa">Estimativa</span> aproximação calibrada a partir de fontes oficiais &nbsp; <span class="tag ficticio">Fictício</span> resultado calculado pela simulação</p>
      <p class="nota">Só o ponto de partida (${ANO_INICIAL}) usa dados reais ou estimativas. Tudo depois disso é projeção fictícia do jogo e não deve ser lido como previsão.</p></div>
    <div class="card tabela-rolagem"><h3>Valores iniciais (${ANO_INICIAL})</h3><table><thead><tr><th>Indicador</th><th class="num">Valor</th><th>Tipo</th><th>Fonte</th><th>Observação</th></tr></thead><tbody>
      ${Object.entries(DADOS_INICIAIS).map(([k, d]) => `<tr><td>${INDICADORES[k]?.nome || k}</td><td class="num">${fmtValor(k, ST.historico[0][k])}</td><td><span class="tag ${d.tipo}">${d.tipo === "real" ? "Real" : "Estimativa"}</span></td><td>${d.fonte}</td><td class="nota">${d.nota}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="card"><h3>Fontes oficiais de referência</h3><table><tbody>
      ${FONTES_OFICIAIS.map((f) => `<tr><td><b>${f.inst}</b></td><td>${f.dados}</td><td><a href="${f.url}" target="_blank" rel="noopener">${f.url.replace("https://", "")}</a></td></tr>`).join("")}
    </tbody></table><p class="nota">A integração automática com essas bases está prevista para a versão 3.0.</p></div>
    <div class="card"><h3>Roteiro de desenvolvimento</h3><table><tbody>
      ${[["2.0", "Passagem do tempo e evolução nacional", "atual"], ["2.1", "Estados e municípios"], ["2.2", "Congresso e legislação"], ["2.3", "Economia avançada"], ["2.4", "Eleições e partidos"], ["2.5", "Ministérios e administração"], ["3.0", "Integração com fontes oficiais"]]
        .map(([v, t, s]) => `<tr><td><b>${v}</b></td><td>${t}</td><td>${s ? '<span class="tag real">em uso</span>' : '<span class="nota">planejada</span>'}</td></tr>`).join("")}
    </tbody></table></div>`;
}

/* ---------- Navegação e renderização ---------- */
const RENDER = { painel: renderPainel, economia: renderEconomia, social: renderSocial, orcamento: renderOrcamento, politicas: renderPoliticas,
  congresso: renderCongresso, regioes: renderRegioes, acontecimentos: renderAcontecimentos, eleicoes: renderEleicoes, relatorios: renderRelatorios,
  partidas: renderPartidas, fontes: renderFontes };
function irPara(aba) {
  abaAtual = aba;
  document.querySelectorAll("nav.abas button").forEach((b) => b.classList.toggle("ativa", b.dataset.aba === aba));
  document.querySelectorAll(".secao").forEach((s) => s.classList.toggle("ativa", s.id === "sec-" + aba));
  RENDER[aba]();
  window.scrollTo({ top: 0 });
}
function renderTudo() { renderTopo(); RENDER[abaAtual](); }
document.querySelectorAll("nav.abas button").forEach((b) => b.addEventListener("click", () => irPara(b.dataset.aba)));
function ajustarNav() { $("nav.abas").style.top = $("header.topo").offsetHeight + "px"; }
window.addEventListener("resize", ajustarNav);

/* ---------- Passagem do tempo ---------- */
document.querySelectorAll("#barraTempo button").forEach((b) => b.addEventListener("click", () => {
  const anos = Number(b.dataset.anos);
  const antes = ultimo();
  const res = avancar(ST, anos);
  relB = null;
  salvarAuto();
  const depois = ultimo();
  const ks = ["cresc", "infl", "desemp", "dividaPIB", "pobreza", "educ", "expVida", "aprov"];
  const eleicoesHtml = res.eleicoes.map((e) => `<li>${e.ano}: ${esc(e.vencedor.nome)} (${e.vencedor.partido}) ${e.vencedor.partido === ST.jogador.partido ? "— seu partido venceu" : "— seu partido perdeu"}</li>`).join("");
  abrirModal(`<h2>${res.de} → ${res.ate}</h2>
    <p class="nota">${anos} ${anos > 1 ? "anos processados" : "ano processado"} individualmente · ${res.eventos} acontecimentos registrados.</p>
    ${eleicoesHtml ? `<h3>Eleições</h3><ul>${eleicoesHtml}</ul>` : ""}
    <table><thead><tr><th>Indicador</th><th class="num">${antes.ano}</th><th class="num">${depois.ano}</th><th class="num">Mudança</th></tr></thead><tbody>
    ${ks.map((k) => `<tr><td>${INDICADORES[k].nome}</td><td class="num">${fmtValor(k, antes[k])}</td><td class="num">${fmtValor(k, depois[k])}</td><td class="num">${variacao(k, depois[k], antes[k])}</td></tr>`).join("")}</tbody></table>
    <div class="acoes"><button class="btn prim" onclick="fecharModal()">Continuar governando</button><button class="btn" onclick="fecharModal();irPara('relatorios')">Ver relatório completo</button></div>`);
  renderTudo();
}));

/* ---------- Tela inicial ---------- */
function telaInicial(forcarNova = false) {
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE_AUTO) || "null"); } catch (e) { salvo = null; }
  const podeContinuar = salvo && salvo.versao === "2.0" && !forcarNova;
  abrirModal(`
    <h2>🇧🇷 Brasil — Simulador de Governo</h2>
    <p class="nota">Assuma o governo de um Brasil fictício a partir de ${ANO_JOGO}. Os indicadores iniciais partem de dados reais e estimativas oficiais;
    tudo o que acontece depois é simulação. Partidos e políticos são inventados.</p>
    ${podeContinuar ? `<div class="aviso info">Há uma partida em andamento: ${esc(salvo.nomePartida)}, ano ${salvo.ano}.</div>
      <div class="acoes" style="margin-bottom:1rem"><button class="btn prim" id="btnContinuar">Continuar partida</button></div><h3>Ou comece uma nova</h3>` : ""}
    <div class="campo"><label for="inNome">Nome do(a) presidente</label><input id="inNome" value="${esc(nomeAleatorio({ rng: Date.now() >>> 0 }))}"></div>
    <div class="campo"><label for="inPartido">Seu partido</label><select id="inPartido">${PARTIDOS.map((p) => `<option value="${p.sigla}">${p.sigla} — ${p.nome}</option>`).join("")}</select></div>
    <div class="campo"><label for="inPartida">Nome da partida</label><input id="inPartida" value="Brasil ${ANO_JOGO}"></div>
    <div class="campo"><label for="inSemente">Semente (opcional — a mesma semente repete a mesma sorte)</label><input id="inSemente" inputmode="numeric" placeholder="aleatória"></div>
    <div class="acoes"><button class="btn azul" id="btnComecar">Tomar posse</button>${ST ? `<button class="btn" onclick="fecharModal()">Cancelar</button>` : ""}</div>`);
  if (podeContinuar) $("#btnContinuar").addEventListener("click", () => { ST = salvo; fecharModal(); renderTudo(); ajustarNav(); });
  $("#btnComecar").addEventListener("click", () => {
    ST = novaPartida({ nomePresidente: $("#inNome").value.trim() || "Presidente", siglaPartido: $("#inPartido").value, semente: $("#inSemente").value.trim(), nomePartida: $("#inPartida").value.trim() });
    salvarAuto(); fecharModal(); irPara("painel"); renderTudo(); ajustarNav();
  });
}

telaInicial();
ajustarNav();
