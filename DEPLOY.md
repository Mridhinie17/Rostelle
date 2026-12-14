# Deploy Rostelle on free tiers

Use a personal, non-commercial assessment workspace within current Vercel Hobby and Neon Free limits. Check plan eligibility before publishing. Do not enable automatic paid upgrades.

## GitHub

Extract the archive and enter its project root. Install Node 24 and GitHub CLI. If GH_TOKEN is stale, unset it in your shell first. Authenticate to your account, then create a repository.

```sh
gh auth login --web
gh auth status
git init -b main
git add .
git commit -m "Build Rostelle roster management demo"
gh repo create rostelle-roster --public --source=. --remote=origin --push
```

If already using the committed checkout, skip initialization and commit. Review staged files before pushing. .env and .local must stay untracked.

## Neon Free

1. At https://console.neon.tech create a Free project named rostelle. Use an empty database, for example neondb, in a region near your Vercel function.
2. Click Connect. Choose the branch, database and owner. Copy the pooled connection string with pooling enabled. Copy the direct connection string with pooling off. Keep TLS parameters. Both must target the same database.
3. Run the commands below locally. Edit .env before running migrations. Set DATABASE_URL to the pooled URL and DIRECT_DATABASE_URL to the direct URL. Never prefix either with VITE_.

```sh
npm ci
cp .env.example .env
# Fill in both variables now
npm run migrate
npm run seed
npm test
npm run build
```

The initial schema migration is repeatable. The seed skips an initialized workspace. A blank URL selects local PGlite, so check the Neon Tables view for 32 people and 20 brands after seeding. The deployed function fails closed without DATABASE_URL. No serverless startup code runs migrations.

## Vercel Hobby

1. Go to https://vercel.com/new and import rostelle-roster from GitHub. Choose Hobby and the Vite preset. Root is the repository root. Set Node.js 24.x, install command npm ci, build command npm run build and output directory dist.
2. Set DATABASE_URL in Production to the pooled Neon URL. The runtime uses pg with a pool limit of two per instance. Keep the direct URL local. Sessions use random opaque tokens backed by PostgreSQL, so there is no signing secret. If using preview deployments, use a separate empty Neon branch and initialize it separately.
3. Deploy. Vercel serves index.html at / and the Node function api/[path].ts handles each /api/* request. No catch-all SPA rewrite is required. Page changes occur within the root route.
4. Open the production .vercel.app domain in a private browser without Vercel sign-in. Verify that deployment protection allows evaluation. Check GET /api/state?month=2026-07 returns 401 before sign-in. Sign in as manager, generate July, refresh and compare the numbers. Resolve the gap, request reviews and test the lead and employee logins. Publish only after approval. Sign out and reload to check session removal. Check Vercel function logs if a request fails.
5. Record the verified GitHub and production URLs in the submission checklist. Archive or remove the shared demo when evaluation ends.
