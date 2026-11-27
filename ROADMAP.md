# Feuille de route

## État

- Étape 0 terminée le 27/11/2026 : le dépôt est en ligne sur GitHub (public, branche `main`).
- Étape 1 terminée le 27/11/2026. `npm run scrape` lit les 6 poules de la saison sur le site source
  (une requête toutes les 1,5 s) et écrit `data/2026/poule-a.json` à `poule-f.json`. Les 6 classements
  recalculés sont identiques à ceux du site, sur les copies de référence comme lors de la collecte réelle.
- Étape suivante : 2 (site en lecture), pas encore commencée.
- Décisions du 27/11/2026, reportées dans `CLAUDE.md` : classement aux points d'abord (comme le site),
  champ `forfeit`, matchs « Joué » comptés, forme de `postponed`, règle du champ `club`.
- `npm test` (77 tests) et `npm run build` passent. Pour l'instant `npm run build` ne fait que la
  vérification TypeScript ; il lancera la construction Astro à partir de l'étape 2.
- `npm run scrape` utilise `node --experimental-strip-types` (Node 22). Sur Node 24, l'option est
  sans effet mais sans danger.
- Dernière mise à jour : 27/11/2026

## Questions ouvertes

Règles du championnat (détail dans `docs/source-structure.md`, § 11) :

- Ordre du classement : tranché le 27/11/2026, points d'abord comme le site, bien que l'article 13 place
  le nombre de victoires avant. Si la commission confirme le règlement, il suffira de changer le tri dans
  `scraper/standings.ts` ; le test de comparaison dira alors où le site diffère.
- Forfait administratif de l'article 11 (feuille de match envoyée après 8 jours) : l'équipe visiteuse garde
  les points de son résultat, même si elle a perdu. Notre calcul donne toujours 6 points à l'adversaire d'une
  équipe forfait, ce qui est juste dans les 5 cas observés. Un cas contraire ferait échouer la collecte
  (classement différent du site) : il faudrait alors enregistrer le motif du forfait.
- Forfaits de 2009 (étape 5) : pour deux forfaits, le site compte les sets de la colonne « sets gagnés »
  (0-3), qui contredit le détail des sets que nous enregistrons. Le recalcul de la poule A 2009 diffère donc
  sur les sets de 3 équipes ; un test documente cet écart. Avant de collecter les archives, il faudra
  enregistrer ces sets officiels, par exemple dans un champ dédié aux forfaits.
- Match interrompu puis terminé plus tard (article 7) : aucun exemple dans les copies, affichage inconnu.

Modèle de données :

- Reports : l'article 12 ne compte pas comme report l'inversion des matchs aller et retour. Cette inversion
  échange domicile et extérieur, donc l'`id` du match changerait. Aucun exemple rencontré.
- Champ `club` : la règle « nom sans son numéro final » se tromperait pour un club dont le nom finit par
  un nombre (l'accueil cite une ancienne équipe « CSA BA 705 »). À vérifier avant de collecter les archives (étape 5).
- Poules à 11 équipes : l'équipe exempte de chaque journée n'est pas enregistrée ; elle se déduit des
  matchs de la journée. À revoir si le site en a besoin à l'étape 2.
- Gymnases : seul le nom est enregistré (`venue`). L'identifiant du site (`data-gymnase`) permettrait de
  relier un match à la commune donnée par la page Plans. À ajouter si l'étape 3 en a besoin.
- Commentaires libres des équipes (motif d'un report) : non collectés par prudence, ils peuvent contenir des noms.
- Adresse des gymnases : seuls le nom et la commune sont dans les pages. L'adresse passe par
  `admin-ajax.php`, qu'on n'appelle pas. Est-ce suffisant pour le lien d'itinéraire de l'étape 3 ?
- Heure de début dans les calendriers `.ics` (étape 3) : l'heure affichée, ou 30 minutes plus tard
  (début contractuel du match selon l'article 10) ?

Divers :

- Nom définitif du site et adresse.

## Étape 0 — Cadrage

- [x] Dépôt GitHub public créé, avec `CLAUDE.md` et `ROADMAP.md` à la racine.
- [x] Squelette : `scraper/`, `site/`, `data/`, `tests/fixtures/`, `package.json`, TypeScript strict, vitest.
- [x] Copies HTML de référence dans `tests/fixtures/` : accueil, les 6 poules de la saison en cours,
      une poule d'archive récente (2025) et une ancienne (2009), règlement, clubs, plans.
- [x] `tests/fixtures/README.md` : date de capture et adresse de chaque fichier.
- [x] Note `docs/source-structure.md` : où se trouvent, dans le HTML, le classement, les résultats,
      le calendrier et les reports. Différences relevées entre saison en cours et archives.

Critère : `npm test` passe (même avec un seul test) et les copies sont dans le dépôt.

## Étape 1 — Collecteur

- [x] Analyse d'une page de poule vers le modèle de `CLAUDE.md`, d'abord la poule E.
- [x] Recalcul du classement et test de comparaison avec celui du site.
- [x] Extension aux 6 poules de la saison en cours.
- [x] Commande `npm run scrape` : écrit `data/`, échoue proprement si la structure a changé.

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
