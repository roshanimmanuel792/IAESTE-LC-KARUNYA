export const prerender = false;
import type { APIRoute } from 'astro';

/** Lightweight session peek for public-page UI (hide Get involved for core team). */
export const GET: APIRoute = async ({ locals }) =>
  new Response(JSON.stringify({ role: locals.member?.role ?? null }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
