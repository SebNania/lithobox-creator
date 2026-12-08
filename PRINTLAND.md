# Instance Printland — modifications et déploiement

Ce dépôt est un **fork public** de [`Joly0/lithobox-creator`](https://github.com/Joly0/lithobox-creator)
(licence **AGPL-3.0-or-later**, conservée), qui sert l'instance interne
**https://litho.3dprintland.fr** utilisée par l'atelier Printland pour produire les
lithophanies vendues en boutique.

Conformément à l'article 13 de l'AGPL, la source de cette version modifiée est publiée
ici, et l'application y renvoie depuis son pied de page.

## Différences avec l'amont (volontairement minimes)

| Fichier | Changement | Pourquoi |
| --- | --- | --- |
| `index.html`, `guide.html` | script Umami `https://api.lithobox.app/lb.js` retiré | instance interne : aucune requête vers un tiers, aucune statistique envoyée à l'amont |
| `index.html`, `guide.html` | bouton + dialogue **Feedback** retirés | l'endpoint `feedback.lithobox.app` (conteneur Docker) n'existe pas ici ; un formulaire qui échoue à chaque clic est pire que pas de formulaire |
| `index.html` | bloc **note rapide** (`#rate`, envoie une note au même endpoint) retiré | idem |
| `src/main.ts`, `src/guide.ts` | imports + appels `renderFeedback`/`wireFeedback`/`renderRating`/`wireRating` retirés | le balisage n'existe plus ; les modules `src/ui/feedback.ts` et `src/ui/rating.ts` restent dans l'arbre, non importés, pour que les rebases sur l'amont restent propres |
| `index.html` | liens GitHub → `SebNania/lithobox-creator`, mention « Code source (AGPL-3.0) » en pied de page (app et `#learn`) | obligation de l'article 13 |
| `src/style.css` | 4 règles pour `.app-source` et `.learn-source` | mise en forme de la mention |
| `public/robots.txt` | `Disallow: /` (remplace l'`Allow` + sitemap de l'amont) | outil interne, hors indexation |
| `.deploy/`, `deploy.sh` | ajoutés | déploiement FTP (voir plus bas) |

Le `<link rel="canonical" href="https://lithobox.app/">` de l'amont est **conservé
volontairement** : si un moteur ignore `robots.txt`, il attribue la page à l'amont au lieu
d'indexer cette copie comme un site distinct. `.htaccess` ajoute de son côté
`X-Robots-Tag: noindex, nofollow`.

`window.umami?.track(...)` subsiste dans `src/track.ts` : sans le script chargé, l'appel
est un no-op silencieux. Aucune requête réseau ne part.

## Rebuilder

```bash
npm ci          # dépendances verrouillées (manifold-3d, three, opentype)
npm run build   # tsc --noEmit puis vite build → dist/
npm test        # suite unitaire (géométrie, export, i18n)
npm run test:e2e # suite navigateur (nécessite `npx playwright install chromium`)
```

Le build génère aussi les pages par langue (`/fr/`, `/de/`…) et par forme
(`/lithophane-box/`…) ainsi qu'un `sitemap.xml` : c'est normal, ce sont des fichiers
statiques, aucun serveur applicatif n'est nécessaire.

## Déployer

```bash
cp .deploy/ftp.conf.example .deploy/ftp.conf   # une fois, puis chmod 600
./deploy.sh --check      # teste la connexion
./deploy.sh              # build + miroir dist/ → docroot (--delete : purge les vieux assets)
./deploy.sh --dry-run    # miroir à blanc
```

Le compte FTP dédié a son homedir sur le docroot du sous-domaine : `DOCROOT` reste vide.
`.deploy/ftp.conf` contient le mot de passe et **n'est pas versionné**.

## Suivre l'amont

```bash
git fetch upstream && git log --oneline HEAD..upstream/main   # ce qui arrive
git rebase upstream/main                                     # conflits possibles sur index.html
npm ci && npm run build && npm test
```

Les conflits se concentrent sur `index.html` et `guide.html` (blocs retirés). En cas de
doute, repartir de la version amont et réappliquer les suppressions plutôt que de
résoudre à l'aveugle.

## Pièges de maintenance

- **Couper un bloc HTML sans son commentaire casse la mise en page en silence.** Retirer
  la section `#rate` a emporté le `<!--` du commentaire suivant : le texte restant est devenu
  un **nœud de texte dans `<main class="layout">`**, donc un *flex item anonyme* (order 0)
  placé avant `.stage` — 81 px de vide au-dessus de l'aperçu sur téléphone, alors que tous
  les styles calculés étaient identiques à l'amont. Deux tests e2e (`a11y` phone,
  `scroll`) l'ont attrapé. Après toute suppression de balisage, vérifier que
  `dist/index.html` n'a pas de texte parasite dans `.layout`.
- **`mirror --delete` du `deploy.sh`** exclut `.well-known` (validation AutoSSL),
  `cgi-bin` et `.htaccess`.
- **`Ftp/add_ftp` par API** peut créer un compte dont le mot de passe ne passe pas
  (login 530) : rappeler `Ftp/passwd` avec le même mot de passe puis retester.

## Hors périmètre

La base lumineuse du produit, l'intégration au catalogue BambuTracker et la fiche
PrestaShop ne sont pas ici.
