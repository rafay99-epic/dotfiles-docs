// =============================================================================
// /og/<slug>.png — per-page social preview cards generated at build time.
// =============================================================================
// Astro evaluates this endpoint once per docs entry (via getStaticPaths) and
// writes the resulting PNG into dist/og/. BaseLayout points <meta property=
// "og:image"> at the matching file.
//
// Satori renders a JSX-like node tree to SVG; @resvg/resvg-js converts it to
// a PNG. Fonts come from @fontsource/inter (woff) read off node_modules at
// build time so we don't need a network round-trip.

import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { navGroups, navTop } from '../../lib/nav';

// Load the fonts once per build. Inter Bold (700) for the title, regular (400)
// for everything else. Files ship inside @fontsource/inter — root-relative to
// node_modules so it works in any CI/host.
const interRegular = readFileSync(
  resolve(process.cwd(), 'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff'),
);
const interBold = readFileSync(
  resolve(process.cwd(), 'node_modules/@fontsource/inter/files/inter-latin-700-normal.woff'),
);

// Reverse lookup of the human-friendly section label per URL (the same map the
// search index uses) so each card can show e.g. "Configuration" not "/configuration".
function buildSectionLabels(): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of navTop) map.set(item.path, 'Overview');
  for (const group of navGroups) {
    for (const item of group.items) map.set(item.path, group.label);
  }
  return map;
}
const sectionLabels = buildSectionLabels();

export const getStaticPaths = (async () => {
  const docs = await getCollection('docs');
  return docs.map((entry: CollectionEntry<'docs'>) => {
    const slug = entry.id.replace(/\.mdx$/, '').replace(/\/index$/, '');
    return { params: { slug }, props: { entry } };
  });
}) satisfies GetStaticPaths;

interface Props {
  entry: CollectionEntry<'docs'>;
}

// Token colours pulled from the Tokyo Night palette in global.css. Kept inline
// rather than imported so the endpoint stays free of style-side coupling.
const TN = {
  bg: '#1a1b26',
  bg2: '#24283b',
  border: '#414868',
  fg: '#c0caf5',
  sub: '#9aa5ce',
  blue: '#7aa2f7',
  yellow: '#e0af68',
} as const;

// JSX-shaped node tree that Satori knows how to render. Plain objects to keep
// the file as .ts (no tsx compile step needed). Lay it out as a 1200x630 card.
function buildCard(title: string, section: string, url: string) {
  return {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 72px',
        background: `linear-gradient(135deg, ${TN.bg} 0%, ${TN.bg2} 100%)`,
        color: TN.fg,
        fontFamily: 'Inter',
      },
      children: [
        {
          type: 'div',
          props: {
            style: { display: 'flex', alignItems: 'center', gap: '18px' },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    width: '54px',
                    height: '54px',
                    borderRadius: '14px',
                    background: TN.bg2,
                    border: `1px solid ${TN.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '32px',
                    color: TN.blue,
                  },
                  children: '⚡',
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: '28px',
                    fontWeight: 700,
                    color: TN.blue,
                    letterSpacing: '-0.01em',
                  },
                  children: 'Prometheus Dotfiles',
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: { display: 'flex', flexDirection: 'column', gap: '20px' },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    // Satori only supports display: flex/block/contents/none —
                    // `alignSelf: 'flex-start'` gives the same shrink-to-fit
                    // visual as the missing `inline-flex`.
                    display: 'flex',
                    alignSelf: 'flex-start',
                    background: TN.bg2,
                    border: `1px solid ${TN.border}`,
                    color: TN.sub,
                    fontSize: '22px',
                    padding: '8px 18px',
                    borderRadius: '999px',
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                  },
                  children: section,
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: title.length > 60 ? '60px' : '76px',
                    lineHeight: 1.1,
                    fontWeight: 700,
                    color: TN.fg,
                    letterSpacing: '-0.02em',
                    maxWidth: '1050px',
                  },
                  children: title,
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: TN.sub,
              fontSize: '22px',
              borderTop: `1px solid ${TN.border}`,
              paddingTop: '20px',
            },
            children: [
              {
                type: 'div',
                props: { children: url },
              },
              {
                type: 'div',
                props: {
                  style: { color: TN.yellow },
                  children: 'dotfiles.rafay99.com',
                },
              },
            ],
          },
        },
      ],
    },
  };
}

export const GET: APIRoute = async ({ props }) => {
  const { entry } = props as Props;
  const cleanSlug = entry.id.replace(/\.mdx$/, '').replace(/\/index$/, '');
  const url = '/' + cleanSlug;
  const section = sectionLabels.get(url) ?? entry.data.section;

  const svg = await satori(buildCard(entry.data.title, section, url), {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Inter', data: interRegular, weight: 400, style: 'normal' },
      { name: 'Inter', data: interBold, weight: 700, style: 'normal' },
    ],
  });

  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } })
    .render()
    .asPng();

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
