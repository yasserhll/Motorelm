import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { setCanonical, setDescription, setMeta } from '../lib/seo';

const SITE = 'MOTORELM';
const DEFAULT_DESC =
  'MOTORELM, concessionnaire de motos, scooters électriques et trottinettes à Ben Guerir. Motos électriques et thermiques, accessoires, pièces détachées, entretien et garantie.';

// [pattern, title, description (public pages only), indexable]
const ROUTES: [RegExp, string, string | null, boolean][] = [
  [/^\/$/, `${SITE} — Motos, scooters & trottinettes électriques à Ben Guerir`, DEFAULT_DESC, true],
  [/^\/products\/?$/, `Motos, scooters et trottinettes électriques · ${SITE} Ben Guerir`,
    'Catalogue MOTORELM : motos électriques et thermiques, scooters, trottinettes électriques, casques, accessoires et pièces détachées. Prix en dirhams, paiement à la livraison.', true],
  [/^\/services/, `Entretien, réparation et suivi moto · ${SITE} Ben Guerir`,
    'Services MOTORELM à Ben Guerir : entretien, réparation et suivi technique de motos, scooters et trottinettes électriques.', true],
  [/^\/about/, `À propos · ${SITE} Ben Guerir`,
    'MOTORELM, votre showroom moto à Ben Guerir : motos électriques et classiques, trottinettes et équipements. Join the Bikers Realm.', true],
  [/^\/contact/, `Contact et adresse · ${SITE} Ben Guerir`,
    'Contactez MOTORELM : N17, Av. Bir Anzarane, Hay Riad 1, Ben Guerir. Tél. +212 617 001 149. Ouvert tous les jours 10h–13h30 et 15h–20h.', true],
  [/^\/cart/, `Mon panier · ${SITE}`, null, false],
  [/^\/admin\/login/, `Connexion · ${SITE} Admin`, null, false],
  [/^\/admin\/dashboard/, `Tableau de bord · ${SITE} Admin`, null, false],
  [/^\/admin\/orders/, `Commandes · ${SITE} Admin`, null, false],
  [/^\/admin\/products/, `Produits · ${SITE} Admin`, null, false],
  [/^\/admin\/categories/, `Catégories · ${SITE} Admin`, null, false],
  [/^\/admin\/services/, `Services · ${SITE} Admin`, null, false],
  [/^\/admin\/warranties/, `Garanties · ${SITE} Admin`, null, false],
  [/^\/admin\/messages/, `Messages · ${SITE} Admin`, null, false],
  [/^\/admin\/users/, `Comptes · ${SITE} Admin`, null, false],
  [/^\/admin/, `${SITE} Admin`, null, false],
];

/**
 * Sets title, description, canonical URL and robots directive for each page.
 * Product detail pages set their own title / description / canonical.
 */
export default function RouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const match = ROUTES.find(([re]) => re.test(pathname));
    if (match) {
      const [, title, desc, indexable] = match;
      document.title = title;
      setMeta('property', 'og:title', title);
      if (desc) setDescription(desc);
      setMeta('name', 'robots', indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow');
      if (indexable) setCanonical(pathname === '/' ? '/' : pathname.replace(/\/$/, ''));
    } else {
      setMeta('name', 'robots', 'index, follow, max-image-preview:large');
    }
  }, [pathname]);
  return null;
}
