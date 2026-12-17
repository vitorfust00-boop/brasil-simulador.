/* =========================================================
   engine.js — motor da simulação (sem interface)
   Cada ano é processado individualmente: economia, contas públicas,
   políticas, acontecimentos, aprovação, eleições e Congresso.
   ========================================================= */

/* ---------- Números aleatórios com semente (partidas reproduzíveis) ---------- */
function rngNext(st) {
  let t = (st.rng = (st.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rnd(st, a = 0, b = 1) { return a + (b - a) * rngNext(st); }
function gauss(st, sd = 1) {
  const u = Math.max(1e-9, rngNext(st)), v = rngNext(st);
  return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function chance(st, p) { return rngNext(st) < p; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const partido = (sigla) => PARTIDOS.find((p) => p.sigla === sigla);
function nomeAleatorio(st) {
  return NOMES[Math.floor(rnd(st, 0, NOMES.length))] + " " + SOBRENOMES[Math.floor(rnd(st, 0, SOBRENOMES.length))];
}

/* ---------- Nova partida ---------- */
function novaPartida({ nomePresidente, siglaPartido, semente, nomePartida }) {
  const seed = semente ? Number(semente) >>> 0 : (Date.now() >>> 0);
  const d = (k) => DADOS_INICIAIS[k].v;
  const pib = d("pib");
  const st = {
    versao: "2.0",
    nomePartida: nomePartida || "Partida " + new Date().toLocaleDateString("pt-BR"),
    criadaEm: new Date().toISOString(),
    seed, rng: seed,
    ano: ANO_INICIAL,
    jogador: { partido: siglaPartido, nome: nomePresidente },
    governo: { partido: siglaPartido, presidente: nomePresidente, doJogador: true, inicioMandato: ANO_JOGO, mandatosSeguidos: 1, vice: null },
    // variáveis de estado
    v: {
      pib, cresc: d("cresc"), infl: d("infl"), desemp: d("desemp"), salMin: d("salMin"),
      divida: d("divida"), selic: d("selic"),
      pobreza: d("pobreza"), gini: d("gini"), educ: d("educ"), alfab: d("alfab"),
      mortInf: d("mortInf"), expVida: d("expVida"), insegAlim: d("insegAlim"),
      acessoSaude: d("acessoSaude"), saneamento: d("saneamento"), homicidios: d("homicidios"),
      infra: d("infra"), populacao: d("populacao"), aprov: d("aprov"),
      hiato: 0.3,            // hiato do produto (economia aquecida)
      cargaFed: 18.6,        // receita federal, % PIB
      obrig: 17.9,           // despesas obrigatórias, % PIB
      expShare: 16.0, impShare: 14.5,
      capital: 60,           // capital político (0–100)
      regional: 0,           // convergência regional acumulada
    },
    mods: { pot: 0, gastoBase: 0, premio: 0, nairu: 0, expPP: 0, impPP: 0 },
    orcamento: Object.fromEntries(Object.entries(ORCAMENTO_BASE).map(([k, o]) => [k, o.v])),
    orcamentoProposto: null,
    regraSalario: "inpc_pib",
    politicas: [],           // {id, anoAprov, ativa, autor, anoRevog}
    agendaAno: 0,            // propostas enviadas no ano corrente
    congresso: null,
    historico: [],           // um registro por ano
    eventos: [],             // {ano, titulo, texto, tipo}
    decisoes: [],            // histórico de decisões do jogador
    eleicoes: [],
    mandatos: [],
    crises: { baixaAprovAnos: 0, colapso: false },
  };
  st.congresso = montarCongresso(st, siglaPartido, 52);
  registrarAno(st, true);
  st.ano = ANO_JOGO;
  st.mandatos.push({ inicio: ANO_JOGO, fim: ANO_JOGO + 3, partido: siglaPartido, presidente: nomePresidente, doJogador: true, politicas: [] });
  logEvento(st, ANO_JOGO, "Posse do novo governo", `${nomePresidente} (${siglaPartido}) toma posse para o mandato ${ANO_JOGO}–${ANO_JOGO + 3}.`, "politica");
  return st;
}

/* ---------- Congresso Nacional ---------- */
function montarCongresso(st, siglaVencedor, votoVencedor) {
  const venc = partido(siglaVencedor);
  // peso de cada partido: base + proximidade ideológica com o voto do vencedor
  const pesos = PARTIDOS.map((p) => {
    let w = { FTN: 14, APB: 12, PVF: 6, CFB: 30, PLR: 17, MCN: 21 }[p.sigla];
    const prox = 1 - Math.abs(p.ideol - venc.ideol) / 1.5;
    w *= 1 + (votoVencedor - 50) / 100 * prox * 1.2;
    if (p.sigla === siglaVencedor) w *= 1.25;
    return Math.max(2, w * (1 + gauss(st, 0.08)));
  });
  const soma = pesos.reduce((a, b) => a + b, 0);
  const distribuir = (total) => {
    const cadeiras = pesos.map((w) => Math.floor((w / soma) * total));
    let resto = total - cadeiras.reduce((a, b) => a + b, 0);
    for (let i = 0; resto > 0; i = (i + 1) % cadeiras.length, resto--) cadeiras[i]++;
    return cadeiras;
  };
  const cam = distribuir(513), sen = distribuir(81);
  const bancadas = PARTIDOS.map((p, i) => ({ sigla: p.sigla, camara: cam[i], senado: sen[i], base: false }));
  formarCoalizao(st, bancadas, siglaVencedor);
  return { bancadas };
}

function formarCoalizao(st, bancadas, siglaGov) {
  const gov = partido(siglaGov);
  const aprov = st.v ? st.v.aprov : 50;
  bancadas.forEach((b) => {
    const p = partido(b.sigla);
    const dist = Math.abs(p.ideol - gov.ideol);
    if (b.sigla === siglaGov) b.base = true;
    else if (b.sigla === "CFB") b.base = aprov > 32;          // o centro adere a governos viáveis
    else b.base = dist < 0.45;
  });
}

function apoioCongresso(st) {
  const c = st.congresso.bancadas;
  const base = c.filter((b) => b.base).reduce((a, b) => a + b.camara, 0);
  return base / 513;
}

/* Votação de uma proposta. Retorna {aprovada, simCam, simSen, exigCam, exigSen} */
function votar(st, pol, negociacao = 0) {
  const exig = {
    PL: [257, 41], MP: [257, 41], PLP: [257, 41], PEC: [308, 49], PLOA: [257, 41],
  }[pol.tipo];
  const gov = partido(st.governo.partido);
  const aprovEf = (st.v.aprov - 45) * 0.006;
  const conta = (casa) => {
    let sim = 0;
    st.congresso.bancadas.forEach((b) => {
      const p = partido(b.sigla);
      const afin = 1 - Math.abs(p.ideol - (pol.ideol ?? gov.ideol)) / 1.7;
      let prob = (b.base ? 0.62 : 0.12) + 0.32 * afin + aprovEf + negociacao * (b.base ? 0.04 : 0.08);
      if (b.sigla === "CFB") prob += negociacao * 0.05;
      prob = clamp(prob + gauss(st, 0.05), 0.02, 0.98);
      sim += Math.round(b[casa] * prob);
    });
    return sim;
  };
  const simCam = conta("camara"), simSen = conta("senado");
  return { aprovada: simCam >= exig[0] && simSen >= exig[1], simCam, simSen, exigCam: exig[0], exigSen: exig[1] };
}

/* ---------- Políticas ---------- */
function politicaAtiva(st, id) { return st.politicas.some((p) => p.id === id && p.ativa); }
function custoPoliticas(st) {
  let c = 0;
  st.politicas.filter((p) => p.ativa).forEach((p) => {
    const def = POLITICAS.find((x) => x.id === p.id);
    const t = st.ano - p.anoAprov;
    c += def.custo * clamp((t + 1) / def.impl, 0, 1);
  });
  return c;
}

/* Avalia a viabilidade antes da votação */
function viabilidade(st, pol) {
  if (pol.tipo === "Decreto") return { prob: 1, texto: "Ato do Executivo: não depende do Congresso." };
  let ok = 0;
  const salvo = st.rng;
  for (let i = 0; i < 60; i++) if (votar(st, pol, 0).aprovada) ok++;
  st.rng = salvo; // simulação não consome a sorte da partida
  const prob = ok / 60;
  const texto = prob > 0.75 ? "Alta chance de aprovação" : prob > 0.45 ? "Votação disputada" : prob > 0.15 ? "Difícil: exige negociação" : "Muito improvável nas condições atuais";
  return { prob, texto };
}

const LIMITE_AGENDA = 4;

/* Jogador propõe uma política. negociar: gasta capital político e emendas. */
function proporPolitica(st, id, negociar = false) {
  const pol = POLITICAS.find((p) => p.id === id);
  if (!st.governo.doJogador) return { erro: "Seu partido não está no governo." };
  if (politicaAtiva(st, id)) return { erro: "Esta política já está em vigor." };
  if (st.agendaAno >= LIMITE_AGENDA) return { erro: `Limite de ${LIMITE_AGENDA} propostas por ano atingido. Avance o tempo.` };
  let neg = 0;
  if (negociar) {
    if (st.v.capital < 15) return { erro: "Capital político insuficiente para negociar (mínimo 15)." };
    st.v.capital -= 15; neg = 1;
    st.v.divida += st.v.pib * 0.0002; // emendas parlamentares
  }
  st.agendaAno++;
  let res = { aprovada: true };
  if (pol.tipo !== "Decreto") res = votar(st, pol, neg);
  st.decisoes.push({ ano: st.ano, acao: res.aprovada ? "Aprovada" : "Rejeitada", item: pol.nome, tipo: pol.tipo, negociou: negociar });
  if (res.aprovada) {
    st.politicas.push({ id, anoAprov: st.ano, ativa: true, autor: st.governo.partido });
    if (pol.aprovUnica) st.v.aprov = clamp(st.v.aprov + pol.aprovUnica, 3, 95);
    st.mandatos[st.mandatos.length - 1].politicas.push(pol.nome);
    logEvento(st, st.ano, pol.tipo === "Decreto" ? "Decreto assinado" : "Congresso aprova proposta", `${pol.nome} (${pol.tipo})` + (res.simCam ? ` — Câmara ${res.simCam}/513, Senado ${res.simSen}/81.` : "."), "politica");
  } else {
    st.v.capital = Math.max(0, st.v.capital - 5);
    st.v.aprov = clamp(st.v.aprov - 0.5, 3, 95);
    logEvento(st, st.ano, "Congresso rejeita proposta", `${pol.nome} (${pol.tipo}) — Câmara ${res.simCam}/${res.exigCam} necessários, Senado ${res.simSen}/${res.exigSen}.`, "politica");
  }
  return res;
}

function revogarPolitica(st, id, porIA = false) {
  const p = st.politicas.find((x) => x.id === id && x.ativa);
  if (!p) return;
  p.ativa = false; p.anoRevog = st.ano;
  const def = POLITICAS.find((x) => x.id === id);
  if (!porIA) st.decisoes.push({ ano: st.ano, acao: "Revogada", item: def.nome, tipo: def.tipo });
  logEvento(st, st.ano, "Política encerrada", `${def.nome} foi revogada${porIA ? " pelo novo governo" : ""}.`, "politica");
}

/* Orçamento: o jogador envia a proposta (PLOA); vale a partir do ano seguinte */
function enviarOrcamento(st, novo) {
  if (!st.governo.doJogador) return { erro: "Seu partido não está no governo." };
  if (st.orcamentoProposto) return { erro: "A proposta deste ano já foi votada." };
  const delta = Object.keys(novo).reduce((a, k) => a + (novo[k] - st.orcamento[k]), 0);
  const res = votar(st, { tipo: "PLOA", ideol: partido(st.governo.partido).ideol + (delta > 0 ? -0.15 : 0.15) }, 0);
  st.orcamentoProposto = { ...novo, aprovada: res.aprovada };
  st.decisoes.push({ ano: st.ano, acao: res.aprovada ? "Orçamento aprovado" : "Orçamento rejeitado", item: `Variação discricionária ${delta >= 0 ? "+" : ""}${delta.toFixed(2)} p.p. do PIB`, tipo: "PLOA" });
  if (res.aprovada) logEvento(st, st.ano, "Lei Orçamentária aprovada", "As novas dotações valem a partir do próximo ano.", "politica");
  else logEvento(st, st.ano, "Lei Orçamentária rejeitada", "O orçamento atual será mantido.", "politica");
  return res;
}

function mudarRegraSalario(st, regra) {
  if (!st.governo.doJogador) return { erro: "Seu partido não está no governo." };
  if (st.agendaAno >= LIMITE_AGENDA) return { erro: "Limite de propostas do ano atingido." };
  st.agendaAno++;
  const res = votar(st, { tipo: "PL", ideol: regra === "forte" ? -0.6 : regra === "inpc" ? 0.6 : 0 }, 0);
  if (res.aprovada) {
    st.regraSalario = regra;
    if (regra === "inpc") st.v.aprov = clamp(st.v.aprov - 3, 3, 95);
    if (regra === "forte") st.v.aprov = clamp(st.v.aprov + 2, 3, 95);
  }
  st.decisoes.push({ ano: st.ano, acao: res.aprovada ? "Aprovada" : "Rejeitada", item: "Regra do salário mínimo: " + REGRAS_SALARIO[regra].nome, tipo: "PL" });
  logEvento(st, st.ano, res.aprovada ? "Nova regra do salário mínimo" : "Congresso rejeita mudança no salário mínimo", REGRAS_SALARIO[regra].nome, "politica");
  return res;
}

/* ---------- Acontecimentos ---------- */
const EVENTOS = [
  { id: "crise_global", titulo: "Crise econômica internacional", tipo: "economia",
    p: (s) => 0.045, ef: (s) => { s.choque.cresc -= 2.5; s.choque.infl += 0.5; s.choque.aprov -= 3; s.v.expShare -= 0.6; },
    texto: "Uma recessão nos principais parceiros comerciais derruba a demanda por produtos brasileiros." },
  { id: "crise_fiscal", titulo: "Crise de confiança na dívida pública", tipo: "economia",
    p: (s) => clamp((dividaPIB(s) - 88) / 90, 0, 0.35), ef: (s) => { s.choque.selic += 3.5; s.choque.cresc -= 2.2; s.choque.infl += 2.5; s.choque.aprov -= 7; },
    texto: "Investidores exigem juros muito maiores para financiar o governo. O real se desvaloriza e a inflação sobe." },
  { id: "boom", titulo: "Alta nos preços das commodities", tipo: "economia",
    p: (s) => 0.07, ef: (s) => { s.choque.cresc += 1.0; s.v.expShare += 0.8; s.choque.aprov += 1; },
    texto: "Soja, minério e petróleo valorizam no mercado internacional." },
  { id: "seca", titulo: "Seca prolongada", tipo: "desastre",
    p: (s) => 0.09 + (s.ano - 2027) * 0.0012, ef: (s) => { s.choque.cresc -= 0.6; s.choque.infl += 0.9; s.v.insegAlim += 0.8; s.choque.aprov -= 1; },
    texto: "A estiagem atinge o Nordeste e o Centro-Oeste, encarecendo alimentos e energia." },
  { id: "enchentes", titulo: "Enchentes de grandes proporções", tipo: "desastre",
    p: (s) => 0.08 + (s.ano - 2027) * 0.0015, ef: (s) => { s.choque.cresc -= 0.4; s.v.infra -= 2.5; s.gastoExtra += 0.2; s.choque.aprov -= 1; },
    texto: "Chuvas extremas destroem cidades e estradas. A União libera recursos emergenciais." },
  { id: "epidemia", titulo: "Epidemia", tipo: "saude",
    p: (s) => 0.025 + (s.v.acessoSaude < 70 ? 0.01 : 0) + (s.v.saneamento < 50 ? 0.01 : 0), ef: (s) => { s.choque.cresc -= 1.6; s.v.expVida -= 0.6; s.gastoExtra += 0.6; s.choque.aprov -= 3; },
    texto: "Um surto se espalha pelo país e pressiona o SUS." },
  { id: "energia", titulo: "Crise energética", tipo: "infra",
    p: (s) => (politicaAtiva(s, "inf_energia") ? 0.02 : 0.05) + (s.v.infra < 40 ? 0.06 : 0), ef: (s) => { s.choque.cresc -= 1.0; s.choque.infl += 1.0; s.choque.aprov -= 4; },
    texto: "Reservatórios baixos e transmissão insuficiente levam a risco de racionamento." },
  { id: "ambiental", titulo: "Crise ambiental na Amazônia", tipo: "ambiente",
    p: (s) => (politicaAtiva(s, "amb_desmat") ? 0.02 : 0.09), ef: (s) => { s.v.expShare -= 0.4; s.choque.aprov -= 1; s.v.capital -= 5; },
    texto: "Queimadas recordes provocam sanções comerciais e desgaste internacional." },
  { id: "greve_geral", titulo: "Greve geral", tipo: "social",
    p: (s) => 0.025 + (s.v.infl > 7 ? 0.08 : 0) + (s.v.desemp > 11 ? 0.05 : 0), ef: (s) => { s.choque.cresc -= 0.5; s.choque.aprov -= 4; s.v.capital -= 8; },
    texto: "Sindicatos paralisam setores inteiros contra a perda de renda." },
  { id: "greve_transp", titulo: "Greve dos caminhoneiros", tipo: "social",
    p: (s) => 0.04, ef: (s) => { s.choque.cresc -= 0.4; s.choque.infl += 0.5; s.choque.aprov -= 2; },
    texto: "Bloqueios em rodovias causam desabastecimento por vários dias." },
  { id: "diplomacia", titulo: "Crise diplomática", tipo: "diplomacia",
    p: (s) => (politicaAtiva(s, "com_acordos") ? 0.03 : 0.05), ef: (s) => { s.v.expShare -= 0.5; s.v.capital -= 4; },
    texto: "Um grande parceiro impõe tarifas contra produtos brasileiros." },
  { id: "ciencia", titulo: "Avanço científico nacional", tipo: "ciencia",
    p: (s) => 0.03 + (politicaAtiva(s, "cie_ct") ? 0.05 : 0) + Math.max(0, s.v.educ - 6) * 0.02, ef: (s) => { s.mods.pot += 0.12; s.choque.aprov += 1; },
    texto: "Pesquisadores brasileiros desenvolvem uma tecnologia com grande potencial econômico." },
  { id: "petroleo", titulo: "Descoberta de grande reserva mineral", tipo: "economia",
    p: (s) => 0.025, ef: (s) => { s.v.expShare += 0.6; s.mods.pot += 0.05; },
    texto: "Uma nova jazida amplia as exportações nos próximos anos." },
  { id: "escandalo", titulo: "Escândalo de corrupção", tipo: "politica",
    p: (s) => 0.06, ef: (s) => { s.choque.aprov -= 7; s.v.capital -= 12; },
    texto: "Investigações atingem integrantes do governo e da base aliada." },
  { id: "inst", titulo: "Crise institucional", tipo: "politica",
    p: (s) => 0.015 + (s.v.aprov < 25 ? 0.07 : 0) + (apoioCongresso(s) < 0.35 ? 0.04 : 0), ef: (s) => { s.choque.aprov -= 4; s.v.capital -= 20; s.choque.cresc -= 0.4; },
    texto: "Conflito aberto entre Executivo, Congresso e Judiciário paralisa a agenda." },
  { id: "violencia", titulo: "Onda de violência", tipo: "social",
    p: (s) => 0.03 + (s.v.homicidios > 25 ? 0.05 : 0), ef: (s) => { s.v.homicidios += 1.5; s.choque.aprov -= 3; },
    texto: "Ataques coordenados do crime organizado em grandes cidades." },
];

function dividaPIB(st) { return (st.v.divida / st.v.pib) * 100; }

/* ---------- Mudanças demográficas (projeção estilizada) ---------- */
function crescPop(ano) {
  // crescimento desacelera, população atinge o pico por volta de 2042 e depois cai
  return 0.35 - (ano - 2027) * 0.023;
}

/* ---------- Simulação de um ano ---------- */
function simularAno(st) {
  const v = st.v, m = st.mods, ano = st.ano;
  const prev = { ...v };
  st.choque = { cresc: 0, infl: 0, aprov: 0, selic: 0 };
  st.gastoExtra = 0;
  const notas = [];

  // 1) Orçamento aprovado no ano anterior entra em vigor
  if (st.orcamentoProposto) {
    if (st.orcamentoProposto.aprovada) Object.keys(ORCAMENTO_BASE).forEach((k) => (st.orcamento[k] = st.orcamentoProposto[k]));
    st.orcamentoProposto = null;
  }

  // 2) Governo não controlado pelo jogador age
  if (!st.governo.doJogador) agirIA(st);

  // 3) Efeitos das políticas em vigor (cada uma com prazos próprios)
  st.politicas.forEach((p) => {
    if (!p.ativa) return;
    const def = POLITICAS.find((x) => x.id === p.id);
    const t = ano - p.anoAprov;
    if (def.duracao && t >= def.duracao) { p.ativa = false; p.anoRevog = ano; return; }
    def.efeitos.forEach((e) => {
      if (t < e.de || t > e.ate) return;
      aplicarEfeito(st, e.v, e.d);
    });
  });

  // 4) Orçamento discricionário: efeitos com retornos decrescentes
  const o = st.orcamento, b = ORCAMENTO_BASE;
  v.infra += 0.08 * (28 + 33 * o.investimento - v.infra);   // equilíbrio depende do investimento
  v.acessoSaude += (o.saude - b.saude.v) * 2.2 * (100 - v.acessoSaude) / 30;
  v.educ += (o.educacao - b.educacao.v) * 0.12;
  v.homicidios -= (o.seguranca - b.seguranca.v) * 3;
  m.pot += (o.ciencia - b.ciencia.v) * 0.04;
  v.pobreza -= (o.assistencia - b.assistencia.v) * 1.4;
  v.insegAlim -= (o.assistencia - b.assistencia.v) * 0.8;

  // 5) Acontecimentos do ano (dependem das condições do país)
  const ocorridos = [];
  EVENTOS.forEach((ev) => {
    if (ocorridos.length >= 3) return;
    if (chance(st, ev.p(st))) { ev.ef(st); ocorridos.push(ev); logEvento(st, ano, ev.titulo, ev.texto, ev.tipo); }
  });
  if (ano === 2042) logEvento(st, ano, "População atinge o pico", "Pela projeção do jogo, a população brasileira começa a diminuir. O envelhecimento pressiona a Previdência.", "demografia");
  if (ano === 2035) logEvento(st, ano, "Fim do bônus demográfico", "A proporção de pessoas em idade ativa começa a cair.", "demografia");

  // 6) Economia
  m.pot *= 0.97;                                    // ganhos de produtividade se dissipam sem renovação
  const dPIB = dividaPIB(st);
  const envelhec = ano > 2035 ? 0.25 : 0.1;
  const potencial = 1.7 + 0.18 * (v.educ - 5.4) + 0.025 * (v.infra - 48) + m.pot
                    - 0.012 * Math.max(0, dPIB - 80) - Math.min(0.6, envelhec * (ano - 2027) / 20);
  const rNeutro = 4.6 + 0.025 * Math.max(0, dPIB - 70) + m.premio;
  const gastosPct = v.obrig + m.gastoBase + somaOrc(st) + custoPoliticas(st) + st.gastoExtra;
  const resultadoAnt = st.historico.length ? st.historico[st.historico.length - 1].resultado : -0.8;
  const resultadoPlan = v.cargaFed - gastosPct;
  const impulso = clamp(resultadoAnt - resultadoPlan, -2, 2);   // + = expansão fiscal
  const juroReal = v.selic - prev.infl;
  const ciclo = -0.22 * (juroReal - rNeutro) + 0.45 * impulso - 0.35 * v.hiato;
  v.cresc = potencial + ciclo + st.choque.cresc + gauss(st, 0.55);
  v.hiato = clamp(0.55 * v.hiato + (v.cresc - potencial), -8, 6);

  const meta = 3;
  v.infl = 0.55 * prev.infl + 0.45 * meta + 0.38 * v.hiato + 0.25 * impulso
           + 0.02 * Math.max(0, dPIB - 110) + st.choque.infl + gauss(st, 0.45);
  v.infl = clamp(v.infl, -1.5, 300);

  // Banco Central autônomo: Selic segue regra de metas (o presidente não decide os juros)
  const alvo = rNeutro + v.infl + 0.9 * (v.infl - meta) + 0.4 * v.hiato;
  v.selic = clamp(0.5 * prev.selic + 0.5 * alvo + st.choque.selic, 2, 45);

  const nairu = clamp(7.0 - 0.35 * (v.educ - 5.4) + m.nairu, 3.5, 14);
  v.desemp = clamp(prev.desemp + 0.3 * (nairu - prev.desemp) - 0.38 * (v.cresc - potencial) + gauss(st, 0.2), 2.5, 30);

  const popAnt = v.populacao;
  v.populacao *= 1 + crescPop(ano) / 100;
  v.pib = prev.pib * (1 + v.cresc / 100) * (1 + v.infl / 100);

  // salário mínimo
  const crescRef = st.historico.length >= 2 ? st.historico[st.historico.length - 2].cresc : 2.3;
  let ganhoReal = 0;
  if (st.regraSalario === "inpc_pib") ganhoReal = clamp(crescRef, 0, 2.5);
  if (st.regraSalario === "forte") ganhoReal = 4;
  v.salMin = Math.round(prev.salMin * (1 + prev.infl / 100) * (1 + ganhoReal / 100));
  v.obrig += ganhoReal * 0.035 + (ano > 2035 ? 0.07 : 0.02) - 0.02;  // Previdência e benefícios vinculados
  v.pobreza -= ganhoReal * 0.08;
  m.nairu += ganhoReal > 3 ? 0.05 : 0;

  // comércio exterior
  v.expShare = clamp(v.expShare + gauss(st, 0.3) + (16 - v.expShare) * 0.08, 8, 35);
  v.impShare = clamp(v.impShare + (14.5 + m.impPP - v.impShare) * 0.1 + 0.08 * v.hiato + gauss(st, 0.25), 8, 35);
  const exportacoes = (v.expShare + m.expPP) * v.pib / 100;
  const importacoes = v.impShare * v.pib / 100;

  // 7) Contas públicas
  const arrecPct = v.cargaFed + 0.15 * v.hiato;
  const arrec = arrecPct * v.pib / 100;
  const gastos = gastosPct * v.pib / 100;
  const resultado = arrecPct - gastosPct;
  const juros = prev.divida * (v.selic * 0.72) / 100;
  v.divida = Math.max(0, prev.divida + juros - resultado / 100 * v.pib);
  if (st.dividaOneShot) { v.divida += st.dividaOneShot * v.pib / 100; st.dividaOneShot = 0; }
  if (dividaPIB(st) > 140) {
    // colapso fiscal: reestruturação forçada da dívida com recessão e inflação
    v.divida *= 0.72;
    v.cresc -= 5; v.hiato -= 4; v.infl += 18; v.desemp += 3;
    v.pobreza += 5; v.aprov = clamp(v.aprov - 20, 3, 92); v.capital = 0;
    m.premio += 1.5;
    st.crises.colapsos = (st.crises.colapsos || 0) + 1;
    logEvento(st, ano, "Colapso fiscal e reestruturação da dívida", "A dívida passou de 140% do PIB e o governo perdeu acesso a financiamento. A dívida foi reestruturada à força, com recessão, inflação alta e perda de credibilidade por muitos anos.", "economia");
  }
  m.premio *= 0.93;
  // 8) Indicadores sociais (tendências + economia)
  const dDesemp = v.desemp - prev.desemp;
  let dPob = -0.22 * (v.cresc - 1.5) + 0.3 * dDesemp + 0.05 * Math.max(0, v.infl - 4.5) - 0.12;
  if (dPob > 0) dPob *= clamp((60 - v.pobreza) / 40, 0.1, 1.2);   // pressões de alta perdem força em níveis extremos
  v.pobreza += dPob;
  v.pobreza = clamp(v.pobreza, 2, 70);
  v.gini = clamp(v.gini - 0.0015 + 0.002 * dDesemp + 0.0004 * Math.max(0, v.infl - 6), 0.28, 0.7);
  v.educ = clamp(v.educ + 0.02 * (9.5 - v.educ) / 4, 2, 9.5);
  v.alfab = clamp(v.alfab + (99.5 - v.alfab) * 0.04, 50, 99.8);
  v.insegAlim = clamp(v.insegAlim + 0.35 * (v.pobreza - prev.pobreza) + 0.08 * Math.max(0, v.infl - 5) - 0.1, 1, 60);
  v.mortInf = clamp(v.mortInf * 0.985 - 0.02 * (v.saneamento - prev.saneamento) - 0.02 * (v.acessoSaude - prev.acessoSaude) + 0.05 * (v.pobreza - prev.pobreza), 2.5, 60);
  v.expVida = clamp(v.expVida + 0.13 * (88 - v.expVida) / 11 + 0.02 * (v.acessoSaude - prev.acessoSaude) - 0.05 * Math.max(0, v.homicidios - 20) / 5, 60, 90);
  v.acessoSaude = clamp(v.acessoSaude - 0.15, 30, 99);
  v.saneamento = clamp(v.saneamento + 0.4 * (100 - v.saneamento) / 44, 10, 100);
  v.homicidios = clamp(v.homicidios - 0.15 + 0.4 * dDesemp + 0.08 * (v.pobreza - prev.pobreza) + gauss(st, 0.3), 2, 80);
  v.infra = clamp(v.infra, 5, 100);
  v.regional = clamp(v.regional, 0, 0.6);

  // 9) Aprovação popular
  const tempoNoCargo = ano - st.governo.inicioMandato;
  const alvoAprov = 48 - 2.6 * (v.desemp - 6) - 1.9 * Math.max(0, v.infl - 4) + 1.6 * (v.cresc - 2)
                    - 1.2 * (v.pobreza - prev.pobreza) - 0.4 * tempoNoCargo - 0.3 * Math.max(0, v.homicidios - 20);
  v.aprov = clamp(0.6 * v.aprov + 0.4 * alvoAprov + st.choque.aprov + gauss(st, 2), 3, 92);
  v.capital = clamp(v.capital + 14 + (v.aprov - 45) * 0.25, 0, 100);

  // crise política grave: impeachment
  if (v.aprov < 15 && apoioCongresso(st) < 0.4) st.crises.baixaAprovAnos++; else st.crises.baixaAprovAnos = 0;
  if (st.crises.baixaAprovAnos >= 2 && !st.governo.impedido) impeachment(st);

  // 10) Eleições (outubro dos anos de eleição presidencial)
  let eleicao = null;
  if ((ano - 2026) % 4 === 0) eleicao = realizarEleicao(st);

  formarCoalizao(st, st.congresso.bancadas, st.governo.partido);
  registrarAno(st, false, { exportacoes, importacoes, arrec, gastos, resultado, ocorridos: ocorridos.map((e) => e.titulo), eleicao });
  st.agendaAno = 0;
  st.ano++;
}

function somaOrc(st) { return Object.values(st.orcamento).reduce((a, b) => a + b, 0); }

function aplicarEfeito(st, chave, d) {
  if (chave in st.mods) st.mods[chave] += d;
  else if (chave === "gastoBase") st.mods.gastoBase += d;
  else if (chave === "cargaFed") st.v.cargaFed += d;
  else if (chave === "dividaPct") st.dividaOneShot = (st.dividaOneShot || 0) + d;
  else if (chave in st.v) st.v[chave] += d;
}

/* ---------- Impeachment ---------- */
function impeachment(st) {
  const antigo = st.governo;
  const vice = "CFB";
  st.governo = { partido: vice, presidente: nomeAleatorio(st), doJogador: vice === st.jogador.partido, inicioMandato: st.ano, mandatosSeguidos: 1, impedido: true };
  st.mandatos[st.mandatos.length - 1].fim = st.ano;
  st.mandatos.push({ inicio: st.ano, fim: proximaEleicao(st.ano), partido: vice, presidente: st.governo.presidente, doJogador: st.governo.doJogador, politicas: [] });
  st.v.aprov = 35; st.v.capital = 40;
  logEvento(st, st.ano, "Impeachment", `${antigo.presidente} (${antigo.partido}) é afastado pelo Congresso. ${st.governo.presidente} (${vice}) assume até a próxima eleição.`, "politica");
}
function proximaEleicao(ano) { const r = (((ano - 2026) % 4) + 4) % 4; return r === 0 ? ano : ano + 4 - r; }

/* ---------- Sistema eleitoral ---------- */
function realizarEleicao(st) {
  const ano = st.ano;
  const gov = st.governo;
  const aprov = st.v.aprov;
  // candidaturas: governo (situação), principal oposição e terceira via
  const govP = partido(gov.partido);
  const oposicoes = PARTIDOS.filter((p) => p.sigla !== gov.partido).sort((a, b) => Math.abs(b.ideol - govP.ideol) - Math.abs(a.ideol - govP.ideol));
  let desafiante = oposicoes[0];
  // o partido do jogador é sempre candidato
  if (!gov.doJogador && desafiante.sigla !== st.jogador.partido) desafiante = partido(st.jogador.partido);
  const terceira = PARTIDOS.find((p) => p.sigla !== gov.partido && p.sigla !== desafiante.sigla && p.sigla === "CFB") ||
                   PARTIDOS.find((p) => p.sigla !== gov.partido && p.sigla !== desafiante.sigla);
  const reeleicao = gov.mandatosSeguidos === 1 && !gov.impedido;
  const candGov = reeleicao ? gov.presidente : nomeAleatorio(st);
  const cands = [
    { partido: gov.partido, nome: candGov, situacao: true },
    { partido: desafiante.sigla, nome: desafiante.sigla === st.jogador.partido && !gov.doJogador ? st.jogador.nome : nomeAleatorio(st) },
    { partido: terceira.sigla, nome: nomeAleatorio(st) },
  ];
  if (gov.doJogador && reeleicao) cands[0].nome = st.jogador.nome;
  // intenção de voto no 1º turno
  const baseGov = 33 + (aprov - 45) * 0.75 + (reeleicao ? 3 : 0) + gauss(st, 5);
  const baseTer = 14 + gauss(st, 4);
  const restoGov = clamp(baseGov, 8, 70), restoTer = clamp(baseTer, 4, 30);
  const v1 = [restoGov, Math.max(8, 100 - restoGov - restoTer - 8), restoTer];
  const outros = 100 - v1.reduce((a, b) => a + b, 0);
  cands.forEach((c, i) => (c.v1 = v1[i]));
  const val = v1.reduce((a, b) => a + b, 0);
  cands.forEach((c) => (c.v1 = (c.v1 / val) * 100));
  cands.sort((a, b) => b.v1 - a.v1);
  let vencedor, v2 = null;
  if (cands[0].v1 > 50) vencedor = cands[0];
  else {
    const [a, b] = cands;
    const sitA = a.situacao ? 1 : b.situacao ? -1 : 0;
    let sa = 50 + (a.v1 - b.v1) * 0.45 + sitA * (aprov - 46) * 0.35 + gauss(st, 3);
    sa = clamp(sa, 20, 80);
    v2 = [{ ...a, v2: sa }, { ...b, v2: 100 - sa }];
    vencedor = sa >= 50 ? a : b;
  }
  const eleicao = { ano, candidatos: cands, segundoTurno: v2, vencedor: { partido: vencedor.partido, nome: vencedor.nome }, aprovGoverno: aprov, outros: Math.max(0, outros) };
  st.eleicoes.push(eleicao);

  const venceuJogador = vencedor.partido === st.jogador.partido;
  const alternancia = vencedor.partido !== gov.partido;
  const votoVenc = v2 ? Math.max(v2[0].v2, v2[1].v2) : vencedor.v1;
  st.congresso = montarCongresso(st, vencedor.partido, votoVenc);
  const fimAnterior = st.mandatos[st.mandatos.length - 1];
  fimAnterior.fim = ano;
  st.governo = {
    partido: vencedor.partido, presidente: vencedor.nome, doJogador: venceuJogador, inicioMandato: ano + 1,
    mandatosSeguidos: !alternancia && vencedor.nome === gov.presidente ? 2 : 1,
  };
  st.mandatos.push({ inicio: ano + 1, fim: ano + 4, partido: vencedor.partido, presidente: vencedor.nome, doJogador: venceuJogador, politicas: [] });
  st.v.aprov = clamp(48 + gauss(st, 4), 30, 65);     // lua de mel do eleito
  st.v.capital = clamp(55 + (votoVenc - 50), 30, 90);
  const txt = v2
    ? `2º turno: ${v2[0].nome} (${v2[0].partido}) ${v2[0].v2.toFixed(1)}% × ${v2[1].nome} (${v2[1].partido}) ${v2[1].v2.toFixed(1)}%.`
    : `Vitória no 1º turno com ${vencedor.v1.toFixed(1)}% dos votos válidos.`;
  logEvento(st, ano, `Eleição ${ano}: ${vencedor.nome} (${vencedor.partido}) é eleito`,
    txt + (alternancia ? " Há alternância de poder." : " O grupo no poder continua.") + (venceuJogador ? "" : " Seu partido estará na oposição."), "eleicao");
  return eleicao;
}

/* ---------- Governo da IA (quando o jogador perde) ---------- */
function agirIA(st) {
  const gov = partido(st.governo.partido);
  const ativos = new Set(st.politicas.filter((p) => p.ativa).map((p) => p.id));
  // revoga até uma política de orientação muito oposta
  const oposta = st.politicas.filter((p) => p.ativa).map((p) => POLITICAS.find((x) => x.id === p.id))
    .filter((d) => Math.abs(d.ideol - gov.ideol) > 1.0 && d.tipo !== "PEC");
  if (oposta.length && chance(st, 0.35)) revogarPolitica(st, oposta[Math.floor(rnd(st, 0, oposta.length))].id, true);
  // propõe políticas afinadas com sua ideologia, com cautela fiscal se a dívida for alta
  const dPIB = dividaPIB(st);
  const candidatas = POLITICAS.filter((p) => !ativos.has(p.id) && Math.abs(p.ideol - gov.ideol) < 0.6)
    .filter((p) => dPIB < 95 || p.custo <= 0.05)
    .sort((a, b) => Math.abs(a.ideol - gov.ideol) - Math.abs(b.ideol - gov.ideol));
  const n = chance(st, 0.6) ? 1 : 2;
  for (let i = 0; i < n && candidatas.length; i++) {
    const idx = Math.floor(rnd(st, 0, Math.min(5, candidatas.length)));
    const pol = candidatas.splice(idx, 1)[0];
    const r = pol.tipo === "Decreto" ? { aprovada: true } : votar(st, pol, 0.5);
    if (r.aprovada) {
      st.politicas.push({ id: pol.id, anoAprov: st.ano, ativa: true, autor: st.governo.partido });
      st.mandatos[st.mandatos.length - 1].politicas.push(pol.nome);
      logEvento(st, st.ano, `Governo ${gov.sigla} aprova política`, pol.nome, "politica");
    }
  }
  // responsabilidade fiscal mínima: governos da IA reagem à dívida alta
  const ultRes = st.historico.length ? st.historico[st.historico.length - 1].resultado : 0;
  if (dPIB > 90 && ultRes < 1.5) {
    st.mods.gastoBase -= gov.ideol > 0 ? 0.2 : 0.1;
    st.v.cargaFed += gov.ideol > 0 ? 0.03 : 0.12;
  }
  // ajusta o orçamento conforme a orientação
  const sinal = gov.ideol > 0.3 ? -1 : gov.ideol < -0.3 ? 1 : 0;
  if (sinal) {
    ["assistencia", "investimento", "saude"].forEach((k) => {
      const lim = ORCAMENTO_BASE[k];
      st.orcamento[k] = clamp(st.orcamento[k] + sinal * 0.04 * (dPIB > 95 && sinal > 0 ? 0 : 1), Math.max(lim.min, ORCAMENTO_BASE[k].v * 0.6), Math.min(lim.max, ORCAMENTO_BASE[k].v * 2));
    });
  }
}

/* ---------- Registro anual e diário de acontecimentos ---------- */
function registrarAno(st, inicial, extra = {}) {
  const v = st.v;
  const pib = v.pib;
  const rec = {
    ano: st.ano,
    origem: inicial ? "inicial" : "ficticio",
    pib, cresc: v.cresc, infl: v.infl, desemp: v.desemp, salMin: v.salMin, divida: v.divida,
    dividaPIB: (v.divida / pib) * 100, selic: v.selic,
    arrec: extra.arrec ?? (18.6 * pib) / 100,
    gastos: extra.gastos ?? (19.4 * pib) / 100,
    resultado: extra.resultado ?? -0.8,
    exportacoes: extra.exportacoes ?? (16 * pib) / 100,
    importacoes: extra.importacoes ?? (14.5 * pib) / 100,
    pobreza: v.pobreza, gini: v.gini, educ: v.educ, alfab: v.alfab, mortInf: v.mortInf, expVida: v.expVida,
    insegAlim: v.insegAlim, acessoSaude: v.acessoSaude, saneamento: v.saneamento, homicidios: v.homicidios,
    infra: v.infra, populacao: v.populacao, aprov: v.aprov,
    governo: st.governo.partido, presidente: st.governo.presidente, doJogador: st.governo.doJogador,
    regioes: calcRegioes(st),
    eventos: extra.ocorridos || [],
    eleicao: extra.eleicao ? { vencedor: extra.eleicao.vencedor } : null,
  };
  st.historico.push(rec);
}

function calcRegioes(st) {
  const v = st.v, conv = st.v.regional + (st.ano - ANO_INICIAL) * 0.002; // convergência lenta natural
  const pibpc = (v.pib * 1e9) / (v.populacao * 1e6);
  return REGIOES.map((r) => {
    const aprox = (f) => 1 + (f - 1) * Math.max(0.3, 1 - conv);
    return {
      id: r.id, nome: r.nome,
      pibpc: pibpc * aprox(r.renda),
      pobreza: clamp(v.pobreza * aprox(r.pobreza), 1, 90),
      saneamento: clamp(v.saneamento * aprox(r.saneamento), 5, 100),
      educ: clamp(v.educ * aprox(r.educ), 1, 10),
      infra: clamp(v.infra * aprox(r.infra), 1, 100),
    };
  });
}

function logEvento(st, ano, titulo, texto, tipo) {
  st.eventos.push({ ano, titulo, texto, tipo });
  if (st.eventos.length > 1500) st.eventos.splice(0, st.eventos.length - 1500);
}

/* ---------- Avançar o tempo ---------- */
function avancar(st, anos) {
  const resumo = { de: st.ano, eleicoes: [], eventos: 0 };
  for (let i = 0; i < anos; i++) {
    const nEv = st.eventos.length;
    simularAno(st);
    resumo.eventos += st.eventos.length - nEv;
    const ult = st.historico[st.historico.length - 1];
    if (ult.eleicao) resumo.eleicoes.push(st.eleicoes[st.eleicoes.length - 1]);
  }
  resumo.ate = st.ano - 1;
  return resumo;
}

/* Exporta para Node (testes) */
if (typeof module !== "undefined") module.exports = { novaPartida, avancar, proporPolitica, viabilidade, enviarOrcamento, mudarRegraSalario, revogarPolitica, dividaPIB, apoioCongresso, votar };
