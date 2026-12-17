---
name: Sobra
description: Saiba exatamente quanto sobra no mês — e faça render sem prender seu dinheiro.
colors:
  mint: "#2ce5a7"
  amber-bill: "#f5b942"
  coral: "#f26d6d"
  obsidian: "#060709"
  surface: "#0d0f14"
  surface-elevated: "#14171f"
  surface-hover: "#1b202b"
  hairline: "#1f2430"
  hairline-strong: "#333b4d"
  ink: "#f8fafc"
  ink-secondary: "#98a2b3"
  ink-muted: "#8590a3"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 9vw, 2.625rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.08em"
  mono-num:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.2
    fontFeature: "\"tnum\" 1"
rounded:
  md: "12px"
  lg: "16px"
  xl: "24px"
  pill: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 16px"
  button-fab:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
    width: "48px"
    height: "48px"
  chip-default:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 14px"
  chip-selected:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 14px"
  card-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 14px"
  nav-bottom:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.ink-secondary}"
    height: "64px"
---

# Design System: Sobra

## Overview

**Creative North Star: "Obsidiana Cirúrgica"**

Sobra é um instrumento financeiro de precisão, silencioso e direto ao ponto — desenhado para ser lido em 2 segundos no celular. Sua atmosfera é precisa, calma e direta: o escuro profundo de obsidiana absorve o ruído visual para que apenas o número que importa (quanto realmente sobra livre depois das contas obrigatórias) e o próximo gesto óbvio chamem atenção.

A filosofia estética rejeita deliberadamente o visual de planilha bancária antiga, dashboards lotados de gráficos e badges competindo pelo olhar, assim como qualquer estética de corretora agressiva (setas piscando, promessas de lucro ou jargão financeiro). Em vez de decorar dados, o sistema organiza o fluxo mensal em três sinais semânticos inequívocos — livre, obrigatório e déficit — sobre superfícies planas de alto contraste e ritmo previsível.

**Key Characteristics:**
- **Clareza em 2 segundos:** um único número focal no topo da tela, sem competição visual.
- **Mobile-first real:** contêiner estreito (`448px` máximo), zero quebra de linha acidental em valores monetários e alvos táteis de no mínimo `44px`.
- **Semântica cromática rígida:** apenas três acentos funcionais (Menta Cirúrgica, Âmbar de Obrigação e Coral de Alerta) sobre uma escada neutra escura.
- **Digitação sem atrito:** máscara monetária bancária (centavos da direita para a esquerda) e proibição estrita de `autoFocus` para não abrir o teclado do celular sem permissão.

## Colors

Uma paleta escura de alto contraste ancorada em obsidiana neutra fria, onde cada cor de acento carrega um único significado financeiro.

### Primary
- **Menta Cirúrgica** (`mint`): Ação primária, saldo positivo livre ("Sobra"), entradas recebidas, estado selecionado de filtros principais e anel de foco de acessibilidade.

### Secondary
- **Âmbar de Obrigação** (`amber-bill`): Contas obrigatórias pendentes, parcelas a vencer, valor comprometido na trilha proporcional e alertas de atenção não-críticos.

### Tertiary
- **Coral de Alerta** (`coral`): Déficit mensal ("Falta"), contas vencidas no mês atual, mensagens de erro de formulário e estado hover de ações destrutivas (exclusão).

### Neutral
- **Obsidiana Profunda** (`obsidian`): Fundo principal da aplicação (`body`), fundo de campos de entrada e cabeçalho/rodapé translúcidos (`95%` de opacidade com blur).
- **Superfície Ardósia** (`surface`): Fundo padrão de cards, listas divididas, barras segmentadas e folhas modais.
- **Superfície Elevada** (`surface-elevated`): Fundo de botões secundários, chips inativos, botões de ícone circulares e toasts de desfazer.
- **Superfície Hover** (`surface-hover`): Resposta tátil de hover em superfícies clicáveis e botões secundários.
- **Fio Sutil** (`hairline`): Bordas estruturais de `1px` em cards, inputs, cabeçalho, rodapé e divisores internos de listas.
- **Fio Forte** (`hairline-strong`): Anéis de checkboxes não marcados e contornos de elementos flutuantes (toasts de confirmação/desfazer).
- **Tinta Branca** (`ink`): Títulos principais, valores monetários neutros, rótulos de abas ativas e texto de alto contraste.
- **Tinta Secundária** (`ink-secondary`): Subtítulos, metadados de transações (categoria, dia de vencimento), abas inativas e rótulos de formulário.
- **Tinta Silenciada** (`ink-muted`): Placeholders de inputs, prefixos `R$` estáticos e marcadores terciários.

### Named Rules
**The Three-Signal Rule.** Menta Cirúrgica significa exclusivamente dinheiro livre ou confirmação; Âmbar de Obrigação significa compromisso pendente; Coral de Alerta significa déficit, atraso ou erro. Nunca troque os papéis nem adicione cores decorativas por categoria.

**The Quiet Canvas Rule.** Pelo menos 85% da tela permanece em tons de Obsidiana Profunda e Superfície Ardósia; os acentos aparecem apenas nos pontos de decisão e leitura rápida.

## Typography

**Display Font:** Plus Jakarta Sans (with system-ui, sans-serif)
**Body Font:** Plus Jakarta Sans (with system-ui, sans-serif)
**Label/Mono Font:** JetBrains Mono (with ui-monospace, SFMono-Regular, monospace)

**Character:** Plus Jakarta Sans traz geometria limpa e amigável para textos curtos em português, enquanto JetBrains Mono com números tabulares (`tabular-nums`) garante alinhamento cirúrgico de valores em reais (`R$`) sem saltos horizontais ao digitar ou filtrar.

### Hierarchy
- **Display** (`700`, `36px` mobile / `42px` sm+, `line-height: 1`, `letter-spacing: -0.025em`): Valor focal de "Sobra livre do mês" no topo do Início, sempre renderizado com `font-mono-num`.
- **Headline** (`700`, `24px–30px`, `line-height: 1.2`, `letter-spacing: -0.015em`): Totais de seção (ex.: total fixo obrigatório mensal e total investido na carteira).
- **Title** (`600–700`, `14px–16px`, `line-height: 1.35`): Nomes de lançamentos, contas fixas, títulos de modais e cabeçalhos de cards.
- **Body** (`400–500`, `13px–14px`, `line-height: 1.5`): Descrições curtas, explicações contextuais e mensagens de estado vazio ou erro.
- **Label** (`600`, `11px`, `letter-spacing: 0.08em`, uppercase): Cabeçalhos de seção ("PRÓXIMAS OBRIGATÓRIAS", "SOBRA LIVRE DO MÊS") e rótulos de campos em formulários.
- **Mono-Num** (`700`, `12px–42px`, `font-variant-numeric: tabular-nums`): Todos os valores monetários, datas numéricas, dias de vencimento e percentuais de rendimento.

### Named Rules
**The Tabular Money Rule.** Todo valor em reais (`R$`) e percentual usa JetBrains Mono com `font-variant-numeric: tabular-nums` e `whitespace-nowrap` — números nunca quebram no meio da linha em telas de `360px`.

## Layout

O layout é estritamente mobile-first, centralizado em uma coluna única de largura máxima `448px` (`max-w-md`) com respiro lateral de `16px` (`px-4`), espaçamento vertical entre seções de `20px` (`space-y-5`) e padding inferior de `112px` (`pb-28`) para liberar a barra de navegação fixa e o toast de desfazer.

A barra superior (`MonthSelector`) é fixa no topo (`sticky top-0`) respeitando `env(safe-area-inset-top)`, e a navegação principal é fixa no rodapé (`fixed bottom-0`) em grade simétrica de 5 colunas (`grid-cols-5`) respeitando `env(safe-area-inset-bottom)`. Em listas de cartões (contas fixas, lançamentos e parcelas), o padrão obrigatório é layout de **2 linhas limpas** (Linha 1: título truncado + valor à direita; Linha 2: metadados + ações), evitando esmagamento horizontal em celulares estreitos.

## Elevation & Depth

O sistema é **plano por camadas tonais e bordas finas (`1px`)**, sem sombras decorativas nos cards em repouso. A hierarquia de profundidade é comunicada exclusivamente pelo degrau tonal entre Obsidiana Profunda (`#060709`), Superfície Ardósia (`#0D0F14`) e Superfície Elevada (`#14171F`), delineados por Fio Sutil (`#1F2430`).

### Shadow Vocabulary
- **Overlay Sheet** (`box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.55)`): Reservada exclusivamente para o modal bottom-sheet (`QuickAddModal`) sobre backdrop escuro com `backdrop-filter: blur(4px)` e para o toast flutuante de "Desfazer".

### Named Rules
**The Flat-By-Default Rule.** Cards, listas e botões permanecem planos em repouso; profundidade vem de contraste tonal e bordas de `1px`, nunca de sombras pesadas em elementos comuns.

## Shapes

A linguagem formal combina **pílulas completas** (`9999px`) para ações, chips, seletores segmentados e o botão central de adicionar (`+`), com **cantos arredondados generosos** para superfícies estruturais: `12px` em campos de entrada e botões compactos de grade, `16px` em cards e listas agrupadas, e `24px` em modais bottom-sheet e telas de estado dedicado.

Todos os controles interativos mantêm altura mínima tátil de `44px` (`48px` para CTAs primários, abas inferiores e FAB), com bordas de `1px` em Fio Sutil e contorno de foco de `2px` em Menta Cirúrgica com `2px` de deslocamento (`outline-offset: 2px`).

## Components

Componentes táteis e confiantes, com hierarquia clara entre ação principal em Menta Cirúrgica e controles de apoio discretos em Superfície Elevada.

### Buttons
- **Shape:** Pílula completa (`9999px`) para CTAs e filtros; círculo perfeito (`48px × 48px`) para o FAB central e (`44px × 44px`) para ações de ícone.
- **Primary:** Fundo Menta Cirúrgica (`mint`), texto Obsidiana Profunda (`obsidian`), peso `700`, altura `48px` (CTAs principais) ou `44px` (ações de formulário).
- **Hover / Focus:** Leve aumento de brilho (`brightness(1.05)`), compressão tátil ao toque (`scale(0.98–0.99)`) e anel de foco `2px solid` em Menta Cirúrgica (`outline-offset: 2px`).
- **Secondary / Ghost:** Fundo Superfície Elevada (`surface-elevated`) com borda `1px` Fio Sutil (`hairline`), texto Tinta Branca (`ink`) ou Tinta Secundária (`ink-secondary`), transitando para Superfície Hover (`surface-hover`).

### Chips
- **Style:** Pílulas de `44px` de altura com `padding: 0 14px`, texto `12px` semibold.
- **State:** Inativo em Superfície Elevada (`surface-elevated`) com borda Fio Sutil (`hairline`) e texto Tinta Secundária (`ink-secondary`); selecionado em Menta Cirúrgica (`mint`) ou Tinta Branca (`ink`) com texto Obsidiana Profunda (`obsidian`).

### Cards / Containers
- **Corner Style:** Cantos suaves (`16px` de raio).
- **Background:** Superfície Ardósia (`surface`).
- **Shadow Strategy:** Plano em repouso (sem sombra), seguindo a *Flat-By-Default Rule*.
- **Border:** Borda `1px solid` em Fio Sutil (`hairline`), com divisores internos `1px` em listas agrupadas.
- **Internal Padding:** `16px` padrão (`12px–14px` em linhas compactas de lista).

### Inputs / Fields
- **Style:** Fundo Obsidiana Profunda (`obsidian`), borda `1px solid` Fio Sutil (`hairline`), raio `12px`, altura mínima `44px`. Campos monetários sempre carregam prefixo fixo `R$` em Tinta Silenciada (`ink-muted`), máscara automática da direita para a esquerda e `inputMode="numeric"`.
- **Focus:** Transição de borda para Menta Cirúrgica (`mint`) via `:focus` ou `:focus-within` em wrappers com prefixo.
- **Error / Disabled:** Mensagens de erro em banner `role="alert"` com borda Coral de Alerta (`35%` opacidade) e fundo Coral (`10%` opacidade); botões desabilitados reduzem opacidade para `60%`.

### Navigation
- **Top Bar (`MonthSelector`):** Fixa no topo (`sticky`), fundo Obsidiana `95%` com `backdrop-blur-md`, marca `sobra` à esquerda, seletor de mês em pílula ao centro-direita e botão circular de privacidade (ocultar valores) de `44px`.
- **Bottom Tab Bar:** Fixa no rodapé em 5 colunas (`Início`, `Movimentos`, FAB `+` central, `Investir`, `Conta`). Itens com altura mínima `48px`, rótulo `10px–11px` sem quebra de linha e indicador pontual de `4px` em Menta Cirúrgica abaixo da aba ativa.

### Trilha Proporcional do Mês (Signature Component)
Barra horizontal segmentada (`10px` de altura, raio completo) dentro de um card de Superfície Ardósia, dividindo visualmente a proporção entre **Faltam pagar** (Âmbar de Obrigação) e **Sobra livre** (Menta Cirúrgica) — ou preenchendo 100% em Coral de Alerta em caso de déficit — seguida de grade simétrica de 3 colunas (`Em conta` | `Faltam` | `Sobra`).

## Do's and Don'ts

### Do:
- **Do** manter todo valor monetário em JetBrains Mono (`tabular-nums`) com `whitespace-nowrap` e prefixo `R$` consistente em formulários.
- **Do** garantir alvos táteis de no mínimo `44px × 44px` em botões, chips, checkboxes e links interativos no celular.
- **Do** usar o padrão de 2 linhas em itens de lista (Linha 1: nome + valor; Linha 2: metadados + ações) para evitar quebra feia em viewports de `360px`.
- **Do** oferecer feedback reversível (toast de "Desfazer" por 5 segundos) ao excluir itens ou marcar contas/parcelas como pagas em 1 toque.
- **Do** respeitar a preferência `prefers-reduced-motion` reduzindo durações de transição para `120ms`.

### Don't:
- **Don't** usar `autoFocus` em nenhum campo de formulário — o teclado do celular nunca deve subir sozinho ao abrir um modal ou editor.
- **Don't** introduzir gráficos pesados, excesso de badges coloridos ou estética de planilha bancária antiga competindo com o número focal da sobra.
- **Don't** usar linguagem ou elementos visuais de corretora agressiva (setas piscando, promessas de retorno, jargão financeiro desnecessário).
- **Don't** usar valores hexadecimais hardcoded nos componentes — consuma sempre os tokens semânticos definidos em `globals.css`.
- **Don't** aplicar sombras pesadas em cards comuns ou misturar os papéis semânticos de Menta, Âmbar e Coral.
