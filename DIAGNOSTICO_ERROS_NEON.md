# DIAGNÓSTICO TÉCNICO — ERROS PÓS-MIGRAÇÃO PARA NEON

**Projeto:** Adega do Vado / Henri Imports Tabacaria (`mslol21/adega-do-vado`)  
**Data do Diagnóstico:** 02 de Dezembro de 2026  
**Escopo:** Auditoria técnica somente leitura do código, configurações, build, arquivos de mídia recuperados e reprodução isolada com dados fictícios.  
**Ambiente de Produção:** **NÃO modificado** (sem alterações no Neon, sem deploy na Vercel, sem operações comerciais reais, sem exposição de credenciais).

---

## 1. Causa de Cada Erro Encontrado

### Erro 1 — `"Sem conexão configurada. O pedido não foi gravado."`

**Causa Raiz (Comprovada em código, build local e teste isolado):**
1. A aplicação foi migrada para usar exclusivamente `@neon/neon-js/supabase` em `src/lib/supabase.ts`, fixando `export const useNeon = true` (commit `3934843`). A flag anterior `VITE_DATA_PROVIDER` deixou de ser lida pelo código.
2. Em `src/lib/supabase.ts:6-9`, o modo de operação é decidido em **tempo de build** (injeção estática do Vite via `import.meta.env`):
   - `neonUrl = (import.meta.env.VITE_NEON_URL || '').trim()`
   - `neonAuthUrl = (import.meta.env.VITE_NEON_MIGRATION_AUTH_URL || import.meta.env.VITE_NEON_AUTH_URL || '').trim()`
   - `export const isOfflineMode = !neonUrl || !neonAuthUrl;`
3. Se **qualquer uma** das duas variáveis (`VITE_NEON_URL` ou `VITE_NEON_AUTH_URL` / `VITE_NEON_MIGRATION_AUTH_URL`) estiver vazia ou ausente **no momento do `vite build` na Vercel**, o bundle é compilado permanentemente com `isOfflineMode = true` e URLs fictícias (`https://placeholder-neon.example.com` e `https://placeholder-auth.example.com`).
4. Em modo offline, o sistema **não bloqueia o uso inicial nem exibe aviso visual**:
   - `DataContext.tsx` carrega catálogos estáticos locais (`src/data/adega.ts` e `src/data/tabacaria.ts`).
   - `AdminLogin.tsx` e `OperacaoAuthGuard.tsx` ativam fallback de autenticação local no navegador (senha/PIN local).
   - O operador consegue acessar o sistema e montar um carrinho normalmente sem saber que o banco não está conectado.
5. Ao tentar finalizar qualquer operação, `OrderContext.tsx:63` (`mutate`) executa:
   ```ts
   if (isOfflineMode) throw new Error('Sem conexão configurada. O pedido não foi gravado.');
   ```
   abortando imediatamente a persistência e exibindo a mensagem exata relatada.

**Evidência definitiva no painel da Vercel (comprovada pelos prints de `Overview` e `Environment Variables`):**
- A produção na Vercel publica a branch **`main`** (*"To update your Production Deployment, push to the `main` branch."*).
- **Todas as 8 variáveis do Neon estão restritas exclusivamente ao escopo `Preview` da branch `migration/neon-2026-11`** — nenhuma delas está atribuída ao escopo **`Production`**:
  - `VITE_NEON_URL` → `Preview (migration/neon-2026-11)`
  - `VITE_NEON_MIGRATION_AUTH_URL` → `Preview (migration/neon-2026-11)`
  - `VITE_DATA_PROVIDER` → `Preview (migration/neon-2026-11)` *(obsoleta no código atual)*
  - `NEON_STORAGE_PROJECT_ID` → `Preview (migration/neon-2026-11)`
  - `NEON_STORAGE_BRANCH_ID` → `Preview (migration/neon-2026-11)`
  - `NEON_STORAGE_PUBLIC_BASE` → `Preview (migration/neon-2026-11)`
  - `NEON_STORAGE_DATA_API_URL` → `Preview (migration/neon-2026-11)` *(com alerta ⚠️ na Vercel)*
  - `NEON_STORAGE_API_TOKEN` → `Preview (migration/neon-2026-11)` *(com alerta ⚠️ na Vercel)*
- Além disso, o arquivo `.env` local possui `VITE_NEON_URL` e `VITE_NEON_AUTH_URL` **vazias** (`EMPTY`), e os artefatos em `dist/assets/index-CcPKnHGH.js` e `dist/assets/index-legacy-NLTeuPse.js` contêm literalmente `placeholder-neon.example.com` e nenhuma URL real da Neon Data API.
- **Conclusão fechada (100% comprovada):** Quando a branch `migration/neon-2026-11` foi mesclada em `main` (PR #7) e os commits seguintes tornaram o Neon exclusivo, o build de **Production (`main`)** rodou sem `VITE_NEON_URL` nem `VITE_NEON_AUTH_URL`/`VITE_NEON_MIGRATION_AUTH_URL`, compilando o site publicado com `isOfflineMode = true`. Isso explica integralmente o erro `"Sem conexão configurada. O pedido não foi gravado."` em produção e também deixa `/api/upload` sem as 5 variáveis `NEON_STORAGE_*` em produção (`Function Invocations: 0` em `Overview`).

**Evidência adicional confirmada no Neon Console (Branch `main`, banco `adega_do_vado`, criado em 09/11/2026):**
- O consumo de `Compute` desde 30/11/2026 era **`0 CU-hrs`**, corroborando de forma independente que a versão publicada em produção **não estava enviando nenhuma consulta ao Neon** (opera em `isOfflineMode = true`).
- O Neon Object Storage já possui **107,44 MB** armazenados.
- **Resultado das consultas somente leitura executadas no SQL Editor do Neon (comparado ao backup final do Supabase de 23/11/2026):**
  - `public.categories`: **21** no Neon vs **21** no backup (paridade).
  - `public.products`: **299** no Neon vs **315** no backup (**defasagem de 16 produtos** cadastrados entre 09/11 e 23/11).
  - `public.orders`: **223** no Neon vs **253** no backup (**defasagem de 30 pedidos** registrados entre 09/11 e 23/11).
  - `public.order_items`: **866** no Neon vs **987** no backup (**defasagem de 121 itens de pedido**).
  - `public.profiles`: **4** registros já provisionados no Neon — **`2 ADMIN` para `adega`** e **`2 ADMIN` para `tabacaria`**.
  - **Funções RPC (`3: SELECT 4`):** todas as **4 funções críticas** (`save_order_atomic`, `place_public_order`, `neon_current_user_id`, `neon_is_store_admin`) **já existem** no banco Neon de produção.
  - **URLs de imagem em `public.products` no Neon (`2: SELECT 1` — 299 produtos):**
    - `urls_supabase_antigas`: **`0`** *(as 219 imagens de storage do snapshot de 09/11 já apontam para o Neon Object Storage!)*.
    - `urls_neon_ou_storage`: **`219`**.
    - `imagens_base64`: **`68`** *(ainda embutidas no banco Neon — causa de lentidão/payload de ~42 MB se não migradas para o Neon Object Storage)*.
    - `sem_imagem`: **`8`** (mais 4 URLs externas de terceiros = 299 total).
  - **Cadeia completa 100% comprovada:** os erros `ERR_NAME_NOT_RESOLVED` em produção **não vêm do banco Neon** (que já tem `urls_supabase_antigas = 0`), mas sim do fato de produção estar em `isOfflineMode = true` (variáveis na Vercel restritas a `Preview`), forçando o frontend a carregar os catálogos estáticos locais (`src/data/adega.ts` e `src/data/tabacaria.ts`) que contêm 327 URLs mortas de `ksabsgoaofxuqkdxnblp.supabase.co` (além de eventual cache `localStorage`).

---

### Erro 2 — `ERR_NAME_NOT_RESOLVED` em URLs do antigo Supabase Storage

**Causa Raiz (Comprovada por consulta DNS passiva e varredura completa do repositório):**
1. O subdomínio antigo do projeto Supabase (`ksabsgoaofxuqkdxnblp.supabase.co`) **não existe mais no DNS público**. Uma consulta passiva de resolução DNS retornou falha imediata (`gaierror [Errno 11001] getaddrinfo failed`), equivalente exato ao `ERR_NAME_NOT_RESOLVED` registrado pelo navegador.
2. Apesar da remoção da biblioteca `@supabase/supabase-js` no commit `3934843`, **327 referências absolutas** a `https://ksabsgoaofxuqkdxnblp.supabase.co/storage/v1/object/public/products/...` permaneceram embutidas em **quatro camadas simultâneas**:
   - **Código-fonte (catálogos locais):** `src/data/adega.ts` (166 ocorrências / 165 URLs únicas) e `src/data/tabacaria.ts` (161 ocorrências / 157 URLs únicas) — inclusive para os 68 arquivos `b64_<uuid>.*` extraídos recentemente, que receberam prefixo do domínio morto do Supabase e nunca foram hospedados lá.
   - **Build compilado (`dist/`):** 327 ocorrências em `dist/assets/index-CcPKnHGH.js` e 327 em `dist/assets/index-legacy-NLTeuPse.js`.
   - **Script de seed SQL do Neon (`migrations/neon/003_complete_clean_seed.sql`):** 327 ocorrências (322 URLs únicas) nos `INSERT INTO public.products` e `public.categories`. Mesmo com o Neon online, o banco servirá essas URLs quebradas se esse seed foi ou for aplicado sem reescrita de domínio.
   - **Cache do navegador (`localStorage`):** `DataContext.tsx` persiste produtos e categorias em `vado_cached_products_<storeId>` e `vado_cached_categories_<storeId>`, mantendo URLs antigas em cache mesmo após atualização do backend até que uma leitura bem-sucedida do Neon sobrescreva o cache.

---

### Erro 3 — Algumas imagens não carregam

**Causas Raiz (Comprovadas — múltiplas causas cumulativas):**
1. **Domínio Supabase morto (`ERR_NAME_NOT_RESOLVED`):** todas as 322 URLs únicas de mídia dos produtos/categorias apontam para `ksabsgoaofxuqkdxnblp.supabase.co`. Os 352 arquivos recuperados existem íntegros **apenas localmente** em `storage_recovered/` (pasta ignorada pelo `.gitignore`), sem migração concluída das URLs para um host público ativo (Neon Storage / S3 / Cloudflare R2).
2. **String Base64 corrompida em `src/data/tabacaria.ts` e `migrations/neon/003_complete_clean_seed.sql` (Bug de parser comprovado):**
   - No produto `7c5fd473-886c-4d4f-8e6c-349b0191857c` (*"Case SADHU Tamanho médio Diversas cores"*), o array `images` continha uma data URI `"data:image/webp;base64,UklGR..."`. Um `.split(',')` na geração do catálogo partiu essa string na vírgula em **dois itens inválidos**:
     - `images[0]`: `"data:image/webp;base64"` (sem payload — falha ao renderizar).
     - `images[1]`: `"UklGRtyZAw..."` (~315 KB de texto Base64 cru sem prefixo `data:`, interpretado pelo navegador como caminho relativo inválido, gerando requisição 404/erro e inflando o bundle JS em ~315 KB).
3. **Ausência de fallback `onError` em 15 de 18 tags `<img>` do sistema:**
   - Apenas `ProductCard.tsx` (L90, L121) e `PWAInstallPrompt.tsx` (L86) tratam falhas de imagem com fallback SVG.
   - `CartDrawer.tsx:407`, `ProductFlavorModal.tsx:111`, `Atendimento.tsx:249` e `AdminPanel.tsx` (L339, L420, L446, L662, L686, L762) exibem imagem quebrada sem tratamento.
4. **URLs externas frágeis e ativo não-imagem:**
   - 10 referências apontam para domínios externos de terceiros (Mercado Livre, Google `encrypted-tbn0.gstatic.com`, CDN Loja Integrada), sujeitos a expiração ou hotlink block.
   - `index.html:23,32` referencia `og:image` / `twitter:image` de domínio alheio (`https://tabacariacalixto.com.br/og-image.png`).
   - Existe 1 arquivo de vídeo `.mov` (`tabacaria/0.8598056416036.mov`, 27,71 MB, assinatura `MOV/MP4`) dentro do pacote de mídia; caso vinculado a `<img>`, não renderiza.

---

### Erro 4 — Geração e impressão do comprovante não foram concluídas

**Causa Primária (Comprovada em código e teste isolado):**
- Em `src/pages/operacao/Atendimento.tsx:113-143`, a chamada `printReceipt(created)` só ocorre **após** o retorno bem-sucedido de `await createOrder(...)`.
- Como `OrderContext.tsx:63` lança `Error('Sem conexão configurada. O pedido não foi gravado.')` antes de qualquer gravação, o fluxo cai imediatamente no bloco `catch` (`Atendimento.tsx:149-150`), exibe `alert(...)` e **nunca executa `printReceipt()`**.
- Adicionalmente, em `isOfflineMode = true`, `OrderContext.tsx:21` desabilita a sincronização de pedidos (`fetchOrders`), mantendo a lista operacional vazia e impedindo também a reimpressão via `OrderCard.tsx`.

**Causas Secundárias / Fragilidades de Compatibilidade no Módulo de Impressão (Comprovadas):**
Mesmo após restaurar a conexão com o Neon, `src/utils/printReceipt.ts` apresenta falhas estruturais de compatibilidade com navegadores modernos:
1. **Bloqueio de pop-up pós-`await` (`Atendimento.tsx:113` → `printReceipt.ts:163`):** `window.open('', '_blank', ...)` é chamado **depois** de uma requisição assíncrona (`await createOrder(...)`). Em Chrome, Edge, Safari e iOS, a janela de "ativação do usuário" (*user gesture*) expira durante o `await`, fazendo o navegador bloquear o pop-up (`window.open` retorna `null`) e disparar `alert('Por favor, permita pop-ups para imprimir o comprovante.')`.
2. **Fechamento prematuro e race condition (`printReceipt.ts:382-389`):** o script injetado via `document.write()` usa:
   ```js
   window.onload = function() {
     setTimeout(function() {
       window.print();
       window.close();
     }, 300);
   }
   ```
   Em navegadores móveis e versões recentes do Safari/Chrome, `window.print()` pode ser não-bloqueante, fazendo `window.close()` fechar a janela antes do usuário confirmar a impressão; além disso, `window.onload` pode não disparar de forma consistente após `document.write()`/`document.close()` em alguns contextos.
3. **Ausência de sanitização em campos opcionais:** se `order.order_number` for indefinido, imprime `SENHA #undefined`; se `order.created_at` for inválido, imprime `Invalid Date`.

---

### Problemas Estruturais Adicionais Descobertos na Auditoria

1. **Função SQL `public.save_order_atomic` ausente das migrações do Neon (`migrations/neon/`):**
   - `migrations/neon/001_secure_auth_and_rls.sql:106-108` executa `REVOKE/GRANT EXECUTE ON FUNCTION public.save_order_atomic(...)`, **pressupondo que a função já exista**.
   - `migrations/neon/002_public_checkout.sql:126` invoca `public.save_order_atomic(...)`.
   - `migrations/neon/003_complete_clean_seed.sql` cria ENUMs, tabelas, índices e dados, mas **não cria `save_order_atomic`**. A definição dessa função só existe no diretório legado `supabase/migrations/003_atomic_order_operations.sql`. Se o banco Neon foi criado apenas com `migrations/neon/*`, **toda tentativa de criar, editar ou cancelar pedido falhará no banco** mesmo com as variáveis da Vercel corrigidas.
2. **Políticas RLS para leitura pública do catálogo no Neon (`001_secure_auth_and_rls.sql`):**
   - As políticas `SELECT` de `products`, `categories`, `settings` e `global_options` foram concedidas apenas para a role `authenticated` (`TO authenticated`). Depende de verificação no ambiente Neon se o modo `allowAnonymous: true` do `@neon/neon-js` autentica visitantes com a role `authenticated` ou `anonymous` — se usar `anonymous`, o catálogo público receberá lista vazia (RLS sem policy para `anonymous`).
3. **Falta de distinção entre tipos de erro na camada de persistência:**
   - `OrderContext.tsx:9-10` não diferencia falha de conexão/DNS, erro 401/403 (autenticação/RLS), função RPC inexistente (`PGRST202`/`42883`) e erro de validação de negócio (`P0001`), expondo mensagens técnicas cruas (ex.: `"Failed to fetch"`, `"permission denied..."`).
   - `CancelOrderModal.tsx:47-48` e `EditOrderModal.tsx:175-177` descartam a mensagem de erro recebida e exibem textos genéricos, ocultando a causa real.
4. **Exposição de credenciais/senhas padrão no código e scripts:**
   - `scripts/sync-tabacaria.mjs:3` contém uma chave JWT `anon` do antigo projeto Supabase em texto plano (valor omitido neste relatório).
   - Senhas/PINs padrão de acesso administrativo/operacional estão hardcoded no código cliente (`src/pages/AdminLogin.tsx:11`, `src/context/AuthContext.tsx:42-44`, `src/components/operacao/CancelOrderModal.tsx:35`, `src/pages/AdminPanel.tsx:50-55`). Em `AuthContext.tsx:44`, qualquer PIN com 4 ou mais caracteres (`cleanPin.length >= 4`) é aceito para setores não-ADMIN em modo offline.
   - `VITE_ADMIN_PASSWORD` usa prefixo `VITE_`, o que embute o valor em texto claro no JavaScript público servido ao navegador.

---

## 2. Arquivos e Funções Envolvidos

| Área | Arquivo | Função / Trecho | Papel no Problema |
| :--- | :--- | :--- | :--- |
| **Conexão Neon** | `src/lib/supabase.ts` | `useNeon`, `isOfflineMode`, `createNeonClient` (L1–23) | Define `isOfflineMode = !neonUrl \|\| !neonAuthUrl`; injeta URLs placeholder quando variáveis `VITE_NEON_*` faltam no build; ignora `VITE_DATA_PROVIDER`. |
| **Configuração Env** | `.env`, `.env.example` | `VITE_NEON_URL`, `VITE_NEON_AUTH_URL`, `VITE_DATA_PROVIDER` | Variáveis Neon vazias no `.env`; `VITE_DATA_PROVIDER` obsoleta. |
| **Persistência Pedidos** | `src/context/OrderContext.tsx` | `OrderProvider`, `mutate`, `errorMessage` (L9–95) | Lança `"Sem conexão configurada. O pedido não foi gravado."` (L63); desativa `fetchOrders` em offline (L21); não tipa/classifica erros de rede vs auth vs validação. |
| **Checkout PDV** | `src/pages/operacao/Atendimento.tsx` | `handleCheckout` (L107–155) | Acopla `printReceipt(created)` após `await createOrder(...)` (bloqueia impressão se falhar e dispara pop-up blocker após `await`). |
| **Checkout Online** | `src/components/CartDrawer.tsx` | `handleCheckout` (L168–244) | Chama `createOrder(...)` (propaga `"Sem conexão configurada"`); log ainda referencia `"Supabase"` (L237). |
| **Edição/Cancelamento** | `src/components/operacao/EditOrderModal.tsx` / `CancelOrderModal.tsx` | `handleSave` (L169–177) / `handleCancel` (L43–51) | Mascaram erro real de persistência em mensagem genérica; validação de senha local hardcoded em `CancelOrderModal.tsx:35`. |
| **Catálogo & Cache** | `src/context/DataContext.tsx` | `DataProvider`, `getInitialProducts`, `fetchData`, `uploadFile` (L15–143, L297–316) | Em `isOfflineMode = true`, retorna dados estáticos/localStorage silenciosamente; logs ainda citam `"Supabase"` (L131, L203, L260). |
| **Auth / Guardas** | `src/context/AuthContext.tsx`, `src/pages/AdminLogin.tsx`, `src/components/operacao/OperacaoAuthGuard.tsx`, `src/pages/AdminPanel.tsx` | `loginOpEmployee`, `handleLogin`, guardas de rota | Em `isOfflineMode = true`, liberam entrada com senha/PIN local sem alertar que a gravação no banco está inoperante. |
| **Imagens / URLs** | `src/data/adega.ts`, `src/data/tabacaria.ts`, `migrations/neon/003_complete_clean_seed.sql`, `dist/assets/index-*.js` | Catálogos e seed SQL | 327 URLs apontando para `ksabsgoaofxuqkdxnblp.supabase.co` + 1 array Base64 quebrado em `tabacaria.ts:505-507` e `003_complete_clean_seed.sql:411`. |
| **Renderização `<img>`** | `src/components/ProductCard.tsx`, `CartDrawer.tsx`, `ProductFlavorModal.tsx`, `Atendimento.tsx`, `AdminPanel.tsx` | Elementos `<img>` | 15 de 18 `<img>` não possuem handler `onError` de fallback. |
| **Upload Servidor** | `api/upload.ts` | `handler` (`GET`, `POST`) | Requer 5 variáveis `NEON_STORAGE_*` server-side; fora do `include` dos `tsconfig*.json`. |
| **Impressão** | `src/utils/printReceipt.ts`, `src/components/operacao/OrderCard.tsx` | `processReceiptData`, `printReceipt`, `handlePrint` | Uso de `window.open` pós-`await`, `document.write` + `window.onload` + `window.close()` imediato, 6 erros de ESLint. |
| **Migrações Neon** | `migrations/neon/001_secure_auth_and_rls.sql`, `002_public_checkout.sql`, `003_complete_clean_seed.sql` | RPCs e RLS | Ausência da definição de `public.save_order_atomic` em `migrations/neon/`; ausência de policy explícita `SELECT` para `anonymous`. |
| **Scripts Legados** | `scripts/sync-tabacaria.mjs`, `scripts/test-orders.mjs`, `supabase/*` | Sincronização e testes antigos | URL e JWT hardcoded do Supabase (`sync-tabacaria.mjs:3`); `test-orders.mjs` depende de `supabase/migrations/`. |

---

## 3. Evidências dos Testes

Todos os testes foram executados em ambiente isolado (scripts temporários fora do repositório, sem alterar o banco de produção e preservando o repositório limpo).

### 3.1. Estado do Repositório e Artefatos de Build
- `git rev-list --left-right --count origin/main...HEAD` → `0 0` (`main` sincronizada com `origin/main` no commit `059bff6`).
- Verificação de `.env` (sem exibição de valores):
  - `VITE_NEON_URL`: `EMPTY`
  - `VITE_NEON_AUTH_URL`: `EMPTY`
  - `VITE_DATA_PROVIDER`: `SET` (obsoleta, não lida em `src/`)
  - `VITE_ADMIN_PASSWORD`: `SET`
- Inspeção de `dist/`:
  - `dist/assets/index-CcPKnHGH.js`: `placeholder_neon=True`, `supabase_co_count=327`, `real_neon_url=False`
  - `dist/assets/index-legacy-NLTeuPse.js`: `placeholder_neon=True`, `supabase_co_count=327`, `real_neon_url=False`

### 3.2. Verificação DNS e Integridade dos Arquivos Recuperados
- **Resolução DNS passiva (`ksabsgoaofxuqkdxnblp.supabase.co`):**
  - Resultado: `FAILED: gaierror [Errno 11001] getaddrinfo failed` (comprova `ERR_NAME_NOT_RESOLVED`).
- **Integridade de `storage_recovered/` (verificação por magic bytes):**
  - Total de arquivos verificados: **352**
  - Assinaturas válidas: `138 JPEG`, `165 WEBP`, `48 PNG`, `1 MOV/MP4` (`tabacaria/0.8598056416036.mov`).
  - Arquivos vazios ou corrompidos: **0**.
  - Cruzamento contra URLs de storage em `adega.ts` (165 únicas), `tabacaria.ts` (157 únicas) e `003_complete_clean_seed.sql` (322 únicas): **0 arquivos ausentes em `storage_recovered/`**.

### 3.3. TypeScript, ESLint e Testes Existentes
- **TypeScript (`tsconfig.app.json` e `tsconfig.node.json`):**
  - `npx tsc --noEmit -p tsconfig.app.json` → **PASS (exit 0)**
  - `npx tsc --noEmit -p tsconfig.node.json` → **PASS (exit 0)**
  - *Ressalva:* `"strict": true` não está habilitado e `api/upload.ts` não está incluído em nenhum `tsconfig`.
- **ESLint (`npm run lint`):**
  - **FAIL (exit 1) — 18 problemas (17 erros, 1 warning):**
    - `src/components/ProductGrid.tsx`: 1 erro (`react-refresh/only-export-components` em L9).
    - `src/context/DataContext.tsx`: 10 erros (`@typescript-eslint/no-unused-vars` em L22, L33, L102, L116; `no-empty` em L22, L33, L102, L116; `@typescript-eslint/no-explicit-any` em L62, L65) + 1 warning (`react-hooks/exhaustive-deps` em L142).
    - `src/utils/printReceipt.ts`: 6 erros (`no-useless-escape` em L57 [3x]; `no-useless-assignment` em L105, L106, L108).
- **Testes existentes no repositório (`scripts/test-*.mjs`):**
  - Execução direta no ambiente local (`Node v20.19.0`) falha com `ERR_UNKNOWN_FILE_EXTENSION` / `bad option: --experimental-strip-types`, pois os scripts importam `.ts` diretamente (requer Node 22.6+ ou transpilação).
  - Após transpilação isolada dos utilitários em diretório temporário (`scratch/`):
    - `scripts/test-print-receipt.mjs` → **PASS (exit 0)** — 5 cenários + auxiliares monetários aprovados.
    - `scripts/test-catalog.mjs` → **PASS (exit 0)** — retry, falhas independentes, paginação e abort por timeout aprovados.
    - `scripts/test-order-attempt.mjs` → **PASS (exit 0)** — UUID estável em retry, isolamento por loja e storage corrompido aprovados.
  - `scripts/test-orders.mjs` não foi executado por exigir instalação externa (`@electric-sql/pglite` em `../adega-db-test`) e ainda referenciar exclusivamente `supabase/migrations/`.

### 3.4. Reprodução Isolada com Dados Fictícios (`TESTE`)
Executada suíte automatizada isolada (`test_fictitious_repro.mjs` em diretório temporário, exit `0`, sem tocar banco ou impressora):
1. **Conexão Neon:** comprovado que ausência de `VITE_NEON_URL` ou `VITE_NEON_AUTH_URL` força `isOfflineMode = true` e ativa `placeholder-neon.example.com`.
2. **Persistência e Classificação de Erros:**
   - Modo offline reproduziu exatamente: `"Sem conexão configurada. O pedido não foi gravado."`
   - Erro de rede (`TypeError: Failed to fetch`) retornou `"Failed to fetch"` sem classificação amigável.
   - Erro de permissão (`42501 permission denied for function save_order_atomic`) retornou mensagem técnica do PostgreSQL sem diferenciar autenticação/permissão.
   - Erro de validação (`P0001 Produto sem estoque suficiente.`) foi propagado corretamente.
   - Erro HTTP sem `.message` (`{ status: 503 }`) caiu no fallback genérico.
3. **Fluxo PDV (`Atendimento` → `createOrder` → `printReceipt`):** comprovado que a exceção em `createOrder` interrompe o fluxo antes de alcançar `printReceipt()`, mantendo o comprovante sem geração.
4. **Geração de Comprovante Fictício (`TESTE`):**
   - Pedido fictício `#99999` (`TESTE - CLIENTE FICTICIO (NAO COMERCIAL)`, nota `DOCUMENTO DE TESTE ISOLADO - SEM VALOR FISCAL OU COMERCIAL`, itens `PRODUTO FICTICIO TESTE A` com desconto R$ 15,00 e `PRODUTO FICTICIO TESTE B <script>alert(1)</script>`).
   - `processReceiptData()` validou corretamente subtotal R$ 100,00, desconto R$ 15,00 e total R$ 85,00.
   - `printReceipt()` gerou HTML válido (6.590 bytes) com escape adequado contra XSS (`&lt;script&gt;...`).
   - Reproduzido o cenário de pop-up bloqueado (`window.open` retornando `null`): exibiu `"Por favor, permita pop-ups para imprimir o comprovante."`.
   - Reproduzidos edge cases: `order_number: undefined` gera `SENHA #undefined`; `created_at` inválido gera `Invalid Date`.

---

## 4. Classificação dos Problemas

### Críticos
| ID | Problema | Impacto |
| :-: | :--- | :--- |
| **C1** | `VITE_NEON_URL` / `VITE_NEON_AUTH_URL` ausentes no build publicado (`isOfflineMode = true`) | Bloqueia 100% das gravações de operações (`"Sem conexão configurada. O pedido não foi gravado."`), impede sincronização e trava a impressão pós-finalização. |
| **C2** | 327 URLs de mídia apontando para domínio morto (`ksabsgoaofxuqkdxnblp.supabase.co`) no código, build e seed SQL | Gera dezenas de `ERR_NAME_NOT_RESOLVED` no console e impede o carregamento das imagens de produtos e categorias em produção. |
| **C3** | Função `public.save_order_atomic` ausente em `migrations/neon/` | Mesmo com Neon conectado, qualquer chamada de criação/edição/cancelamento via RPC falhará se a função não tiver sido instalada manualmente no Neon. |
| **C4** | Exposição de chave JWT do Supabase em `scripts/sync-tabacaria.mjs:3` e credenciais/PINs padrão hardcoded no frontend (`VITE_ADMIN_PASSWORD` + fallback local) | Risco direto de segurança, acesso não autorizado em modo degradado e vazamento de segredos em código/bundle cliente. |

### Altos
| ID | Problema | Impacto |
| :-: | :--- | :--- |
| **A1** | Modo offline silencioso com liberação de login local (`AdminLogin`, `OperacaoAuthGuard`, `DataContext`) | Ilude o operador a usar o PDV desconectado do banco, descobrindo a falha apenas no momento de gravar. |
| **A2** | Impressão via `window.open` chamada após `await createOrder` + `window.close()` imediato após `window.print()` | Bloqueio de pop-up em navegadores modernos (especialmente Safari/iOS e Chrome mobile) e fechamento da janela antes da impressão concluir. |
| **A3** | String Base64 quebrada por `.split(',')` no array `images` do produto `7c5fd473-...` em `tabacaria.ts` e `003_complete_clean_seed.sql` | Gera requisição de imagem inválida, erro visual no slider e ~315 KB de lixo no bundle JS e no banco. |
| **A4** | Ausência de tratamento tipado para erros de rede, autenticação/RLS e validação em `OrderContext.tsx`, `CancelOrderModal.tsx` e `EditOrderModal.tsx` | Dificulta diagnóstico em produção e oculta falhas de sessão expirada ou permissão negada. |
| **A5** | Incerteza nas políticas RLS de leitura pública (`SELECT` em `001_secure_auth_and_rls.sql` restrito a `authenticated`) | Pode resultar em catálogo vazio para visitantes anônimos caso o Neon Auth atribua role `anonymous` em vez de `authenticated`. |

### Médios
| ID | Problema | Impacto |
| :-: | :--- | :--- |
| **M1** | 15 de 18 tags `<img>` sem handler `onError` (incluindo `CartDrawer`, `Atendimento`, `ProductFlavorModal`, `AdminPanel`) | Exibição de ícones de imagem quebrada na interface quando alguma URL externa/storage falha. |
| **M2** | 18 problemas no ESLint (17 erros, 1 warning) e `api/upload.ts` fora dos `tsconfig*.json` | Qualidade comprometida e ausência de verificação estática no endpoint serverless de upload. |
| **M3** | Incompatibilidade dos scripts `scripts/test-*.mjs` com Node 20 (importam `.ts` sem runner) e `scripts/test-orders.mjs` ainda acoplado a `supabase/migrations/` | Impede execução rápida de regressão automatizada no ambiente local/CI atual. |
| **M4** | Resquícios obsoletos: `VITE_DATA_PROVIDER` em `.env.example`, logs citando `"Supabase"`, arquivo não utilizado `src/data.ts`, `og:image` apontando para domínio de terceiros em `index.html`, aviso do `vite@8.0.10` + `@vitejs/plugin-legacy` (`oxc` minifier) e 1 arquivo `.mov` misturado no pacote de imagens | Confusão operacional, warnings de build e metadados sociais incorretos. |

---

## 5. Recomendações de Correção

### Fase 1 — Conexão Neon e Esquema SQL (Prioridade Máxima)
1. **Validar e configurar variáveis na Vercel (Production e Preview):**
   - Configurar `VITE_NEON_URL` e `VITE_NEON_AUTH_URL` (remover `VITE_DATA_PROVIDER` e não usar `VITE_NEON_MIGRATION_AUTH_URL` sem necessidade).
   - Configurar as 5 variáveis server-side em `api/upload.ts`: `NEON_STORAGE_DATA_API_URL`, `NEON_STORAGE_API_TOKEN`, `NEON_STORAGE_PROJECT_ID`, `NEON_STORAGE_BRANCH_ID`, `NEON_STORAGE_PUBLIC_BASE`.
   - Realizar **redeploy com rebuild limpo** (sem cache de build) após configurar as `VITE_*`.
2. **Completar a sequência de migrações em `migrations/neon/`:**
   - Incluir explicitamente a criação idempotente (`CREATE OR REPLACE FUNCTION public.save_order_atomic(...)`) antes de `001_secure_auth_and_rls.sql` e `002_public_checkout.sql`.
   - Verificar no Neon qual role o JWT anônimo de `@neon/neon-js` recebe (`authenticated` vs `anonymous`) e garantir `SELECT` nas tabelas públicas (`products`, `categories`, `settings`, `global_options`) para essa role, mantendo escritas bloqueadas para anônimos.
   - Garantir que o perfil `ADMIN` exista em `public.profiles` vinculado ao `user_id` do Neon Auth.

### Fase 2 — Migração Definitiva de Mídias e Eliminação de `supabase.co`
3. **Hospedar os 352 arquivos íntegros de `storage_recovered/`** em um provedor de storage público ativo (Neon Object Storage via `scripts/sync_storage_to_neon.mjs`, ou bucket público S3/Cloudflare R2 com HTTPS e CORS/Cache-Control adequados), avaliando separadamente o vídeo `.mov` de 27,71 MB.
4. **Reescrever todas as URLs de mídia** substituindo o prefixo `https://ksabsgoaofxuqkdxnblp.supabase.co/storage/v1/object/public/products/` pela nova URL pública base em:
   - Banco de dados Neon (`public.products.image`, `public.products.images`, `public.categories.image`).
   - `migrations/neon/003_complete_clean_seed.sql`.
   - `src/data/adega.ts` e `src/data/tabacaria.ts`.
5. **Corrigir o registro corrompido** do produto `7c5fd473-886c-4d4f-8e6c-349b0191857c` removendo o par quebrado `"data:image/webp;base64"` + `"UklGR..."` do campo `images` e apontando para o arquivo `.webp` válido no novo storage.
6. **Invalidar cache antigo do navegador (`localStorage`):** versionar as chaves `vado_cached_products_v2_<storeId>` / `vado_cached_categories_v2_<storeId>` em `DataContext.tsx` (ou descartar itens em cache que contenham `supabase.co`).
7. **Adicionar componente/fallback `onError` padronizado** nos demais 15 elementos `<img>` e corrigir `og:image`/`twitter:image` em `index.html`.

### Fase 3 — Resiliência de Persistência, UX de Conexão e Impressão
8. **Tornar falha de configuração visível e explícita:** exibir banner claro quando `isOfflineMode = true` em vez de permitir uso silencioso no PDV/Admin até a hora de gravar.
9. **Classificar erros em `OrderContext.tsx` e propagar nos modais:**
   - Distinguir explicitamente: (a) configuração ausente (`isOfflineMode`), (b) erro de rede/timeout (`TypeError`, HTTP 5xx), (c) erro de autenticação/permissão (`401`/`403`/`42501` — orientar novo login), (d) função RPC ausente (`PGRST202`/`42883`), e (e) erro de validação de negócio (`P0001`).
   - Propagar `err.message` em `CancelOrderModal.tsx` e `EditOrderModal.tsx`.
10. **Corrigir a impressão de comprovantes (`src/utils/printReceipt.ts` e `Atendimento.tsx`):**
    - Substituir a abordagem de `window.open()` pós-`await` por **impressão via `<iframe>` oculto** na própria página (não sofre bloqueio de pop-up após chamadas assíncronas e funciona de forma consistente em Chrome, Edge e Safari), ou abrir a janela sincronamente no evento de clique antes do `await` e preenchê-la depois.
    - Substituir `window.close()` imediato por listener `onafterprint` (com limpeza segura do iframe/janela após conclusão).
    - Tratar defensivamente `order_number` ausente e `created_at` inválido.

### Fase 4 — Segurança, Qualidade e Higiene do Repositório
11. **Remover segredos e credenciais hardcoded:**
    - Remover `scripts/sync-tabacaria.mjs` (ou retirar a chave JWT hardcoded) e rotacionar qualquer credencial ainda ativa.
    - Eliminar `VITE_ADMIN_PASSWORD` e senhas/PINs padrão hardcoded no código cliente para ambientes de produção.
12. **Corrigir os 17 erros e 1 warning de ESLint**, incluir `api/` na checagem TypeScript, remover `src/data.ts` se não utilizado, atualizar mensagens de log de `"Supabase"` para `"Neon"`, configurar runner compatível com Node 20 (ou padronizar Node 22 LTS via `engines`) para os scripts de teste e atualizar `vite` para `>= 8.1.4` para eliminar o aviso de minificação legacy.

---

## 6. Riscos e Dependências

| Risco / Dependência | Descrição |
| :--- | :--- |
| **Rebuild obrigatório na Vercel** | Alterar variáveis `VITE_*` na Vercel **não** atualiza o JavaScript já publicado; exige novo build completo. |
| **Ordem das migrações no Neon** | `001_secure_auth_and_rls.sql` e `002_public_checkout.sql` dependem da existência prévia de `public.save_order_atomic`. Aplicar fora de ordem ou sem essa função quebra toda escrita de pedidos. |
| **Disponibilidade do Neon Storage / CDN** | A resolução de `ERR_NAME_NOT_RESOLVED` depende da escolha, provisionamento e acesso público HTTPS do bucket que hospedará os 352 arquivos de `storage_recovered/`. |
| **Cache persistente nos dispositivos dos usuários** | Mesmo após corrigir banco e frontend, navegadores com `vado_cached_products_*` salvo continuarão requisitando `supabase.co` até a invalidação/versionamento do cache. |
| **Compatibilidade de impressora térmica 80mm** | Alterar `printReceipt.ts` para `iframe` oculto preserva o CSS `@page { size: 80mm auto }`, mas exige teste físico na impressora térmica do estabelecimento após a correção. |
| **Provisionamento de usuários no Neon Auth** | Ao desativar o fallback offline com PIN local, os operadores precisarão de contas reais no Neon Auth com linha correspondente em `public.profiles` (`role = 'ADMIN'`). |

---

## 7. Testes Necessários Antes de Qualquer Publicação

Todos os testes abaixo devem ser executados em ambiente de homologação/preview com **dados fictícios (`TESTE`)** antes de promover para produção:

1. **Verificação estática e qualidade (obrigatório em CI/local):**
   - `npm run lint` → 0 erros.
   - `npx tsc -b` (incluindo `api/upload.ts`) → 0 erros.
   - `npm run build` → conferir via grep no `dist/` gerado:
     - `0` ocorrências de `placeholder-neon.example.com`.
     - `0` ocorrências de `supabase.co`.
     - `0` ocorrências de strings Base64 quebradas (`"data:image/webp;base64"` isolado).
2. **Verificação de configuração e saúde do backend (somente leitura):**
   - `GET /api/upload` no deploy de Preview retornando `HTTP 200 { "status": "configured" }`.
   - `node scripts/audit_neon_readonly.mjs` apontando para a Data API de homologação confirmando contagem e paridade de `categories`, `products` e `orders`.
   - Consulta SQL somente leitura no Neon confirmando presença de `public.save_order_atomic`, `public.place_public_order`, políticas RLS e ausência de URLs `supabase.co` em `products` e `categories`.
3. **Testes automatizados isolados (dados fictícios):**
   - Executar `test-print-receipt`, `test-catalog`, `test-order-attempt` e suíte de testes de persistência (offline, rede, 401/403, validação `P0001`, sucesso).
   - Validar em PostgreSQL isolado (ex.: PGlite ou branch temporária do Neon) a execução completa da sequência de migrações `migrations/neon/` do zero (incluindo `save_order_atomic` + `place_public_order` + RLS).
4. **Validação no navegador em ambiente de Preview (com dados fictícios):**
   - Abrir `/adega` e `/tabacaria` com aba anônima e com cache antigo simulado no `localStorage`: confirmar **0 erros `ERR_NAME_NOT_RESOLVED`** na aba Network/Console e carregamento de 100% das imagens.
   - Validar o produto `7c5fd473-886c-4d4f-8e6c-349b0191857c` no slider de imagens.
   - Testar login administrativo real via Neon Auth em `/admin` e acesso a `/operacao/adega` e `/operacao/tabacaria`.
   - Executar geração e pré-visualização de impressão de um documento fictício marcado como `TESTE` em Chrome Desktop, Chrome Mobile e Safari/iOS (verificando ausência de bloqueio de pop-up, layout 80mm e fechamento apenas pós-impressão).
   - Confirmar que nenhuma operação comercial real ou de teste permaneça gravada no banco antes da liberação final.
