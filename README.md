# GibellogToH2025

### Grégoire Gibello - Groupe A1

Gestion complète de héros, d'équipements et de combats tactiques réalisée en Angular 17 (CLI 20.3.0).

## Comptes de démo
- Utilisateur : `a@a.com` / Mot de passe : `okayokay`
- Utilisateur : `b@b.com` / Mot de passe : `totoA1*`

## Fonctionnalités livrées

### Authentification

- Authentification via Firebase avec création de compte et connexion.
- Les héros et équipements sont propres à chaque compte utilisateur.

### Internationalisation
- Support du français et de l'anglais avec sélection de la langue à la volée avec un bouton 
- **Pages traduites** : Dashboard, tableau de héros, tableau de tous les équipements, édition d'une arme, édition d'un héro.


### Héros et équipement

- Créer, modifier et supprimer (avec confirmation) des héros ainsi que l'ensemble de leurs équipements (armes, casques, plastrons, jambières).
- La supression des plastrons et des jambières n'est pas implementée.
- Télécharger une image depuis le pc de l'utilisateur à chaque héros/équipement avec aperçu immédiat et téléversement contrôlé. Image par défaut si aucune n'est fournie.
- Formulaires réactifs (Reactive Forms) avec validateurs métier : totaux max, stats minimales, limites de 15 pts par caractéristique pour équilibrer le combat.
- Tableau qui liste tous les héros en affichant leurs caractéristiques détaillées, bonus compris, avec des filtres et des tris.
- Lister toutes les armes (et plus largement chaque type d'équipement) avec tri/filtre côté client et liens vers les pages de modifications.
- Consulter la fiche d'un héros (image, stats, équipement complet) et la fiche d'une arme avec la liste des héros qui l'utilisent.
- Drag & Drop d'équipements vers un héros via Angular CDK pour équiper un héro. Dans la page hero detail, il suffit de glisser l'équipement depuis le tableau des équipements vers l'image du héros.


### Combat, jeu de plateau multijoueur
#### Création et gestion des combats
- Dans le menu "Combat", on peut voir nos combats, voir ceux crées par les autres utilisateurs et qui sont en attente d'un joueur afin de les rejoindre. Et on peut aussi créer un nouveau combat.
- Lors de la création d'un combat, le créateur choisit un nom, sélectionne 3 héros parmi ceux qu'il possède et valide la création. Le combat est alors en attente d'un autre joueur.
- Lorsqu'un autre utilisateur rejoint le combat et choisis lui aussi 3 héros parmis les siens, la partie peut commencer.

#### Déroulement du combat et règles

- Le combat se déroule sur une grille de 5x5 cases.
- Chaque joueur a donc 3 héros. Leur score de leurs caractéristiques prend en compte les bonus/malus de leurs équipements. 
- De plus, pour donner un intérêt aux équipements, si le héro a une arme équipée, son score d'attaque est augmenté de 2. S'il a une armure complète (casque, plastron, jambières), les dégats qu'il subira sont divisés par 2.
- Au début de la partie les héros sont placés aléatoirement dans les 2 premières lignes de chaque joueur.
- Les joueurs jouent à tour de rôle. A chaque tour, le joueur actif peut déplacer un de ses héros d'une case (horizontalement ou verticalement) et attaquer un héro adverse si celui-ci est dans une case adjacente (horizontalement ou verticalement).

#### Attaque d'un héro

- Lorsque l'on attaque un héro, une annimation est jouée pour représenter l'attaque. On voit les dés lancés pour déterminer le score d'attaque, puis celui d'esquive. Si le score d'attaque est supérieur au score d'esquive, on relance les dés pour déterminer les dégats infligés.
- A chaque fois le nombre de dés de 6 lancés est égal au score de la caractéristique correspondante divisé par 2, s'il la division n'est pas entière, on lance un dé noir qui représente un dé de 3.
- Chaque action (déplacement, attaque, fin de tour) est sauvegardée en temps réel dans Firebase afin que l'autre joueur puisse voir les changements immédiatement dans la zone qui affiche les messages de combat.

#### Fin du combat
- Le combat se termine lorsqu'un joueur n'a plus de héros en vie. Un message indique quel joueur a gagné.
- les deux joueurs peuvent alors retourner au menu des combats ou choisir de supprimer le combat.
- Si aucun des deux joueurs ne supprime le combat, celui-ci reste visible dans la liste des combats avec le statut "terminé".


