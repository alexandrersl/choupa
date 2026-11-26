# Feuille de route

## État

- Étape en cours : 0, terminée à un point près : le premier commit n'est pas encore poussé sur GitHub
  (`git push -u origin main`). Le dépôt GitHub existe, il est public et vide.
- Étape suivante : 1 (collecteur). Point de départ : `docs/source-structure.md`.
- `npm test` (29 tests) et `npm run build` passent. Pour l'instant `npm run build` ne fait que la
  vérification TypeScript ; il lancera la construction Astro à partir de l'étape 2.
- Dernière mise à jour : 26/11/2026

## Questions ouvertes

Règles du championnat :

- Barème exact, forfaits et pénalités : toujours à lire dans le règlement. La page `?page_id=68` ne contient
  qu'un lien vers un PDF (règlement 2025-2026), qui n'a pas été téléchargé.
  Constaté sur 286 matchs joués (2009, 2025, 2026) : victoire 6 points, défaite 1 point + 1 par set gagné,
  **forfait 0 point** (5 cas). Aucune trace de pénalité dans les pages.
- Forfaits : la colonne des sets gagnés et le détail des sets peuvent se contredire (2 cas en 2009).
  Lequel compte pour la différence de sets et de points ? À trancher avant de recalculer une archive.
- Le classement du site compte les matchs « Joué » (saisis, pas encore validés). Le nôtre doit-il faire
  pareil ? Sans cela, la comparaison avec le site échoue dès qu'un match attend sa validation.
- Nombre de reports autorisés par équipe et règles associées. Constaté : la page affiche un report par
  équipe et par phase (aller, retour). À confirmer dans le règlement.

Modèle de données (à trancher à l'étape 1, voir `docs/source-structure.md`) :

- Forme du champ `postponed`. La date d'origine d'un match disparaît de la page dès qu'une nouvelle date
  est fixée, et un report sans nouvelle date n'est signalé que par le statut.
- Champ `club` : le nom du club n'est pas dans les pages de poule et ne se déduit pas toujours du nom
  de l'équipe (« ESO 4 » et « Etoile Sportive Oésienne »).
- Poules à 11 équipes : faut-il enregistrer l'équipe exempte de chaque journée ?
- Commentaires libres des équipes (motif d'un report) : non collectés par prudence, ils peuvent contenir des noms.
- Adresse des gymnases : seuls le nom et la commune sont dans les pages. L'adresse passe par
  `admin-ajax.php`, qu'on n'appelle pas. Est-ce suffisant pour le lien d'itinéraire de l'étape 3 ?

Divers :

- `CLAUDE.md` indique des archives avec « N de 1 à 6 » : en réalité 5, 6 ou 7 poules selon la saison
  (7 en 2015). À corriger dans `CLAUDE.md` si le propriétaire est d'accord.
- Nom définitif du site et adresse.

## Étape 0 — Cadrage

- [ ] Dépôt GitHub public créé, avec `CLAUDE.md` et `ROADMAP.md` à la racine.
      Dépôt créé et public ; les fichiers y seront après le premier `git push`.
- [x] Squelette : `scraper/`, `site/`, `data/`, `tests/fixtures/`, `package.json`, TypeScript strict, vitest.
- [x] Copies HTML de référence dans `tests/fixtures/` : accueil, les 6 poules de la saison en cours,
      une poule d'archive récente (2025) et une ancienne (2009), règlement, clubs, plans.
- [x] `tests/fixtures/README.md` : date de capture et adresse de chaque fichier.
- [x] Note `docs/source-structure.md` : où se trouvent, dans le HTML, le classement, les résultats,
      le calendrier et les reports. Différences relevées entre saison en cours et archives.

Critère : `npm test` passe (même avec un seul test) et les copies sont dans le dépôt.

## Étape 1 — Collecteur

- [ ] Analyse d'une page de poule vers le modèle de `CLAUDE.md`, d'abord la poule E.
- [ ] Recalcul du classement et test de comparaison avec celui du site.
- [ ] Extension aux 6 poules de la saison en cours.
- [ ] Commande `npm run scrape` : écrit `data/`, échoue proprement si la structure a changé.

Critère : les 6 fichiers JSON sont produits et les 6 classements recalculés sont identiques à ceux du site.

## Étape 2 — Site en lecture

- [ ] Accueil : poules, matchs du jour et de la semaine.
- [ ] Page poule : classement (points et moyenne), journées, résultats.
- [ ] Page équipe : prochain match, parcours aller/retour, bilan.
- [ ] Déploiement sur GitHub Pages par GitHub Actions.

Critère : le site est en ligne et lisible sur téléphone, en clair et en sombre.

## Étape 3 — Mon équipe et calendrier

- [ ] Choix de l'équipe favorite, mémorisé dans le navigateur, mis en avant dès l'accueil.
- [ ] Un fichier `.ics` par équipe, avec UID stables, fuseau `Europe/Paris`, lieu et durée de 2 h.
- [ ] Boutons « S'abonner » (Google Agenda, Apple, Outlook) et « Télécharger ».
- [ ] Lien d'itinéraire vers le gymnase sur chaque match.

Critère : l'abonnement fonctionne dans Google Agenda et sur iPhone, et un report modifié dans `data/` se répercute.

## Étape 4 — Automatisation

- [ ] Workflow planifié : collecte, commit seulement si `data/` change, déploiement.
- [ ] Fréquence : plus souvent les soirs de match (lundi à jeudi), rarement le reste du temps.
- [ ] Alerte en cas d'échec de la collecte (issue GitHub ou e-mail).
- [ ] Parade à la désactivation des workflows planifiés après 60 jours sans activité.

Critère : un résultat saisi sur le site source apparaît sans intervention.

## Étape 5 — Contenu et archives

- [ ] Pages éditoriales : présentation, règlement, clubs, gymnases et plans.
- [ ] Archives depuis 2009 et historique d'une équipe sur plusieurs saisons.

## Étape 6 — Finitions

- [ ] Simulateur de classement.
- [ ] Installation sur téléphone (PWA) et partage d'un résultat.
- [ ] Démo à la commission.

## Hors périmètre pour l'instant

Comptes, saisie des scores, validation, notifications : version commission, avec backend.
