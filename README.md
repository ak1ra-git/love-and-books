# Story & Books

> *"Nossa estante, nossas histórias."*

Biblioteca digital particular (PWA) feita para casal, com suporte a livros, e-books, mangás e manhwas, usando Next.js (App Router), Tailwind CSS, Drizzle ORM e PostgreSQL na Neon.

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha:

- `DATABASE_URL`: string de conexão do PostgreSQL na Neon (nunca use `NEXT_PUBLIC_`).
- `SESSION_SECRET`: segredo aleatório com **pelo menos 32 caracteres** para assinar o cookie `httpOnly` de sessão.
  - Gere com: `openssl rand -base64 32`
  - Use um valor **diferente** entre o `.env.local` e as variáveis de ambiente da Vercel.
- `COUPLE_PIN`: PIN numérico de **6 dígitos** usado pelos scripts `db:seed` e `pin:set`.
- `GOOGLE_BOOKS_API_KEY` *(opcional)*: aumenta o limite de consultas à API do Google Books.

## Configuração inicial e definição do PIN

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Aplique as migrações e crie os perfis iniciais:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
3. Defina ou redefina o PIN de 6 dígitos direto no banco usando a variável `COUPLE_PIN` (nunca passe o PIN como argumento na linha de comando):
   ```bash
   # PowerShell:
   $env:COUPLE_PIN="123456"; npm run pin:set

   # Bash / macOS / Linux:
   COUPLE_PIN=123456 npm run pin:set
   ```
   > **Importante:** em produção (`NODE_ENV=production`), a tela `/entrar` **não** permite criar PIN aberto no primeiro acesso. Execute `npm run pin:set` contra o banco de produção antes de publicar.
4. Inicie localmente:
   ```bash
   npm run dev
   ```
