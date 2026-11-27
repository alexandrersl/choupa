# Feuille de route

## État

- Étape en cours : 0, terminée à un point près : rien n'est encore poussé sur GitHub
  (`git push -u origin main`). Le dépôt GitHub existe, il est public et vide.
- Étape suivante : 1 (collecteur). Point de départ : `docs/source-structure.md`.
- Le règlement 2025-2026 a été lu (`docs/rules-2025-2026.pdf`). Décisions du 27/11/2026, reportées dans
  `CLAUDE.md` : les matchs « Joué » comptent au classement, forme du champ `postponed`, règle du champ `club`.
- `npm test` (29 tests) et `npm run build` passent. Pour l'instant `npm run build` ne fait que la
  vérification TypeScript ; il lancera la construction Astro à partir de l'étape 2.
- Dernière mise à jour : 27/11/2026

## Questions ouvertes

Règles du championnat (détail dans `docs/source-structure.md`, § 11) :

- **Ordre du classement : le règlement et le site ne disent pas la même chose.** L'article 13 classe d'abord
  au nombre de victoires, puis aux points. Le site classe aux points d'abord : 3 paires d'équipes le montrent
  dans les archives 2009 et 2025 (en 2025, US Chambray 1 est 3ᵉ avec 11 victoires et 90 points, devant
  Joué VB 4, 12 victoires et 87 points). Rien ne les départage encore dans les poules 2026.
  Choix prudent retenu : faire comme le site, ce que le test de contrôle exige de toute façon.
  À poser à la commission. À noter : le PDF est l'édition 2025-2026 et son titre interne dit « (proposition) ».
- Forfaits. Le règlement donne 0 point à l'équipe forfait, et l'article 11 décrit un forfait administratif
  (feuille de match envoyée après 8 jours) où seule l'équipe qui reçoit est pénalisée.
  D'autres articles (4, 6) prononcent aussi un forfait après un match joué, pour l'une ou l'autre équipe.
  Deux forfaits de 2009 restent inexpliqués : la colonne des sets gagnés contredit le détail des sets.
  Lequel compte pour les différences de sets et de points ? À vérifier sur le classement 2009 avant de
  recalculer cette archive.
- Match interrompu puis terminé plus tard (article 7) : aucun exemple dans les copies, affichage inconnu.

Modèle de données :

- Forfait : le modèle n'a pas de champ pour dire quelle équipe est forfait, et le classement en a besoin
  (0 point). Proposition pour l'étape 1 : `"forfeit": "home" | "away" | null`. À valider.
- Reports : l'article 12 ne compte pas comme report l'inversion des matchs aller et retour. Cette inversion
  échange domicile et extérieur, donc l'`id` du match changerait. Aucun exemple rencontré.
- Champ `club` : la règle « nom sans son numéro final » se tromperait pour un club dont le nom finit par
  un nombre (l'accueil cite une ancienne équipe « CSA BA 705 »). À vérifier avant de collecter les archives (étape 5).
- Poules à 11 équipes : faut-il enregistrer l'équipe exempte de chaque journée ? Proposition : non, elle se
  déduit des matchs de la journée.
- Commentaires libres des équipes (motif d'un report) : non collectés par prudence, ils peuvent contenir des noms.
- Adresse des gymnases : seuls le nom et la commune sont dans les pages. L'adresse passe par
  `admin-ajax.php`, qu'on n'appelle pas. Est-ce suffisant pour le lien d'itinéraire de l'étape 3 ?
- Heure de début dans les calendriers `.ics` (étape 3) : l'heure affichée, ou 30 minutes plus tard
  (début contractuel du match selon l'article 10) ?

Divers :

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
