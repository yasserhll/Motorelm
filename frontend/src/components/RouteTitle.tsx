import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE = 'MOTORELM';

const TITLES: [RegExp, string][] = [
  [/^\/$/, `${SITE} — Join the Bikers Realm`],
  [/^\/products\/?$/, `Nos produits · ${SITE}`],
  [/^\/services/, `Services · ${SITE}`],
  [/^\/about/, `À propos · ${SITE}`],
  [/^\/contact/, `Contact · ${SITE}`],
  [/^\/cart/, `Mon panier · ${SITE}`],
  [/^\/admin\/login/, `Connexion · ${SITE} Admin`],
  [/^\/admin\/dashboard/, `Tableau de bord · ${SITE} Admin`],
  [/^\/admin\/orders/, `Commandes · ${SITE} Admin`],
  [/^\/admin\/products/, `Produits · ${SITE} Admin`],
  [/^\/admin\/categories/, `Catégories · ${SITE} Admin`],
  [/^\/admin\/services/, `Services · ${SITE} Admin`],
  [/^\/admin\/warranties/, `Garanties · ${SITE} Admin`],
  [/^\/admin\/messages/, `Messages · ${SITE} Admin`],
  [/^\/admin\/users/, `Comptes · ${SITE} Admin`],
];

/** Sets the browser tab / history title for each page (product pages set their own). */
export default function RouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const match = TITLES.find(([re]) => re.test(pathname));
    if (match) document.title = match[1];
  }, [pathname]);
  return null;
}
