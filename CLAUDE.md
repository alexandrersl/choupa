# Volley 37 — consignes pour l'agent

Refonte moderne, non officielle, du site du championnat de volley UFOLEP/FSGT d'Indre-et-Loire
(https://volley37-ufolep-fsgt.fr/). Première cible : l'équipe RS Saint-Cyr 4 (poule E).
Cible future : proposer le site à la commission du championnat.

Le propriétaire du projet ne relit pas le code en détail. Privilégie donc la simplicité,
les tests automatiques et des messages clairs sur ce qui a été fait et ce qui reste incertain.

## Architecture

Site statique, sans serveur ni base de données.

1. `scraper/` : lit le site source et écrit des JSON dans `data/`.
2. `data/` : la source de vérité du site, versionnée dans git.
3. `core/` : le modèle de données et le calcul du classement, partagés par le scraper et le site.
4. `site/` : Astro génère les pages HTML et les fichiers `.ics` à partir de `data/`.
   La logique d'affichage (dates, journées, bilan d'équipe) est dans `site/lib/`, testée ;
   les fichiers `.astro` ne font que la mise en page.
5. `.github/workflows/` : `collect.yml` (collecte lancée toutes les 30 minutes par une horloge extérieure,
   calendrier en heure de Paris dans `scraper/schedule.ts`, voir `docs/collecte-horloge.md` ; commit uniquement si `data/` a changé, puis
   appel de `deploy.yml`, issue en cas d'échec, issue « identifiants » quand des matchs changent d'identifiant)
   et `deploy.yml` (tests, construction, GitHub Pages). Une page du site source est retentée deux fois après une
   erreur réseau ou serveur.

Le site ne lit jamais le site source au moment de l'affichage. Seul le scraper le fait.
Cette frontière doit rester nette : le jour où la commission donne un accès direct aux données,
on remplace `scraper/` et rien d'autre. `site/` et `core/` n'importent jamais rien de `scraper/`.

## Stack

- Node (LTS en cours, version fixée dans `.nvmrc`), TypeScript strict, npm. Les fichiers `.ts` sont
  exécutés directement par Node, sans compilation.
- Astro en sortie statique. CSS natif avec variables, pas de framework CSS ni de framework JS côté client.
- JavaScript côté client limité à : équipe favorite (localStorage), choix du thème clair / sombre / appareil
  (localStorage ; un bouton qui alterne les trois sur téléphone, trois icônes sur grand écran), bascules
  d'affichage, libellé relatif d'un match (« Ce soir », « Demain », « Dans 4 jours », « Résultat en attente » ; calculé
  sur l'horloge du visiteur, la page pouvant dater de la veille ; `relativeWhen`, `site/scripts/when.ts`) et, à l'accueil
  un jour de match, les prochains matchs remontés avant les derniers résultats, carte d'abonnement au calendrier d'une équipe
  (en bas de la page équipe et du bloc « mon équipe », repliée sur son titre une fois l'un de ses boutons utilisé,
  localStorage ; sur iPhone et Android, un seul bouton « Ajouter à mon agenda » vers l'agenda du téléphone et les
  autres derrière « Un autre agenda », simplification du 21/12/2026 ; sur ordinateur et sans JavaScript, les quatre boutons), page Matchs (choix d'un jour dans la barre ou le calendrier, chargement de sa semaine, glissement
  d'un jour à l'autre ; sur la page principale de la saison en cours, « aujourd'hui » pris sur l'horloge du visiteur), filtre par poule des pages Matchs et Clubs (menu « Poules », choix commun aux deux pages gardé
  pour la visite en sessionStorage, toutes les poules par défaut), recherche et tri de la page Clubs, carte des clubs (bascule carte / liste sur téléphone), simulateur, carte du gymnase
  sur la page d'un match (Leaflet, chargé quand la carte apparaît à l'écran), bandeau compact d'un match (équipes et
  heure ou score, qui glisse sous la barre du haut quand le tableau de score sort de l'écran), bouton de partage d'un
  match (panneau de partage du système ; sans lui, menu de liens WhatsApp, Facebook, X, Telegram, e-mail, qui marche
  aussi sans JavaScript, plus « Copier le lien »). Sans JavaScript, toutes les pages restent lisibles.
- cheerio pour l'analyse HTML, vitest pour les tests, satori et sharp pour les images d'aperçu des matchs.
- Hébergement : GitHub Pages, déployé par GitHub Actions. Dépôt public.
- Avant d'installer une dépendance, vérifie sa version actuelle dans sa documentation. N'ajoute une dépendance que si elle évite un vrai travail.

## Site source

- WordPress. Les pages de compétition sont générées par le serveur.
- Poules de la saison en cours : `?page_id=19` (A), `21` (B), `23` (C), `25` (D), `27` (E), `29` (F).
- Archives : `?page_id=46&saison=AAAA&poule=N` (N à partir de 1 ; 5, 6 ou 7 poules selon la saison), saisons 2009 à 2025, sauf 2019 et 2020.
- Pages éditoriales : présentation `66`, commission `70`, règlement `68`, clubs `72`, tournois `61`, plans `75`.
- Une page de poule contient : classement, résultats avec détail des sets, calendrier aller/retour, bloc d'informations sur les reports.

Ces identifiants ont été relevés le 26/11/2026. Vérifie-les sur les copies de référence avant de t'y fier.

## Règles de collecte

- User-Agent explicite avec l'adresse du dépôt.
- Une requête par seconde au maximum, jamais en parallèle.
- Ne jamais se connecter, ne jamais appeler `wp-login.php` ni l'espace personnel.
- Ne jamais enregistrer de données personnelles (noms, téléphones, e-mails de responsables), même si elles sont visibles.
- Si la structure d'une page a changé, le scraper échoue avec un message clair et n'écrit rien. Il ne produit jamais de données partielles.
- Un résultat incohérent (sets gagnés différents du détail des sets, pas de vainqueur en 3 sets) arrête aussi la
  collecte de toutes les poules, même saisi par une équipe et pas encore validé : choix assumé le 03/12/2026, plutôt
  que de publier un classement faux. Le site garde les derniers résultats valides et l'issue d'échec le signale.
- Un report pris par une équipe (onglet Informations) sur un match qui n'est pas marqué comme reporté n'arrête pas la
  collecte : le match est gardé tel qu'affiché, avec un avertissement dans le journal.

## Modèle de données

Un fichier par poule et par saison : `data/<saison>/poule-<lettre>.json`, plus `data/<saison>/clubs.json`
(commune et nom complet de chaque club, tirés des pages Clubs et Plans du site source) et
`data/<saison>/venues.json` (gymnases : identifiant, nom, commune, tirés de la page Plans).

```json
{
  "season": 2026,
  "pool": "E",
  "fetchedAt": "2026-11-26T15:40:00+01:00",
  "teams": [{ "id": "rs-saint-cyr-4", "name": "RS Saint-Cyr 4", "club": "RS Saint-Cyr" }],
  "matches": [{
    "id": "2026-E-A1-eso-4-rs-saint-cyr-4",
    "leg": "A", "round": 1,
    "date": "2026-11-04T20:30:00+01:00",
    "home": "eso-4", "away": "rs-saint-cyr-4",
    "venue": "Gymnases M. Kobzik et S.Barc", "venueId": 1,
    "status": "validated",
    "sets": [[25, 20], [26, 24], [19, 25], [25, 18]],
    "postponed": null,
    "forfeit": null
  }]
}
```

- `season` est l'année de début (2026 pour 2026-2027).
- `status` : `scheduled`, `played` (joué, en attente de validation), `validated`, `postponed`,
  `missing` (date passée sans résultat saisi, « Non connu » sur le site source ; ajouté le 30/11/2026).
- `id` d'un match stable d'une collecte à l'autre : il sert d'UID dans les calendriers. Il dérive des noms
  d'équipes : une équipe renommée sur le site source change les identifiants de ses matchs, ce qui est signalé
  (`vanishedMatches`), pas corrigé.
- Les identifiants d'équipe sont des slugs stables dérivés du nom.
- `club` : le nom de l'équipe sans son numéro final (« RS Saint-Cyr 4 » donne « RS Saint-Cyr »).
  Une parenthèse finale est ignorée (« Volley Azay Club 1 (2058) » donne « Volley Azay Club »).
  Une équipe sans numéro est son propre club.
- `date` : la date affichée par le site source. Pour un match reporté, c'est la nouvelle date dès
  qu'elle est fixée, et la date d'origine tant qu'elle ne l'est pas.
- `postponed` : `null` si le match n'a jamais été reporté, sinon
  `{ "rescheduled": true, "requestedBy": "rs-saint-cyr-4" }`.
  `rescheduled` dit si une nouvelle date est fixée. `requestedBy` est l'équipe qui a pris le report,
  ou `null` quand le site ne le dit pas (archives, report non imputé à une équipe).
  L'objet reste présent une fois le match rejoué. `originalDate` : la date prévue avant la nouvelle. Le site ne
  l'affiche plus après un changement de date : la collecte la reprend du fichier précédent de la poule
  (`keepOriginalDates`). Absente quand on ne l'a jamais vue (match déplacé avant notre première collecte, archives).
  Les dates des reports antérieurs au 02/12/2026 ont été retrouvées dans l'historique git de `data/`.
- `forfeit` : `"home"`, `"away"` ou `"both"` (double forfait) pour l'équipe déclarée forfait, sinon `null`.
- `score` : sets gagnés par chaque équipe tels que publiés (colonne « sets gagnés » du site), `null` sans résultat.
  Égal au détail des sets, sauf après un forfait prononcé une fois le match joué : il fait alors foi.
- `venueId` : identifiant du gymnase sur le site source (`data-gymnase`), clé de `venues.json`.
- `sets` : les scores de chaque set, tels qu'affichés, l'équipe à domicile en premier. Vide si le match
  n'a pas de résultat. Les commentaires libres des équipes ne sont jamais collectés.
- `fetchedAt` n'est mis à jour que si le reste du fichier change : `data/` ne bouge dans git que
  quand le championnat bouge.

## Classement

Le classement n'est pas copié, il est recalculé à partir des sets.

- Victoire : 6 points (3, plus 1 par set gagné). Défaite : 1 point, plus 1 par set gagné.
- Forfait : 0 point et une défaite pour l'équipe forfait. L'adversaire garde le résultat du score publié
  (`score`) : victoire et 6 points s'il a 3 sets, sinon défaite et 1 point plus 1 par set. Double forfait :
  0 point et une défaite pour les deux. Règle vérifiée sur les 85 poules d'archives (2009 à 2025).
- Les matchs `played` (saisis, pas encore validés) comptent, comme sur le site source.
- Tri aux points : points, puis nombre de victoires, puis différence de sets, puis différence de points marqués.
- Tri à la moyenne : points par match, puis différence de sets par match, puis différence de points par match.
  Ce troisième critère est une supposition : le site départage parfois autrement (question ouverte). Un ordre
  différent entre équipes à égalité sur les deux premiers critères est un avertissement, pas une erreur.

Le barème est celui de l'article 13 du règlement 2025-2026 (`docs/rules-2025-2026.pdf`), vérifié sur
286 matchs des copies de référence. L'ordre de tri est celui du site source (points d'abord, décidé le
27/11/2026 bien que l'article 13 place le nombre de victoires avant les points ; le nombre de victoires
départage ensuite, constaté sur 10 égalités des archives).
Le classement affiché par le site source est collecté séparément et sert uniquement de contrôle :
`npm run scrape` le compare au nôtre et échoue sans rien écrire au moindre écart, et un test fait de même
sur les copies de référence. Un écart est signalé, jamais corrigé en silence. Seule exception : l'ordre d'équipes
égales sur tous les critères connus (au début de la saison, toutes les équipes à 0 point, rangées chez nous par
nom), un avertissement tant qu'elles occupent les mêmes places.

## Tests

- `tests/fixtures/` contient des copies HTML réelles du site source. Les tests du scraper tournent dessus, jamais sur le réseau.
- Tests obligatoires : analyse d'une page de poule, classement recalculé égal au classement du site, génération `.ics` valide.
- `npm test` et `npm run build` doivent passer avant tout commit.

## Conventions

- Code, noms de fichiers et commits en anglais. Interface et contenus en français.
- Commentaires rares, uniquement pour expliquer une règle métier ou un piège.
- Dates stockées en ISO 8601 avec fuseau, affichées en `Europe/Paris`.
- Accessibilité : HTML sémantique, contrastes suffisants, navigation au clavier, thèmes clair et sombre.
- Mobile d'abord : la majorité des visites se fera sur téléphone.
- Survol d'un lien fait d'une pastille et d'un nom : seul le nom qui suit la pastille est souligné, jamais le rang, la
  poule ou le nombre à côté (règle commune `a:has(> .badge)`, `site/styles/global.css` ; demande du propriétaire, 07/12/2026).
- Mention « Site non officiel » et lien vers le site source dans le pied de chaque page.
- Référencement : adresse canonique sur chaque page, données structurées schema.org `SportsEvent` sur la page d'un
  match (`site/lib/seo.ts`), `sitemap.xml` écrit à la fin de la construction (`astro.config.mjs`, sans les fragments
  ni les pages `semaine/`). Pas de `robots.txt` : sous `/choupa/`, seul le propriétaire du domaine peut en publier un.
- Partage d'un lien : balises Open Graph sur chaque page (titre, description, icône de l'application en image).
  Pour un match, la description résume score et sets, ou date, heure et gymnase, et l'image est un aperçu du match
  (1200 × 630, `/apercus/<match>.png`, équipes, score et sets ou date et gymnase) dessiné à la construction avec
  satori et sharp (`site/lib/share-card.ts` pour le contenu, testé ; `site/lib/share-image.ts` pour le dessin),
  gardé entre deux constructions dans `.cache/apercus` (cache d'Actions en ligne) et redessiné quand le match,
  le dessin, le logo ou les dépendances changent (`site/lib/image-cache.ts`).
  Son adresse porte un `?v=` qui change avec le contenu : les messageries gardent une image par adresse.
- Nom affiché : « Volley UFOLEP-FSGT 37 » (le championnat est commun à l'UFOLEP et à la FSGT) ; la barre du
  haut écrit « Volley 37 UFOLEP-FSGT » (choix du propriétaire, 01/12/2026).
  Logo : `site/public/logo.svg` (version « inversée », sans contour, dégradé du rouge à gauche au bleu à droite, fournie par le propriétaire le 30/11/2026),
  dans la barre du haut et comme icône d'onglet (`favicon.svg`, même fichier). C'est le seul élément en couleurs
  vives de l'interface.
- Design : interface monochrome et sobre (gris neutres, noir et blanc), police Geist. La couleur ne sert qu'à
  porter une information : victoire et défaite, zones de montée et de descente, jour sélectionné.
  Une équipe est représentée par une pastille teintée avec le code du club et son numéro (« R4 »). Le code est
  l'initiale du club, sauf quand un club de même initiale joue dans une de ses poules de la saison : deux lettres du mot
  qui le distingue (« Lu1 » pour AS Luynes 1, « Ml » AS Montlouis, « Ms » AS Monts, « Es » Esvres VB ; un acronyme seul
  garde l'initiale, ESO reste « E »), les mêmes dans toutes ses poules (`clubCodes`, `site/lib/teams.ts`, testé sur
  toutes les saisons de `data/`). Le numéro fédéral entre parenthèses d'un nom (« Volley Azay Club 1 (2058) ») n'est
  pas affiché ; identifiants et données le gardent.
  Logo d'un club : un fichier `site/assets/logos/<club>.svg|png|webp` (identifiant du club) remplace sa pastille,
  le numéro de l'équipe en petit rond noir dans le coin (`site/lib/logos.ts`). Le site source n'a aucun logo de club
  (vérifié le 19/12/2026) : ils sont ajoutés à la main. Sans fichier, la pastille à initiales reste. Les images
  d'aperçu des matchs gardent les initiales.
  Pas d'imagerie liée au volley : l'identité « terrain et ballon » a été essayée puis refusée le 27/11/2026.
  Tout est dans `site/styles/global.css`.
- Navigation : barre en bas de l'écran sur téléphone (Accueil, Matchs, Classements, Clubs), en haut sur
  grand écran. Pages : `/` accueil (le bloc de l'équipe suivie s'il y en a une, dont le prochain match ne nomme que
  l'adversaire, « À domicile contre » ou « À l'extérieur contre », avec,
  sous ce match, un lien vers la prochaine soirée du championnat et son nombre
  de matchs ; sinon un accueil général : chiffres de la saison (sur une ligne sur téléphone), carte « Suivez votre
  équipe », derniers résultats, prochains matchs, têtes des poules avec leurs matchs joués, séries de victoires),
  `/matchs/` jour par jour
  (une barre des jours qui défile sur toute la saison, un calendrier des mois de la saison ; la page contient la
  semaine passée, en cours et suivante, les autres semaines sont chargées au choix d'un de leurs jours depuis
  `/matchs/jours/<lundi>/`, fragment sans page autour ; samedi et dimanche seulement s'ils ont un match ; sous chaque jour passé,
  « résultats/matchs » tant que des résultats manquent ; un match reporté reste à son jour d'origine tant qu'il n'a
  pas de nouvelle date, puis passe à la nouvelle, avec la date d'origine sous « Reporté », précédée d'une icône d'historique, quand on la connaît ;
  à ce jour d'origine reste alors un rappel grisé (heure d'origine, « Reporté »), hors du compte du jour, avec un lien « Déplacé au … » puis
  « Joué le … » vers la nouvelle date) et
  `/matchs/semaine/<lundi>/` (la même page ouverte sur une semaine : lien d'un jour sans JavaScript), `/poules/`
  (une carte par poule : rang, matchs joués et points, places de montée et de descente marquées ; sur téléphone le
  podium et l'équipe suivie, et des pastilles A à F pour sauter à une poule ; au pied de chaque carte, les boutons
  « Voir le classement » et « Voir les matchs »). Dans les classements de la saison en cours, un « +1 » orange en
  exposant du nombre de matchs joués marque un match en retard : sans résultat alors que sa journée est passée
  (reporté, ou résultat pas encore saisi ; `lateMatches`, `site/lib/pool-insights.ts`). `/poules/<lettre>/` (classement ; pour
  l'équipe suivie, son écart en points aux places de montée et de descente ; barème replié ; « Parcours » : le rang
  de chaque équipe à la fin de chaque journée, en SVG dessiné à la construction, lignes grises, celle de l'équipe
  suivie en couleur (sans équipe suivie, celle du premier en noir), celle d'une équipe touchée en noir, `site/lib/pool-insights.ts`), `.../matchs/`
  et `.../simulateur/` (saison en cours seulement : on choisit le résultat des matchs restants, 3-0 à 0-3, et le
  classement se recalcule dans la page avec `computeStandings` de `core/`, un match simulé compté sans détail des
  sets ; choix gardés pour la visite en sessionStorage ; « Mon équipe seulement » et rang de l'équipe suivie en bas
  de l'écran sur téléphone ; `site/lib/simulator.ts`, `site/scripts/simulator.ts`),
  `/clubs/` et `/clubs/<club>/` (sélecteur de saison en haut à droite, sur la ligne de la pastille du club sur
  téléphone ; sous le nom, « Reçoit au <gymnase> » qui mène à la carte du gymnase ; bilan : victoires (avec la part
  de victoires en barre), meilleur rang, prochain match (archives : sets gagnés) ; équipes en lignes compactes : rang
  sur la taille de la poule, zone de montée ou de descente marquée (saison en cours), poule, points, forme ;
  prochains matchs et derniers résultats groupés par jour (« Soirée à domicile » ou nombre de matchs à domicile,
  `clubMatchDays`), côte à côte sur grand écran, l'un ou l'autre sur téléphone avec « À venir / Résultats » ;
  gymnase principal en carte avec itinéraires, à droite des équipes sur grand écran, en bas sur téléphone), `/equipes/<équipe>/`, `/matchs/<match>/`, `/calendriers/<équipe>.ics`
  (abonnement au calendrier complet d'une équipe ; pas d'ajout d'un match seul, choix du 30/11/2026). Pas de rappel avant les matchs dans les calendriers : essayé puis retiré le 21/12/2026 à la demande
  du propriétaire.
  « Saison par saison » en bas de la page d'un club (21/12/2026) : quatre chiffres (saisons, premières places de
  poule des saisons terminées, meilleur classement, saisons en poule A), une courbe des poules de chaque équipe (SVG
  dessiné à la construction) et un tableau saison × numéro d'équipe avec montées et descentes (`site/lib/honours.ts`,
  testé). Une équipe y est suivie par son numéro, un club par son nom.
  Pages d'information, sans lien dans le site (accessibles par leur adresse seulement, choix du propriétaire
  le 01/12/2026) : `/championnat/` (présentation) et `/reglement/` (l'essentiel
  du règlement, avec un lien vers le texte officiel). Pas de page des gymnases (retirée à la demande du propriétaire
  le 01/12/2026) : ils restent sur les pages club et match.
  La page Clubs, comme la page Matchs, a un menu « Poules » à côté du sélecteur de saison : une seule poule ne laisse
  que ses équipes, leurs clubs et leurs communes. Avec JavaScript, une recherche (club, équipe, commune) et un menu
  « Par commune / Par nom » (`site/scripts/clubs-list.ts`). Dans la liste, la commune est une étiquette discrète,
  chaque club une carte qui contient ses équipes (rang et poule) ; sur téléphone, les équipes sont des pastilles,
  leur nom reste sur les pages club et équipe.
  Saison en cours, avec JavaScript : une carte des clubs (Leaflet, tuiles OpenStreetMap passées en gris), refaite le
  08/12/2026 à la demande du propriétaire. Un point par club, au gymnase où ses équipes reçoivent le plus souvent
  (à égalité, celui de la commune du club), position tirée de `site/lib/gymnases.json` (`clubPins`, `site/lib/map.ts`,
  testé) ; de loin un point de la couleur du club, de près sa pastille et son nom. Sur téléphone, la carte ou la
  liste (bascule à icônes à côté de la recherche, choix gardé pour la visite en sessionStorage, carte par défaut) :
  la carte remplit l'écran jusqu'à la barre du bas, avec en bas une rangée de fiches de clubs (d'ouest en est) qui
  suit le point choisi. Sur grand écran, recherche et liste à gauche (la liste défile seule), carte à droite, toutes
  deux à la hauteur de l'écran ; survoler un club le montre sur la carte, cliquer un point amène la liste à lui.
  La carte s'ouvre sur tout le département et se recadre sur les clubs restants pendant une recherche ou avec une
  seule poule (`site/scripts/club-map.ts`, `site/components/ClubMap.astro`). Sans JavaScript et dans les archives,
  la liste seule. Contour du département dans `site/lib/indre-et-loire.json` (IGN Admin Express et geo.api.gouv.fr,
  Licence ouverte, relevé une fois le 01/12/2026). Les tuiles suivent la politique d'usage d'OpenStreetMap
  (https://operations.osmfoundation.org/policies/tiles/) : mention visible, pas de préchargement.
  La page d'un match : un tableau de score (équipes, heure ou score, rang actuel tant que le match n'a pas de résultat,
  équipe suivie marquée ; pas l'équipe qui a
  demandé un report, retirée à la demande du propriétaire), le détail des sets en tableau, « Au classement » (avant le match : extrait du classement autour des deux
  équipes ; après : rang de chaque équipe avant et après, d'après les résultats datés d'avant lui, sans rang « avant »
  pour le premier match de la poule ; avant le match, « Ce qui se joue » : rang (avec la place gagnée ou perdue) et points des
  deux équipes juste après lui pour chaque résultat de 3-0 à 0-3, les autres matchs restant à jouer, comparés à ceux
  du jour, avec l'écart du jour entre elles (« 22 pts d'avance ») ; disposé comme le tableau de score (domicile à
  gauche, score au milieu), groupé par vainqueur ; points ajoutés le 21/12/2026, le propriétaire tient au rang qui
  leur donne un sens,
  `matchStakes`, `groupStakes` et `leadLabel` de `site/lib/simulator.ts`), « Face à
  face » (rencontres de toutes les saisons, datées, équipes reconnues à leur nom comme dans l'historique d'une
  équipe ; chacune mène à son match : sa page pour la saison en cours, sinon sa ligne, mise en évidence, dans les
  matchs de sa poule ouverts sur sa journée), et une carte « Lieu »
  (carte du gymnase, adresse, boutons Google Maps, Waze et Plans), après la forme des équipes avant le match, en bas
  de page après ; une seule colonne, aussi sur grand écran (choix du propriétaire). Sous le tableau de score, le nom
  du gymnase mène à cette section. En haut à droite, sur la ligne du fil d'Ariane, un bouton itinéraire mis en avant
  (match à venir, en noir) et un bouton de partage ; icônes rondes sur téléphone, avec leur texte à partir de 48rem.
  Les menus d'itinéraire et de partage montrent le logo de chaque application, dans la couleur du texte (monochrome) :
  `site/lib/app-icons.ts`, tirés une fois de Simple Icons (CC0) le 01/12/2026. Pas d'abonnement au
  calendrier ni d'heure de rendez-vous sur cette page (retirés à la demande du propriétaire le 01/12/2026).
  Adresse et position des gymnases écrites en dur dans `site/lib/gymnases.json` (relevées une fois le 01/12/2026 :
  adresses du lien « Afficher le plan » du site source, positions IGN et OpenStreetMap, avec leur précision :
  gymnase, adresse, rue ou commune). Un gymnase nouveau dans `venues.json` s'y ajoute à la main ; en attendant, sa
  page match montre son nom et sa commune, sans carte. Les itinéraires cherchent le nom, l'adresse et la commune.
  `/mon-equipe/<équipe>/` est un fragment HTML (sans page autour) que l'accueil charge pour l'équipe suivie :
  le site est statique et ne peut pas savoir à l'avance quelle équipe le visiteur suit. L'identifiant d'un club est le slug de son nom (`rs-saint-cyr`).
  `/choisir-equipe/` est aussi un fragment : la liste du sélecteur d'équipe, chargée à son ouverture.
- Saisons : la saison en cours est à la racine ; les archives reprennent les pages classements, poules, clubs,
  équipes et matchs (jour par jour, routes `matchs/` et `matchs/jours/` ; pas de `matchs/semaine/`, retirées le
  21/12/2026 pour alléger le site d'un quart : sans JavaScript, le lien d'un jour mène au fragment de sa semaine) sous `/saisons/<année>/` (mêmes vues dans `site/views/`, saison passée par `Astro.locals.season`).
  Un sélecteur de saison, réglé sur la saison en cours, mène à la page équivalente d'une autre saison.
  La page Matchs d'une saison passée s'ouvre au même moment de la saison (même date, un an ou plus avant),
  sur le premier jour de match qui suit. La barre des jours saute les semaines sans match (certaines saisons
  passées ont un match isolé en juin, des mois avant les autres).
  Pas de pages match, d'équipe suivie, de calendrier, de prochain match ni de zones de montée et de descente
  dans les archives. Les archives (2009 à 2025) sont collectées une fois par `npm run scrape:archives`,
  pas par la collecte automatique.
- Grand écran (à partir de 1024 px) : contenu principal et colonne latérale (classement, journée en cours,
  prochain match), tableaux de classement complets, listes en grille. Le rendu téléphone reste la référence.

## Méthode de travail

- Suis `ROADMAP.md` étape par étape. Ne commence pas une étape avant que les critères de la précédente soient remplis.
- En fin de session, mets à jour la section « État » de `ROADMAP.md`.
- Quand une règle métier est incertaine (forfait, report, départage), ne devine pas : note la question dans `ROADMAP.md` et choisis le comportement le plus prudent.
