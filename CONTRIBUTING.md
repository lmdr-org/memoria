# Contributing

Bug reports, corrections and questions are welcome. For a new feature, open an issue first and describe the problem you have: Memoria stays small on purpose, and it is a pity to write code that does not fit.

## Run it

You need Node.js 24 and pnpm (`corepack enable` gives you the right version).

```sh
pnpm install
echo "DEV_LOGIN=true" > .env   # lets the dev server sign you in as any handle
pnpm dev
```

`MEMORIA_DEMO=true pnpm dev` starts on the demonstration's content instead of an empty database.

## Before a pull request

```sh
pnpm lint     # prettier and eslint; pnpm format fixes the first
pnpm check    # types
pnpm test
pnpm build
```

- **A bug fix comes with the test that would have caught it.**
- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org): `fix(sync): keep the order of the rules`.
- **After editing** `src/lib/server/db/schema.ts`, run `pnpm db:generate` and commit the migration.
- **When behaviour changes**, update the datasheet that describes it in `.memoria/`, in the same pull request.
- **Interface:** `DESIGN.md` says how pages look and why, `PRODUCT.md` what Memoria is for. Try your change at 390 px and on a wide screen, in light and dark.
- **Text** is terse and factual. No marketing, no claim that was not measured.

Contributions are accepted under the licence of the repository.
