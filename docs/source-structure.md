# Structure du site source

Où se trouvent les données dans le HTML de https://volley37-ufolep-fsgt.fr/.

Tout ce qui suit a été **observé** dans les 12 copies de `tests/fixtures/`, capturées le 26/11/2026
(6 poules de la saison 2026-2027, poule E 2025-2026, poule A 2009-2010, accueil, règlement, clubs, plans ;
liste et adresses dans `tests/fixtures/README.md`).
Ce que ces copies ne permettent pas de trancher est signalé comme **inconnu**. Les chiffres cités
(« vérifié sur 970 matchs ») portent sur ces 8 pages de poule et sur rien d'autre.
Seul le § 11 vient d'une autre source : le règlement, lu dans son PDF.

## 1. Vue d'ensemble

- WordPress 7.1.5, thème Graphene, extension maison `classement` (`wp-content/plugins/classement/`).
- Pages en UTF-8. Les fins de ligne sont mélangées (CRLF et LF).
- Une page de poule contient **toutes** ses données dans le HTML renvoyé par le serveur. Les onglets
  sont des onglets jQuery UI : leur contenu est déjà dans la page, aucun JavaScript n'est nécessaire.
- Seules les fenêtres de détail d'une équipe ou d'un gymnase (bilan, agenda, résultats, graphiques,
  reports, plan) sont chargées à la demande, par un `POST` vers `wp-admin/admin-ajax.php`.
  On ne les appelle pas.

### Adresses vérifiées dans le menu de l'accueil

| Page | Adresse |
| --- | --- |
| Poules A à F, saison en cours | `?page_id=19`, `21`, `23`, `25`, `27`, `29` |
| Archive d'une poule | `?page_id=46&saison=AAAA&poule=N` |
| Sommaire d'une saison archivée (non capturé) | `?page_id=44&saison=AAAA` |
| Présentation, commission, règlement, clubs, tournois, plans | `?page_id=66`, `70`, `68`, `72`, `61`, `75` |

Les identifiants de `CLAUDE.md` sont confirmés, avec deux précisions :

- `saison` est l'année de début. `poule=1` est la poule A (vérifié pour 2009), `poule=5` la poule E (vérifié pour 2025).
- Le nombre de poules **varie selon la saison** :

| Saisons | Poules dans le menu |
| --- | --- |
| 2009, 2010 | 5 |
| 2011 à 2014 | 6 |
| 2015 | 7 |
| 2016 à 2018 | 6 |
| 2021 à 2024 | 5 |
| 2025 | 6 |

Pas de saisons 2019 ni 2020 dans le menu, comme prévu.

## 2. Page de poule : les onglets

Tout est dans `div.entry-content > div#tabs`. Chaque onglet est un `div` avec un identifiant fixe.

| Identifiant | Titre | Contenu | Archives |
| --- | --- | --- | --- |
| `#tabs-cla` | Classement | `table#classement` | oui |
| `#tabs-infos` | Informations | `table#tab_poule` : équipes, gymnases, reports pris | oui (sans les reports) |
| `#tabs-calendrier` | Calendrier | date, **heure** et **gymnase** de chaque match | oui |
| `#tabs-scores` | Matchs | **sets**, points et **statut** de chaque match | oui |
| `#tabs-sta` | Statistiques | `table#tab_stats` | oui |
| `#tabs-pro` | Projections | `table#projection` | non |
| `#tabs-recap` | Récapitulatif | `table#tab_recapitulatif` | non |
| `#tabs-nex` | Prochains matchs | deux `table.tableCalendrier` | non |
| `#tabs-rep` | Reports | les matchs au statut « Reporté » | non |
| `#tabs-man` | Matchs manquants | matchs sans résultat validé | non |

Pour le collecteur, quatre onglets suffisent : classement (contrôle), informations, calendrier, matchs.

Où lire l'identité de la page :

- Lettre de la poule : `table#classement thead th.titre` (« Poule E »), sur toutes les pages.
- Saison : attribut `data-saison` des liens d'équipe (« 2026 », « 2025 », « 2009 »). Une seule valeur par page.
- Le titre `h1.post-title` vaut « Poule E » pour la saison en cours et « Saison 2025-2026 - Poule E » pour une archive.

## 3. Classement

`#tabs-cla table#classement`. Deux lignes d'en-tête, puis une ligne par équipe dans `tbody`, 16 cellules :

| # | Classe | Contenu |
| --- | --- | --- |
| 1 | `col_equipe` | rang |
| 2 | `col_equipe` | `a.lk_bilan` : nom, `data-equipe` (identifiant numérique), `data-saison` |
| 3 | `col_equipe` | points |
| 4 à 6 | `matchs`, `victoire`, `defaite` | joués, gagnés, perdus |
| 7 | `forme` | une image par match récent (5 au plus) : `pointV.png` ou `pointD.png`, `title="Adversaire : (3 - 1)"` |
| 8 à 10 | `ssSets`, `ssSets`, `sets` | sets gagnés, perdus, différence |
| 11 à 13 | `ssNbPts`, `ssNbPts`, `nbPts` | points marqués, encaissés, différence |
| 14 | `ssRatio` | points par match (« 5 », « 1.67 ») |
| 15 | `ssRatio` | différence de sets par match (« 0.67 », « -2.33 ») |
| 16 | `ratio` | rang au classement à la moyenne |

Les décimales utilisent un point, deux chiffres au plus.

**Ordre du classement** : points, puis différence de sets, puis différence de points marqués.
Cet ordre reproduit les 8 classements. La colonne 16 (rang à la moyenne) se retrouve de la même façon
avec les points par match, puis la différence de sets par match, puis la différence de points par match
(ce dernier critère départage 2 paires d'équipes dans les poules B et D). Le 30/11/2026, la poule F a montré
une égalité entre équipes n'ayant pas joué le même nombre de matchs, départagée autrement : la règle réelle
est **inconnue** (copie `poule-f-2026-11-30.html`). L'ordre écrit dans le règlement est
différent et ne reproduit pas les classements de 2009 et de 2025 (§ 11).

**Le classement du site compte les matchs « Joué » (non encore validés) en plus des « Validé ».**
Vérifié sur les 8 pages : pour chaque équipe, les points et le nombre de matchs joués du classement
sont égaux à la somme des lignes « Validé » + « Joué » de l'onglet Matchs. Avec les seuls « Validé »,
les poules D, E et F ne correspondent pas.

## 4. Calendrier

`#tabs-calendrier` contient deux blocs, `#sstabs-cal-aller` et `#sstabs-cal-retour`. Dans chacun,
une journée = un `div#sstabs-cal-J{n}{A|R}` (par exemple `#sstabs-cal-J9A`) avec une `table.tableCalendrier`.

- En-tête : `thead th[colspan=7] > a`, texte « Journée 01 - Aller | du 02 au 06 Novembre 2026 ».
  Quand la semaine chevauche deux mois : « du 30 Novembre au 04 Décembre 2026 ».
- Une ligne par match, 7 cellules sans classe :

| # | Contenu | Exemple |
| --- | --- | --- |
| 1 | vide (rôle inconnu) | |
| 2 | équipe à domicile | `ESO 4` |
| 3 | équipe à l'extérieur | `RS Saint-Cyr 4` |
| 4 | date | `Mer. 04 Nov. 2026` |
| 5 | heure | `20h30` |
| 6 | gymnase : `a.lk_plan`, attribut `data-gymnase` | `Gymnases M. Kobzik et S.Barc` (`data-gymnase="1"`) |
| 7 | vide (rôle inconnu) | |

Formats relevés : jours `Lun.` `Mar.` `Mer.` `Jeu.` `Ven.` ; mois `Nov.` `Déc.` `Janv.` `Févr.` `Mars` `Avril` `Mai` `Juin`.
Aucun match de septembre ou d'octobre dans les copies : l'écriture de ces mois est inconnue.
Aucun fuseau horaire n'est indiqué ; il faut supposer `Europe/Paris`.

Cas particuliers :

- **Match déplacé à une nouvelle date** : la cellule de date devient `<td><i>Lun. 15 Févr. 2027 *</i></td>`.
  La légende « * : Match reporté » suit le calendrier. La date affichée est la nouvelle ; voir § 6.
- **Équipe exempte** (poules à 11 équipes : F en 2026, E en 2025) : ligne `équipe | Exempt`, avec
  date, heure et gymnase vides (`&nbsp;`). Ces lignes n'existent pas dans l'onglet Matchs.
- Le lien iCalendar du titre (`…/plugins/classement/iCal/PouleE.ics`) porte le même nom sur les pages
  d'archive que sur la saison en cours : ne pas s'en servir pour les archives.

## 5. Matchs (résultats)

`#tabs-scores` suit le même découpage : `#sstabs-sco-aller`, `#sstabs-sco-retour`, puis un
`div#sstabs-sco-J{n}{A|R}` par journée, contenant une `table.tableMatch` avec le même texte d'en-tête
que le calendrier (`th[colspan=14]`).

Un match occupe **deux lignes** : l'équipe à domicile, puis l'équipe à l'extérieur.

| # | Cellule | Contenu |
| --- | --- | --- |
| 1 | `td[rowspan=2]` | vide (rôle inconnu) |
| 2 | `td.eso-date.statutX[rowspan=2]` | date, même format que le calendrier, sans heure |
| 3 | `td.equipe` + `victoire`, `defaite` ou `vide` | nom de l'équipe |
| 4 | `td.set.score` | nombre de sets gagnés |
| 5 à 9 | `td.set` + `victoire`, `defaite` ou `vide` | points de l'équipe dans chaque set ; set non joué : `&nbsp;` |
| 10 | `td.set.nbPts` | total des points marqués |
| 11 | `td.set.pts` | points de classement attribués par le site |
| 12 | `td.forfait` (vide) ou `td.forfaitEquipe` (« Forfait ») | forfait de cette équipe |
| 13 | `td.etat.statutX[rowspan=2]` | `<b>Validé</b>`, etc. |
| 14 | `td[rowspan=2]` | vide (rôle inconnu) |

La deuxième ligne ne contient que les cellules 3 à 12. Entre deux matchs : `<tr><td colspan="14"></td></tr>`.

Statuts, portés à la fois par la cellule de date et par la cellule d'état :

| Classe | Libellé | Sens observé | Modèle de `CLAUDE.md` |
| --- | --- | --- | --- |
| `statutA` | A venir | aucun résultat saisi ; score 0, sets vides | `scheduled` |
| `statutJ` | Joué | résultat saisi, pas encore validé | `played` |
| `statutV` | Validé | résultat validé | `validated` |
| `statutR` | Reporté | match reporté, pas encore joué | `postponed` |
| `statutN` | Non connu | date passée, aucun résultat saisi (vu le 30/11/2026, poule F) | `missing` |

Un match peut rester « A venir » alors que sa date est passée (5 cas le jour de la capture).

**Commentaire** : une ligne `<tr><td colspan="14" class="commentaire">…</td></tr>` peut suivre un match
(motif d'un report ou d'un forfait : « Pas assez de joueurs »). C'est du texte libre saisi par les équipes.
Il pourrait contenir des noms : par prudence, ne pas le collecter.

**L'heure et le gymnase ne sont que dans le calendrier, les sets et le statut que dans l'onglet Matchs.**
Il faut donc rapprocher les deux onglets sur (journée, domicile, extérieur). Vérifié sur les 970 matchs
des 8 pages : le rapprochement est toujours un pour un, l'équipe de la première ligne est toujours
l'équipe à domicile du calendrier, et les deux dates sont toujours identiques.

## 6. Reports

Un report apparaît à quatre endroits. Aucun ne donne tout.

| Où | Ce qu'on y lit |
| --- | --- |
| Onglet Matchs | statut « Reporté » tant que le match n'est pas rejoué, et parfois une ligne de commentaire |
| Calendrier | date en italique suivie de ` *` quand une **nouvelle date** a été fixée |
| `#tabs-rep` (saison en cours) | les matchs au statut « Reporté », avec le même balisage que l'onglet Matchs ; rien de plus |
| `#tab_poule` (Informations) | **quelle équipe** a pris le report, et sur quelle journée |

Les trois situations rencontrées :

| Situation | Exemple | Statut | Date affichée | `*` au calendrier |
| --- | --- | --- | --- | --- |
| Reporté, pas de nouvelle date | poule E, J2A, NPPVB 3 – USEAB 4 | Reporté | la date d'origine | non |
| Reporté, nouvelle date fixée | poule E, J9A, RS Saint-Cyr 4 – US Chambray 1 | Reporté | la nouvelle (15/02/2027, pour une journée du 18 au 22/01) | oui |
| Reporté puis rejoué | 7 matchs de la poule E 2025 | Validé | la nouvelle | oui |

Conséquences pour le collecteur :

- Le match reste rangé dans sa **journée d'origine**. Sa **date d'origine n'est plus affichée** une fois la
  nouvelle date fixée : on ne connaît que la semaine de la journée, par l'en-tête.
- Un match « Reporté » sans nouvelle date n'a aucune marque dans le calendrier. Seul l'onglet Matchs le dit.
- Une date hors de la semaine de la journée ne prouve pas un report : un match de la poule D (J1R) est
  programmé hors semaine, sans astérisque. À l'inverse, les 10 dates avec astérisque sont toutes hors semaine.
- Dans `#tab_poule`, la 4ᵉ cellule de chaque équipe contient deux images, phase aller puis phase retour :
  `pointV.png` avec `title="Report non pris sur la phase aller"`, ou `pointD.png` avec
  `title="Report pris sur la journée 9 aller"`. L'information reste après que le match a été rejoué.
  Le lien `a.lk_rep` de la même ligne porte `title="Report(s) : 1"`.
- `#tabs-man` (« Matchs manquants ») liste des matchs « Reporté » ou « Joué ». Dans la poule E, le report
  déjà replanifié en février n'y figure pas ; la règle exacte est **inconnue**.

Pour les 5 reports pris dans les poules 2026 au 26/11/2026, l'équipe et la journée indiquées dans `#tab_poule`
désignent à chaque fois un seul match, soit « Reporté », soit marqué d'un astérisque. C'est ce qui permet de
remplir le champ `postponed` décrit dans `CLAUDE.md`.

Exception vue du 14 au 15/12/2026 (poule D, J6A, RS Saint-Cyr 3 – ESO 3) : report pris par RS Saint-Cyr 3 dans
`#tab_poule`, mais match « A venir » à sa date d'origine, sans astérisque et absent de `#tabs-rep`. Le match était
« Reporté » le matin du 14/12 (historique git de `data/`) : le report a sans doute été annulé sans être rendu à
l'équipe (**supposition**). Le collecteur garde le match tel qu'affiché et le signale par un avertissement.

## 7. Forfaits et points attribués

La cellule 11 (`td.set.pts`) donne les points de classement de chaque équipe pour chaque match.
Sur les 286 matchs joués des 8 pages :

| Résultat de l'équipe | Points | Occurrences |
| --- | --- | --- |
| Victoire 3-0, 3-1 ou 3-2 | 6 | 286 |
| Défaite 2-3 | 3 | 79 |
| Défaite 1-3 | 2 | 103 |
| Défaite 0-3 | 1 | 99 |
| Forfait (`td.forfaitEquipe`) | 0 | 5 |

Le barème observé est donc : victoire 6 points, défaite 1 point + 1 par set gagné, **forfait 0 point**,
y compris en 2009. C'est aussi ce qu'écrit le règlement (§ 11).

Les forfaits ne se ressemblent pas tous (5 cas, tous dans les archives) :

- 2 cas « classiques » : 0-3, sets à 0-25.
- 1 cas (2025) où le match a été joué (2-3) puis marqué forfait pour l'équipe à domicile : 0 point au
  lieu de 3, avec le commentaire « Forfait ESO 4 - Résultat non saisi ». C'est compatible avec l'article 11
  du règlement (§ 11).
- 2 cas (2009) où la colonne des sets gagnés affiche 0-3 alors que les cellules de sets montrent que
  l'équipe forfait avait gagné 3 sets, et où l'adversaire reçoit 6 points. Le classement du site compte
  alors les sets de la colonne `score` (0-3), pas ceux du détail. Raison **inconnue** : le règlement
  prévoit plusieurs forfaits prononcés après un match joué (articles 4, 6 et 11), et la page ne dit pas lequel.
  **Pour un forfait, la colonne `score` et le détail des sets peuvent se contredire.**

## 8. Informations (`#tab_poule`)

Une ligne par équipe, par ordre alphabétique : numéro, nom, liens, puis (saison en cours seulement) les reports.

- Les liens portent `data-equipe` et `data-saison`. Le lien `a.lk_plan` porte `data-gymnase`.
  Une équipe peut avoir deux gymnases (1 cas en poule A, 1 en poule C, 1 en 2009).
- `data-equipe` est le même en 2025 et en 2026 pour les 7 équipes présentes dans les deux poules E.
  C'est un bon indice de stabilité, pas une garantie.

Pièges sur les noms d'équipe :

- Espace en fin de nom dans le HTML pour certaines équipes (4 cas dans cet onglet) : toujours nettoyer.
- Suffixe entre parenthèses pour deux équipes d'un même club (« … 1 (2058) »), sens **inconnu**.
- Le nom du club n'est pas dans la page de poule. La page Clubs donne des noms longs (« Etoile Sportive
  Oésienne ») sans lien avec les noms d'équipe (« ESO 4 »). Le modèle retient donc le nom de l'équipe
  sans son numéro (règle dans `CLAUDE.md`). Appliquée aux 73 noms d'équipe des copies, cette règle donne
  26 clubs ; 3 équipes n'ont pas de numéro et les 2 équipes à parenthèse demandent de l'ignorer.

## 9. Autres pages

- **Accueil** : 10 articles de blog (`div#post-NNN`) et le menu complet, utile pour vérifier les adresses.
  Pas de données de compétition.
- **Toutes les pages** : la barre latérale contient un script `var events = [ … ]` avec 71 événements
  (tournois, réunions de la commission) : `titre`, `datefr`, `heurefr`. Pas de nom de personne.
  À regarder pour la page Tournois de l'étape 5.
- **Règlement** (`?page_id=68`) : la page ne contient qu'un lien vers un PDF,
  `wp-content/uploads/2025/10/Reglement-2025-2026.pdf`. Le règlement n'est donc pas dans le HTML.
  Copie du PDF dans `docs/rules-2025-2026.pdf` (§ 11).
- **Clubs** (`?page_id=72`) : `div.clubs`, suite de `h4` (commune) et `ul > li` (club). 22 communes, 25 clubs.
  Les noms y sont longs (« Etoile Sportive Oésienne » pour ESO) : le collecteur rattache chaque club à sa
  commune grâce à la page Plans (commune du gymnase de chaque équipe), puis prend l'orthographe de la page Clubs.
  La page Plans écrit parfois autrement (« Notre Dame d'Oé », « Neuillé-Pont-Pierre ») et l'USEAB y joue dans
  deux communes (Avoine et Beaumont-en-Véron) : c'est la page Clubs qui tranche.
  Aucun nom de responsable, aucun contact.
- **Plans** (`?page_id=75`) : onglets `#tabs-1` à `#tabs-6` (poules A à F), `#tabs-beach`, `#tabs-autres`.
  Dans chaque `table.tablePlans`, un `div.info_plan` par équipe :
  `<strong>équipe</strong>`, `a.lk_plan[data-gymnase]` (gymnase), `<i>( commune )</i>`.
  C'est la seule page qui donne la **commune** d'un gymnase. Adresse et plan passent par `admin-ajax.php`.
  Un nom de gymnase n'est pas unique (« Gymnase municipal » existe dans plusieurs communes) :
  s'appuyer sur `data-gymnase`.

## 10. Différences entre saison en cours et archives

| | Saison en cours | Archives (2025 et 2009) |
| --- | --- | --- |
| Adresse | une page par poule (`page_id` propre) | `?page_id=46&saison=…&poule=…` |
| Titre `<h1>` | « Poule E » | « Saison 2025-2026 - Poule E » |
| Onglets | 10 | 5 : pas de projections, récapitulatif, prochains matchs, reports, matchs manquants |
| `#tab_poule` | 4 cellules, dont les reports | 3 cellules, pas de lien `a.lk_rep` |
| Statuts | A venir, Joué, Validé, Reporté | Validé uniquement |
| Reports | statut, astérisque, onglet, informations | uniquement l'astérisque du calendrier et les commentaires |
| Forfaits | aucun pour l'instant | 5 |
| Classement, calendrier, matchs | même balisage | même balisage |

Taille des poules rencontrées : 12 équipes et 22 journées (A à E, 2026), 11 équipes et 22 journées avec
un exempt (F 2026, E 2025), 10 équipes et 18 journées (A 2009).

Le même analyseur devrait donc lire les deux types de pages, à condition de ne pas exiger les onglets
propres à la saison en cours ni un nombre fixe d'équipes ou de journées.

## 11. Ce que dit le règlement

Source : `docs/rules-2025-2026.pdf`, copie identique du fichier
https://volley37-ufolep-fsgt.fr/wp-content/uploads/2025/10/Reglement-2025-2026.pdf, téléchargée le
26/11/2026 à 18:25 (heure de Paris). 10 pages, 17 articles. C'est l'édition **2025-2026**, la seule
proposée par le site pendant la saison 2026-2027, et le titre interne du PDF se termine par « (proposition) ».
Le document ne contient ni nom de personne ni téléphone, seulement l'adresse e-mail générique de la commission.

| Sujet | Règlement | Observé sur le site |
| --- | --- | --- |
| Points (art. 13) | match gagné : 3 + 1 par set gagné ; perdu : 1 + 1 par set gagné ; forfait : 0 | identique (§ 7) |
| Ordre du classement (art. 13) | 1. victoires, 2. points, 3. différence de sets, 4. différence de points, 5. sets gagnés, 6. points gagnés | **points d'abord** (§ 3) |
| Feuille de match en retard (art. 11) | au-delà de 8 jours : forfait (0 point) pour l'équipe qui reçoit, l'équipe visiteuse garde les points de son résultat | 1 cas compatible en 2025 (§ 7) |
| Autres motifs de forfait (art. 4, 6, 10) | joueur sans licence ou renfort non autorisé (après le match), retard de plus de 30 minutes | la page n'indique pas le motif d'un forfait, sauf commentaire |
| Feuille de match jamais envoyée (art. 11) | forfait pour l'équipe qui reçoit, 6 points pour l'équipe visiteuse | non identifiable dans les copies |
| Reports (art. 12) | 2 par saison, hors cas exceptionnels (intempéries, épidémie, réquisition du gymnase) ; le texte ne précise pas « par équipe » | un report par phase affiché pour chaque équipe (§ 6) |
| Ce qui n'est pas un report (art. 12) | match décalé à un autre jour de la même semaine ; matchs aller et retour inversés | les 10 dates avec astérisque sont hors semaine (§ 6) |
| Match interrompu (art. 7) | les sets terminés restent acquis, la suite se joue plus tard | aucun exemple : affichage **inconnu** |
| Horaire (art. 10) | les équipes ont jusqu'à 30 minutes après l'heure du calendrier pour se présenter ; début contractuel du match à cette heure + 30 minutes | le calendrier n'affiche qu'une heure |
| Poules (art. 15) | 10 à 12 équipes ; 2 montées et 2 descentes | 10, 11 ou 12 équipes (§ 10) |

**Écart sur l'ordre du classement.** Avec l'ordre du règlement, trois paires d'équipes seraient inversées
par rapport à ce que le site affiche : une dans la poule A 2009 et deux dans la poule E 2025, saison que
ce règlement couvre. Exemple : en 2025, US Chambray 1 est 3ᵉ avec 11 victoires et 90 points, devant
Joué VB 4, 12 victoires et 87 points. Dans les 6 poules 2026, aucune paire ne départage encore les deux ordres.
La question est dans `ROADMAP.md`.

## 12. À ne pas utiliser

- L'onglet Statistiques affiche « 110 joués sur 100 » pour la poule E 2025 : ses totaux ne sont pas fiables.
- `wp-login.php`, l'espace personnel et `admin-ajax.php` : jamais appelés.
