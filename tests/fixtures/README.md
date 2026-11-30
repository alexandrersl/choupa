# Copies de référence du site source

Copies HTML réelles de https://volley37-ufolep-fsgt.fr/, capturées le **26/11/2026** (une page ajoutée le 30/11/2026).
Les tests du collecteur tournent sur ces fichiers, jamais sur le réseau.

La structure de ces pages est décrite dans [`docs/source-structure.md`](../../docs/source-structure.md).

## Fichiers

| Fichier | Adresse | Capture (heure de Paris) |
| --- | --- | --- |
| `home.html` | https://volley37-ufolep-fsgt.fr/ (accueil) | 26/11/2026 17:46:09 |
| `poule-a.html` | https://volley37-ufolep-fsgt.fr/?page_id=19 | 26/11/2026 17:46:51 |
| `poule-b.html` | https://volley37-ufolep-fsgt.fr/?page_id=21 | 26/11/2026 17:46:54 |
| `poule-c.html` | https://volley37-ufolep-fsgt.fr/?page_id=23 | 26/11/2026 17:46:57 |
| `poule-d.html` | https://volley37-ufolep-fsgt.fr/?page_id=25 | 26/11/2026 17:47:00 |
| `poule-e.html` | https://volley37-ufolep-fsgt.fr/?page_id=27 | 26/11/2026 17:47:03 |
| `poule-f.html` | https://volley37-ufolep-fsgt.fr/?page_id=29 | 26/11/2026 17:47:06 |
| `archive-2025-poule-e.html` | https://volley37-ufolep-fsgt.fr/?page_id=46&saison=2025&poule=5 | 26/11/2026 17:47:08 |
| `archive-2009-poule-a.html` | https://volley37-ufolep-fsgt.fr/?page_id=46&saison=2009&poule=1 | 26/11/2026 17:47:11 |
| `rules.html` | https://volley37-ufolep-fsgt.fr/?page_id=68 (règlement) | 26/11/2026 17:47:14 |
| `clubs.html` | https://volley37-ufolep-fsgt.fr/?page_id=72 | 26/11/2026 17:47:17 |
| `plans.html` | https://volley37-ufolep-fsgt.fr/?page_id=75 | 26/11/2026 17:47:19 |
| `poule-f-2026-11-30.html` | https://volley37-ufolep-fsgt.fr/?page_id=29 | 30/11/2026 09:57:20 |

Les 12 réponses étaient des HTTP 200 sans redirection.

`poule-f-2026-11-30.html` a été ajouté le 30/11/2026, après un échec de la collecte : il contient le premier
match au statut « Non connu » (`statutN`) et une égalité au classement à la moyenne départagée par une
règle inconnue (voir `ROADMAP.md`).

Les noms de fichiers sont en anglais, comme le reste du dépôt. `poule` est gardé tel quel, comme dans
`data/<saison>/poule-<lettre>.json`.

## Méthode de capture

- Requêtes `GET` simples avec `curl`, une à la fois, 2 secondes de pause entre deux requêtes.
- User-Agent : `volley37-refonte/0.1 (+https://github.com/alexandrersl/choupa)`.
- Aucune connexion, aucun appel à `wp-login.php` ni à `wp-admin/admin-ajax.php`.
- Le site ne publie pas de `robots.txt` (réponse 404 le jour de la capture).

## Modifications par rapport au site

Les fichiers sont identiques à ce que le serveur a renvoyé (mêmes octets, fins de ligne comprises),
à une exception près : le dépôt étant public, les noms d'auteurs ont été masqués.

1. Dans le bloc JSON-LD de chaque page, le nom de l'auteur (`"@type":"Person","name":"…"`)
   est remplacé par `[auteur masqué]`.
2. Dans `home.html`, chaque signature d'article (`<a … rel="author">…</a>`) est remplacée par
   `<a href="#" rel="author">[auteur masqué]</a>` : le nom et le lien vers la page de l'auteur disparaissent.

Aucune adresse e-mail ni numéro de téléphone n'a été trouvé dans ces 13 pages.

`npm test` vérifie que la liste ci-dessus correspond aux fichiers présents, et qu'aucun fichier ne contient
d'e-mail, de numéro de téléphone ou de nom d'auteur non masqué.

## Refaire une capture

Remplacer un fichier change les données sur lesquelles les tests s'appuient : à faire volontairement,
pas en routine. Dans ce cas : respecter les règles de collecte de `CLAUDE.md`, réappliquer les deux
masquages ci-dessus, mettre à jour le tableau, puis lancer `npm test`.
