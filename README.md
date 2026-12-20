# Mercado Deals AI

Painel operacional para organizar ofertas do Mercado Livre e Shopee, com geração de links afiliados, fila de publicação, OAuth Meta e aprovação humana obrigatória. Não há scraping: integrações dependem de APIs oficiais ou fontes explicitamente autorizadas.

## Executar localmente

Requer Node.js 20 ou superior.

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Abra http://localhost:3000. Sem `DATABASE_URL`, o painel usa dados mock e identifica esse modo na interface. Para persistência, configure um Postgres em `.env.local`:

```powershell
npm run db:generate
npm run db:push
npm run dev
```

`db:push` é destinado ao desenvolvimento local. Para produção, crie e aplique migrações Prisma revisadas.

## Variáveis e integrações

- **Postgres:** configure `DATABASE_URL`. Ofertas, credenciais cifradas, fila e auditoria usam Prisma.
- **Meta OAuth:** configure `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI` e `META_GRAPH_API_VERSION`. Cadastre exatamente a URI de callback do `.env.local` no app Meta e solicite as permissões de leitura de Páginas e contas profissionais, além das permissões de publicação necessárias. O app Meta pode exigir revisão dessas permissões.
- **Cifra dos tokens:** gere uma chave independente com `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"` e guarde-a em `META_TOKEN_ENCRYPTION_KEY`. Os tokens são cifrados com AES-256-GCM antes de serem salvos no banco; a chave nunca deve ser commitada. Faça backup seguro e re-cifre os dados antes de trocar a chave.
- **Sugestões de copy:** `OPENAI_API_KEY` é usada exclusivamente em `/api/copy`; `OPENAI_MODEL` é opcional. A geração envia somente nome, categoria e preço do produto.

`META_APP_SECRET`, `OPENAI_API_KEY` e `META_TOKEN_ENCRYPTION_KEY` são usados apenas no servidor. Nunca os prefixe com `NEXT_PUBLIC_`. `.env.local` e `.local/` são ignorados pelo Git.

## Fluxo e compliance

- `OfferSource` é o contrato único de integração de ofertas. `MockOfferSource` fornece os exemplos; `PrismaOfferSource` persiste entradas manuais, incluindo um link de afiliado informado pelo operador. Nenhuma API do Mercado Livre é presumida.
- OAuth Meta começa em `/api/meta/connect`, retorna por `/api/meta/callback` e usa cookie `state` HttpOnly para proteção CSRF. Tokens de usuário e de Página ficam cifrados no banco; `/api/meta/status` retorna somente IDs e nomes de contas, sem tokens.
- Somente Instagram profissional vinculado e Página do Facebook conectados aparecem como destinos elegíveis. Uma oferta também precisa de um link de afiliado válido, e o operador deve confirmar na interface que o canal público consta cadastrado e aprovado no programa do Mercado Livre. WhatsApp, Telegram, buscadores e mídia offline são bloqueados por padrão e identificados como **não suportados por este fluxo**.
- A fila tem chave única por oferta/canal e grava eventos de auditoria para enfileiramento, duplicatas bloqueadas e revisão humana. Cada job começa em revisão; aprová-lo apenas o move para aguardando envio. **Não existe worker nem publicação automática.**
- A geração de copy/briefing visual é opcional; a pessoa pode editar o texto antes de enfileirar e precisa revisar/aprovar o job antes de qualquer futura publicação.
- Produtos, links afiliados e métricas oficiais ainda não estão conectados. Confirme sempre as regras atuais do programa antes de usar um canal.

As rotas administrativas deste MVP não implementam autenticação de usuário. Em produção, o app entra automaticamente em modo público somente leitura: criação de ofertas, fila/aprovação, geração de copy e OAuth Meta são bloqueados tanto na interface quanto nas rotas do servidor. Sem `DATABASE_URL`, o catálogo exibido contém apenas ofertas fictícias. Não configure chaves de serviços nem banco de produção nesse demo; para habilitar operações reais, implemente autenticação, autorização por usuário e controles adicionais de abuso primeiro.

## Arquivos principais adicionados

| Etapa | Arquivos | Responsabilidade |
|---|---|---|
| Dados | `lib/products/types.ts`, `validation.ts`, `adapter.ts`, `service.ts`, `client.ts`, `prisma-adapter.ts` | Tipos, validação Zod, contrato `OfferSource`, implementação mock/Postgres e separação entre client e servidor. |
| OAuth | `lib/meta/types.ts`, `validation.ts`, `client.ts`, `oauth.ts`, `credential-store.ts`; `app/api/meta/connect/route.ts`, `callback/route.ts`, `status/route.ts` | Consentimento Meta, callback protegido por `state`, cifra e status sem segredos. |
| Persistência | `lib/db/prisma.ts`, `prisma/schema.prisma`, `app/api/offers/route.ts` | Prisma/Postgres, modelos e endpoints validados para ofertas. |
| Fila | `lib/publications/types.ts`, `validation.ts`, `service.ts`, `client.ts`; `app/api/publications/route.ts`, `app/api/publications/[id]/approve/route.ts` | Deduplicação, contas Meta elegíveis, aprovação humana e trilha de auditoria. |
| Copy | `lib/ai/validation.ts`, `client.ts`, `copy-generator.ts`; `app/api/copy/route.ts` | Sugestão opcional server-side com OpenAI e saída validada. |
| Interface/configuração | `app/page.tsx`, `app/globals.css`, `.env.example`, `.gitignore`, `package.json` | Formulários, estados de compliance, dependências e configuração local. |
