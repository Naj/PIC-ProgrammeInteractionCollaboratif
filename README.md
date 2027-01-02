# TAF — Travail à Faire

**by Majin** · Organisateur de tâches collaboratives, archivage et retours d'expérience.

Application web autonome : aucun build, aucune dépendance, aucun serveur. Tout tient dans
des fichiers statiques déposés à la racine, prêts pour Cloudflare Pages.

---

## Nouveautés — jours fériés et congés (janvier 2027, v38)

- **Jours fériés français** (calculés, sans connexion ; Alsace-Moselle en option) et **congés** saisis dans *Réglages → Jours fériés
  et congés*. Ils apparaissent au calendrier, sur la frise, dans *Aujourd'hui* et sur les impressions.
- **Avertissement** : une échéance posée un de ces jours est signalée dans la fiche, avec un bouton pour la mettre au jour
  travaillé d'avant. Les messages qui annoncent une nouvelle échéance le précisent aussi, et les réglages comptent les dates
  concernées. Aucune date n'est changée sans votre accord.
- Les reports rapides (*Demain*, *Lundi*) et les échéances réparties d'une tâche découpée évitent ces jours.
- Ces réglages suivent vos appareils synchronisés. Un lien de partage ne les montre pas.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v38), `README.md`. Aucune donnée à migrer.

## Nouveautés — REX à la suite, filtre par année (janvier 2027, v37)

- **REX à la suite** : une fenêtre présente les tâches sans REX l'une après l'autre, avec l'objectif, l'action, le commentaire et
  les dernières lignes du journal pour s'en souvenir. Le texte est gardé au fil de la frappe ; on peut passer, revenir ou
  s'arrêter à tout moment (`Ctrl` + `Entrée` : suivant). Elle s'ouvre depuis les archives (selon les filtres en cours), les
  cartes de bilan, et le message qui suit l'archivage de plusieurs tâches.
- **Filtre par année** dans les archives, selon la date de clôture, dès que deux années y figurent.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v37), `README.md`. Aucune donnée à migrer.

## Nouveautés — sélection dans les archives, bilan annuel en janvier (janvier 2027, v36)

- **Sélection multiple dans les archives** : le même bouton que dans la liste, à droite des filtres. On coche des fiches, puis on
  ajoute ou retire un tag, on change la collaboration, on réactive ou on supprime. Seules les fiches affichées sont modifiées,
  et chaque action s'annule en une fois.
- **Bilan de l'année en janvier** : la vue *Aujourd'hui* affiche une carte avec les REX encore à écrire et le bouton pour imprimer
  le bilan. Ailleurs, un seul message par an. La carte se masque, et le réglage du bilan de la semaine vaut aussi pour elle.
- Sur téléphone, les messages ne couvrent plus le bouton *Créer la tâche* d'une fiche ouverte.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v36), `README.md`. Aucune donnée à migrer.

## Nouveautés — bilan de l'année, archiver ou supprimer plusieurs tâches (janvier 2027, v35)

- **Bilan de l'année** (*Exporter et imprimer*, ou le bouton du tableau de bord) : tâches terminées et créées, part terminée à
  l'heure, délai moyen, REX, jalons, graphique mois par mois, principales collaborations et principaux tags, comparés à l'année
  d'avant. Les REX des huit tâches les plus difficiles, et des lignes à remplir. En janvier et février, l'année
  qui vient de finir est proposée d'office. La *Synthèse REX* propose aussi *Année précédente*.
- **Sélection multiple** : *Archiver*, *Supprimer* et *Confier* (changer la collaboration) s'ajoutent à la barre. Une tâche
  récurrente archivée ainsi est replanifiée comme d'habitude. Les tâches supprimées passent par la corbeille. Tout s'annule en
  une fois. Sur téléphone, *Plus* affiche l'échéance, le tag et la collaboration.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v35), `README.md`. Aucune donnée à migrer.

## Nouveautés — sélection multiple, partage Android (janvier 2027, v34)

- **Sélection multiple** : le bouton à droite des vues, dans la liste, permet de cocher plusieurs tâches, puis de changer d'un coup
  leur statut, leur échéance ou leurs tags. *Maj + clic* coche une série. Chaque changement s'annule en une fois (*Annuler* ou
  Ctrl+Z). Une échéance repoussée compte comme un report, et le décalage des jalons est proposé.
- **Partager vers TAF** (Android, application installée depuis Chrome) : un lien, un texte ou des images envoyés depuis le menu
  *Partager* deviennent une nouvelle tâche ou s'ajoutent à une tâche existante. Rien ne passe par un serveur à cette étape.
  Si TAF est déjà installé, Android peut mettre un ou deux jours à afficher TAF dans ce menu. iPhone et iPad ne proposent pas
  cette possibilité aux applications web.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v34), `manifest.webmanifest`, `manifest-jaune.webmanifest`,
`manifest-rouge.webmanifest`, `manifest-vert.webmanifest`, `README.md`. Aucune donnée à migrer.

## Nouveautés — agenda, Ctrl+Z, filtres favoris (janvier 2027, v33)

- **Vers mon agenda** (*Exporter et imprimer*) : un fichier `.ics` avec les échéances et les jalons à venir, sur la journée
  entière, pour Outlook, Google Agenda ou Apple Calendrier. Filtres actifs et rappel la veille au choix. Le fichier est une
  photo du moment : ce qui change ensuite dans TAF n'y est pas reporté.
- **Ctrl+Z** annule la dernière action sur les tâches, notes et modèles, même quand le message a disparu ; **Ctrl+Y** (ou
  Ctrl+Maj+Z) la rétablit. Jusqu'à 50 actions, jusqu'au rechargement de la page. Tout ce qui a été changé pendant qu'une fiche
  était ouverte compte pour une action. Dans un champ de texte, Ctrl+Z annule la frappe. Ne sont pas concernés : les captures
  d'écran, les réglages, un import, *Vider la corbeille*, *Tout effacer* et ce qui vient d'un autre appareil.
- **Filtres favoris** : dès qu'un filtre est actif, *Garder en favori* enregistre la combinaison (recherche, statut,
  collaboration, tag, échéance), rappelée ensuite en un clic avec son nombre de tâches. *Effacer les filtres* remet tout à zéro.
  Les favoris suivent la synchronisation.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v33), `README.md`. Aucune donnée à migrer.

## Nouveautés — corbeille, clôture, échéances réparties (janvier 2027, v32)

- **Corbeille** (*Réglages → Corbeille*) : tâches, archives, notes et modèles supprimés se rétablissent pendant 120 jours,
  captures comprises. Les suppressions faites avant cette version y figurent aussi si elles ont moins de 120 jours.
  *Vider la corbeille* efface pour de bon, sur tous les appareils d'un même espace. *Tout effacer* ne passe pas par la corbeille.
- **Correction** : une tâche supprimée puis rétablie revient maintenant aussi sur les autres appareils synchronisés.
- **Clore la tâche d'origine** : quand la dernière tâche issue d'un découpage est terminée, TAF propose de clore la tâche
  d'origine et d'écrire son REX. Rien n'est proposé s'il lui reste des étapes à faire.
- **Échéances réparties** : au découpage, les échéances s'étalent d'aujourd'hui à la date finale, dans l'ordre des étapes et
  hors week-end. *Même date pour toutes* revient à l'ancien fonctionnement.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v32), `README.md`. Aucune donnée à migrer.

## Nouveautés — jalons, tâches découpées, sauvegarde (janvier 2027, v31)

- **Jalons qui suivent l'échéance** : quand une échéance déjà posée change, TAF propose de décaler d'autant les jalons pas
  encore atteints (*Décaler 2 jalons*), avec *Annuler*. Cela vaut dans la fiche, la liste, le calendrier, la frise,
  *Aujourd'hui* et pour *Tout reporter*. Rien n'est proposé si une échéance avancée ferait passer un jalon à venir dans le passé.
- **Avancement d'une tâche découpée** : la tâche d'origine affiche « 2 tâches liées sur 5 terminées » dans la liste,
  *Aujourd'hui*, sa fiche et la fiche imprimée. Dans une fiche, un clic sur une tâche liée l'ouvre.
- **Rappel de sauvegarde** : sans synchronisation, TAF propose un export quand la dernière sauvegarde complète a plus de
  30 jours, une fois par semaine au plus. Date et réglage : *Réglages → Mes données*.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v31), `README.md`. Aucune donnée à migrer.

## Nouveautés — modèles, découpage, raccourcis (janvier 2027, v30)

- **Modèles de tâches** : en bas d'une fiche, *Enregistrer comme modèle* garde le sujet, les textes, les tags, les étapes, les
  jalons, les liens et les délais. Une nouvelle tâche propose ensuite *Partir d'un modèle* : les dates sont recalculées à partir
  du jour, et rien de ce qui est déjà saisi n'est remplacé. Enregistrer de nouveau sous le même sujet met le modèle à jour.
  Renommer, utiliser ou supprimer : *Réglages → Modèles de tâches*. Les modèles suivent la synchronisation et les sauvegardes,
  mais pas le lien de partage. Les captures d'écran ne sont pas reprises.
- **Découper une tâche** : dans les étapes d'une fiche ou depuis *Tâches qui s'enlisent*, chaque étape restante devient une
  tâche liée, avec la même collaboration, les mêmes tags et la même échéance. La tâche d'origine reste, son compteur de
  reports repart de zéro. *Annuler* remet tout en place.
- **Raccourcis clavier** : `?` affiche la liste, aussi accessible dans *Réglages → Confort*.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v30), `functions/api/[[path]].js` (les modèles
n'apparaissent pas dans la vue partagée), `README.md`. Aucune donnée à migrer.

## Nouveautés — tâches qui s'enlisent, couleur synchronisée, icônes (janvier 2027, v29)

- **Tâches qui s'enlisent** : le *Tableau de bord* liste les tâches actives reportées au moins trois fois, à l'écran et à
  l'impression. La carte n'apparaît que s'il y en a.
- **Couleur synchronisée** : le jeu de couleurs suit sur tous les appareils d'un même espace ; le choix le plus récent gagne.
  Le mode clair ou sombre reste propre à chaque appareil.
- **Icône assortie** : l'application installée prend l'icône de la couleur choisie (`icones/`, un manifeste par couleur).
  Une application déjà installée garde en général son icône jusqu'à une réinstallation. Sur iPhone et iPad, supprimer
  l'application efface ses données : synchroniser ou exporter avant. Les rappels reçus application fermée gardent l'icône orange.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v29), `_headers`, `README.md`.
Fichiers ajoutés : `icones/`, `manifest-jaune.webmanifest`, `manifest-rouge.webmanifest`, `manifest-vert.webmanifest`.
Aucune donnée à migrer.

## Nouveautés — jeux de couleurs, réglages repliables, reports (janvier 2027, v28)

- **Jeux de couleurs** (*Réglages → Apparence*) : orange, jaune, rouge ou vert, toujours avec le noir, en mode clair comme
  en mode sombre. Le choix s'applique à l'application, à l'ouverture 3D, aux éclats, à l'icône de l'onglet et aux impressions.
  Il est propre à chaque appareil. En jaune, les retards passent au rouge et « En attente » à l'orange ; en vert, les tâches
  archivées passent au gris, pour que les alertes et les statuts restent distincts. L'icône de l'application installée reste orange.
- **Réglages repliables** : huit sections, une seule ouverte à la fois, avec leur état affiché en regard du titre.
- **Tout reporter** : dans *Aujourd'hui*, les retards affichés se déplacent ensemble à demain ou à lundi, avec *Annuler*.
- **Compteur de reports** : « reportée 3 fois » dans la liste, *Aujourd'hui* et la fiche. Toute échéance repoussée plus tard
  compte, quel que soit l'endroit. Le compteur part de zéro avec cette version, et pour chaque copie ou récurrence.

Les couleurs se règlent en tête de `styles.css` (bloc « Jeux de couleurs »).

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `css/taf-pieces-jointes.css`, `intro-3d.js`, `sw.js` (cache v28),
`README.md`. Aucune donnée à migrer.

## Nouveautés — reporter, tags en double, rappel du bilan (janvier 2027, v27)

- **Reporter une tâche en retard** : dans *Aujourd'hui*, les boutons *demain* et *lundi* déplacent l'échéance, avec *Annuler*.
  Du vendredi au dimanche, seul *lundi* est proposé. Les jalons et la date de début ne bougent pas.
- **Tags en double** (*Réglages*) : même nettoyage que pour les noms, en rapprochant aussi le singulier et le pluriel.
- **Rappel du bilan** : du vendredi au dimanche, *Aujourd'hui* affiche les tâches terminées de la semaine, les REX à écrire
  et un bouton pour imprimer le bilan. Depuis une autre vue, un message le signale une fois par semaine. Rien ne s'affiche
  si aucune tâche n'a été terminée. Se coupe dans *Réglages → Rappels*, sur chaque appareil.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v27), `README.md`. Aucune donnée à migrer.

## Nouveautés — le matin, noms en double, bilan de la semaine (janvier 2027, v26)

- **Le matin** : la première ouverture du jour affiche *Aujourd'hui* ; les suivantes retrouvent la dernière vue choisie.
  Se coupe dans *Réglages → Confort*. Le réglage est propre à chaque appareil.
- **Noms en double** (*Réglages*) : les collaborations qui ne diffèrent que par les accents, les majuscules, la ponctuation
  ou l'ordre des mots se réunissent en un clic, archives comprises. *Remplacer un nom par un autre* traite les autres cas.
  Chaque opération peut être annulée depuis le message qui suit.
- **Bilan de la semaine** : tâches terminées et leurs REX, jalons atteints, retards et échéances à venir, sur une page A4.
  Depuis le *Tableau de bord* ou la fenêtre d'export, pour la semaine en cours ou l'une des quatre précédentes.
- **Correction** : la date de clôture suit l'heure de l'appareil. Une tâche terminée juste après minuit était datée de la veille.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v26), `README.md`. Aucune donnée à migrer.

## Nouveautés — vue « Aujourd'hui », étapes dans la liste, collaborations (janvier 2027, v25)

- **Aujourd'hui** : une vue à côté de *Liste*, avec les retards, les échéances et les jalons du jour. On y termine une tâche,
  on y coche un jalon ou la prochaine étape. Journée libre : la vue montre ce qui vient ensuite. Les filtres s'appliquent.
  Elle s'imprime sur une page A4 portrait (`Ctrl+P`), avec une zone de notes en option.
- **Étapes dans la liste** : un clic sur la jauge déplie les étapes, à cocher sans ouvrir la fiche.
- **Collaborations** : les noms déjà utilisés sont proposés à la saisie, dans la fiche et dans la liste. Si le même nom existe
  avec une autre graphie (« Laurence » et « laurence »), la fiche propose de la reprendre, sans rien corriger d'office.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v25), `README.md`. Aucune donnée à migrer.

## Nouveautés — écran allégé (janvier 2027, v24)

- **Filtres sur une seule ligne** dès 1080 px de large, pour remonter la liste.
- **Messages plus discrets** : deux au maximum, en bas à gauche. Une simple confirmation cède sa place avant un message
  qui propose *Annuler*. Sur téléphone, ils ne recouvrent plus le bouton du bas.
- **Fiche courte à la création** : sujet, collaboration, échéance et action, puis *Plus de détails*. L'état du volet est
  retenu. La fiche d'une tâche existante reste complète.
- **Correction** : le journal de bord affiche l'heure de l'appareil, et non plus l'heure universelle (une heure de retard
  en hiver, deux en été). Les notes déjà écrites s'affichent correctement aussi.

Fichiers modifiés : `app.js`, `styles.css`, `sw.js` (cache v24), `README.md`. Aucune donnée à migrer.

## Nouveautés — REX au bon moment, étapes, jalons partout, recherche complète (janvier 2027, v23)

**Corrections**
- **Lien de partage** : *Révoquer le lien* le désactive maintenant aussi sur le serveur. *Couper les anciens liens* désactive
  ceux qui avaient été révoqués avec une version précédente et qui fonctionnaient encore.
- **Tâches récurrentes** : *Chaque mois* et *Chaque trimestre* gardent le même jour (31 janvier → 28 février → 31 mars).
  *Annuler l'archivage* retire aussi la prochaine occurrence, sauf si elle a déjà été modifiée.
- Le bouton *Annuler* d'un message annule bien l'action de ce message, même si une autre a suivi.

**Nouveautés**
- **Jalons** : losanges dans le calendrier (à l'écran, à glisser sur un autre jour, et à l'impression) et pris en compte
  par les rappels, avec le même délai que les échéances. Un jalon passé ou atteint n'est plus rappelé.
- **REX en cochant** : après les éclats de cubes, une carte propose d'écrire le REX et de noter la difficulté. Facultatif,
  enregistré au fil de la frappe, désactivable dans *Réglages → Confort*.
- **Déjà vécu** : dans la fiche, les REX passés ayant la même collaboration ou un tag en commun, les trois plus proches.
- **Étapes à cocher** : dans la fiche, `Entrée` ajoute, et plusieurs lignes collées donnent plusieurs étapes. L'avancement
  apparaît dans la liste, le calendrier, sur la barre de la frise et sur les impressions.
- **Recherche complète** : tags, étapes, jalons, journal de bord, liens et noms des captures, sans tenir compte des accents.
  La liste indique où le mot a été trouvé.

Fichiers modifiés : `app.js`, `index.html`, `styles.css`, `sw.js` (cache v23), `functions/api/[[path]].js`,
`worker-rappels/src/index.js`, `README.md`. Aucune migration D1, même clé de stockage.

**À faire une fois** : le worker des rappels ne se déploie pas avec Pages. Recollez `worker-rappels/src/index.js` dans
Cloudflare (*Workers & Pages* → votre worker de rappels → *Edit code* → *Deploy*) pour être prévenu le matin d'un jalon,
même quand aucune tâche n'arrive à échéance.

## Nouveautés — ouverture en 3D et éclats de cubes (janvier 2027)

**Ouverture en 3D** — neuf cubes tombent au rythme du marimba et fusionnent en un bloc orange d'où sortent les
lettres TAF. À la fin, le bloc remplit l'écran puis s'écarte sur l'application. Durée inchangée : 10 secondes.
- Poste trop lent ou sans carte graphique exploitable : TAF garde automatiquement l'ouverture plate.
- Système réglé sur « réduire les animations » : image fixe, sans 3D.
- Si le navigateur bloque le son au départ, la musique reprend en cours de route, calée sur l'image.

**Éclats de cubes** — terminer une tâche projette des cubes 3D orange, blancs et noirs depuis le bouton, dans la
liste comme dans la fiche. Les carrés plats d'avant restent le secours des postes lents.

Aucune bibliothèque ajoutée. Fichier **ajouté** : `intro-3d.js`. Modifiés : `intro.js`, `app.js`, `index.html`,
`styles.css`, `sw.js` (cache v22), `_headers`, `README.md`.

## Correctif — bouton « Passer » de l'ouverture (janvier 2027)

Le bouton **Passer** réagissait au clic mais restait invisible pendant l'ouverture animée, tout comme
**Activer le son** et le sigle **TAF** du carré orange. Une animation commune avait été perdue lors de la
refonte d'octobre 2026 ; elle est rétablie. Fichiers modifiés : `styles.css`, `sw.js` (cache v20), `README.md`.

Complément (cache v21) : l'accent du « À » de *Travail à Faire* n'est plus rogné et, quand l'appareil demande
de réduire les animations, l'image fixe d'ouverture n'empile plus ses textes sur le logo.

## Nouveautés — jalons, statut par glisser-déposer, ligne de charge (janvier 2027)

**Jalons**
- Section *Jalons* dans la fiche d'une tâche : un intitulé, une date, une case « atteint ».
- Sur la frise : un losange clair par jalon, vert une fois atteint. Glissez-le pour changer sa date (*Annuler* disponible).
- Décaler une barre entière décale aussi ses jalons, sauf ceux déjà atteints.
- Tâche récurrente : les jalons sont reportés avec l'échéance. Tâche dupliquée : seuls les jalons à venir sont repris.
- Imprimés sur la frise (date et intitulé sous la barre) et sur la fiche tâche.

**Changer le statut depuis la frise**
- Glissez une barre dans un autre groupe : le groupe visé s'encadre en orange, *Annuler* reste disponible.
- Un geste ne change qu'une chose : déposer dans un autre groupe ne touche jamais aux dates.
- Les groupes vides restent affichés pour servir de zone de dépôt (sauf si un filtre de statut est actif).
- Au clavier : barre sélectionnée, `Alt` + `↑` / `↓`, puis `Entrée` (ou `Échap`).

**Ligne de charge**
- Sous la frise, le nombre de tâches ouvertes chaque semaine, calé sur la même échelle. Le pic à venir est en orange.
- Elle compte les tâches affichées : elle suit donc les filtres et la case *Afficher les tâches archivées*.
- Une tâche en retard ou sans échéance compte jusqu'à la semaine en cours, comme sa barre.
- Case *Ligne de charge* pour la masquer, et option équivalente à l'impression.

Données : un champ `jalons` s'ajoute aux tâches. Même clé de stockage, aucune migration D1.

## Nouveautés — frise imprimable, déplacer une barre entière (novembre 2026)

**Déplacer une tâche entière sur la frise**
- Glissez une **barre** : la date de création et l'échéance bougent ensemble, la durée reste la même.
  Une bulle indique la nouvelle période et le décalage (`15/09/2026 → 23/11/2026 (+4 j)`).
- L'**extrémité droite** garde son rôle : elle change l'échéance seule.
- Un simple clic ouvre toujours la fiche (le glisser ne démarre qu'au-delà de 4 px).
- Un toast « Annuler » permet de revenir en arrière ; la synchronisation suit.
- Au clavier : barre sélectionnée, `Alt` + `←` / `→` (avec `Maj` : une semaine), `Entrée` valide, `Échap` annule.
- Les tâches archivées et celles sans échéance ne se déplacent pas en bloc (étirez l'extrémité pour poser une échéance).

**Frise imprimable** — nouveau document dans *Exporter et imprimer* (proposé d'office depuis la vue Frise)
- A4 paysage, une page : une ligne par tâche, de la création à l'échéance, aux couleurs des statuts.
- Période : *toutes les tâches* (comme à l'écran), *4 mois*, *6 mois* ou *12 mois* à partir du mois dernier.
  Les tâches hors période sont comptées dans le sous-titre ; celles qui débordent sont coupées en pointillés.
- Options : appliquer les filtres actifs, grouper par statut, inclure les archivées (en vert, jusqu'à la clôture).
- Repères : mois, semaines quand la place le permet, trait orange « Aujourd'hui », losange d'échéance
  avec sa date, retard hachuré, barre tramée pour les tâches sans échéance, légende.

## Nouveautés — frise interactive, calendrier imprimable, impressions refaites (novembre 2026)

**Frise interactive**
- Glissez l'extrémité droite d'une barre pour changer l'échéance, à la souris ou au doigt. Une bulle indique la nouvelle date et l'écart (« dim. 22/11/2026 (+3 j) »).
- Une tâche sans échéance s'étire de la même façon pour en recevoir une.
- La nouvelle échéance ne peut jamais tomber avant la date de création. Un bouton *Annuler* reste disponible quelques secondes après chaque changement.
- Au clavier : `Tab` jusqu'à la poignée, flèches gauche et droite (`Maj` pour une semaine), `Entrée` pour valider, `Échap` pour annuler.

**Calendrier imprimable**
- Nouveau document *Calendrier du mois* dans *Exporter et imprimer* : A4 paysage, au choix du mois.
- Options : appliquer les filtres actifs, lister les tâches sans échéance sous la grille, inclure les tâches archivées.
- Depuis la vue Calendrier, l'icône d'impression et `Ctrl+P` proposent directement le mois affiché.

**Impressions refaites à la charte Orange**
- **Couleurs et fonds imprimés tels quels** (carré TAF, bloc « by Majin », statuts, retards, tags), même si l'option « Graphiques d'arrière-plan » du navigateur est décochée.
- **En-tête commun** : carré TAF, titre, filet orange, date d'édition. Un pied de page sur chaque document.
- **Liste** : groupes par statut avec leur couleur, case à cocher à la main, échéance relative en couleur, tags.
- **Tableau de bord** : les six chiffres clés et les graphiques de l'écran (barres par mois, horizon, top des collaborations), plus les prochaines échéances avec leur statut.
- **Synthèse REX** : passe en A4 portrait sur deux colonnes, chaque REX dans un encadré, une zone « À retenir pour la suite ». Option *Tenir sur une seule page*, à décocher pour une synthèse longue.
- **Fiche tâche** : carte d'identité (statut, collaboration, dates, difficulté, tags), sections, liens et captures, zone de réunion à bandeau noir.
- **Une seule page, vraiment** : la réduction compte désormais dans la mise en page, donc plus de seconde page presque vide.

**Fenêtre « Exporter et imprimer »**
- Une icône par document.
- Le format affiche l'orientation (« PDF · A4 paysage »).
- **Aperçu fidèle** de chaque document, qui suit les options cochées (le calendrier montre les vraies échéances du mois).
- **Cases à cocher à la charte** : carrées, orange une fois cochées. Elles s'appliquent aussi dans toute l'appli.

---

## Nouveautés — calendrier et frise chronologique (novembre 2026)

Le Kanban est remplacé par deux vues, au choix à côté des filtres : **Liste · Calendrier · Frise**.
La vue choisie est mémorisée, et les filtres (statut, collaboration, tag, échéance, recherche) s'appliquent aux trois.

**Calendrier**
- Mois complet, du lundi au dimanche : chaque tâche est posée sur son échéance, avec la couleur de son statut. Les retards sont en orange.
- **Glisser une tâche sur un autre jour** change son échéance. Un bouton *Annuler* reste disponible quelques secondes.
- Le panneau **Sans échéance** liste les tâches à planifier : il suffit de les glisser sur un jour.
- Un clic sur un jour affiche ses tâches sous la grille. *+ Tâche pour ce jour* ou un double-clic crée une tâche avec cette échéance.
- Les flèches du clavier passent d'un jour à l'autre. *Aujourd'hui* ramène au jour courant.
- Option *Afficher les tâches archivées* : elles apparaissent barrées, au jour de leur clôture.
- Sur téléphone, des carrés de couleur remplacent les intitulés et le détail s'affiche sous la grille.

**Frise chronologique**
- Une ligne par tâche, regroupée par statut. La barre va de la création à l'échéance, un losange marque l'échéance et un trait orange marque aujourd'hui.
- Les retards prolongent la barre en hachuré orange jusqu'à aujourd'hui. Une tâche sans échéance est une barre ouverte jusqu'à aujourd'hui.
- Trois échelles : **Semaines**, **Mois**, **Trimestres** (l'échelle est mémorisée). La frise s'ouvre centrée sur aujourd'hui.
- Option *Afficher les tâches archivées*, de la création à la clôture, en vert.
- Un clic sur une ligne ou une barre ouvre la fiche.

**Autres changements**
- Le bouton *Imprimer* de l'onglet Archives est retiré. La *Synthèse REX* reste, et *Exporter et imprimer* (`Ctrl+P`) propose toujours tous les documents.
- Correction : le filtre « Échéance » et le champ « Date d'échéance » de la fiche portaient le même identifiant, et l'étiquette du champ visait le filtre.

---

## Nouveautés — refonte de l'interface (octobre 2026)

Nouvelle présentation, fidèle à la maquette « TAF — refonte » :

- **Liste**
  - tâches regroupées par statut, chaque groupe repliable (le repli est mémorisé) ;
  - filtre par statut en boutons, avec le nombre de tâches ;
  - échéance relative : « dans 8 j », « 2 j de retard » ;
  - initiales de la collaboration et tags en couleur ;
  - un clic sur le sujet ouvre la fiche, un clic sur une autre cellule la modifie sur place (`Tab` passe toujours à la suivante).
- **Colonnes affichées**
  - au premier lancement de cette version, la liste ne garde que Sujet, Collaboration, Objectif, Date d'échéance et Action ;
  - le statut est donné par les groupes, la date de création s'affiche sous le sujet ;
  - tout se réaffiche depuis le bouton **Colonnes**.
- **Fiche tâche**
  - panneau latéral, statut en boutons, tags en étiquettes (Entrée ou virgule pour ajouter) ;
  - difficulté à côté de la date ;
  - bouton d'impression de la fiche.
- **Kanban** : remplacé en novembre 2026 par le calendrier et la frise chronologique (voir plus haut).
- **Archives**
  - chaque REX en carte à deux colonnes : contexte à gauche (durée, échéance tenue ou dépassée, difficulté), REX à droite ;
  - nouveau filtre **REX à rédiger** ;
  - le filtre par tag fonctionne désormais.
- **Tableau de bord**
  - six chiffres clés, dont le taux de réalisation ;
  - tâches actives par mois de création, horizon des échéances, top des collaborations (en cours et archivées), prochaines échéances.
- **Mode sombre**
  - bouton lune / soleil dans l'en-tête, ou *Réglages → Confort → Apparence* (automatique, clair, sombre) ;
  - l'impression reste toujours en noir sur blanc.
- **Exporter et imprimer** : une seule fenêtre, ouverte par `Ctrl+P`, l'icône d'impression, *Exporter PDF* ou *Réglages*. Elle propose :
  - la liste des tâches (PDF ou CSV, filtres actifs au choix) ;
  - le tableau de bord (avec un encart « Points à remonter » en option) ;
  - la synthèse REX (par période) ;
  - la **fiche tâche imprimable** (nouvelle, A4 portrait, avec une zone de notes de réunion) ;
  - la sauvegarde complète.
- **Raccourci `/`** pour chercher.
- **Mobile**
  - cartes empilées, onglets pleine largeur ;
  - filtres qui défilent sur une ligne ;
  - bouton *Nouvelle tâche* fixé en bas de l'écran.

Rien ne change dans les données : même clé `pic-majin:v1`, mêmes tables D1.

---

## Nouveautés — liens et captures d'écran (octobre 2026)

**Dans la fiche d'une tâche**, une section *Liens et captures* sous le REX :

- **Liens internet**
  - collez une adresse, ou plusieurs d'un coup ;
  - chaque lien s'ouvre dans un nouvel onglet, se copie (ordinateur) ou se partage (mobile).
- **Captures d'écran**
  - `Win+Maj+S` puis `Ctrl+V` dans la fiche ouverte, glisser-déposer, ou *Ajouter une capture* ;
  - sur téléphone, boutons **Photo** et **Galerie** ;
  - les images sont réduites et compressées en WebP (environ 100 à 300 Ko) et rangées dans le navigateur (IndexedDB, pas `localStorage`) ;
  - clic sur une vignette pour l'agrandir ou la télécharger.
- **Indicateurs** dans le tableau, les fiches mobiles et le détail du jour du calendrier : icône lien + nombre, icône image + nombre.
- **REX avant / après**
  - dans la fiche d'une tâche archivée, marquez une capture *Avant* et une *Après* ;
  - elles s'affichent sur la carte d'archive, dans la Synthèse REX et sur son impression.
- **Sauvegarde avec images** : *Réglages* → *Mes données* → case *Inclure les captures d'écran*.
  - L'export JSON garde le même format, avec un champ `images` en plus.
  - L'import restaure les captures qui manquent sur l'appareil.
- **Synchronisation des captures** par Cloudflare R2, avec le **même code d'espace** que la synchro D1 (voir [docs/CLOUDFLARE-R2.md](docs/CLOUDFLARE-R2.md)).
  - Sans R2, tout fonctionne : les captures restent sur l'appareil où elles ont été ajoutées.

**Comportements à connaître :**

- *Dupliquer* recopie les liens et les captures sous de nouveaux identifiants : retirer une capture de la copie ne touche pas l'original.
- Une tâche récurrente replanifiée reprend les liens, pas les captures.
- Une tâche supprimée garde ses images 120 jours, comme sa trace de suppression, puis elles sont effacées ici et sur R2.
- Une nouvelle tâche qui n'a qu'un lien ou une capture n'est pas considérée comme vide.

**Fichiers ajoutés ou modifiés par cette version :**

| Fichier | |
|---|---|
| `index.html` | modifié : nouvelle structure (refonte), module, fenêtre d'export |
| `app.js` | modifié : refonte des écrans, mode sombre, fenêtre d'export, fiche imprimable, pièces jointes, synchro R2 |
| `styles.css` | **réécrit** : nouvelle charte écran clair / sombre ; ouverture animée et impressions conservées |
| `sw.js` | modifié : nouveaux fichiers dans le cache hors ligne, version `taf-majin-v17` |
| `_headers` | modifié : `js/*` et `css/*` jamais mis en cache |
| `functions/api/[[path]].js` | modifié : route `/api/captures/:id` (R2), `r2` dans `/api/ping` |
| `css/taf-pieces-jointes.css` | **nouveau** |
| `js/taf-liens.js`, `js/taf-images.js`, `js/taf-captures-db.js`, `js/taf-captures-sync.js`, `js/taf-pieces-jointes.js`, `js/taf-rex-captures.js`, `js/taf-sauvegarde.js` | **nouveaux** |
| `docs/CLOUDFLARE-R2.md` | **nouveau** : pas à pas R2 |

Les données existantes ne bougent pas : même clé `pic-majin:v1`, mêmes tables D1, aucune migration à lancer.

---

## Ce que fait l'application

**Tâches**
- Tableau reprenant la trame d'origine : Date, Sujet, Collaboration, Objectif, Date d'échéance, Action, Commentaire, REX.
- Saisie directe dans les cellules. `Tab` passe à la cellule suivante, `Échap` annule, `Ctrl+Entrée` valide un champ long.
- Tri sur n'importe quelle colonne (clic sur l'intitulé, second clic pour inverser). Le tri est mémorisé.
- Recherche plein texte, filtre par collaboration, filtre par échéance (en retard / aujourd'hui / sous 7 jours / sans échéance).
- Rail de couleur à gauche de chaque ligne : orange en retard, jaune aujourd'hui, bleu sous 7 jours, gris plus tard.

**Notes en attente**
- Une case sous le tableau pour ce qui n'est pas encore une tâche : une idée, une relance, un point à creuser.
- Saisie au fil de l'eau, `Entrée` pour ajouter. Un clic sur une note la corrige.
- *En faire une tâche* : la note devient une ligne du tableau, son texte passe en sujet, la date du jour est posée et le curseur atterrit sur la collaboration.
- Les notes suivent la synchronisation comme les tâches, et s'impriment en bas de la feuille.

**Archivage et REX**
- Une case à cocher par ligne : la tâche part avec une animation et un son de validation.
- 7 secondes pour annuler via le bandeau qui s'affiche.
- L'onglet Archives présente chaque tâche close sous forme de fiche REX, avec le délai de traitement calculé.
- Le REX se rédige ou se corrige à tout moment. Une tâche archivée peut être réactivée.

**Impression**
- Bouton *Imprimer* : A4 paysage, mise en page identique au tableau d'origine (titre encadré, bloc noir « by Majin »).
- Le contenu est automatiquement mis à l'échelle pour tenir sur **une seule page**.
- Des lignes vides sont ajoutées pour compléter à la main.
- Ce qui est imprimé correspond aux filtres actifs à l'écran.

**Tableau de bord**
- Cinq indicateurs : en cours, en retard, sous 7 jours, archivées, taux de réalisation et délai moyen.
- Répartition par collaboration (en cours / archivées), activité sur 6 mois, état des échéances, prochaines échéances cliquables.

**Réglages**
- Renommage de chaque intitulé de colonne, masquage à l'écran comme à l'impression.
- Rappels d'échéance : bandeau dans l'application + notification système si autorisée. Délai réglable (jour même à 7 jours avant).
- Son de validation, affichage compact.
- Export JSON (sauvegarde complète), export CSV (point-virgule, ouvrable dans Excel).
- Import JSON pour restaurer une sauvegarde : fusion par horodatage, la version la plus récente l'emporte.
- **Import CSV pour ajouter des tâches en lot.** Le bouton *Télécharger le modèle CSV* produit un fichier aux intitulés de vos colonnes du moment, avec trois exemples à remplacer. Complétez-le dans votre tableur, réimportez-le : une ligne devient une tâche.

Le lecteur CSV accepte le point-virgule comme la virgule, les guillemets, les retours à la ligne
dans une cellule, les dates en `26/08/2026` comme en `2026-08-26`, les statuts avec ou sans
accents, et la difficulté en chiffre (1-5) comme en étoiles. Seule la colonne **Sujet** est
obligatoire : une ligne sans sujet est ignorée et signalée.

**Synchronisation multi-appareils**
- Un même **code d'espace** saisi sur plusieurs appareils suffit : tout se retrouve.
- Le code ne quitte jamais votre navigateur. Seule son empreinte SHA-256 part vers le serveur, qui ne peut donc pas lire vos données par lui-même — mais ne le perdez pas, il est irrécupérable.
- Fusion tâche par tâche : la version modifiée le plus récemment l'emporte. Deux appareils peuvent travailler hors ligne puis se rejoindre.
- Une suppression laisse une trace 120 jours, le temps qu'elle atteigne les autres appareils, puis disparaît.
- Voyant d'état dans l'en-tête : vert synchronisé, jaune en attente, orange en cours, gris hors ligne. Un clic force l'échange.

**Rappel du matin, application fermée**
- Un déclencheur Cron interroge chaque matin les échéances et envoie une notification aux appareils abonnés.
- Le message poussé est **vide** : le service worker demande le détail à l'API au moment d'afficher la notification. Rien de personnel ne transite par les serveurs de push de Google ou Apple.
- Sur iPhone : ajoutez d'abord TAF à l'écran d'accueil, puis activez les rappels depuis l'application installée (contrainte iOS, pas de TAF).

**Synthèse REX**
- Bouton *Synthèse REX* dans l'onglet Archives.
- Période au choix : trimestre en cours, trimestre précédent, année, depuis le début.
- Tâches closes, REX rédigés, collaborations engagées, délai moyen ; puis les REX regroupés par collaboration.
- Impression sur **une seule page**, trois colonnes, même en-tête que le reste.

**Ouverture animée**
- Séquence de 10 secondes avec partition Web Audio : les neuf carrés s'assemblent, le bloc TAF apparaît, le titre s'ouvre, les trois mots se posent, le tampon *by Majin* frappe, un balayage orange livre l'application.
- Partition **marimba** : bois chaud, gamme pentatonique montante sur les neuf carrés, roulé d'accord au final. Chaque frappe est une fondamentale sinus doublée d'une attaque brève à 3,94 fois la fréquence — c'est ce rapport inharmonique qui donne le bois.
- Le son se coupe dans Réglages → Confort sans désactiver l'animation.
- *Passer* à tout moment, ou `Échap`. Désactivable dans Réglages → Confort, où l'on peut aussi la revoir.
- Les navigateurs bloquent le son tant que rien n'a été touché : un bouton *Activer le son* apparaît le cas échéant, et le premier clic suffit.
- Animation réduite au strict minimum si le système demande de limiter les mouvements.

**Partout, tout le temps**
- Responsive : tableau sur grand écran, fiches empilées sur mobile.
- PWA installable (bouton *Installer*, ou « Ajouter à l'écran d'accueil » sur iOS).
- Service worker : fonctionne hors ligne une fois la première visite faite.

---

## Raccourcis clavier

| Touche | Effet |
|---|---|
| `N` | Nouvelle tâche |
| `/` | Rechercher |
| `Entrée` | Ajouter la note saisie |
| `Tab` | Cellule suivante |
| `Échap` | Annuler la saisie / fermer un panneau |
| `Ctrl` + `P` | Exporter et imprimer (la fiche ouverte, sinon le document de l'onglet en cours) |
| `Alt` + `↑` / `↓` | Frise : changer le statut de la tâche sélectionnée, `Entrée` pour valider |
| `Alt` + `←` / `→` | Frise : décaler la tâche sélectionnée d'un jour (`Maj` : une semaine), `Entrée` pour valider |
| `Échap` | Passer l'ouverture animée |

---

## Où sont les données

Toujours dans le `localStorage` du navigateur, sous la clé `pic-majin:v1` : l'application
fonctionne intégralement sans serveur, hors ligne comprise.

Si la synchronisation est activée, une copie part en plus dans votre base D1, rangée sous
l'empreinte de votre code d'espace. Le local reste la référence de travail ; le serveur sert
de point de rendez-vous entre appareils.

**Exporter (JSON)** et **Importer** restent disponibles dans tous les cas — l'import est
additif, il ajoute les tâches absentes sans écraser les vôtres.

---

## Mise en ligne

### 1. Dépôt GitHub

```bash
git init
git add .
git commit -m "TAF — Travail à Faire"
git branch -M main
git remote add origin https://github.com/<votre-compte>/pic-majin.git
git push -u origin main
```

### 2. Cloudflare Pages

Dashboard Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** →
sélectionnez le dépôt, puis :

| Réglage | Valeur |
|---|---|
| Framework preset | `None` |
| Build command | *(laisser vide)* |
| Build output directory | `/` |
| Root directory | *(laisser vide)* |

Les fichiers de l'application sont **à la racine du dépôt** ; le dossier `functions/` est
détecté automatiquement par Pages et devient l'API `/api/*`. Chaque `git push` sur `main`
redéploie.

### 3. Base D1 (synchronisation)

**Sans ligne de commande**, depuis le tableau de bord Cloudflare :
*Storage & Databases* → *D1 SQL Database* → **Create** → nommez la base `pic`.
Puis onglet **Console** de cette base : collez le contenu de `schema.sql` et exécutez.

Avec Wrangler si vous l'avez :

```bash
npx wrangler d1 create pic
npx wrangler d1 execute pic --remote --file=./schema.sql
```

Puis dans le projet Pages → **Settings** → **Bindings** → **D1 database bindings** :

| Variable | Base |
|---|---|
| `DB` | `pic` |

Facultatif, pour que les captures d'écran suivent sur tous les appareils : une liaison R2
`TAF_CAPTURES` vers un bucket `taf-captures` (pas à pas : [docs/CLOUDFLARE-R2.md](docs/CLOUDFLARE-R2.md)).

Vérifiez avec `https://<projet>.pages.dev/api/ping` → doit répondre `{"ok":true,"db":true,…}`.

Dans l'application : **Réglages** → **Synchronisation** → saisissez un code d'espace
(8 caractères minimum), puis le même code sur vos autres appareils.

### 4. Rappels poussés (worker Cron)

Les clés se génèrent **sans rien installer** : ouvrez `tools/generer-cles-vapid.html`
d'un double-clic. Tout se calcule dans le navigateur, hors ligne.

Le worker se crée aussi depuis le tableau de bord : *Workers & Pages* → **Create** →
*Start with Hello World*, collez le contenu de `worker-rappels/src/index.js`, puis dans
*Settings* ajoutez la liaison D1 `DB`, les quatre secrets, et le déclencheur Cron `0 6 * * *`.

Avec Wrangler si vous l'avez :

```bash
node tools/generate-vapid.mjs
cd worker-rappels
# renseignez database_id dans wrangler.toml
npx wrangler secret put VAPID_PUBLIC
npx wrangler secret put VAPID_JWK
npx wrangler secret put VAPID_SUBJECT
npx wrangler secret put CRON_TEST_KEY
npx wrangler deploy
```

Ajoutez aussi `VAPID_PUBLIC` comme **variable d'environnement du projet Pages** : c'est elle
que le navigateur récupère via `/api/push/vapid` pour s'abonner.

Test immédiat sans attendre le matin :
`https://pic-rappels.<votre-sous-domaine>.workers.dev/run?key=<CRON_TEST_KEY>`

Le Cron est réglé sur `0 6 * * *` (UTC) dans `wrangler.toml` — 8 h en heure d'été française.

### 5. Vérifications après le premier déploiement

- `https://<projet>.pages.dev/manifest.webmanifest` renvoie bien du JSON.
- Le bouton *Installer* apparaît dans l'en-tête (Chrome/Edge desktop et Android).
- Rechargez deux fois, coupez le réseau : l'application doit toujours s'ouvrir.

### Aperçu en local

```bash
python3 -m http.server 8080
# puis http://localhost:8080
```

Le service worker et l'installation PWA exigent `http://localhost` ou `https://` :
ils ne fonctionnent pas en `file://`.

---

## Fichiers

```
index.html                    structure de l'application
styles.css                    charte Orange, animations, responsive, feuilles d'impression
app.js                        logique complète (données, tri, archivage, REX, synchro, synthèse)
intro-3d.js                   logo en volume et éclats de cubes (WebGL, sans bibliothèque)
intro.js                      ouverture animée de 10 s et sa partition Web Audio
js/                           liens, captures d'écran, REX avant / après, sauvegarde avec images
css/taf-pieces-jointes.css    styles des liens et captures
docs/CLOUDFLARE-R2.md         pas à pas pour synchroniser les captures
sw.js                         service worker : cache hors ligne + réception des rappels
manifest.webmanifest          déclaration PWA
schema.sql                    tables D1 (tasks, meta, subs)
functions/api/[[path]].js     API de synchronisation (D1) et des captures (R2), servie par Pages Functions
worker-rappels/               worker Cron qui envoie les rappels du matin
modele-taches-TAF.csv         modèle vierge pour l'import en lot
tools/generer-cles-vapid.html génération des clés dans le navigateur, sans installation
tools/generate-vapid.mjs      même chose en ligne de commande
favicon.svg                   icône navigateur
icon-192.png                  icône PWA
icon-512.png                  icône PWA
icon-maskable-512.png         icône Android adaptative
_headers                      en-têtes Cloudflare Pages (sécurité + cache)
```

---

## Charte graphique

Palette Orange (octobre 2015). Orange `#FF7900` pour l'action et l'urgence, noir et blanc pour
la structure, vert `#50BE87` pour ce qui est accompli, bleu `#4BB4E6` pour la collaboration,
jaune `#FFD200` pour l'imminent. Angles droits, pas d'arrondi, typographie Helvetica Neue / Arial.

## Mettre à jour la version en ligne

Rien à faire : `git push` suffit. Le service worker interroge le réseau en premier pour
`index.html`, `app.js`, `styles.css` et `intro.js`, et `_headers` interdit leur mise en cache
côté navigateur comme côté CDN. Un déploiement s'applique au rechargement suivant.

Le cache ne sert plus que de secours hors ligne : si le réseau est absent, la dernière
version connue est servie. Les icônes et le manifeste, eux, restent en cache une semaine.

Quand une nouvelle version prend la main sur un onglet déjà ouvert, la page se recharge
une fois d'elle-même pour que l'écran corresponde au code servi. L'application vérifie
également l'existence d'une mise à jour toutes les quinze minutes.

## Détails d'implémentation utiles à savoir

Les notes en attente sont rangées dans la même liste que les tâches, avec un champ
`kind: "note"`. Elles héritent ainsi de la synchronisation, de la fusion par horodatage et
des pierres tombales sans qu'il faille toucher au schéma D1 ni à l'API. Partout ailleurs
elles sont filtrées : elles ne comptent pas dans les indicateurs, ne déclenchent pas de
rappel, n'apparaissent pas dans les archives.

Au chargement, une ligne de tâche entièrement vide est supprimée : une ligne créée puis
abandonnée n'encombre plus le tableau.

## Ce que le serveur ne fait pas

Le code d'espace tient lieu de clé d'accès : quiconque le connaît accède aux données de
l'espace. C'est volontairement simple et sans compte à créer. Choisissez un code long et
gardez-le dans un gestionnaire de mots de passe. Si vos données deviennent sensibles,
l'étape suivante serait un chiffrement du contenu dans le navigateur avant envoi — le
serveur ne stockerait alors que des blocs illisibles.


## Renommage

L'application s'appelait auparavant PIC — Programme d'Interaction Collaboratif.
La clé de stockage locale reste `pic-majin:v1` et la liaison D1 reste `DB` :
les renommer effacerait les données déjà présentes dans les navigateurs et
imposerait de tout resynchroniser. Le nom interne de l'API d'ouverture animée
(`window.PICIntro`) est également conservé.
