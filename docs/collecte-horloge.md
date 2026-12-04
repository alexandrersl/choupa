# Horloge de la collecte

GitHub lance mal les workflows planifiés : du 30/11 au 04/12/2026, 7 collectes sur une quarantaine attendues,
aucune pendant une journée entière, même avec des horaires décalés de l'heure pile. Les lancements demandés par
l'API de GitHub, eux, partent tout de suite.

Un service extérieur (l'« horloge ») appelle donc l'API toutes les 30 minutes. Chaque appel lance le workflow
`collect.yml` avec `tick: true`. Le calendrier, en heure de Paris, est dans le dépôt (`scraper/schedule.ts`) :

- soirs de match, du lundi au vendredi : une collecte à chaque battement de 22 h à 0 h 59 ;
- tous les jours de 7 h à 21 h 59 : une collecte toutes les deux heures (7 h, 9 h… 21 h) ;
- chaque matin à 5 h 30 : collecte et reconstruction du site (« aujourd'hui ») ; le lundi, les workflows sont
  aussi réactivés, pour que GitHub ne les désactive pas entre deux saisons.

Les autres battements ne font rien (une exécution « Clock tick » de quelques secondes dans l'onglet Actions).
Changer le calendrier se fait dans le dépôt ; l'horloge n'a jamais besoin d'être modifiée.

Secours : quelques lancements planifiés de GitHub restent (`collect.yml`, `deploy.yml`). Ils collectent quand ils
passent, et ouvrent une issue « L'horloge de la collecte ne bat plus » (étiquette `horloge`) quand aucun battement
n'a été vu depuis 3 heures. Elle se ferme seule au battement suivant.

## Mise en place (une fois, par le propriétaire)

### 1. Un jeton GitHub limité à ce dépôt

GitHub, Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token :

- nom : « Horloge collecte volley37 » ; expiration : un an (GitHub prévient par e-mail avant l'échéance) ;
- Repository access : Only select repositories → `choupa` ;
- Permissions → Repository permissions → **Actions : Read and write**. Rien d'autre.

Ce jeton permet seulement d'agir sur les workflows de ce dépôt : les lancer, les relancer, les annuler, les
désactiver, supprimer leurs journaux. Il ne donne accès ni au code, ni aux secrets, ni aux autres dépôts.
Le copier directement dans le service de l'horloge, sans le noter ailleurs.

### 2. La tâche sur cron-job.org

Service gratuit : https://cron-job.org (les noms des boutons ci-dessous sont approximatifs). Créer un compte,
puis une tâche :

- URL : `https://api.github.com/repos/alexandrersl/choupa/actions/workflows/collect.yml/dispatches`
- Horaire : toutes les 30 minutes, tous les jours, toutes les heures (par exemple aux minutes 7 et 37) ;
- Méthode : `POST` ;
- En-têtes :
  - `Authorization: Bearer <le jeton>`
  - `Accept: application/vnd.github+json`
  - `X-GitHub-Api-Version: 2022-11-28`
  - `Content-Type: application/json`
  - `User-Agent: volley37-horloge` (l'API de GitHub refuse les requêtes sans User-Agent)
- Corps : `{"ref":"main","inputs":{"tick":"true"}}`
- Notifications : un e-mail en cas d'échec.

Vérifier dans les réglages de la tâche si le service la désactive après plusieurs échecs, et le noter.
Lancer un essai de la tâche : la réponse attendue est `204 No Content`, et une exécution « Clock tick » apparaît
dans l'onglet Actions du dépôt.

### Quand l'horloge échoue

- Réponse 401 : le jeton a expiré ou a été révoqué. En créer un nouveau (étape 1) et le remplacer dans la tâche.
- Réponse 403 : en-tête manquant (`User-Agent`, `Authorization`) ou jeton sans la permission Actions.
- Réponse 404 : l'adresse ou le nom du workflow a changé, ou le jeton ne couvre pas ce dépôt.
- Réponse 422 « Cannot trigger a 'workflow_dispatch' on a disabled workflow » (vérifié le 04/12/2026) : le
  workflow a été désactivé ; le réactiver dans l'onglet Actions du dépôt.

### Autre service possible

Pour ne confier le jeton à aucun service de tâches planifiées : un Cloudflare Worker avec un déclencheur cron et
le jeton en secret chiffré. Même requête, mais plus de mise en place (compte Cloudflare, déploiement du Worker).
