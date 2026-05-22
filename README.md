# dotfiles-docs

Documentation site for the [Prometheus Dotfiles](https://github.com/rafay99-epic/dotfiles). Built with Astro + Tailwind, deploys to **dotfiles.rafay99.com**.

## Why this lives in its own repo

The dotfiles repo (`rafay99-epic/dotfiles`) ships to users' Macs via `git clone`. Keeping the website source in there would mean every user pulls 80+ KB of HTML and a build toolchain they don't need. This repo holds only the website code; the dotfiles repo stays focused on configs + scripts.

The curl one-liner (`curl -fsSL https://dotfiles.rafay99.com/install.sh | bash`) is served from `public/install.sh` — a small bootstrap that `git clone`s the dotfiles repo into `~/dotfiles` and hands off to the real orchestrator.

## Stack

|                 |                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| Framework       | [Astro 6](https://astro.build)                                                                             |
| Styling         | [Tailwind 4](https://tailwindcss.com) (CSS-first, `@theme` tokens)                                         |
| Content         | MDX via [`@astrojs/mdx`](https://docs.astro.build/en/guides/integrations-guide/mdx/) + content collections |
| Icons           | [astro-icon](https://github.com/natemoo-re/astro-icon) with [Lucide](https://lucide.dev)                   |
| Highlighting    | [Shiki](https://shiki.style/) (`tokyo-night` theme)                                                        |
| Validation      | [Zod](https://zod.dev) at every boundary (frontmatter, nav, search index, component props)                 |
| Package manager | [Bun](https://bun.sh)                                                                                      |
| Deploy          | [Vercel](https://vercel.com)                                                                               |
| Type check      | `astro check` (LSP) + `tsc --noEmit` (CI) — both pass under `astro/tsconfigs/strictest`                    |
| Format          | Prettier + `prettier-plugin-astro`                                                                         |

## Commands

```bash
bun install          # install dependencies
bun run dev          # local dev server (http://localhost:4321)
bun run build        # production build → dist/  (prebuild bundles the wallpaper zip)
bun run preview      # preview the built site locally
bun run check        # astro check — type-check every .astro / .mdx
bun run typecheck    # astro sync && tsc --noEmit  (CI-friendly form)
bun run format       # write Prettier formatting
bun run format:check # check without writing
```

## Structure

```
dotfiles-docs/
├── astro.config.mjs              # Astro + Tailwind 4 + MDX + Icon + Shiki theme
├── tsconfig.json                 # extends astro/tsconfigs/strictest + noPropertyAccessFromIndexSignature
├── vercel.json                   # /install.sh headers + security headers
├── scripts/
│   └── zip-wallpapers.mjs        # prebuild → public/wallpapers.zip (16 wallpapers)
├── public/
│   ├── install.sh                # bootstrap that clones dotfiles + runs orchestrator
│   └── images/                   # static assets at /images/* (wallpapers, screenshots)
└── src/
    ├── styles/global.css         # Tokyo Night palette + base styles
    ├── lib/
    │   ├── schemas.ts            # central Zod schemas — single source of truth
    │   ├── nav.ts                # sidebar source of truth (runtime-validated)
    │   └── headings.ts           # extract TOC entries from raw MDX body
    ├── content.config.ts         # docs collection schema (from schemas.ts)
    ├── content/docs/             # one MDX per page, organized by section
    │   ├── installing/           # what gets installed
    │   ├── installation/         # how to install
    │   ├── questions/            # the first-run wizard
    │   ├── configuration/        # local.env + per-feature config
    │   └── reference/            # gallery + adjacent material
    ├── layouts/
    │   ├── BaseLayout.astro      # head + theme + search palette mount
    │   ├── HomeLayout.astro      # landing page chrome
    │   └── DocLayout.astro       # sidebar + content + TOC + prev/next pager
    ├── components/
    │   ├── Sidebar.astro         # collapsible left rail
    │   ├── MobileHeader.astro / MobileNav.astro
    │   ├── Toc.astro             # right-rail "On this page" + scroll-spy
    │   ├── SearchPalette.astro   # ⌘K / Ctrl+K / "/" search
    │   ├── Callout.astro         # info / warn / danger / success for MDX
    │   ├── CodeBlock.astro       # Shiki-highlighted code + Copy button
    │   ├── Lightbox.astro        # gallery viewer + download button
    │   ├── CssMockup.astro       # pure-CSS UI preview tiles
    │   ├── BackToTop.astro
    │   └── Footer.astro
    └── pages/
        ├── index.astro            # landing
        ├── [...slug].astro        # catch-all → renders any MDX entry
        └── search-index.json.ts   # build-time index for the search palette
```

## The 4 documentation sections

The sidebar is opinionated. Pages live under one of four sections, in reading order:

1. **Installing** — what tools, apps, fonts, WMs, etc. land on a Mac.
2. **Installation** — how to actually run the installer (the one-liner, flags, what happens).
3. **Asking important questions** — the first-run wizard, every question, what each controls.
4. **Configuration** — `~/.config/dotfiles/local.env` and per-feature settings (NAS, Time Machine, macOS, etc.).

Plus a **Reference** group for the gallery.

Add a new page by dropping an `.mdx` file under the right section, adding it to `src/lib/nav.ts`, and (if it has new schema fields) extending `src/lib/schemas.ts`. The catch-all route in `src/pages/[...slug].astro` does the rest.

## Type safety

Every cross-boundary data shape lives in `src/lib/schemas.ts` as a Zod schema, with the inferred TypeScript type exported alongside. Consumers import the type for build-time checks AND call `.parse(...)` at runtime so malformed nav entries, broken image objects, or invalid frontmatter fail loudly at build instead of silently breaking the UI.

`tsconfig.json` extends `astro/tsconfigs/strictest` (which adds `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals/Parameters`, `noImplicitReturns`, etc.) plus `noPropertyAccessFromIndexSignature` for an extra hair of discipline.

## Deploying

This repo is wired to Vercel. Pushing to `main` triggers a build.

`bun run build` runs `scripts/zip-wallpapers.mjs` (via the `prebuild` npm hook) before `astro build`, so `dist/wallpapers.zip` is always in sync with whatever's in `public/images/wallpapers/`.

## License

MIT — [rafay99-epic](https://github.com/rafay99-epic)
