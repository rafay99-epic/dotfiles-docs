# prometheus-docs

Documentation site for the [Prometheus Dotfiles](https://github.com/rafay99-epic/dotfiles). Built with Astro + Tailwind, deploys to **dotfiles.rafay99.com**.

## Why this lives in its own repo

The dotfiles repo (`rafay99-epic/dotfiles`) ships to users' Macs via `git clone`. Keeping the website source in there would mean every user pulls 80+ KB of HTML and a build toolchain they don't need. This repo holds only the website code; the dotfiles repo stays focused on configs + scripts.

The curl one-liner (`curl -fsSL https://dotfiles.rafay99.com/install.sh | bash`) still works — Vercel rewrites `/install.sh` at request time to `raw.githubusercontent.com/rafay99-epic/dotfiles/main/install.sh`. So every push to the dotfiles repo's `main` is live within ~5 minutes (cache TTL), no Astro rebuild needed.

## Stack

| | |
|---|---|
| Framework | [Astro 6](https://astro.build) |
| Styling | [Tailwind 4](https://tailwindcss.com) (CSS-first, `@theme` tokens) |
| Content | MDX via [`@astrojs/mdx`](https://docs.astro.build/en/guides/integrations-guide/mdx/) + content collections |
| Icons | [astro-icon](https://github.com/natemoo-re/astro-icon) with [Lucide](https://lucide.dev) |
| Package manager | [Bun](https://bun.sh) |
| Deploy | [Vercel](https://vercel.com) |
| Type check | `astro check` |
| Format | Prettier + `prettier-plugin-astro` |

## Commands

```bash
bun install         # install dependencies
bun run dev         # local dev server (http://localhost:4321)
bun run build       # production build → dist/
bun run preview     # preview the built site locally
bun run check       # type-check every .astro / .mdx
bun run format      # write Prettier formatting
bun run format:check # check without writing
```

## Structure

```
prometheus-docs/
├── astro.config.mjs              # Astro + Tailwind 4 + MDX + Icon
├── tsconfig.json                 # extends astro/tsconfigs/strict
├── vercel.json                   # /install.sh rewrite + security headers
├── public/
│   └── images/                   # static assets at /images/*
└── src/
    ├── styles/global.css         # Tokyo Night palette + base styles
    ├── lib/nav.ts                # sidebar source of truth
    ├── content.config.ts         # docs collection schema
    ├── content/docs/             # one MDX per page, organized by section
    │   ├── installing/           # what gets installed
    │   ├── installation/         # how to install
    │   ├── questions/            # the first-run wizard
    │   └── configuration/        # local.env + per-feature config
    ├── layouts/
    │   ├── BaseLayout.astro
    │   ├── HomeLayout.astro
    │   └── DocLayout.astro       # sidebar + content + prev/next pager
    ├── components/
    │   ├── Sidebar.astro
    │   ├── MobileHeader.astro
    │   ├── MobileNav.astro
    │   ├── Callout.astro         # info / warn / danger / success for MDX
    │   ├── CodeBlock.astro       # block with title + Copy button
    │   ├── BackToTop.astro
    │   └── Footer.astro
    └── pages/
        ├── index.astro           # landing
        └── [...slug].astro       # catch-all → renders any MDX entry
```

## The 4 documentation sections

The sidebar is opinionated. Pages live under one of four sections, in reading order:

1. **Installing** — what tools, apps, fonts, WMs, etc. land on a Mac.
2. **Installation** — how to actually run the installer (the one-liner, flags, what happens).
3. **Asking important questions** — the first-run wizard, every question, what each controls.
4. **Configuration** — `~/.config/dotfiles/local.env` and per-feature settings (NAS, Time Machine, macOS, etc.).

Add a new page by dropping an `.mdx` file under the right section and adding it to `src/lib/nav.ts`. The catch-all route in `src/pages/[...slug].astro` does the rest.

## Deploying

This repo is wired to Vercel. Pushing to `main` triggers a build.

The `/install.sh` URL is served by a Vercel rewrite (see `vercel.json`) that proxies to GitHub raw — so changes to the dotfiles repo's `install.sh` are live without rebuilding this site.

## License

MIT — [rafay99-epic](https://github.com/rafay99-epic)
