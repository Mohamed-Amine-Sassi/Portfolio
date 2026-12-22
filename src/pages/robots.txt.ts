export const GET = ({ site }: { site?: URL }) => new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n${site ? `Sitemap: ${new URL('/sitemap.xml', site)}\n` : ''}`);
