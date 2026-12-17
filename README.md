# Material Control Hub

Aplicação web corporativa para controle financeiro de materiais, conferência de quantidades (`MBT Qty` vs. `Final Qty`) e comparativo de cotações de fornecedores em múltiplos projetos de construção.

## Stack

- **Frontend:** Next.js 15 (App Router, Static Export) + TypeScript + Tailwind CSS v4 + componentes padrão shadcn/ui + Recharts + SheetJS (`xlsx`)
- **Backend & Hosting:** Firebase (Cloud Firestore + Firebase Authentication E-mail/Senha & Google + Firebase Hosting)

## Funcionalidades Principais

1. **Portfólio de Projetos (`/`)**
   - Cards executivos consolidados: Orçamento Total (Material + Equipment/Fuel), Total Cotado/Comprometido, Saldo Disponível ou Déficit e Alertas Pendentes.
   - Tabela/Grid com filtros por status, revisão do orçamento (`MBT R5`), progresso de conferência, melhor cotação completa e saldo (`$` e `%`).
2. **Dashboard do Projeto (`/project?id=...`)**
   - KPIs de Orçamento Total, `Items with both qty`, `Lowest complete quote` + Saldo vs. Orçamento e `Savings vs. next offer`.
   - Gráfico Recharts (Barras / Rosca) com distribuição de status (`No final qty`, `No MBT qty`, `Under`, `Over`, `Match`, `Unit review`).
   - Cards comparativos de fornecedores com progresso e total com frete.
3. **Material Check**
   - Tabela editável inline com filtros por `Category` e `Check`, busca rápida e regras prioritárias automáticas (`Add unit` → `Check units` → `No MBT qty` → `No final qty` → `Match` → `Over` → `Under`).
   - Importação em lote de planilhas `.xlsx` / `.csv` com normalização automática de espaços e unidades (`ROLL/ROLLS`, `PACK/PACKS`, `BOX/BOXES`, etc.) + download de modelo `.xlsx`.
4. **Vendor Comparison**
   - Fornecedores dinâmicos por projeto, `Quote date`, seleção individual ou em 1 clique de itens com `Final Qty > 0`, cálculo automático de `Subtotal`, `Freight`, `TOTAL QUOTE`, `Lowest unit`, `Lowest vendor`, status (`Awaiting items`, `Pending`, `Complete`) e indicador **Split Order**.

## Configuração Local

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.local.example` para `.env.local` e preencha suas chaves `NEXT_PUBLIC_FIREBASE_*`.
3. Rode em desenvolvimento:
   ```bash
   npm run dev
   ```

## Versionamento e Deploy Firebase

A versão exibida na sidebar (`BuildCore vX.Y.Z`) lê diretamente o campo `version` do `package.json`. A cada nova mudança enviada ao GitHub e publicada no Firebase Hosting, atualize a versão antes do build:

```bash
npm run version:patch   # correções / ajustes pequenos (1.0.0 -> 1.0.1)
# ou: npm run version:minor (nova funcionalidade) / npm run version:major
npm run build
npx -y firebase-tools@latest deploy --only hosting,firestore
```
