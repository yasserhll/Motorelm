/** SEO helpers: meta tags and canonical URL, updated on client-side navigation. */

export const ORIGIN = 'https://motorelm.com';

export function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Sets <link rel="canonical"> and og:url (also used by product pages). */
export function setCanonical(path: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = ORIGIN + path;
  setMeta('property', 'og:url', ORIGIN + path);
}

/** Sets the description meta tags (also used by product pages). */
export function setDescription(desc: string) {
  setMeta('name', 'description', desc);
  setMeta('property', 'og:description', desc);
}
