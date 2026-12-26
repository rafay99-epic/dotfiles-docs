// /search-index.json — page and app names for the search palette.

import type { APIRoute } from 'astro';
import { getBrewfile } from '../lib/brewfile';
import { navGroups } from '../lib/nav';
import { searchIndexSchema } from '../lib/schemas';

export const GET: APIRoute = async () => {
  const pages = navGroups.flatMap((g) =>
    g.items.map((i) => ({ group: g.label, title: i.label, url: i.path })),
  );
  const apps = (await getBrewfile()).flatMap((s) => s.packages.map((p) => p.name));
  return Response.json(searchIndexSchema.parse({ pages, apps }));
};
