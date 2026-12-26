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
    │   ├── brewfile.ts           # downloads the dotfiles Brewfile + descriptions
    │   └── headings.ts           # extract TOC entries from raw MDX body
    ├── content.config.ts         # docs collection schema (from schemas.ts)
    ├── content/docs/             # one MDX file per page: install.mdx → /install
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
    │   ├── AppList.astro         # the Apps page's tables, from the Brewfile
    │   ├── BackToTop.astro
    │   └── Footer.astro
    └── pages/
        ├── index.astro            # landing
        └── [...slug].astro        # catch-all → renders any MDX entry
```

## The menu

`src/lib/nav.ts` is the menu, the order of the previous/next links and the cards on the home page. The groups follow what the reader wants to do:

1. **Start**: install, what to do afterwards, fix a problem.
2. **What you get**: apps, terminal, windows, macOS settings.
3. **Change it**: your settings, customize, update.
4. **Reference**: commands, how it works, gallery.

To add a page, put an `.mdx` file in `src/content/docs/`, then add it to `nav.ts`. When you rename or remove one, add a redirect to `vercel.json`.

Keep each page in the same shape: a short title, one line on what the page is for, the command, then the details.

## The Apps page

It is built from the [Brewfile](https://github.com/rafay99-epic/dotfiles/blob/main/Brewfile) on the dotfiles `main` branch, so nobody edits it by hand. It refreshes when this site is built, not when the Brewfile changes. Redeploy on Vercel to refresh it sooner. If the Brewfile can't be downloaded the build fails, and the live site stays as it was.

Apps that are not in the Brewfile are a hand-written table in `apps.mdx`.

## Type safety

Every cross-boundary data shape lives in `src/lib/schemas.ts` as a Zod schema, with the inferred TypeScript type exported alongside. Consumers import the type for build-time checks AND call `.parse(...)` at runtime so malformed nav entries, broken image objects, or invalid frontmatter fail loudly at build instead of silently breaking the UI.

`tsconfig.json` extends `astro/tsconfigs/strictest` (which adds `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals/Parameters`, `noImplicitReturns`, etc.) plus `noPropertyAccessFromIndexSignature` for an extra hair of discipline.

## Deploying

This repo is wired to Vercel. Pushing to `main` triggers a build.

`bun run build` runs `scripts/zip-wallpapers.mjs` (via the `prebuild` npm hook) before `astro build`, so `dist/wallpapers.zip` is always in sync with whatever's in `public/images/wallpapers/`.

## License

MIT — [rafay99-epic](https://github.com/rafay99-epic)
