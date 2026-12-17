/* =========================================================
   BRASIL — SIMULADOR DE GOVERNO · v2.0
   data.js — dados iniciais, fontes, partidos, políticas e eventos
   =========================================================
   REGRA FUNDAMENTAL: cada valor inicial traz o tipo da informação:
     "real"       → dado publicado por instituição oficial
     "estimativa" → aproximação calibrada a partir de fontes oficiais
   Tudo o que o jogo calcula depois do ano inicial é "fictício".
*/

const ANO_INICIAL = 2026; // último ano com dados de referência
const ANO_JOGO = 2027;    // primeiro ano governado pelo jogador

/* ---------- Indicadores: rótulos, unidades e formatação ---------- */
const INDICADORES = {
  pib:          { nome: "PIB (nominal)", un: "R$", fmt: "tri", grupo: "eco" },
  cresc:        { nome: "Crescimento real do PIB", un: "% a.a.", fmt: "pct1", grupo: "eco", bom: "alto" },
  infl:         { nome: "Inflação (IPCA)", un: "% a.a.", fmt: "pct1", grupo: "eco", bom: "baixo" },
  desemp:       { nome: "Desemprego", un: "%", fmt: "pct1", grupo: "eco", bom: "baixo" },
  salMin:       { nome: "Salário mínimo", un: "R$", fmt: "reais", grupo: "eco" },
  divida:       { nome: "Dívida pública bruta", un: "R$", fmt: "tri", grupo: "eco" },
  dividaPIB:    { nome: "Dívida / PIB", un: "% do PIB", fmt: "pct1", grupo: "eco", bom: "baixo" },
  selic:        { nome: "Juros (Selic)", un: "% a.a.", fmt: "pct2", grupo: "eco", bom: "baixo" },
  arrec:        { nome: "Arrecadação federal", un: "R$", fmt: "tri", grupo: "eco" },
  gastos:       { nome: "Gastos públicos federais (primários)", un: "R$", fmt: "tri", grupo: "eco" },
  resultado:    { nome: "Resultado primário", un: "% do PIB", fmt: "pct2s", grupo: "eco", bom: "alto" },
  exportacoes:  { nome: "Exportações", un: "R$", fmt: "tri", grupo: "eco" },
  importacoes:  { nome: "Importações", un: "R$", fmt: "tri", grupo: "eco" },
  pobreza:      { nome: "Pobreza", un: "% da população", fmt: "pct1", grupo: "soc", bom: "baixo" },
  gini:         { nome: "Desigualdade (Gini)", un: "0–1", fmt: "dec3", grupo: "soc", bom: "baixo" },
  educ:         { nome: "Qualidade da educação", un: "índice 0–10", fmt: "dec2", grupo: "soc", bom: "alto" },
  alfab:        { nome: "Alfabetização (15+)", un: "%", fmt: "pct1", grupo: "soc", bom: "alto" },
  mortInf:      { nome: "Mortalidade infantil", un: "por mil nascidos vivos", fmt: "dec1", grupo: "soc", bom: "baixo" },
  expVida:      { nome: "Expectativa de vida", un: "anos", fmt: "dec1", grupo: "soc", bom: "alto" },
  insegAlim:    { nome: "Insegurança alimentar (moderada/grave)", un: "% dos domicílios", fmt: "pct1", grupo: "soc", bom: "baixo" },
  acessoSaude:  { nome: "Cobertura da atenção primária", un: "% da população", fmt: "pct1", grupo: "soc", bom: "alto" },
  saneamento:   { nome: "Acesso a esgoto tratado", un: "% da população", fmt: "pct1", grupo: "soc", bom: "alto" },
  homicidios:   { nome: "Homicídios", un: "por 100 mil hab.", fmt: "dec1", grupo: "soc", bom: "baixo" },
  infra:        { nome: "Qualidade da infraestrutura", un: "índice 0–100", fmt: "dec1", grupo: "soc", bom: "alto" },
  populacao:    { nome: "População", un: "milhões", fmt: "dec1", grupo: "soc" },
  aprov:        { nome: "Aprovação do governo", un: "%", fmt: "pct0", grupo: "pol", bom: "alto" },
};

/* ---------- Valores iniciais (fim de 2026) com fonte e tipo ---------- */
const DADOS_INICIAIS = {
  pib:         { v: 13500,  tipo: "estimativa", fonte: "IBGE", nota: "PIB 2025 = R$ 12,7 tri (IBGE, real). 2026 estimado com crescimento e inflação projetados." },
  cresc:       { v: 2.0,    tipo: "estimativa", fonte: "IBGE / Min. Fazenda", nota: "2025 = 2,3% (IBGE, real). 2026 é projeção." },
  infl:        { v: 5.3,    tipo: "estimativa", fonte: "Banco Central / SPE-Fazenda", nota: "Projeção do IPCA 2026 (Boletim Macrofiscal, nov/2026)." },
  desemp:      { v: 5.4,    tipo: "estimativa", fonte: "IBGE (PNAD Contínua)", nota: "Patamar próximo da mínima histórica da série." },
  salMin:      { v: 1621,   tipo: "real",       fonte: "Governo Federal", nota: "Salário mínimo vigente em 2026." },
  divida:      { v: 11300,  tipo: "real",       fonte: "Banco Central", nota: "Dívida Bruta do Governo Geral, out/2026: R$ 11,3 tri (83,7% do PIB)." },
  selic:       { v: 13.75,  tipo: "real",       fonte: "Banco Central (Copom)", nota: "Taxa Selic mantida em dez/2026." },
  arrec:       { v: null,   tipo: "estimativa", fonte: "Tesouro Nacional", nota: "Receita líquida federal ≈ 18,6% do PIB." },
  gastos:      { v: null,   tipo: "estimativa", fonte: "Tesouro Nacional", nota: "Despesa primária federal ≈ 19,4% do PIB." },
  exportacoes: { v: null,   tipo: "estimativa", fonte: "IBGE (Contas Nacionais)", nota: "≈ 16% do PIB." },
  importacoes: { v: null,   tipo: "estimativa", fonte: "IBGE (Contas Nacionais)", nota: "≈ 14,5% do PIB." },
  pobreza:     { v: 23.0,   tipo: "estimativa", fonte: "IBGE (Síntese de Indicadores Sociais)", nota: "Linha de US$ 6,85/dia PPC; valor aproximado." },
  gini:        { v: 0.505,  tipo: "estimativa", fonte: "IBGE / IPEA", nota: "Índice de Gini da renda domiciliar per capita, aproximado." },
  educ:        { v: 5.4,    tipo: "estimativa", fonte: "INEP (IDEB)", nota: "Índice sintético do jogo, inspirado no IDEB." },
  alfab:       { v: 94.6,   tipo: "estimativa", fonte: "IBGE", nota: "Taxa de alfabetização de 15 anos ou mais, aproximada." },
  mortInf:     { v: 12.6,   tipo: "estimativa", fonte: "DATASUS", nota: "Óbitos de menores de 1 ano por mil nascidos vivos, aproximado." },
  expVida:     { v: 76.6,   tipo: "estimativa", fonte: "IBGE", nota: "Expectativa de vida ao nascer, aproximada." },
  insegAlim:   { v: 9.5,    tipo: "estimativa", fonte: "IBGE (PNAD)", nota: "Insegurança alimentar moderada ou grave, aproximada." },
  acessoSaude: { v: 76.0,   tipo: "estimativa", fonte: "DATASUS / Min. Saúde", nota: "Cobertura da atenção primária, aproximada." },
  saneamento:  { v: 56.0,   tipo: "estimativa", fonte: "SNIS / IBGE", nota: "População com coleta de esgoto, aproximada." },
  homicidios:  { v: 19.5,   tipo: "estimativa", fonte: "DATASUS / IPEA (Atlas da Violência)", nota: "Taxa aproximada." },
  infra:       { v: 48.0,   tipo: "estimativa", fonte: "Índice do jogo", nota: "Índice sintético calibrado pelo jogo." },
  populacao:   { v: 213.6,  tipo: "estimativa", fonte: "IBGE", nota: "Projeção populacional aproximada." },
  aprov:       { v: 50,     tipo: "estimativa", fonte: "Jogo", nota: "Aprovação inicial do novo governo fictício (lua de mel)." },
};

/* ---------- Fontes oficiais (referência — integração plena na v3.0) ---------- */
const FONTES_OFICIAIS = [
  { inst: "IBGE", dados: "População, trabalho, renda, PIB", url: "https://www.ibge.gov.br" },
  { inst: "IPEA", dados: "Desenvolvimento e desigualdade", url: "https://www.ipea.gov.br" },
  { inst: "Banco Central", dados: "Inflação, juros, dívida", url: "https://www.bcb.gov.br" },
  { inst: "Tesouro Nacional", dados: "Contas públicas e dívida", url: "https://www.tesourotransparente.gov.br" },
  { inst: "DATASUS", dados: "Saúde", url: "https://datasus.saude.gov.br" },
  { inst: "INEP", dados: "Educação", url: "https://www.gov.br/inep" },
  { inst: "TSE", dados: "Dados eleitorais", url: "https://dadosabertos.tse.jus.br" },
];

/* ---------- Partidos fictícios (ideologia: -1 esquerda … +1 direita) ---------- */
const PARTIDOS = [
  { sigla: "FTN", nome: "Frente Trabalhista Nacional",    ideol: -0.7, cor: "#d1495b" },
  { sigla: "APB", nome: "Aliança Progressista Brasileira", ideol: -0.4, cor: "#e07a5f" },
  { sigla: "PVF", nome: "Partido Verde-Futuro",            ideol: -0.25, cor: "#3a9a5b" },
  { sigla: "CFB", nome: "Centro Federativo Brasileiro",    ideol: 0.05, cor: "#8d99ae" },
  { sigla: "PLR", nome: "Partido Liberal Reformista",      ideol: 0.5, cor: "#2b6cb0" },
  { sigla: "MCN", nome: "Movimento Conservador Nacional",  ideol: 0.8, cor: "#1d3557" },
];

const NOMES = ["Helena","Marcos","Luíza","Rafael","Beatriz","Tiago","Camila","André","Juliana","Otávio",
  "Patrícia","Renato","Sônia","Gustavo","Lívia","Caio","Marta","Fábio","Aline","Henrique","Rosana","Davi",
  "Clara","Sérgio","Teresa","Bruno","Vânia","Eduardo","Natália","Paulo"];
const SOBRENOMES = ["Albuquerque","Moraes","Tavares","Queiroz","Bastos","Coutinho","Valadares","Siqueira",
  "Nogueira","Brandão","Leme","Paranhos","Rezende","Furtado","Antunes","Guimarães","Prado","Lacerda",
  "Mendonça","Arruda","Teixeira","Viana","Sampaio","Carvalhal"];

/* ---------- Grandes regiões (fatores relativos à média nacional) ---------- */
const REGIOES = [
  { id: "N",  nome: "Norte",        pop: 0.088, renda: 0.70, pobreza: 1.55, saneamento: 0.30, educ: 0.92, infra: 0.75 },
  { id: "NE", nome: "Nordeste",     pop: 0.269, renda: 0.56, pobreza: 1.70, saneamento: 0.60, educ: 0.94, infra: 0.82 },
  { id: "CO", nome: "Centro-Oeste", pop: 0.080, renda: 1.25, pobreza: 0.70, saneamento: 1.10, educ: 1.02, infra: 1.00 },
  { id: "SE", nome: "Sudeste",      pop: 0.418, renda: 1.30, pobreza: 0.62, saneamento: 1.45, educ: 1.04, infra: 1.15 },
  { id: "S",  nome: "Sul",          pop: 0.145, renda: 1.15, pobreza: 0.55, saneamento: 0.90, educ: 1.06, infra: 1.10 },
];

/* ---------- Orçamento discricionário (% do PIB) ---------- */
const ORCAMENTO_BASE = {
  investimento: { nome: "Investimento em obras",           v: 0.60, min: 0.1, max: 3.0 },
  saude:        { nome: "Saúde (acima do piso)",           v: 0.30, min: 0.0, max: 1.5 },
  educacao:     { nome: "Educação (acima do piso)",        v: 0.25, min: 0.0, max: 1.5 },
  seguranca:    { nome: "Segurança pública (União)",       v: 0.06, min: 0.0, max: 0.6 },
  ciencia:      { nome: "Ciência e tecnologia",            v: 0.10, min: 0.0, max: 0.8 },
  assistencia:  { nome: "Assistência social complementar", v: 0.20, min: 0.0, max: 1.5 },
};

/* ---------- Catálogo de políticas públicas ----------
   tipo: Decreto (Executivo, sem votação) | MP | PL (maioria simples) |
         PLP (maioria absoluta) | PEC (3/5 nas duas Casas)
   custo: % do PIB por ano depois de implantada (negativo = economia)
   impl: anos até a implantação completa (custo cresce até lá)
   efeitos: { v: variável, d: variação por ano, de: ano inicial, ate: ano final }
            (anos contados a partir da aprovação; 0 = ano da aprovação)
   aprovUnica: impacto imediato na aprovação popular */
const POLITICAS = [
  // EDUCAÇÃO
  { id: "edu_integral", area: "Educação", nome: "Ensino médio em tempo integral", tipo: "PL", ideol: -0.2, custo: 0.25, impl: 4,
    desc: "Amplia a jornada escolar e a formação técnica no ensino médio.",
    efeitos: [{ v: "educ", d: 0.06, de: 2, ate: 12 }, { v: "nairu", d: -0.04, de: 5, ate: 15 }] },
  { id: "edu_alfa", area: "Educação", nome: "Alfabetização na idade certa", tipo: "PL", ideol: 0.0, custo: 0.05, impl: 2,
    desc: "Apoio técnico e financeiro a redes municipais para alfabetizar até o 2º ano.",
    efeitos: [{ v: "alfab", d: 0.15, de: 1, ate: 12 }, { v: "educ", d: 0.025, de: 1, ate: 10 }] },
  { id: "edu_docente", area: "Educação", nome: "Carreira e formação docente", tipo: "PL", ideol: -0.4, custo: 0.3, impl: 3,
    desc: "Piso, formação continuada e avaliação de professores.", aprovUnica: 1,
    efeitos: [{ v: "educ", d: 0.05, de: 3, ate: 20 }] },
  { id: "edu_vouchers", area: "Educação", nome: "Parcerias com escolas privadas (vouchers)", tipo: "PL", ideol: 0.7, custo: 0.08, impl: 2,
    desc: "Bolsas em escolas privadas e gestão compartilhada; resultados incertos.", aprovUnica: -1,
    efeitos: [{ v: "educ", d: 0.02, de: 1, ate: 8 }, { v: "gini", d: 0.0005, de: 1, ate: 8 }] },
  // SAÚDE
  { id: "sau_aps", area: "Saúde", nome: "Expansão da atenção primária", tipo: "PL", ideol: -0.3, custo: 0.2, impl: 3,
    desc: "Mais equipes de saúde da família e agentes comunitários.",
    efeitos: [{ v: "acessoSaude", d: 1.5, de: 1, ate: 8 }, { v: "mortInf", d: -0.25, de: 1, ate: 10 }, { v: "expVida", d: 0.05, de: 2, ate: 15 }] },
  { id: "sau_fila", area: "Saúde", nome: "Mutirão nacional de cirurgias", tipo: "MP", ideol: 0.0, custo: 0.08, impl: 1,
    desc: "Reduz filas de procedimentos eletivos no curto prazo.", aprovUnica: 3, duracao: 4,
    efeitos: [{ v: "acessoSaude", d: 1.0, de: 0, ate: 3 }] },
  { id: "sau_parcerias", area: "Saúde", nome: "Gestão de hospitais por organizações sociais", tipo: "PL", ideol: 0.6, custo: -0.03, impl: 2,
    desc: "Contratos de gestão com metas; economia de custos e resistência sindical.", aprovUnica: -1,
    efeitos: [{ v: "acessoSaude", d: 0.5, de: 1, ate: 6 }] },
  // ASSISTÊNCIA / RENDA
  { id: "ass_renda", area: "Assistência social", nome: "Ampliação da transferência de renda", tipo: "PL", ideol: -0.7, custo: 0.4, impl: 1,
    desc: "Aumenta o valor e a cobertura do programa de renda básica familiar.", aprovUnica: 3,
    efeitos: [{ v: "pobreza", d: -1.2, de: 0, ate: 3 }, { v: "gini", d: -0.004, de: 0, ate: 4 }, { v: "insegAlim", d: -0.8, de: 0, ate: 3 }, { v: "nairu", d: 0.03, de: 1, ate: 4 }] },
  { id: "ass_foco", area: "Assistência social", nome: "Revisão e focalização de cadastros", tipo: "Decreto", ideol: 0.4, custo: -0.08, impl: 1,
    desc: "Pente-fino em benefícios; economiza, mas pode excluir famílias vulneráveis.", aprovUnica: -2,
    efeitos: [{ v: "pobreza", d: 0.15, de: 0, ate: 2 }] },
  { id: "ass_fome", area: "Assistência social", nome: "Plano nacional contra a fome", tipo: "Decreto", ideol: -0.3, custo: 0.06, impl: 1,
    desc: "Alimentação escolar ampliada, cozinhas solidárias e compras da agricultura familiar.", aprovUnica: 1,
    efeitos: [{ v: "insegAlim", d: -1.0, de: 0, ate: 4 }, { v: "mortInf", d: -0.1, de: 1, ate: 4 }] },
  { id: "ass_capacita", area: "Trabalho", nome: "Qualificação profissional e porta de saída", tipo: "PL", ideol: 0.3, custo: 0.07, impl: 2,
    desc: "Cursos técnicos ligados a vagas reais para beneficiários de programas sociais.",
    efeitos: [{ v: "nairu", d: -0.06, de: 2, ate: 8 }, { v: "pobreza", d: -0.15, de: 2, ate: 8 }] },
  // PREVIDÊNCIA / ADMINISTRAÇÃO / FISCAL
  { id: "fis_prev", area: "Previdência", nome: "Nova reforma da Previdência", tipo: "PEC", ideol: 0.6, custo: 0, impl: 1,
    desc: "Endurece regras de idade e cálculo; grande economia no longo prazo.", aprovUnica: -6,
    efeitos: [{ v: "gastoBase", d: -0.12, de: 1, ate: 15 }, { v: "premio", d: -0.3, de: 0, ate: 1 }] },
  { id: "fis_admin", area: "Administração", nome: "Reforma administrativa", tipo: "PEC", ideol: 0.6, custo: 0, impl: 2,
    desc: "Novas regras de carreira, avaliação e estabilidade para novos servidores.", aprovUnica: -3,
    efeitos: [{ v: "gastoBase", d: -0.06, de: 2, ate: 12 }, { v: "pot", d: 0.02, de: 3, ate: 8 }] },
  { id: "fis_ancora", area: "Economia", nome: "Regra fiscal mais rígida", tipo: "PLP", ideol: 0.6, custo: 0, impl: 1,
    desc: "Limita o crescimento da despesa e reduz o prêmio de risco cobrado pelo mercado.", aprovUnica: -2,
    efeitos: [{ v: "gastoBase", d: -0.1, de: 1, ate: 6 }, { v: "premio", d: -0.25, de: 0, ate: 3 }] },
  { id: "fis_renda", area: "Economia", nome: "Tributação progressiva da renda", tipo: "PL", ideol: -0.5, custo: 0, impl: 2,
    desc: "Taxa altas rendas e dividendos; amplia isenção para a base.", aprovUnica: 1,
    efeitos: [{ v: "cargaFed", d: 0.2, de: 1, ate: 2 }, { v: "gini", d: -0.003, de: 1, ate: 6 }, { v: "pot", d: -0.02, de: 1, ate: 3 }] },
  { id: "fis_simples", area: "Economia", nome: "Simplificação tributária e desburocratização", tipo: "PL", ideol: 0.4, custo: 0, impl: 3,
    desc: "Reduz custo de cumprir obrigações e abrir empresas; perde arrecadação no início.",
    efeitos: [{ v: "pot", d: 0.04, de: 2, ate: 8 }, { v: "cargaFed", d: -0.1, de: 0, ate: 1 }] },
  { id: "fis_folha", area: "Trabalho", nome: "Desoneração da folha de pagamentos", tipo: "PL", ideol: 0.5, custo: 0.25, impl: 1,
    desc: "Reduz encargos sobre salários; estimula emprego formal com custo fiscal.",
    efeitos: [{ v: "nairu", d: -0.15, de: 0, ate: 3 }] },
  { id: "fis_privat", area: "Economia", nome: "Programa de privatizações", tipo: "PL", ideol: 0.9, custo: 0.05, impl: 3,
    desc: "Vende participações em estatais; reduz dívida, mas perde dividendos.", aprovUnica: -3,
    efeitos: [{ v: "dividaPct", d: -0.9, de: 0, ate: 2 }, { v: "pot", d: 0.02, de: 2, ate: 6 }] },
  { id: "fis_beneficios", area: "Economia", nome: "Corte de benefícios fiscais a setores", tipo: "PL", ideol: -0.1, custo: 0, impl: 2,
    desc: "Revê isenções setoriais; aumenta arrecadação, mas gera forte reação empresarial.", aprovUnica: -1,
    efeitos: [{ v: "cargaFed", d: 0.25, de: 0, ate: 1 }, { v: "pot", d: -0.01, de: 0, ate: 2 }] },
  // INFRAESTRUTURA / HABITAÇÃO / SANEAMENTO
  { id: "inf_obras", area: "Infraestrutura", nome: "Plano nacional de obras públicas", tipo: "PL", ideol: -0.4, custo: 0.5, impl: 2,
    desc: "Rodovias, ferrovias, portos e mobilidade urbana financiados pela União.", aprovUnica: 2,
    efeitos: [{ v: "infra", d: 1.5, de: 1, ate: 10 }, { v: "nairu", d: -0.08, de: 0, ate: 2 }] },
  { id: "inf_conc", area: "Infraestrutura", nome: "Programa de concessões e PPPs", tipo: "PL", ideol: 0.6, custo: 0.02, impl: 3,
    desc: "Atrai investimento privado com contratos de longo prazo.",
    efeitos: [{ v: "infra", d: 0.8, de: 2, ate: 12 }, { v: "pot", d: 0.015, de: 2, ate: 8 }] },
  { id: "inf_saneam", area: "Habitação e saneamento", nome: "Universalização do saneamento", tipo: "PL", ideol: 0.0, custo: 0.15, impl: 4,
    desc: "Metas de água e esgoto com financiamento e regulação.",
    efeitos: [{ v: "saneamento", d: 2.0, de: 2, ate: 15 }, { v: "mortInf", d: -0.1, de: 3, ate: 15 }] },
  { id: "inf_habit", area: "Habitação e saneamento", nome: "Habitação popular", tipo: "PL", ideol: -0.4, custo: 0.15, impl: 2,
    desc: "Moradias subsidiadas para famílias de baixa renda.", aprovUnica: 2,
    efeitos: [{ v: "nairu", d: -0.08, de: 0, ate: 3 }, { v: "pobreza", d: -0.2, de: 1, ate: 5 }] },
  { id: "inf_energia", area: "Infraestrutura", nome: "Transição energética", tipo: "PL", ideol: -0.2, custo: 0.15, impl: 4,
    desc: "Expansão de solar, eólica e transmissão; reduz risco de crise energética.",
    efeitos: [{ v: "infra", d: 0.3, de: 3, ate: 15 }, { v: "pot", d: 0.02, de: 4, ate: 12 }], flag: "energia" },
  // SEGURANÇA
  { id: "seg_intel", area: "Segurança pública", nome: "Sistema integrado de inteligência policial", tipo: "PL", ideol: 0.2, custo: 0.08, impl: 2,
    desc: "Integração de dados entre polícias e foco em crime organizado.",
    efeitos: [{ v: "homicidios", d: -0.6, de: 1, ate: 8 }] },
  { id: "seg_penal", area: "Segurança pública", nome: "Endurecimento penal", tipo: "PL", ideol: 0.8, custo: 0.06, impl: 1,
    desc: "Penas maiores e menos progressão; efeito rápido e limitado, alto custo prisional.", aprovUnica: 3,
    efeitos: [{ v: "homicidios", d: -0.3, de: 0, ate: 2 }] },
  { id: "seg_juventude", area: "Segurança pública", nome: "Prevenção à violência juvenil", tipo: "PL", ideol: -0.6, custo: 0.05, impl: 3,
    desc: "Programas em territórios vulneráveis; resultados lentos e duradouros.",
    efeitos: [{ v: "homicidios", d: -0.4, de: 3, ate: 12 }] },
  // MEIO AMBIENTE / CIÊNCIA
  { id: "amb_desmat", area: "Meio ambiente", nome: "Combate ao desmatamento", tipo: "Decreto", ideol: -0.3, custo: 0.04, impl: 1,
    desc: "Fiscalização reforçada; reduz crises ambientais e diplomáticas.", aprovUnica: -1, flag: "ambiente",
    efeitos: [{ v: "expPP", d: 0.05, de: 1, ate: 5 }] },
  { id: "cie_ct", area: "Ciência e tecnologia", nome: "Fundo nacional de inovação", tipo: "PL", ideol: -0.1, custo: 0.12, impl: 3,
    desc: "Pesquisa, inovação nas empresas e bolsas; efeito no longo prazo.", flag: "ciencia",
    efeitos: [{ v: "pot", d: 0.03, de: 5, ate: 20 }] },
  // COMÉRCIO EXTERIOR / INDÚSTRIA / REGIONAL
  { id: "com_abertura", area: "Comércio exterior", nome: "Abertura comercial", tipo: "PL", ideol: 0.7, custo: 0, impl: 4,
    desc: "Reduz tarifas de importação; ganha produtividade, mas fecha vagas no curto prazo.", aprovUnica: -2,
    efeitos: [{ v: "impPP", d: 0.4, de: 0, ate: 4 }, { v: "expPP", d: 0.25, de: 1, ate: 6 }, { v: "pot", d: 0.03, de: 1, ate: 6 }, { v: "nairu", d: 0.2, de: 0, ate: 2 }] },
  { id: "com_acordos", area: "Relações internacionais", nome: "Novos acordos comerciais", tipo: "PL", ideol: 0.2, custo: 0, impl: 2,
    desc: "Tratados com outros blocos; precisa de aprovação do Congresso.", flag: "diplomacia",
    efeitos: [{ v: "expPP", d: 0.3, de: 1, ate: 5 }] },
  { id: "ind_credito", area: "Economia", nome: "Política industrial com crédito subsidiado", tipo: "PL", ideol: -0.5, custo: 0.2, impl: 1,
    desc: "Crédito barato a setores escolhidos; emprego rápido, eficiência discutível.", aprovUnica: 1,
    efeitos: [{ v: "nairu", d: -0.15, de: 0, ate: 3 }, { v: "pot", d: 0.03, de: 0, ate: 3 }, { v: "pot", d: -0.015, de: 4, ate: 10 }] },
  { id: "reg_nne", area: "Desenvolvimento regional", nome: "Desenvolvimento do Norte e Nordeste", tipo: "PL", ideol: -0.3, custo: 0.15, impl: 3,
    desc: "Fundos regionais, infraestrutura e incentivos para reduzir desigualdades regionais.",
    efeitos: [{ v: "regional", d: 0.012, de: 2, ate: 12 }, { v: "pobreza", d: -0.15, de: 2, ate: 10 }] },
];

/* ---------- Regras do salário mínimo ---------- */
const REGRAS_SALARIO = {
  inpc_pib: { nome: "Inflação + PIB de 2 anos antes (limite de 2,5% real)", desc: "Regra em vigor no início do jogo." },
  inpc:     { nome: "Só reposição da inflação", desc: "Preserva o poder de compra, sem ganho real. Alivia as contas públicas." },
  forte:    { nome: "Inflação + 4% de ganho real", desc: "Reduz pobreza no curto prazo, pesa na Previdência e pode afetar o emprego." },
};
