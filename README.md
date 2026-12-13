# MOTORELM

Site vitrine et espace d'administration de **MOTORELM**, concessionnaire de motos, scooters et trottinettes électriques à Ben Guerir (Maroc).

- **Production :** https://motorelm.com (le domaine `www` redirige vers `motorelm.com`)
- **Admin :** https://motorelm.com/admin (application installable sur téléphone et ordinateur)
- **Documentation serveur complète :** [`DEPLOYMENT.md`](DEPLOYMENT.md)

> Ce fichier ne contient aucun mot de passe, token ou clé. Les secrets restent sur le serveur, dans `backend/.env` et `/etc/motorelm/`, lisibles par root uniquement.

---

## 1. Architecture

| Partie | Technologie |
|---|---|
| `frontend/` | React 19, TypeScript, Vite 8, Tailwind 4 : SPA et PWA (hors ligne, installable, notifications push) |
| `backend/` | Laravel 12 (PHP 8.3-FPM) : API JSON, authentification Sanctum par jeton Bearer |
| Base de données | MySQL 8, base `motorelm` |
| Serveur web | Nginx : HTTPS Let's Encrypt, `/api` vers Laravel, le reste vers `frontend/dist` |
| Service temps réel | `motorelm-version-events` (Node, Server-Sent Events) : annonce des nouvelles versions |
| Serveur | VPS Hostinger Ubuntu, IP `189.105.63.226`, application dans `/var/www/motorelm` |

## 2. Fonctionnalités

**Site public :** catalogue (produits, catégories, recherche, filtres, pagination), fiches produits avec devis PDF, services, panier et commande (paiement à la livraison), formulaire de contact.

**Administration :** produits, catégories, services, garanties, commandes, messages et comptes (admin et employés). L'admin fonctionne aussi hors ligne, avec synchronisation automatique au retour du réseau.

**Notifications des commandes et messages :**
- **Dans l'admin ouvert :** une alerte avec son apparaît en bas à droite, les compteurs du menu (« Commandes », « Messages ») se mettent à jour et les listes se rafraîchissent sans recharger la page.
- **Sur téléphone ou ordinateur (Web Push) :** la notification arrive instantanément, même application fermée, sur tous les appareils de tous les comptes admin et employé.
  - Pour l'activer, une fois par appareil : menu admin → **« Activer les notifications »** → **« Tester »**.
  - Sur iPhone : Safari → Partager → « Sur l'écran d'accueil » (iOS 16.4 ou plus récent), puis activer depuis l'application installée.
  - À la déconnexion, l'appareil est désabonné.

**Installer l'application :** bouton **« Installer l'application »** sur la page de connexion et dans le menu admin. Il ouvre la vraie fenêtre d'installation sur Android et sur ordinateur, et affiche la marche à suivre sur iPhone.

**Bandeau « Nouvelle version disponible » :** dès qu'une nouvelle version est en ligne, toutes les pages ouvertes sont prévenues instantanément.
- Une bande s'affiche en bas avec le bouton **« Mettre à jour maintenant »** et un compte à rebours animé de **5 secondes** (cercle et barre). À la fin, la page se met à jour seule.
- Le compte à rebours se met en pause pendant une saisie.
- Le bandeau s'affiche une seule fois par version. La mise à jour supprime la page gardée en cache, pour que la nouvelle version soit réellement chargée.

**SEO :** titres et descriptions par page, données structurées (entreprise locale, produits), `sitemap.xml` dynamique, `robots.txt`, image de partage. Le site est vérifié dans Google Search Console et soumis chaque jour à Bing et Yandex via IndexNow.

---

## 3. Règles de production (obligatoires)

1. **Aucune donnée de l'application ne doit être supprimée** lors d'un déploiement ou d'une mise à jour : commandes, messages, produits, garanties, comptes, photos.
2. **Une sauvegarde vérifiée** des données (base et photos) est faite avant **chaque** déploiement, mise à jour ou retour arrière. Si elle échoue, rien n'est modifié.
3. **Rien n'est poussé sur GitHub sans l'ordre explicite du propriétaire.** Chaque push sur `main` est une mise en production : le serveur déploie automatiquement.
4. Ne jamais modifier à la main `backend/.env` ni `backend/storage/`. Ne jamais vider la table `push_subscriptions`. Ne jamais régénérer les clés VAPID de `.env`, sinon chaque appareil doit réactiver les notifications.

### ⛔ À ne JAMAIS lancer en production
```
php artisan migrate:fresh | migrate:refresh | migrate:reset | migrate:rollback
php artisan db:wipe | db:seed
git reset --hard | git clean
```

---

## 4. Mettre à jour la production

### Automatique (méthode normale)
1. Pousser les modifications sur la branche `main` de GitHub.
2. Le serveur le détecte en **30 secondes au maximum** (`motorelm-autodeploy.timer`) et lance `deploy-motorelm`.
3. Une fois la nouvelle version en ligne, le bandeau « Nouvelle version disponible » s'affiche sur toutes les pages ouvertes.

Le workflow GitHub Actions (`.github/workflows/deploy.yml`) attend ce déploiement puis vérifie que le site répond.

### Manuel (en SSH sur le serveur)
```bash
sudo deploy-motorelm                # déploie origin/main
sudo FORCE_BUILD=1 deploy-motorelm  # force la recompilation de l'interface
sudo deploy-motorelm --check        # contrôles de santé seulement (ne change rien)
sudo deploy-motorelm --rollback     # retour à la version précédente (sauvegarde d'abord)
```

### Ce que fait `deploy-motorelm`, étape par étape

| # | Étape | Protection |
|---|---|---|
| 1 | Vérifie qu'il tourne sur le bon serveur (IP et identifiant machine) | S'arrête sur toute autre machine |
| 2 | Verrou | Jamais deux déploiements en même temps |
| 3 | `git status` doit être vide | S'il y a des modifications locales : **arrêt, rien n'est modifié** |
| 4 | **Sauvegarde obligatoire** de la base et des photos | Contrôlée : dump lisible, table `orders` présente, archive lisible. En cas d'échec : **arrêt, rien n'est modifié** |
| 5 | **Comptage des données avant** | Catégories, messages, commandes, lignes de commande, produits, services, comptes, garanties |
| 6 | `git fetch` puis `git rebase origin/main` | En cas de conflit, rien n'est forcé |
| 7 | `composer install --no-dev`, caches Laravel | `.env` et `storage/` ne sont pas versionnés, donc préservés |
| 8 | Migrations **seulement s'il y en a en attente**, et uniquement vers l'avant (`migrate --force`) | Une migration dont `up()` contient `drop`, `truncate` ou `delete` **bloque le déploiement**, sauf accord explicite (`ALLOW_DESTRUCTIVE_MIGRATION=1`) |
| 9 | Interface reconstruite **seulement si `frontend/` a changé** : build dans `dist.new`, puis bascule instantanée | L'ancienne version est gardée dans `dist.prev` |
| 10 | Rechargement de PHP-FPM | Sans coupure du site |
| 11 | Contrôles de santé (`/up`, `/`, API) | En cas d'échec, **retour automatique au code précédent** (jamais à la base) |
| 12 | **Recomptage des données** | Les chiffres doivent être égaux ou plus grands. S'ils baissent : `ALERTE DONNÉES` dans le journal et dans `/var/lib/motorelm/data-alerts`, sortie avec le code 2, sans restauration automatique |

Journal de chaque déploiement : `/var/log/motorelm/deploy-*.log` (les 30 derniers sont conservés).
Historique des déploiements automatiques : `journalctl -t motorelm-autodeploy -n 20`.

---

## 5. Sauvegardes

- **Quotidiennes** à 03:15, **avant chaque déploiement** (`predeploy`) et **avant chaque retour arrière** (`prerollback`).
- Contenu :
  - `/var/backups/motorelm/db/` : base MySQL compressée ;
  - `/var/backups/motorelm/files/` : photos et fichiers envoyés ;
  - `/var/backups/motorelm/config/` : `.env` et configurations Nginx, PHP et SSL.
- Conservation : 14 jours. Fichiers accessibles par root uniquement.
- Sauvegarde immédiate : `sudo backup-motorelm manual`.

## 6. Restauration (dernier recours)

À faire **uniquement après une perte de données vérifiée**. Tout ce qui a été saisi après la sauvegarde sera effacé.
```bash
sudo backup-motorelm before-restore                                  # sauvegarde de l'état actuel
ls -t /var/backups/motorelm/db/                                      # choisir le fichier
zcat /var/backups/motorelm/db/motorelm_predeploy_AAAA-MM-JJ_HHMMSS.sql.gz | sudo mysql motorelm
# photos, si nécessaire :
sudo tar -xzf /var/backups/motorelm/files/uploads_predeploy_AAAA-MM-JJ_HHMMSS.tar.gz -C /var/www/motorelm/backend/storage/app
sudo chown -R motorelm:motorelm /var/www/motorelm/backend/storage/app/public
cd /var/www/motorelm/backend && sudo -u motorelm php artisan optimize && sudo systemctl reload php8.3-fpm
```

---

## 7. Journal des erreurs

Toutes les erreurs de l'application sont enregistrées au même endroit, pour pouvoir les corriger :
- **`backend/storage/logs/errors-AAAA-MM-JJ.log`** (gardé 30 jours) :
  - `[serveur]` : chaque erreur du backend, avec l'adresse appelée, l'utilisateur et le fichier en cause ;
  - `[navigateur]` : erreurs survenues chez les visiteurs et dans l'admin (plantage JavaScript, page qui ne s'affiche pas, requête refusée par le serveur avec un code 5xx ou 413, image envoyée introuvable). Le site les envoie à `POST /api/v1/client-errors`, en limitant le débit et sans doublons.
- En cas de plantage d'une page, le visiteur voit « Une erreur est survenue » avec un bouton pour recharger, au lieu d'une page blanche.

```bash
sudo motorelm-errors        # résumé : erreurs de l'app (aujourd'hui), Nginx, PHP-FPM, déploiements, services
sudo motorelm-errors 7      # les 7 derniers jours
sudo motorelm-errors -f     # suivre en direct
```

## 8. Commandes utiles

```bash
sudo deploy-motorelm --check                          # santé du site
sudo motorelm-e2e                                     # test complet (crée puis supprime uniquement ses propres données de test)
systemctl status nginx php8.3-fpm mysql motorelm-version-events
systemctl list-timers 'motorelm-*'                    # déploiement auto, sauvegardes, surveillance, IndexNow
tail -f /var/log/nginx/motorelm.error.log
tail -f /var/www/motorelm/backend/storage/logs/laravel-$(date +%F).log
journalctl -u motorelm-version-events -n 20           # annonces de nouvelles versions
mysql -e "select user_id,user_agent,last_success_at from motorelm.push_subscriptions"   # appareils abonnés
```

## 9. Développement local

```bash
# Backend
cd backend && composer setup && php artisan storage:link && php artisan serve    # API sur :8000
# Frontend
cd frontend && npm install && npm run dev                                        # :5173, proxy /api vers :8000
npm run build                                                                    # vérification des types + build de production
```
Tous les textes affichés aux utilisateurs et les messages de l'API sont **en français**.
