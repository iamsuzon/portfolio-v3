export const siteUrl = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
).replace(/\/+$/, '');

export const email = 'misujon01@gmail.com';
export const whatsappUrl = 'https://wa.me/8801983088331';
export const linkedinUrl = 'https://www.linkedin.com/in/mazharul-islam-sujon-12921a147/';
export const instagramUrl = 'https://www.instagram.com/suzon.official';
