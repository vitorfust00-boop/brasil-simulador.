# 🇧🇷 Brasil — Simulador de Governo · v2.0

Simulador político e administrativo em que você assume o governo de um **Brasil fictício**, toma decisões, administra recursos públicos e acompanha as consequências ao longo de décadas.

Feito em HTML, CSS e JavaScript puros, sem dependências, para rodar no **GitHub Pages**.

## Como jogar

1. Escolha o nome do(a) presidente e o seu partido (todos fictícios) e tome posse em 2027.
2. Proponha políticas públicas (até 4 por ano), ajuste o orçamento e a regra do salário mínimo.
3. Avance o tempo: 1, 5, 10, 20, 30 ou 50 anos. **Cada ano é processado individualmente**: economia, contas públicas, acontecimentos, aprovação e eleições.
4. Compare o país entre dois anos quaisquer na aba **Relatórios**.

## O que a versão 2.0 inclui

- **Passagem do tempo** ano a ano, com eleições a cada quatro anos (dois turnos, reeleição única, alternância de poder). Se o seu partido perder, você acompanha outro governo.
- **Economia nacional**: PIB, crescimento, inflação, desemprego, salário mínimo, juros, dívida, arrecadação, gastos, exportações e importações. O Banco Central é autônomo e define a Selic por regra de metas.
- **Indicadores sociais**: pobreza, desigualdade, educação, alfabetização, mortalidade infantil, expectativa de vida, insegurança alimentar, saúde, saneamento, segurança e infraestrutura.
- **Catálogo de 33 políticas públicas** com área, instrumento legal (decreto, MP, PL, PLP, PEC), custo, prazo de implantação, viabilidade e efeitos de curto, médio e longo prazo.
- **Congresso simplificado**: Câmara (513) e Senado (81), coalizão, oposição, quóruns diferentes por tipo de proposta e negociação com capital político.
- **Acontecimentos dinâmicos** que dependem das condições do país: crises econômicas e fiscais, secas, enchentes, epidemias, crises energéticas e ambientais, greves, crises diplomáticas, avanços científicos, mudanças demográficas e crises institucionais (incluindo impeachment).
- **Cinco grandes regiões** com desenvolvimento regional.
- **Relatórios** comparativos, por mandato e gráficos históricos.
- **Salvamento**: automático, várias partidas, exportação e importação em JSON, histórico de decisões e comparação de cenários.

## Dados

Os valores iniciais (fim de 2026) vêm de fontes oficiais (IBGE, Banco Central, Tesouro, DATASUS, INEP, IPEA) e são marcados como **Real** ou **Estimativa**. Tudo o que a simulação produz depois é marcado como **Fictício** e não é previsão. Veja a aba **Fontes** no jogo.

## Roteiro

| Versão | Implementação |
| ------ | ------------- |
| **2.0** | Passagem do tempo e evolução nacional ✅ |
| 2.1 | Estados e municípios |
| 2.2 | Congresso e legislação |
| 2.3 | Economia avançada |
| 2.4 | Eleições e partidos |
| 2.5 | Ministérios e administração |
| 3.0 | Integração com fontes oficiais |

## Estrutura

```
index.html      página do jogo
css/style.css   aparência
js/data.js      dados iniciais, fontes, partidos e catálogo de políticas
js/engine.js    motor da simulação (economia, eleições, Congresso, eventos)
js/charts.js    gráficos em SVG
js/ui.js        interface
versao-1.html   versão anterior do simulador
```

## Publicar no GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → Branch: `main` / pasta `/ (root)`.
