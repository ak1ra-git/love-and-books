# Story & Books

> *"Nossa estante, nossas histórias."*  
> *"Cada livro conta uma história. Juntos, construímos a nossa."*

Biblioteca digital particular (**PWA**) feita para um casal acompanhar **livros, e-books, mangás e manhwas** no celular e no computador — sem cadastro por e-mail, protegida por escolha de perfil e PIN do casal.

---

## Stack

- **Framework:** Next.js 16 (App Router, `proxy.ts`, `cacheComponents`) + React 19 + TypeScript estrito
- **Estilo:** Tailwind CSS v4 + `next-themes` (claro/escuro sem flash) + fontes `Fraunces` e `Nunito`
- **Banco de dados:** PostgreSQL na **Neon** + Drizzle ORM + `drizzle-kit` + `@neondatabase/serverless` (`neon-http`)
- **Scanner de ISBN:** `@zxing/browser` (compatível com Android Chrome e iOS Safari)
- **Catálogos externos (server-only):** Google Books API e AniList GraphQL API
- **Deploy:** Vercel

---

## Variáveis de ambiente

Copie `.env.example` para `.env.local` (ambiente local) e configure:

- `DATABASE_URL`: connection string do PostgreSQL na Neon (**nunca** use o prefixo `NEXT_PUBLIC_`).
- `SESSION_SECRET`: segredo aleatório com **pelo menos 32 caracteres** para assinar o cookie `httpOnly` de sessão.
  - Gere com: `openssl rand -base64 32`
  - **Importante:** use um valor **diferente** entre o `.env.local` local e a Vercel em produção.
- `COUPLE_PIN`: PIN numérico de **6 dígitos** usado pelos scripts `db:seed` (opcional) e `pin:set` (obrigatório).
- `GOOGLE_BOOKS_API_KEY` *(opcional)*: aumenta o limite de buscas na Google Books API.

---

## Scripts disponíveis

| Script | O que faz |
|---|---|
| `npm run dev` | Sobe o servidor de desenvolvimento |
| `npm run build` | Gera o build de produção |
| `npm run start` | Executa o build de produção localmente |
| `npm run lint` | Roda o ESLint |
| `npm run db:generate` | Gera novas migrações SQL do Drizzle |
| `npm run db:migrate` | Aplica as migrações no banco `DATABASE_URL` |
| `npm run db:studio` | Abre o Drizzle Studio para inspecionar o banco |
| `npm run db:seed` | Cria os 2 perfis iniciais (idempotente) |
| `npm run pin:set` | Define ou redefine o PIN de 6 dígitos via `COUPLE_PIN` |
| `npm run db:restore -- arquivo.json` | Restaura um backup JSON de forma idempotente com confirmação |
| `npm run icons:generate` | Gera os ícones PNG do PWA em `public/icons/` |

---

## Como definir ou redefinir o PIN do casal

Por segurança, em produção (`NODE_ENV=production`) a tela `/entrar` **não** permite cadastrar PIN aberto pela web. O script `pin:set` lê exclusivamente a variável `COUPLE_PIN` (nunca argumentos de linha de comando):

```powershell
# PowerShell (local ou apontando DATABASE_URL para a Neon de produção)
$env:COUPLE_PIN="123456"; npm run pin:set
```

```bash
# Bash / macOS / Linux
COUPLE_PIN=123456 npm run pin:set
```

Também é possível alterar o PIN depois em **Configurações → Alterar PIN do casal** (o que invalida automaticamente sessões de outros aparelhos via `session_version`).

---

## Como fazer backup e restaurar

### Exportar pelo app (`/configuracoes`)
- **Baixar backup (JSON):** exporta perfis, obras, estante, logs de progresso, frases, metas, recomendações, leituras em dupla e comentários em `story-and-books-backup-AAAA-MM-DD.json`. Nunca exporta hash de PIN, `session_version` nem segredos.
- **Baixar estante (CSV):** exporta a estante formatada em UTF-8 com BOM (`story-and-books-estante-AAAA-MM-DD.csv`) para abrir no Excel mantendo todos os acentos.

### Restaurar por linha de comando
```bash
npm run db:restore -- story-and-books-backup-2026-11-27.json
```
O comando lê o arquivo, exibe o resumo de quantos registros serão processados e pede confirmação (`s/N`) antes de gravar de forma idempotente (`onConflictDoNothing`).

---

## Checklist de deploy (Neon + Vercel)

1. **Criar banco na Neon:** crie o projeto (ex.: `story-and-books`) e copie a `DATABASE_URL` (`?sslmode=require`).
2. **Rodar migração, seed e PIN contra o banco de produção ANTES de publicar:**
   ```powershell
   # Com DATABASE_URL apontando para a Neon de produção:
   npm run db:migrate
   npm run db:seed
   $env:COUPLE_PIN="SEU_PIN_DE_6_DIGITOS"; npm run pin:set
   ```
3. **Configurar variáveis na Vercel (Settings → Environment Variables):**
   - `DATABASE_URL` (string da Neon)
   - `SESSION_SECRET` (gerado com `openssl rand -base64 32`, diferente do local)
   - `GOOGLE_BOOKS_API_KEY` *(opcional)*
4. **Região da função na Vercel:** em **Settings → Functions → Function Region**, escolha a região mais próxima da região do seu projeto na Neon (ex.: `iad1`/`cle1` para Neon US East, ou `gru1` se Neon estiver em São Paulo).
5. **Domínio personalizado *(opcional)*:** adicione em **Settings → Domains** (o HTTPS é automático e necessário para câmera e PWA).

---

## Roteiro de teste final após publicar

1. **Instalação PWA no Android (Chrome):** abra a URL em `https://...` → menu `⋮` → **Instalar app** → confirme que abre sem barra do navegador.
2. **Instalação PWA no iPhone (Safari):** abra a URL no Safari → **Compartilhar** → **Adicionar à Tela de Início** → abra pelo ícone instalado.
3. **Login e perfis:** acesse `/entrar`, confirme que não há criação aberta de PIN, entre com um perfil + PIN de 6 dígitos e recarregue para validar que a sessão persiste.
4. **Scanner de ISBN (HTTPS):** acesse **Explorar → Scanner ISBN** nos dois celulares, teste a leitura pela câmera traseira no código de barras de um livro físico e salve na estante.
5. **Progresso, notas e casal:** atualize páginas/capítulos (`+1`), salve uma frase favorita, alterne de perfil em **Configurações → Trocar**, envie uma recomendação e valide que o outro perfil recebe.
6. **Backup:** em **Configurações**, baixe o **JSON** e o **CSV** e confirme que os arquivos abrem normalmente (e sem campos de PIN).
