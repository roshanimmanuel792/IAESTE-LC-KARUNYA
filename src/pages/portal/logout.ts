import type { APIRoute } from 'astro';
import { elevateCookie, sessionCookie } from '../../lib/auth';

// POST only: the site prefetches links on hover, so a GET link would sign people out just by hovering.
export const prerender = false;
export const POST: APIRoute = ({ cookies, redirect }) => {
  cookies.delete(sessionCookie, { path: '/' });
  cookies.delete(elevateCookie, { path: '/' });
  return redirect('/portal/login');
};
