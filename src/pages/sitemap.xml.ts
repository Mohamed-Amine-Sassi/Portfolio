import { getCollection } from 'astro:content';
export async function GET({ site }: { site?: URL }) {
  const pages = ['/', ...(await getCollection('projects', (p) => !!p.data.case)).map((p) => `/work/${p.id}`)];
  const urls = pages.map((p) => `<url><loc>${site ? new URL(p, site) : p}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, { headers: { 'content-type': 'application/xml' } });
}
