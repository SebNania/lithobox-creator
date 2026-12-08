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
| `src/data/workshop/*.json`, `src/data/workshop.ts`, étape 3 | **profils « Atelier Printland » P1S et H2S embarqués** | plus rien à importer : un clic règle la machine, le plateau et le 3MF |
| `scripts/make-workshop-profile.py` | ajouté | régénère un profil depuis un vrai projet Bambu Studio |

## Profils Atelier Printland (P1S / H2S)

L'étape 3 propose **Aucune / P1S · 256×256 / H2S · 340×320**. Le choix règle d'un coup le
plateau (avertissements « ça ne tient pas », disposition des pièces) et le
`Metadata/project_settings.config` du 3MF, puis il est mémorisé dans le navigateur.

Les deux profils viennent de **vrais projets Bambu Studio de l'atelier**, pas de réglages
inventés :

| Profil | Source | Machine | Plateau |
| --- | --- | --- | --- |
| `p1s` | `0196+Espeon+SPLIT-plateau1-PLA-P1S.gcode.3mf` (BambuStudio-02.09.02.62) | Bambu Lab P1S 0.4 nozzle | 256 × 256 |
| `h2s` | `PRNT-0018-PLA-H2S.gcode.3mf` (BambuStudio-02.08.01.55) | Bambu Lab H2S 0.4 nozzle | 340 × 320 |

Seules quatre clés sont surchargées, et le preset est renommé pour que ça se voie dans le
slicer (`0.12mm Litho Printland @BBL P1S`) :

```
layer_height           0.12     (les guides de l'amont recommandent 0,1–0,12)
sparse_infill_density  100%     (une lithophanie est pleine : c'est la lumière qui passe)
enable_support         0
brim_type              no_brim
```

Tout le reste — machine, réglages filament réellement utilisés, gcode de début — est repris
tel quel du projet source. **Le nom de filament n'est pas réécrit sans ses valeurs** : un
profil dont le nom ne correspond pas aux réglages est un piège.

Régénérer (après un nouveau projet de référence) :

```bash
python3 scripts/make-workshop-profile.py <projet.gcode.3mf> p1s P1S 256 256 256
python3 scripts/make-workshop-profile.py <projet.gcode.3mf> h2s H2S 340 320 320
npm test   # test/workshop.test.ts vérifie nom, plateau et surcharges
```

Les formes raisonnent sur un **carré** : elles reçoivent le plus petit côté du plateau
(`bedSize` 256 pour la P1S, 320 pour la H2S) ; la disposition et les avertissements du
3MF, eux, utilisent le plateau réel (340 × 320).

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
