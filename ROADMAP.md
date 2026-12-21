# Feuille de route

## État

- Étapes 0, 1 et 2 terminées le 27/11/2026, étape 2 bis (design) le 30/11/2026.
  Le site est en ligne : https://alexandrersl.github.io/choupa/
- Étape 3 (mon équipe et calendrier) terminée le 04/12/2026 : l'abonnement au calendrier fonctionne sur iPhone
  (essai du propriétaire, 30/11/2026) et dans Google Agenda (validé par le propriétaire, 04/12/2026).
- Page match redessinée le 01/12/2026 (en ligne, validée par le propriétaire) : tableau de score, bandeau compact
  au défilement, boutons itinéraire et partage, carte du gymnase (Leaflet) avec adresse et itinéraires,
  « Au classement », « Face à face » sur toutes les saisons, équipe suivie marquée, aperçu des liens partagés.
  Question ouverte : le face-à-face suit les équipes par leur nom ; un club qui renumérote ses équipes d'une saison
  à l'autre mélange des équipes différentes (même limite que l'historique d'une équipe).
  Positions des gymnases dans `site/lib/gymnases.json` ; position exacte inconnue pour BA 705 (Tours) et le gymnase
  du collège de Neuillé-Pont-Pierre (centre de la commune, ni l’un ni l’autre utilisé cette saison) ainsi que pour les
  trois terrains de beach-volley ; position approchée à la rue pour 14 gymnases, dont 10 utilisés cette saison.
- Étape 4 (automatisation) terminée le 04/12/2026 : le résultat de Joué VB 5 – Gazélec 2 (poule F, vendredi
  20 h 30) est apparu sur le site sans intervention, collecté et déployé à 0 h 01. L'horloge extérieure a battu
  toutes les 30 minutes du 6 au 7/12 sans manquer un passage.
- Collecte automatique (`.github/workflows/collect.yml`) : toutes les 30 minutes les soirs de semaine
  (22 h à 0 h 59, heure de Paris), toutes les 2 heures en journée (7 h à 21 h), lancée par l'horloge extérieure. Commit et redéploiement seulement si `data/` change.
  En cas d'échec, une issue « La collecte automatique échoue » est ouverte (e-mail de GitHub au propriétaire)
  et se ferme seule à la collecte réussie suivante.
  Panne du 14 au 15/12/2026 corrigée : un report pris sans match reporté n'arrête plus la collecte (voir Questions ouvertes).
- Déploiement : les fichiers CSS et JavaScript des 7 derniers jours sont gardés à côté des nouveaux (cache
  d'Actions). Sans eux, une page gardée en cache par le navigateur (10 min sur GitHub Pages) juste avant un
  déploiement s'affichait sans mise en forme : son ancienne feuille de style n'existait plus (constaté le 01/12/2026).
- Le site est aussi reconstruit chaque matin à 5 h 30 (heure de Paris, par l'horloge) : « aujourd'hui » et « cette semaine »
  sont calculés au moment de la construction.
- Retours du propriétaire (07/12/2026) : au survol, seul le nom d'une équipe ou d'un club est souligné (plus la
  poule, le rang ni le nombre de victoires des séries) ; « Ce qui se joue » redessiné, validé par le propriétaire le 08/12/2026 :
  rang du jour de chaque équipe en tête, un bloc par vainqueur, score au milieu, scores aux mêmes rangs réunis
  (2 à 4 lignes au lieu de 6 pour la plupart des matchs), points retirés.
- Le projet tourne sur Node 26 (LTS en cours, `.nvmrc`). Astro 7 exige Node 22.23 ou plus.
  Sur la machine de développement, Node 26 est installé avec nvm sans changer la version par défaut :
  faire `nvm use` dans le dossier du projet.
- Étape 5 commencée le 30/11/2026 par les archives : les 85 poules de 2009 à 2025 sont collectées
  (`npm run scrape:archives`, une fois) et consultables avec le sélecteur de saison. Leur classement recalculé
  est identique à celui du site source, après correction des règles de forfait et de départage.
- Étape 6 commencée le 01/12/2026, avant la fin des étapes 4 et 5, à la demande du propriétaire : le site
  s'installe sur téléphone. Reste l'essai sur un vrai téléphone. Une fois installé, le site garde sa propre
  mémoire sur iPhone : l'équipe suivie est à choisir de nouveau. Une installation est liée à l'adresse actuelle :
  un changement d'adresse obligera à réinstaller.
- Collecte automatique irrégulière : du 30/11 à 11 h au 01/12 à 9 h, un seul passage planifié sur une douzaine
  attendus (01/12 à 2 h 10, qui a bien publié un résultat de la poule C). La reconstruction du matin passe avec
  8 à 10 h de retard. Du 30/11 à 12 h au 03/12 à 7 h : 6 collectes sur une quarantaine attendues, et un retard
  du matin passé à 23 h 30. Essai le 03/12/2026 : horaires décalés de l'heure pile et de la demie (minutes 7, 17,
  37 et 43) : échec, aucun lancement planifié en 24 heures. Depuis le 04/12/2026, une horloge extérieure lance la
  collecte toutes les 30 minutes par l'API de GitHub, et le calendrier (heure de Paris) est dans le dépôt
  (`docs/collecte-horloge.md`). Les lancements planifiés de GitHub restent en secours et ouvrent une issue
  « horloge » sans battement depuis 3 heures. Horloge créée par le propriétaire le 04/12/2026 (cron-job.org) :
  battements réguliers toutes les 30 minutes depuis 12 h 39, collecte de 15 h passée à l'heure, données commitées
  et site redéployé. Reste un soir de match à observer.
- Étape 5 terminée le 01/12/2026 : pages Le championnat et Règlement, historique de chaque équipe
  saison par saison. Les deux pages de texte sont acceptées telles quelles (propriétaire, 04/12/2026).
- Carte des clubs (01/12/2026, demande du propriétaire hors étapes, à la place de la page Gymnases) : sur la page
  Clubs, une carte navigable (Leaflet 1.9.4, tuiles OpenStreetMap en gris), un point par commune avec ses clubs.
  Précision : le centre de la commune, pas le gymnase. Une première version en image fixe a été remplacée le même
  jour à la demande du propriétaire. Les fonds de carte CARTO, plus sobres, demandent une clé à obtenir par e-mail.
  Masquée le 03/12/2026 (pas assez aboutie, à reprendre plus tard ; demande du propriétaire). Refaite le
  08/12/2026 avec le propriétaire : un point par club à son gymnase principal, carte ou liste sur téléphone avec
  des fiches de clubs sous la carte, liste et carte côte à côte sur grand écran, liste rangée en cartes de club.
  Titres de page réduits sur téléphone le même jour. Pas encore essayée sur un vrai téléphone. Les positions de
  plusieurs gymnases ne sont connues qu'à la rue, sans que la carte le signale.
- Page match (01/12/2026, demande du propriétaire) : avant le match, elle s'ouvre sur la forme des deux équipes
  (5 derniers résultats, classement, points, victoires, différences de sets et de points, meilleure valeur en gras,
  3 derniers matchs de chacune), puis l'itinéraire et l'abonnement au calendrier.
- Accueil (01/12/2026, demande du propriétaire) : l'onglet « Mon équipe » devient « Accueil ». Avec une équipe
  suivie, rien ne change. Sans équipe : chiffres de la saison, carte « Suivez votre équipe », 8 derniers
  résultats et 8 prochains matchs (toutes poules, avec leur date), trois premiers de chaque poule, séries d'au
  moins 3 victoires. Un visiteur qui suit une équipe ne voit plus cet accueil général.
- Page Clubs (01/12/2026, demande du propriétaire) : plus d'étoile pour choisir une équipe ; l'équipe suivie y est
  seulement mise en avant, comme sur les autres pages. On la choisit depuis l'accueil ou la page de l'équipe.
- Application installée sur iPhone (essai du propriétaire, 01/12/2026) : l'installation fonctionne. La page passait
  sous la barre d'état (heure, batterie) et le haut de la barre du site était masqué : corrigé le même jour avec les
  marges de sécurité d'iOS, sans effet. Cause : iOS 26 floute le haut d'une application installée sauf si une barre
  collante ou fixe, opaque et sur toute la largeur s'y trouve. La barre du haut reste donc fixée en haut sur
  téléphone aussi, et opaque. À revérifier sur le téléphone.
- Page Matchs : des modes d'affichage Liste et Calendrier ont été essayés puis retirés le 01/12/2026 à la demande
  du propriétaire ; la page reste en cartes, jour par jour.
- Page Matchs (02/12/2026, demande du propriétaire) : commune du gymnase sous chaque match (aussi sur les autres
  listes), plus de samedi ni de dimanche sans match dans la barre des jours, mois écrit dans la barre, matchs
  reportés à leur jour d'origine tant qu'ils n'ont pas de nouvelle date, « 10/12 » sous un jour passé dont des résultats manquent, une page par
  semaine de la saison, boutons de poule (toutes par défaut, le choix tient pendant la visite),
  glissement du doigt d'un jour à l'autre. Le glissement n'a pas pu être essayé sur un vrai téléphone.
- Date d'origine des reports (02/12/2026, demande du propriétaire) : gardée par la collecte (`originalDate`), affichée
  date d'origine sous « Reporté » dans les listes, précédée d'une icône d'historique (barrée, elle se lisait mal), barrée sur la page du match. Retrouvée dans l'historique git pour 3 des 6 matchs
  déjà déplacés ; les 3 autres (B J6A, C J1A, E J9A RS Saint-Cyr 4 – US Chambray 1) l'avaient été avant notre
  première collecte.
- Page match (02/12/2026, demande du propriétaire) : statut « Reporté » seul, en orange comme dans les listes ;
  dans le face à face, pastille « Domicile » (avec une maison ; la maison seule sur les téléphones étroits) du côté de
  l'équipe qui recevait, au lieu de « chez … ».
- Navigation dans les jours (02/12/2026, demande du propriétaire : les flèches qui changeaient de page et ne
  montraient plus que 5 jours étaient pénibles) : une seule barre qui défile sur toute la saison (flèches et molette
  à la souris), un calendrier des mois de la saison (jours de match marqués d'un point, suivant le filtre de poule,
  bouton « Aujourd'hui »). La page garde trois semaines, les autres sont chargées à la demande (fragments
  `/matchs/jours/<lundi>/`, 31 de 15 à 40 Ko). Essayé dans un navigateur piloté : choix d'un jour lointain,
  calendrier, glissement vers une semaine non chargée. À essayer sur un vrai téléphone.
- Page Matchs des saisons passées (02/12/2026, demande du propriétaire) : sélecteur de saison sur la page Matchs,
  `/saisons/<année>/matchs/` ouverte au même moment de la saison, semaines chargées à la demande comme pour la
  saison en cours. Semaines sans match retirées de la barre. 900 pages de plus, site de 128 à 198 Mo : si c'est
  trop, retirer les pages `semaine/` des archives (elles ne servent que sans JavaScript). Liens vérifiés sur
  toutes les pages Matchs construites.
- Filtre de la page Matchs (02/12/2026, demande du propriétaire) : menu déroulant « Poules » à côté du
  sélecteur de saison (panneau en bas de l'écran sur téléphone), étiquette « Ma poule » sur la poule de l'équipe
  suivie ; bouton calendrier à droite de la barre des jours. Essayé avant : commande segmentée dans la barre collante. Une seule poule affichée : plus de cadre ni d'étiquette
  « Ma poule » sur sa liste. Un choix « Mon équipe » a été essayé puis retiré le même jour.
  Le même menu sur la page Clubs (02/12/2026, demande du propriétaire), choix partagé avec la page Matchs :
  seules restent les équipes de la poule, leurs clubs et communes ; la carte et le nombre d'équipes d'un club
  (« 4 équipes ») ne sont pas filtrés.
- Pages Classements et Poule retouchées (02/12/2026, propositions acceptées par le propriétaire) : colonne des
  matchs joués et places de montée/descente sur les cartes, pastilles A à F sur téléphone, deux boutons « Voir le classement » et « Voir les matchs » au pied de chaque carte (demande du propriétaire, à la place d'un en-tête cliquable jugé peu clair) ;
  sur la page d'une poule, écart de l'équipe suivie aux places de montée et de descente, barème replié, graphique
  « Parcours ». L'écart compte les points seulement : les matchs en retard et le départage aux victoires n'y sont pas.
- Page Clubs retouchée (02/12/2026, propositions acceptées par le propriétaire) : recherche, tri par commune ou
  par nom, carte remontée en haut de la liste, rang de chaque équipe, équipes en pastilles sur téléphone.
- Page d'un club retouchée (02/12/2026, propositions acceptées par le propriétaire) : sélecteur de saison en haut
  à droite, bilan du club (équipes, victoires, places de montée et de descente), « À venir / Résultats » sur téléphone.
- Page d'un club refaite le 19/12/2026 (demande du propriétaire, en local, pas encore validée ni poussée) :
  bilan en trois cases (victoires, sets gagnés, meilleur rang) ; les équipes en lignes compactes (rang sur la taille
  de la poule, bord vert ou rouge et étiquette « Montée » / « Descente », poule, points, bilan, forme), à la place
  des grandes cartes et de la phrase sur les zones ; plus de « prochain match » par équipe (la liste « À venir » le
  donne) ; gymnase principal en carte (plan, adresse, itinéraires), à droite des équipes sur grand écran, après les
  matchs sur téléphone. Rang « – » tant que la poule n'a aucun résultat.
  Ajustée le même jour : bilan victoires (barre), meilleur rang, prochain match (archives : sets gagnés) ; lien
  « Reçoit au … » vers le gymnase sous le nom ; étiquette de zone à côté du nom de l'équipe ; matchs groupés par
  jour avec « Soirée à domicile » ; plan du gymnase plus bas sur grand écran.
- Tour de l'application et propositions acceptées (03/12/2026) : pastilles sans doublon dans une poule (deux lettres
  pour les clubs de même initiale, « Lu », « Ml », « Ms », « Am »… ; « L1 » proposé au départ aurait heurté Loches),
  numéro « (2058) » masqué dans les noms ; libellés « Ce soir », « Demain », « Dans 4 jours », « Résultat en attente »
  (prochain match, accueil) et prochains matchs avant les résultats à l'accueil un jour de match ; carte d'abonnement
  au calendrier descendue en bas et repliée une fois utilisée ; forme lue de gauche à droite sans
  autre indication (le soulignement du dernier résultat, essayé, a été retiré à la demande du propriétaire) ; page club : « Meilleur rang » à la
  place de « Montée / descente 0 / 0 », les places de montée et de descente en une phrase s'il y en a ; « Parcours » : la
  ligne du premier en noir sans équipe suivie ; page équipe rattachée à l'onglet Classements. Essayé puis retiré
  le 11/12/2026 à la demande du propriétaire : « Mis à jour le 3 déc. à 07h20 » sous les derniers résultats de
  l'accueil et du bloc « mon équipe ».
  Simulateur de classement en ligne (voir étape 6).
- Rappel des matchs déplacés (02/12/2026, demande du propriétaire) : au jour d'origine, une ligne grisée avec l'heure d'origine et « Reporté »
  avec un lien « Déplacé au … » vers la nouvelle date, puis « Joué le … » une fois le match rejoué (rappel gardé).
- Image d'aperçu de chaque match (01/12/2026) : 770 images de 15 à 30 Ko (19 Mo en tout). Depuis le 03/12/2026,
  gardées entre deux constructions (`.cache/apercus`, cache d'Actions) et redessinées seulement quand le match ou
  le dessin change : construction de 29 s à 11 s. À essayer dans WhatsApp.
- Revue technique du 03/12/2026, corrigée le même jour :
  - collecte : les fichiers nouveaux de `data/` (nouvelle saison) sont commités ; nouvel essai après une erreur
    réseau ou serveur ; matchs qui changent d'identifiant (équipe renommée) signalés par une issue « identifiants » ;
    ordre différent d'équipes à égalité parfaite (début de saison) en avertissement ;
    `npm run scrape:archives` ne reprend plus une saison déjà dans `data/` sans `--force` ;
  - site : une équipe suivie qui n'existe plus est oubliée (l'accueil restait bloqué) ; pas de zones de montée et de
    descente avant le premier résultat d'une poule ; noms d'équipes protégés dans le JSON des pages ; simulateur
    utilisable quand le navigateur bloque le stockage ; page Matchs : « aujourd'hui » pris sur l'horloge du
    visiteur, chargement annoncé aux lecteurs d'écran, focus sur le jour choisi ;
  - le JavaScript côté navigateur n'a pas de test automatique (il faudrait un DOM simulé, une dépendance de plus) :
    la règle de l'équipe suivie est sortie dans `site/lib/followed.ts` et testée, le reste vérifié dans Chrome.
- Second tour de l'application et propositions acceptées (04/12/2026, sauf « Mis à jour le … » sous les derniers
  résultats, à rediscuter) : « Ce qui se joue » sur la page d'un match à venir (rang des deux équipes pour chaque
  résultat, les autres matchs restant à jouer) ; écart aux places de montée et de descente sous le nom de l'équipe
  suivie, à l'accueil ; lien vers la prochaine soirée du championnat dans le bloc « mon équipe » ; « +1 » à côté des
  matchs joués pour un match en retard (reporté, ou résultat pas encore saisi alors que sa journée est passée) dans
  les classements de la saison en cours, et matchs joués des têtes de poule à l'accueil ; heure d'un match reporté à
  une nouvelle date sur la page équipe ; rang actuel retiré du tableau de score d'un match joué (« Au classement »
  donne son rang avant et après) ; rencontres du face-à-face datées ; accueil plus compact sur téléphone (chiffres
  sur une ligne) ; noms sur deux lignes dans le bandeau compact d'un match sur téléphone ; « 10e sur 12 » sur une
  ligne ; rang de l'équipe suivie dans le simulateur masqué quand sa ligne du classement est à l'écran.
- Propositions du 21/12/2026 acceptées par le propriétaire (un rappel la veille de chaque match dans les
  calendriers, d'abord accepté, a été abandonné le même jour ; statistiques, palmarès et accueil selon l'actualité
  suivis dans d'autres fils) : pages `semaine/` des archives retirées (site de
  225 à 167 Mo) ; adresse canonique, `sitemap.xml` et données structurées des matchs ; « Ce qui se joue » complété (points et écart à côté du rang). Le plan du site n'est utile
  que déclaré dans la Search Console de Google (propriétaire du site) ou avec un nom de domaine propre.
- `npm test` (441 tests) et `npm run build` (vérification TypeScript puis construction Astro) passent.
- Dernière mise à jour : 21/12/2026

## Questions ouvertes

Règles du championnat (détail dans `docs/source-structure.md`, § 11) :

- Ordre du classement : points d'abord comme le site (décision du 27/11/2026), puis nombre de victoires
  (constaté le 30/11/2026 sur 10 égalités des archives), puis différences de sets et de points. L'article 13
  place les victoires avant les points ; si la commission le confirme, il suffira de changer le tri dans
  `core/standings.ts`.
- Forfaits : résolu le 30/11/2026 sur les archives. L'équipe forfait a 0 point et une défaite ; l'adversaire
  garde le résultat du score publié (champ `score`), même s'il a perdu sur le terrain (joueurs sans licence,
  feuille en retard…). Double forfait : 0 point pour les deux. Les 85 poules d'archives et les 6 poules de la
  saison donnent alors exactement le classement du site.
- Match interrompu puis terminé plus tard (article 7) : aucun exemple dans les copies, affichage inconnu.

Modèle de données :

- Classement à la moyenne : comment le site départage deux équipes à égalité de points et de sets par match
  quand elles n'ont pas joué le même nombre de matchs ? Vu le 30/11/2026 en poule F (US Chambray 2 devant
  PL Paul Bert 4). Plusieurs règles possibles (moins de matchs joués, moins de points encaissés…).
  Choix prudent : la collecte n'échoue plus sur ce cas, elle affiche un avertissement ; notre site peut alors
  montrer un ordre différent du site source pour ces équipes. À demander à la commission.
- Statut « Non connu » (`missing`) apparu le 30/11/2026 : date passée sans résultat saisi. Il ne compte pas au
  classement, comme sur le site source.

- Report pris sans match reporté : du 14/12/2026 (16 h UTC) au 15/12/2026, toutes les collectes ont échoué parce que
  l'onglet Informations de la poule D donnait un report à RS Saint-Cyr 3 sur la journée 6 aller, alors que le match
  (RS Saint-Cyr 3 – ESO 3, 16/12/2026), « Reporté » le matin du 14/12, y était redevenu « A venir » à la même date.
  Report sans doute annulé, à confirmer auprès du club. Choix prudent : le match est publié tel qu'affiché et la
  collecte continue avec un avertissement.
- Reports : l'article 12 ne compte pas comme report l'inversion des matchs aller et retour. Cette inversion
  échange domicile et extérieur, donc l'`id` du match changerait. Aucun exemple rencontré.
- Ordre d'un classement où toutes les équipes sont à égalité (avant le premier résultat) : inconnu, aucune copie
  de référence. Nous les rangeons par nom ; un autre ordre sur le site source n'est qu'un avertissement, tant que
  les rangs vont de 1 à n. Si le site leur donnait à toutes le rang 1, la collecte échouerait : à vérifier à la
  rentrée 2027.
- Équipe renommée sur le site source : ses matchs changent d'identifiant. C'est seulement signalé (issue
  « identifiants ») : les abonnés au calendrier voient ses matchs supprimés puis recréés, et les dates d'origine
  de ses reports, perdues, restent dans l'historique git de `data/`.
- Champ `club` : la règle « nom sans son numéro final » se tromperait pour un club dont le nom finit par
  un nombre (l'accueil cite une ancienne équipe « CSA BA 705 »). À vérifier avant de collecter les archives (étape 5).
- Poules à 11 équipes : l'équipe exempte de chaque journée n'est pas enregistrée ; elle se déduit des
  matchs de la journée. À revoir si le site en a besoin à l'étape 2.
- Historique d'une équipe : elle est suivie d'une saison à l'autre par son nom (son identifiant). Si un club
  renumérote ses équipes, leurs historiques se mélangent ; si une équipe change de nom, le sien est coupé.
  Aucun identifiant n'a eu deux noms dans les archives (vérifié le 01/12/2026).
  Des sauts de plus d'une poule d'une saison à l'autre existent (ESO 1 : poule A en 2024, C en 2025) : réorganisation
  des poules ou renumérotation, on ne sait pas.
- Page Règlement : résumé de l'édition 2025-2026, à relire à chaque nouvelle édition du règlement.
- Commentaires libres des équipes (motif d'un report) : non collectés par prudence, ils peuvent contenir des noms.
- Adresse des gymnases : seuls le nom et la commune sont dans les pages (l'adresse passe par
  `admin-ajax.php`, qu'on n'appelle pas). L'itinéraire est une recherche « gymnase, commune » dans l'appli choisie.
  À vérifier sur quelques gymnases : si la recherche tombe mal, demander les adresses à la commission.
- Heure dans les calendriers `.ics` : choix du 30/11/2026, l'heure affichée par le site (heure de rendez-vous),
  avec la mention de l'article 10 dans la description. À revoir si les joueurs préfèrent l'heure de début.

Affichage :

- « Ce qui se joue » : résolu le 21/12/2026. Le propriétaire garde le rang projeté (les autres matchs restant à
  jouer) et y ajoute les points de chaque équipe après chaque score et l'écart du jour entre elles.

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

- [x] Accueil : poules, matchs du jour et de la semaine.
- [x] Page poule : classement (points et moyenne), journées, résultats.
- [x] Page équipe : prochain match, parcours aller/retour, bilan.
- [x] Déploiement sur GitHub Pages par GitHub Actions.

Critère : le site est en ligne et lisible sur téléphone, en clair et en sombre.

## Étape 2 bis — Design

Ajoutée le 27/11/2026 : le premier design ne convenait pas.

- [x] Style visuel moderne et sobre (monochrome, police Geist, pastilles d'équipe teintées).
      Une première version aux couleurs du volley (terrain, ballon, maillots) a été refusée.
- [x] Navigation mobile : barre en bas, onglets Classement et Matchs par poule, sélecteurs horizontaux.
- [x] Pages : Matchs (jour par jour sur trois semaines), Classements, Équipes (par club), poule, équipe.
- [x] Choix du thème clair, sombre ou selon l'appareil, mémorisé dans le navigateur.
- [x] Page Clubs rangée par commune, comme sur l'ancien site, avec le nom complet des clubs.
- [x] Pages club (équipes, prochains matchs, derniers résultats, gymnases) ; l'onglet « Équipes »
      devient « Clubs ». L'ancienne adresse `/equipes/` redirige vers `/clubs/`.
- [x] Mise en page pour ordinateur : colonne latérale, classement détaillé, grilles (inspirée de FotMob,
      ESPN et Premier League en version bureau).
- [x] Validation par le propriétaire, sur téléphone et sur ordinateur (30/11/2026).

Critère : le propriétaire valide le rendu sur le site en ligne.

## Étape 3 — Mon équipe et calendrier

- [x] Choix de l'équipe favorite, mémorisé dans le navigateur, mis en avant dès l'accueil.
      Choix en un geste : sélecteur avec recherche (« Choisir mon équipe » sur l'accueil, « Changer d'équipe »
      sur la carte), étoile devant chaque équipe de la page Clubs (retirée le 01/12/2026), bouton sur la page équipe.
      L'accueil devient la page « Mon équipe » : prochain match mis en avant, les 2 suivants, les 3 derniers
      résultats, carte d'abonnement au calendrier, classement de la poule avec l'équipe surlignée.
      Sans équipe choisie, il invite à en choisir une. Les matchs jour par jour passent sur `/matchs/`.
      L'équipe suivie est aussi surlignée dans les classements et les listes de matchs.
      Sa poule et son club sont mis en avant partout (étiquettes « Ma poule » et « Mon club », contour bleu,
      en tête des listes) : pages Matchs, Classements, Clubs, en-têtes de poule et de club.
- [x] Un fichier `.ics` par équipe, avec UID stables, fuseau `Europe/Paris`, lieu et durée de 2 h.
      `/calendriers/<équipe>.ics`, vérifié par ical.js dans les tests. Report sans date : événement annulé ;
      nouvelle date : l'événement se déplace (même UID).
- [x] Boutons « S'abonner » (Google Agenda, Apple, Outlook) et « Télécharger ».
- [x] Page de chaque match (ajoutée le 30/11/2026) : à venir, elle met en avant « Itinéraire » et « S'abonner au
      calendrier » (calendrier complet de l'une des deux équipes) ; jouée, le score et le détail des sets.
      Toute ligne de match y mène. L'ajout d'un match seul à l'agenda a été retiré à la demande du propriétaire :
      seul l'abonnement au calendrier complet est proposé.
- [x] Lien d'itinéraire vers le gymnase sur chaque match (gymnases et communes tirés de la page Plans).
      Au choix : Google Maps, Waze, Plans (Apple) et, sur Android, toute autre appli de cartes.
      Sur téléphone le choix s'ouvre en bas de l'écran ; sur ordinateur, en menu déroulant.
      Depuis le 01/12/2026 (demande du propriétaire), il n'est plus dans les lignes des listes de matchs :
      seulement sur la page du match, la carte du prochain match et les gymnases d'un club.
- [x] Essai réel d'abonnement sur iPhone : fonctionne (propriétaire, 30/11/2026).
- [x] Essai réel d'abonnement dans Google Agenda (validé par le propriétaire, 04/12/2026).

Critère : l'abonnement fonctionne dans Google Agenda et sur iPhone, et un report modifié dans `data/` se répercute.

## Étape 4 — Automatisation

- [x] Workflow planifié : collecte, commit seulement si `data/` change, déploiement.
      Le déploiement est appelé par la collecte : un push fait par un workflow ne déclenche pas les autres.
- [x] Fréquence : plus souvent les soirs de match, rarement le reste du temps. Les matchs se jouent du lundi
      au vendredi (20 h à 21 h) : toutes les 30 min de 22 h à 0 h 59 (heure de Paris) du lundi au vendredi,
      toutes les 2 h de 7 h à 21 h tous les jours, et chaque matin à 5 h 30 (`scraper/schedule.ts`). Au plus
      15 collectes de 8 pages par jour, plus 4 lancements de secours de GitHub quand ils passent.
- [x] Alerte en cas d'échec de la collecte : une seule issue ouverte à la fois, mise à jour, fermée au retour
      à la normale. Les avertissements (égalité à la moyenne…) n'ouvrent pas d'issue.
- [x] Parade à la désactivation des workflows planifiés après 60 jours sans activité : chaque lundi matin (horloge),
      les deux workflows sont réactivés par l'API de GitHub, sans commit. À surveiller à l'intersaison
      (juin à octobre) : si un workflow est quand même désactivé, le réactiver dans l'onglet Actions.
- [x] Constater qu'un résultat saisi un soir de match apparaît sans intervention : Joué VB 5 – Gazélec 2, joué le
      vendredi 4/12/2026 à 20 h 30, publié par la collecte de 0 h 01 et le site redéployé dans la foulée.

Critère : un résultat saisi sur le site source apparaît sans intervention.

## Étape 5 — Contenu et archives

- [x] Pages éditoriales (01/12/2026), liées depuis le pied de page jusqu'au même jour (retirées du pied de page à la
      demande du propriétaire, elles restent accessibles par leur adresse) :
      `/championnat/` (présentation rédigée pour ce site à partir de la page Présentation du site source et du
      règlement ; chiffres de la saison calculés depuis `data/`), `/reglement/` (l'essentiel de l'édition 2025-2026,
      article par article, avec un lien vers la page Règlement du site source, qui fait foi). Une page `/gymnases/`
      (gymnases par commune, équipes qui y reçoivent, itinéraire) a été retirée le même jour à la demande du
      propriétaire : les gymnases restent sur les pages club et match. La page Clubs existait déjà (étape 2 bis).
      Non reprises : commission (données personnelles), tournois. Textes acceptés tels quels par le propriétaire (04/12/2026).
- [x] Archives depuis 2009 (30/11/2026) : classements, matchs des poules, clubs et équipes de chaque saison,
      sous `/saisons/<année>/`, avec un sélecteur de saison sur ces pages. Sans pages match (poids du site).
      Les communes et gymnases des archives sont ceux de la saison en cours (le site source ne les archive pas).
- [x] Historique d'une équipe sur plusieurs saisons (01/12/2026) : section « Saison par saison » de chaque page
      équipe, saison en cours et archives (poule, place, lien vers la page de la saison).

## Étape 6 — Finitions

- [x] Simulateur de classement (03/12/2026) : onglet « Simulateur » des poules de la saison en cours, résultats
      3-0 à 0-3 pour chaque match restant, classement recalculé par `core/` dans la page. Reste l'essai sur un vrai
      téléphone.
- [x] Installation sur téléphone (01/12/2026) : manifeste `site/public/manifest.webmanifest`, icônes tirées du logo
      dans `site/public/icons/` (générées une fois avec sharp ; ImageMagick rend le logo vide). Sans service worker :
      l'installation passe par le menu du navigateur (Chrome : « Installer l'application » ; Safari : Partager,
      « Sur l'écran d'accueil »). La bannière d'installation automatique de Chrome, qui en exige un, n'est pas visée :
      un service worker risquerait de servir des scores périmés.
- [ ] Essai réel de l'installation sur iPhone (installée le 01/12/2026, barre du haut à revérifier) et sur Android : icône, nom, ouverture sans barres du navigateur,
      boutons d'abonnement et de téléchargement du calendrier, itinéraires, retour depuis une page match.
- [ ] Partage d'un résultat. Bouton de partage de la page match (panneau du système, ou menu de liens et
      « Copier le lien ») depuis le 01/12/2026 ; image d'aperçu propre à chaque match le même jour (équipes, score,
      sets, ou date et gymnase), qui remplace l'icône sous un lien partagé. Reste l'essai réel dans WhatsApp, avec un
      match jamais partagé (les messageries gardent l'ancien aperçu d'un lien déjà partagé).
- [ ] Démo à la commission.
- [ ] Écrans de statistiques (demandé par le propriétaire le 11/12/2026), en commençant par les statistiques des
      équipes. La page équipe a pour l'instant un encart « Statistiques » : sets et points gagnés et perdus. Une
      grille des scores (combien de 3-0, 3-1… 0-3) y a été essayée puis retirée, jugée peu pertinente.
      21/12/2026 : « Saison par saison » sur la page d'un club (chiffres, courbe des poules, tableau avec montées
      et descentes), en ligne. Une page Statistiques (saison et onglet par poule) et une page Palmarès sont prêtes
      sur la branche `claude/project-thread-pd6pea`, mises de côté à la demande du propriétaire pour être retravaillées.
      Questions : un club est reconnu à son nom d'une saison à l'autre (MJC Azay-le-Rideau et Volley Azay Club comptent
      comme deux clubs), une équipe à son numéro.

## Hors périmètre pour l'instant

Comptes, saisie des scores, validation, notifications : version commission, avec backend.
