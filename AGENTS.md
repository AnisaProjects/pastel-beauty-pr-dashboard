<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Database rules

This project already uses Drizzle ORM, with migrations in `drizzle/migrations` and the schema in `lib/schema.ts`, on Vercel Postgres, with next-auth for login. All database changes must go through Drizzle migrations. Do NOT create a second migration system. Do not move to Supabase unless I explicitly approve later.
