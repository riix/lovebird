# Supabase database

Schema changes are tracked in `migrations/` and applied in timestamp order.

## Local development

Install the Supabase CLI and Docker, then run:

```sh
supabase start
supabase db reset
```

`db reset` rebuilds the local Supabase database from these migrations. It does not target a hosted project unless `--remote` is explicitly passed.

## Hosted project

After creating a Supabase project, sign in and link its project reference:

```sh
supabase login
supabase link --project-ref <project-ref>
supabase db push --dry-run --remote
```

Review the dry run before applying the migrations:

```sh
supabase db push --remote
```

Do not use `supabase db reset --remote` on a production project; it drops and recreates remote data.

The frontend publishable key belongs in the Vercel environment as `VITE_SUPABASE_PUBLISHABLE_KEY`. Never place a Supabase secret/service-role key or Google OAuth client secret in a `VITE_` variable.
