/** The public address of the site, and the places search engines must not list. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://clarriva.com';

export const PRIVATE_PATHS = [
  '/dashboard', '/admin', '/teacher', '/student', '/guardian', '/principal', '/bursary', '/account',
  '/change-password', '/lapsed', '/login', '/forgot-password', '/set-password', '/unsubscribe', '/api/',
];
