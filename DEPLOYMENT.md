# MOTORELM — Déploiement production

> Aucun mot de passe, token ou clé privée dans ce document. Les secrets sont sur le serveur, lisibles par root uniquement, dans `/etc/motorelm/`.

## 1. Serveur

| Élément | Valeur |
|---|---|
| Hébergeur | Hostinger VPS KVM 2 (2 vCPU, 8 Go RAM, 100 Go disque, swap 2 Go) |
| ID Hostinger | `2270962` |
| Hostname | `Motorelm.server` (renommé le 2026-12-13, ex-`srv2270962`) — machine-id `9e3acd9a…` |
| IPv4 | `189.105.63.226` |
| OS | Ubuntu 24.04.5 LTS |
| URL | https://motorelm.com (www → redirection 301) |

**Seul ce serveur est concerné.** Le script de déploiement et le workflow GitHub refusent toute autre cible.

## 2. Architecture

```
Navigateur ──HTTPS──▶ Nginx :443 (motorelm.com)
                        ├─ /            → frontend/dist (SPA React, fallback index.html)
                        ├─ /assets/*    → fichiers hashés (cache 1 an, immutable)
                        ├─ /storage/*   → backend/storage/app/public (uploads, cache 30 j, PHP interdit)
                        └─ /api/*, /up  → PHP-FPM 8.3, pool "motorelm" (unix socket)
                                              └─ Laravel 12 ──▶ MySQL 8.0 (127.0.0.1:3306)
```

- Frontend : React 19 + TypeScript + Vite 8 + Tailwind 4 (PWA avec service worker). Il est compilé sur le serveur et servi en statique par Nginx.
- Backend : Laravel 12 (API JSON), authentification par jetons Sanctum (Bearer, stockés côté client). Même origine que le frontend, donc pas de CORS.
- Pas de file d'attente, de mail ni de tâche planifiée Laravel dans le code (`QUEUE_CONNECTION=sync`).

### Versions

| Composant | Version |
|---|---|
| Nginx | 1.24.0 |
| PHP / PHP-FPM | 8.3.6 (OPcache activé) |
| Composer | 2.7.1 |
| MySQL | 8.0.46 |
| Node.js / npm | 22.x / 10.x (build uniquement) |
| Certbot | 2.9.0 |

## 3. Emplacements

| Chemin | Rôle |
|---|---|
| `/var/www/motorelm` | Repository git (branche `main`), propriétaire `motorelm` |
| `/var/www/motorelm/backend/.env` | Configuration de production (600, `motorelm`), **non versionnée** |
| `/var/www/motorelm/backend/storage/app/public` | Uploads (images produits et catégories) |
| `/var/www/motorelm/frontend/dist` | Build servi (`dist.prev` = build précédent pour rollback) |
| `/etc/motorelm/` (700 root) | `db.env` (identifiants BDD), `admin-credentials.txt`, clé de déploiement GitHub |
| `/var/backups/motorelm/{db,files,config}` | Sauvegardes (700 root) |
| `/var/log/motorelm/` | Journaux de déploiement et de monitoring |
| `/var/lib/motorelm/{last-good,previous}` | Commits de référence pour le rollback |

## 4. Services et ports

| Service | Utilisateur | Écoute | Public |
|---|---|---|---|
| nginx | www-data | 0.0.0.0:80, :443 (IPv4+IPv6) | oui |
| php8.3-fpm (pool `motorelm`) | motorelm | `/run/php/php8.3-fpm-motorelm.sock` | non |
| mysql | mysql | 127.0.0.1:3306, 127.0.0.1:33060 | non |
| sshd | root | :22 | oui |

- Pare-feu UFW : entrées refusées par défaut, sauf 22, 80 et 443.
- Fail2ban : jails `sshd` (mode aggressive) et `nginx-botsearch`, bannissement via UFW pendant 1 h.
- Les services `nginx`, `php8.3-fpm` et `mysql` ont `Restart=on-failure` (override systemd). Ils sont tous `enabled` au boot.
- Timers : `motorelm-backup.timer` (03:15 chaque jour), `motorelm-monitor.timer` (toutes les 5 min), `certbot.timer` (2 fois par jour).
- `unattended-upgrades` est actif (mises à jour de sécurité Ubuntu).

## 5. Base de données

- Base `motorelm` (utf8mb4). Utilisateur `motorelm@localhost` et `motorelm@127.0.0.1`, avec des droits **uniquement** sur `motorelm.*` (SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES, CREATE TEMPORARY TABLES, LOCK TABLES).
- Mot de passe : `/etc/motorelm/db.env` (et `backend/.env`).
- Données initiales : un compte admin (`admin@motorelm.com`) et les 5 catégories métier. Le `DatabaseSeeder` n'a **pas** été exécuté, car il crée un admin au mot de passe public et des produits de démonstration.
- Identifiants admin : `sudo cat /etc/motorelm/admin-credentials.txt`. **Changez le mot de passe après la première connexion.**

## 6. Configuration Nginx

- `/etc/nginx/sites-available/motorelm.conf` : HTTP→HTTPS, `www`→apex, server HTTPS principal.
- `/etc/nginx/snippets/motorelm-app.conf` : routes SPA/API/storage, cache, en-têtes de sécurité (HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy), blocage des fichiers cachés (`.env`, `.git`…), `client_max_body_size 25m`.
- `/etc/nginx/snippets/motorelm-ssl.conf` : TLS 1.2/1.3, OCSP stapling.
- `/etc/nginx/sites-available/00-default-deny.conf` : les accès par IP ou par hôte inconnu sont rejetés (444 / handshake refusé).
- `/etc/nginx/conf.d/motorelm-gzip.conf` : compression gzip.
- Logs : `/var/log/nginx/motorelm.access.log`, `/var/log/nginx/motorelm.error.log`.

Toujours tester avant de recharger : `nginx -t && systemctl reload nginx`.

## 7. DNS (zone Hostinger, nameservers `atlas/hyperion.dns-parking.com`)

| Type | Nom | Valeur | TTL |
|---|---|---|---|
| A | @ | 189.105.63.226 | 300 |
| CNAME | www | motorelm.com | 300 |
| MX | @ | `0 .` (null MX, inchangé) | 3600 |
| TXT | @ | `v=spf1 -all` (inchangé) | 3600 |
| TXT | _dmarc | `v=DMARC1; p=reject` (inchangé) | 3600 |
| TXT | @ | `google-site-verification=…` (Google Search Console, ajouté le 2026-12-13) | 3600 |

Avant la modification, l'enregistrement A @ pointait vers `2.57.91.91` (parking Hostinger). La zone d'origine est sauvegardée dans `/var/backups/motorelm/config/dns-zone-motorelm.com-before-2026-12-13.json`. Il n'y a pas d'AAAA.

## 8. SSL

- Let's Encrypt (ECDSA) pour `motorelm.com` et `www.motorelm.com`, obtenu par webroot (`/var/www/letsencrypt`).
- Renouvellement automatique par `certbot.timer`. Un hook recharge Nginx (`/etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh`).
- Tester : `certbot renew --dry-run`. Le monitoring alerte si l'expiration est à moins de 20 jours.
- Le compte ACME a été enregistré sans e-mail. Pour recevoir les avis d'expiration : `certbot update_account --email VOTRE_EMAIL`.

## 9. Mise à jour (déploiement)

### Automatique (à chaque push sur `main`)
Le serveur se déploie lui-même : `motorelm-autodeploy.timer` vérifie `origin/main` toutes les 30 secondes et lance `deploy-motorelm` dès qu'un nouveau commit apparaît. Aucun secret GitHub n'est nécessaire (le repository est public). Un commit dont le déploiement a échoué (avec rollback) n'est pas retenté tant qu'aucun nouveau commit n'arrive.
```bash
systemctl list-timers motorelm-autodeploy.timer        # prochain passage
journalctl -t motorelm-autodeploy -n 20                # historique des déploiements auto
cat /var/lib/motorelm/upstream-deployed                # dernier commit GitHub déployé
```
Le workflow `.github/workflows/deploy.yml` attend ce déploiement puis teste le site en ligne (onglet Actions). Optionnel : si les secrets `MOTORELM_DEPLOY_KEY` (`sudo cat /etc/motorelm/github-actions-deploy-key`) et `MOTORELM_KNOWN_HOSTS` (`sudo cat /etc/motorelm/github-known-hosts`) sont créés, il déclenche le déploiement immédiatement en SSH. La clé est restreinte à la commande `deploy-motorelm`.

### Manuel
```bash
sudo deploy-motorelm                # déploie origin/main
sudo FORCE_BUILD=1 deploy-motorelm  # force la recompilation du frontend
sudo deploy-motorelm --check        # contrôles de santé uniquement
```
Étapes du script : vérification de l'IP et de l'identifiant machine → verrou (`flock`) → dossier git propre obligatoire → **sauvegarde `predeploy` vérifiée** → comptage des données → `git fetch` + `git rebase origin/main` (`.env` et uploads ne sont pas versionnés, donc préservés) → `composer install --no-dev` → caches Laravel → migrations (avec mode maintenance seulement s'il y en a en attente) → build du frontend dans `dist.new` puis bascule atomique → `reload` de php-fpm (sans coupure) → contrôles de santé → **rollback automatique** du code en cas d'échec → recomptage des données (alerte si un chiffre baisse). Voir la section 20. Journal : `/var/log/motorelm/deploy-*.log` (30 derniers conservés).

## 10. Rollback
```bash
sudo deploy-motorelm --rollback   # sauvegarde vérifiée, puis retour au commit précédent + build précédent (dist.prev)
```
La base n'est **pas** restaurée automatiquement. Si une migration a cassé le schéma, restaurez le dump `predeploy` (section 12).

## 11. Sauvegardes

- `/usr/local/bin/backup-motorelm` (timer quotidien à 03:15, et avant chaque déploiement) :
  - `db/motorelm_*.sql.gz` : `mysqldump --single-transaction`, intégrité gzip vérifiée
  - `files/uploads_*.tar.gz` : `storage/app/public`
  - `config/config_*.tar.gz` : `.env`, `/etc/motorelm`, configs Nginx et PHP-FPM, `/etc/letsencrypt`
- Rétention de 14 jours, permissions 700/600 root.
- Lancer à la main : `sudo backup-motorelm manual`.
- Les sauvegardes sont **sur le même VPS**. Pour une copie externe, activez les snapshots/backups Hostinger ou copiez `/var/backups/motorelm` ailleurs.

## 12. Restauration

```bash
# 1. Base de données (écrase la base actuelle : faites d'abord un dump de sécurité)
sudo backup-motorelm before-restore
F=$(ls -t /var/backups/motorelm/db/motorelm_*.sql.gz | head -1)   # ou choisir le fichier
zcat "$F" | sudo mysql motorelm

# 2. Uploads
sudo tar -xzf /var/backups/motorelm/files/uploads_XXXX.tar.gz -C /var/www/motorelm/backend/storage/app
sudo chown -R motorelm:motorelm /var/www/motorelm/backend/storage/app/public

# 3. Configuration (exemple : récupérer le .env)
sudo mkdir -p /tmp/restore && sudo tar -xzf /var/backups/motorelm/config/config_XXXX.tar.gz -C /tmp/restore var/www/motorelm/backend/.env

# 4. Recharger
cd /var/www/motorelm/backend && sudo -u motorelm php artisan optimize && sudo systemctl reload php8.3-fpm
```
Procédure testée le 2026-12-13 : restauration complète dans une base temporaire (17 tables).

## 13. Maintenance et logs

```bash
systemctl status nginx php8.3-fpm mysql                # état des services
sudo deploy-motorelm --check                           # santé applicative
tail -f /var/log/nginx/motorelm.access.log             # trafic
tail -f /var/log/nginx/motorelm.error.log              # erreurs Nginx
tail -f /var/www/motorelm/backend/storage/logs/laravel-$(date +%F).log   # erreurs Laravel (14 j)
tail -f /var/log/php8.3-fpm-motorelm.log               # erreurs PHP
cat /var/log/motorelm/monitor.log                      # alertes du monitoring
journalctl -u motorelm-backup -n 50                    # dernières sauvegardes
ls -lt /var/log/motorelm/deploy-*.log | head           # journaux de déploiement
sudo fail2ban-client status sshd                       # IP bannies
sudo ufw status verbose                                # pare-feu
cd /var/www/motorelm/backend && sudo -u motorelm php artisan down / up   # maintenance API
```

## 14. Correctifs appliqués sur le serveur (poussés sur GitHub)

1. `backend/bootstrap/app.php` : le masquage des exceptions en production transformait les 401, 422 et 404 en **500**. Conséquences : messages de validation absents et sessions expirées non détectées par le frontend. Ces codes sont maintenant conservés. Seules les vraies 5xx sont masquées, et le nom du modèle n'apparaît plus dans les 404.
2. `.github/workflows/deploy.yml` : workflow de déploiement.
3. `DEPLOYMENT.md` : ce document.

Ces correctifs sont sur GitHub. Règle : rien n'est poussé sur GitHub sans l'ordre explicite du propriétaire ; un commit local en attente est conservé par le rebase du script de déploiement.

## 15. Résultats des tests (2026-12-13)

| Test | Résultat |
|---|---|
| DNS A motorelm.com → 189.105.63.226 (autoritaires + 1.1.1.1, 8.8.8.8, 9.9.9.9, OpenDNS) | OK |
| https://motorelm.com (200), https://www.motorelm.com → 301 apex | OK |
| HTTP → HTTPS (301), accès direct par IP rejeté | OK |
| Certificat Let's Encrypt valide (motorelm.com + www), expiration 2027-03-13, `renew --dry-run` | OK |
| Pages SPA : /, /produits, /services, /a-propos, /contact, /panier, /admin/login, /admin | OK (200) |
| API publique : categories, products, featured, services, /up | OK (200) |
| Login admin, mauvais mot de passe (401), /me, stats dashboard, logout + jeton révoqué | OK |
| Création produit + upload image, image servie (/storage, image/png), modification (PUT via POST) | OK |
| PDF devis, commande publique (idempotente), formulaire contact, validation 422, rate-limit 429 | OK |
| Nettoyage : suppression commande, message et produit, fichier image supprimé | OK |
| Fichiers sensibles (.env, .git, backend/.env) | 404 |
| Script de déploiement (déploiement réel + rollback + clé GitHub restreinte) | OK |
| Sauvegarde + restauration dans une base temporaire | OK |
| Crash PHP-FPM (`kill -9`) → redémarrage auto en 7 s | OK |
| `composer audit` / `npm audit` | 0 vulnérabilité |
| Ports publics : 22, 80, 443 uniquement | OK |

## 16. SEO (2026-12-13)

- `frontend/index.html` : titre et description en français (« Ben Guerir »), canonical, Open Graph/Twitter (`/og-image.jpg` 1200×630), données structurées `MotorcycleDealer` (adresse, téléphone, GPS, horaires, Facebook/Instagram) et `WebSite`.
- `RouteTitle.tsx` + `lib/seo.ts` : titre, description et canonical par page. `noindex` sur `/admin` et `/cart`.
- `ProductDetail.tsx` : description, canonical et données `Product`/`Offer` (prix en MAD, stock) pour chaque produit.
- `https://motorelm.com/robots.txt` (dans `frontend/public`) et `https://motorelm.com/sitemap.xml`, généré par `Api\SitemapController` : pages publiques et produits visibles, mis à jour automatiquement. Nginx route `/sitemap.xml` vers `/api/v1/sitemap.xml`.
- Après une modification de `index.html`, incrémenter `VERSION` dans `public/sw.js` pour que la PWA récupère la nouvelle page.

## 17. Notifications en direct (admin) et tests automatiques

- Le panneau admin interroge `GET /api/admin/notifications` toutes les 5 s (20 s si l'onglet est en arrière-plan). À chaque nouvelle commande ou nouveau message : alerte à l'écran, son, notification du navigateur (si elle est autorisée), compteurs dans le menu, et rafraîchissement automatique des listes ouvertes. Le son et les notifications se règlent en bas du menu admin.
- Correctif Nginx (2026-12-13) : `try_files $uri /__laravel?$query_string;`. Avant ce correctif, les paramètres d'URL (`?page=`, `?search=`, filtres) n'arrivaient pas à Laravel.
- `sudo motorelm-e2e` : test complet du site en production (~40 vérifications). Il crée un compte temporaire et supprime tout ce qu'il crée.

## 18. Notifications push instantanées (téléphones, ordinateurs)

- Dès qu'une commande ou un message client est enregistré, le serveur envoie une notification Web Push (urgence haute) à tous les appareils de tous les comptes admin/employé actifs, même quand l'application est fermée. L'envoi a lieu après la réponse au client, qui n'attend donc pas.
- Composants : la bibliothèque `minishlink/web-push`, l'extension `php8.3-gmp`, la table `push_subscriptions`, `App\Services\AdminPush` et les routes `/api/admin/push/{key,subscribe,unsubscribe,test}`.
- Clés VAPID : `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY` sont dans `backend/.env` (jamais dans git, sauvegardées avec la config). **Ne les régénérez pas** : sinon, tous les appareils devront réactiver les notifications.
- Sur chaque appareil : menu admin → « Activer les notifications » → « Tester ». Sur iPhone : Safari → Partager → « Sur l'écran d'accueil » (iOS 16.4 ou plus), puis activer depuis l'application installée.
- À la déconnexion, l'appareil est désabonné. Les appareils morts (codes 404/410) sont supprimés automatiquement.
- Diagnostic : `grep "Web Push" backend/storage/logs/laravel-*.log`, `mysql -e "select user_id,user_agent,last_success_at from motorelm.push_subscriptions"`.

## 19. Bandeau « Nouvelle version disponible » (instantané)

- Chaque build reçoit un identifiant unique (compilé dans le JS et publié dans `dist/version.json`, jamais mis en cache).
- Service `motorelm-version-events` : un petit serveur Node (`/usr/local/lib/motorelm/version-events.mjs`, utilisateur `motorelm`, 127.0.0.1:8090, 128 Mo max, redémarrage automatique). Il surveille `version.json` toutes les 0,5 s et prévient instantanément toutes les pages ouvertes via Server-Sent Events, sur `https://motorelm.com/events/version` (proxy Nginx sans buffering).
- La page affiche alors en bas un bandeau avec le bouton « Mettre à jour maintenant » et un compte à rebours de 5 s (cercle et barre), puis se met à jour seule. Le compte à rebours se met en pause pendant une saisie. Le bandeau ne s'affiche qu'une fois par version, sans boucle. Le rechargement supprime la page gardée en cache par le service worker.
- Secours : `version.json` est revérifié toutes les 5 min et au retour sur l'onglet.
- Le timer `motorelm-autodeploy` vérifie GitHub toutes les **30 s**. Délai total entre un push et le bandeau : environ 30 s + la durée du build (environ 15 s).
- Diagnostic : `systemctl status motorelm-version-events`, `journalctl -u motorelm-version-events -n 20`, `curl -s http://127.0.0.1:8090/events/version/health`.

## 20. Protection des données lors des déploiements

- **Sauvegarde obligatoire et vérifiée** avant chaque déploiement (`deploy-motorelm`, y compris automatique) et avant chaque retour arrière (`--rollback`) : base de données et photos/fichiers. La sauvegarde est contrôlée (dump lisible, table `orders` présente, archive des fichiers lisible). Si elle échoue, l'opération est annulée **sans rien modifier**.
- Fichiers créés : `/var/backups/motorelm/db/motorelm_predeploy_*.sql.gz` (ou `prerollback_*`) et `/var/backups/motorelm/files/uploads_predeploy_*.tar.gz`.
- Migrations : seulement vers l'avant (`migrate --force`). Une migration dont `up()` supprime des données (drop, truncate, delete…) bloque le déploiement, sauf avec `ALLOW_DESTRUCTIVE_MIGRATION=1` et un accord explicite.
- Un retour arrière ne restaure que le code, jamais la base de données ni les fichiers envoyés.
- **Dossier propre obligatoire** : si `git status` n'est pas vide sur le serveur, le déploiement s'arrête avant toute modification.
- **Comptage des données** avant et après chaque déploiement (catégories, messages, commandes, lignes de commande, produits, services, comptes, garanties). Les chiffres doivent être identiques ou plus grands. S'ils baissent, `ALERTE DONNÉES` apparaît dans le journal et dans `/var/lib/motorelm/data-alerts`, et le script sort avec le code 2, sans rien restaurer automatiquement.
- Mise à jour du code par `git rebase` : en cas de conflit, rien n'est forcé. Le retour arrière utilise `git reset --keep`, qui refuse plutôt que d'écraser des modifications locales. Jamais de `reset --hard` ni de `git clean`.
- ⛔ Jamais en production : `migrate:fresh`, `migrate:refresh`, `migrate:reset`, `db:wipe`, `db:seed`. Ne pas modifier `.env` ni `backend/storage/` à la main.
- **Restauration (dernier recours, seulement après une vraie perte vérifiée** : tout ce qui a été saisi après la sauvegarde sera effacé) : `gunzip < /var/backups/motorelm/db/motorelm_predeploy_AAAA-MM-JJ_HHMMSS.sql.gz | mysql motorelm`, plus, si des photos manquent, `tar -xzf /var/backups/motorelm/files/uploads_predeploy_….tar.gz -C /var/www/motorelm/backend/storage/app`.
