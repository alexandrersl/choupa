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
3. `site/` : Astro génère les pages HTML et les fichiers `.ics` à partir de `data/`.
4. `.github/workflows/` : collecte planifiée, commit uniquement si `data/` a changé, puis déploiement.

Le site ne lit jamais le site source au moment de l'affichage. Seul le scraper le fait.
Cette frontière doit rester nette : le jour où la commission donne un accès direct aux données,
on remplace `scraper/` et rien d'autre.

## Stack

- Node (LTS en cours), TypeScript strict, npm.
- Astro en sortie statique. CSS natif avec variables, pas de framework CSS ni de framework JS côté client.
- JavaScript côté client limité à : équipe favorite (localStorage), bascules d'affichage, simulateur.
- cheerio pour l'analyse HTML, vitest pour les tests.
- Hébergement : GitHub Pages, déployé par GitHub Actions. Dépôt public.
- Avant d'installer une dépendance, vérifie sa version actuelle dans sa documentation. N'ajoute une dépendance que si elle évite un vrai travail.

## Site source

- WordPress. Les pages de compétition sont générées par le serveur.
- Poules de la saison en cours : `?page_id=19` (A), `21` (B), `23` (C), `25` (D), `27` (E), `29` (F).
- Archives : `?page_id=46&saison=AAAA&poule=N` (N de 1 à 6), saisons 2009 à 2025, sauf 2019 et 2020.
- Pages éditoriales : présentation `66`, commission `70`, règlement `68`, clubs `72`, tournois `61`, plans `75`.
- Une page de poule contient : classement, résultats avec détail des sets, calendrier aller/retour, bloc d'informations sur les reports.

Ces identifiants ont été relevés le 26/11/2026. Vérifie-les sur les copies de référence avant de t'y fier.

## Règles de collecte

- User-Agent explicite avec l'adresse du dépôt.
- Une requête par seconde au maximum, jamais en parallèle.
- Ne jamais se connecter, ne jamais appeler `wp-login.php` ni l'espace personnel.
- Ne jamais enregistrer de données personnelles (noms, téléphones, e-mails de responsables), même si elles sont visibles.
- Si la structure d'une page a changé, le scraper échoue avec un message clair et n'écrit rien. Il ne produit jamais de données partielles.

## Modèle de données

Un fichier par poule et par saison : `data/<saison>/poule-<lettre>.json`.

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
    "venue": "M. Kobzik et S. Barc",
    "status": "validated",
    "sets": [[25, 20], [26, 24], [19, 25], [25, 18]],
    "postponed": null
  }]
}
```

- `season` est l'année de début (2026 pour 2026-2027).
- `status` : `scheduled`, `played` (joué, en attente de validation), `validated`, `postponed`.
- `id` d'un match stable d'une collecte à l'autre : il sert d'UID dans les calendriers.
- Les identifiants d'équipe sont des slugs stables dérivés du nom.

## Classement

Le classement n'est pas copié, il est recalculé à partir des sets.

- Victoire : 6 points. Défaite : 1 point, plus 1 par set gagné.
- Tri aux points : points, puis différence de sets, puis différence de points marqués.
- Tri à la moyenne : points par match, puis différence de sets par match.

Ce barème a été déduit des 16 premiers matchs de la poule E, pas lu dans le règlement.
Les forfaits et pénalités ne sont pas couverts. Le classement affiché par le site source est
collecté séparément et sert uniquement de contrôle : un test compare les deux, et tout écart
est signalé au lieu d'être corrigé en silence.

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
- Mention « Site non officiel » et lien vers le site source dans le pied de chaque page.

## Méthode de travail

- Suis `ROADMAP.md` étape par étape. Ne commence pas une étape avant que les critères de la précédente soient remplis.
- En fin de session, mets à jour la section « État » de `ROADMAP.md`.
- Quand une règle métier est incertaine (forfait, report, départage), ne devine pas : note la question dans `ROADMAP.md` et choisis le comportement le plus prudent.
