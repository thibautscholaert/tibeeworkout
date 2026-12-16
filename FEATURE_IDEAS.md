# 🤸 Propositions de Nouvelles Fonctionnalités — Vue Callisthénie & Street Workout

Ce document adapte la feuille de route de **TibeeWorkout** aux spécificités de la **Callisthénie et du Street Workout**. 

Contrairement à la musculation classique où la surcharge se résume à `Charge × Répétitions`, la progression au poids du corps repose sur :
- Les **variations de levier mécanique** (*Tuck ➔ Adv. Tuck ➔ Straddle ➔ Full*).
- Le **temps sous tension isométrique** (*Holds en secondes*) plutôt que des répétitions.
- L'**assistance élastique dégressive** (*diminution de l'aide vers le strict*).
- La **force relative** (*charge rapportée au poids de corps qui fluctue*).
- Le **travail excentrique / tempo** (*négatives lentes pour débloquer les skills*).

---

## ⚡ Récemment Implémenté

- [x] **Sticky Rest Time avec Donut interactif** : Jauge circulaire animée tri-phase (En cours, Optimal, Dépassé) qui glisse à droite au scroll pour garder en visu le temps de récupération entre les séries lourdes de skills.
- [x] **Vibreur Haptique (Haptic Feedback)** : Vibrations distinctes sur fins de repos (minimum / dépassement) et validation de série.
- [x] **Keep-Awake (Screen Wake Lock API)** : Empêche le smartphone de se verrouiller pendant les holds et les temps de repos.
- [x] **Mini-Graphique Sparkline dans le Log (Lesté vs PDC)** : Micro-courbe SVG de progression sans décalage, avec séparation automatique entre force lestée et volume au poids de corps.
- [x] **Raccourcis Dynamiques de Poids & Reps** : Remplacement des boutons statiques par vos paliers de charge et de répétitions réels issus de l'historique de l'exercice.

---

## 📐 1. Mesure de Progression & Leviers Mécaniques

### 1.1 Échelle de Levier & Détection de "Level Up" (Leverage Progression Ladder)
* **Problème résolu** : Passer d'un *Tuck Front Lever (10s)* à un *Advanced Tuck (4s)* ressemble à une régression sur un graphe classique (-60% de temps), alors qu'il s'agit d'un **saut de niveau majeur** grâce à l'allongement du bras de levier.
* **Fonctionnalités** :
  * Hiérarchisation des variantes pour chaque figure statique :
    * `Tuck` (Niveau 1) ➔ `Adv. Tuck` (Niveau 2) ➔ `One Leg` (Niveau 3) ➔ `Straddle` (Niveau 4) ➔ `Half Lay` (Niveau 5) ➔ `Full` (Niveau 6).
  * Reconnaissance du changement de variante : si vous augmentez la difficulté du levier, l'application fête un **« Level Up »** au lieu d'une baisse de score.
  * Normalisation de l'effort : indice de difficulté pondéré pour visualiser une progression continue à travers les différentes variantes.

### 1.2 Calculateur de Force Relative (% du Poids de Corps)
* **Problème résolu** : Sur des Dips ou Tractions lestées, soulever +30 kg quand on pèse 70 kg (+43% du PDC) représente un niveau de force bien supérieur à la même charge chez un athlète de 90 kg (+33% du PDC). De plus, perdre ou prendre 2 kg modifie l'intensité même au poids du corps strict.
* **Fonctionnalités** :
  * Calcul automatique du ratio de charge totale : `(PDC + Lest) / PDC`.
  * Affichage de la surcharge en `% du PDC` sur les mouvements lestés.
  * Historique indépendant des fluctuations du poids de corps pour mesurer la vraie progression nerveuse.

---

## ⏱️ 2. Chronométrage Isométrique & Entraînement en Direct

### 2.1 Mode "Hold Timer / Tap-to-Hold" pour les Statiques
* **Problème résolu** : Pour le *Front Lever*, la *Planche*, le *L-Sit* ou le *Handstand*, on compte des secondes et non des répétitions. Devoir regarder une montre, compter dans sa tête puis taper le chiffre à la main est imprécis et pénible.
* **Fonctionnalités** :
  * Un bouton **"Hold Timer"** dédié dans le formulaire pour les exercices à maintien (`repType === 'time'`).
  * Deux modes d'utilisation :
    1. **Départ avec compte à rebours 3-2-1** : bip sonore au lancement, chronométrage précis jusqu'au relâchement (clic d'arrêt).
    2. **Tap-and-Hold** : maintien du doigt sur l'écran pendant la posture, enregistre la durée exacte dès qu'on relâche.
  * Bip / vibration discrète à des paliers cibles (ex: bip court à 3s, 5s, 10s pour savoir quand arrêter sans regarder l'écran).
  * Enregistrement direct des secondes mesurées dans le champ `reps/temps`.

### 2.2 Volume Isométrique Cumulé (Cumulative TUT - Time Under Tension)
* **Problème résolu** : En musculation, le volume s'exprime en tonnage (`kg × reps`). En callisthénie statique, la métrique maîtresse pour déclencher l'adaptation tendineuse et nerveuse est le **temps sous tension total accumulé** lors de la séance (ex: 4 séries de 6s = 24s de TUT).
* **Fonctionnalités** :
  * Somme du TUT total de la séance par figure (ex: *Front Lever : 26s accumulées*).
  * Indicateur d'objectif de volume optimal par séance (ex: la recherche recommande entre 25s et 45s de volume total pour progresser sur un levier).

### 2.3 Suivi d'Assistance Élastique Dégressive (Banded Progression)
* **Problème résolu** : L'apprentissage des mouvements comme le *Muscle-up*, le *Front lever* ou la *Traction à un bras (OAP)* passe par des bandes élastiques dont la tension diminue au fil des mois.
* **Fonctionnalités** :
  * Sélecteur de bande : *Élastique Violet (30kg) ➔ Vert (20kg) ➔ Noir (15kg) ➔ Rouge (5kg) ➔ Sans élastique ➔ Lesté*.
  * Courbe d'historique inversée : valorise la réduction de l'assistance élastique jusqu'à l'exécution au poids du corps strict.

---

## 🌳 3. Arbre des Skills & Gamification Street Workout

### 3.1 Matrice de Maîtrise des Skills (Skill Tree)
* **Concept** : Un tableau de bord visuel inspiré des arbres de compétences RPG pour suivre sa maîtrise des grandes figures de callisthénie réparties par filière :
  * **Push** : *Planche*, *Handstand (Équilibre)*, *Handstand Pushup (HSPU)*, *Dips aux anneaux*, *90° Pushup*.
  * **Pull** : *Front Lever*, *Muscle Up (Barre / Anneaux)*, *Traction à un bras (OAP)*, *Back Lever*.
  * **Core / Statiques** : *L-Sit*, *V-Sit*, *Dragon Flag*, *Human Flag*, *Manna*.
* **Critères de validation progressifs** :
  * Niveau 1 (Apprentissage) : *Adv. Tuck 8s* ou *3 reps négatives lentes*.
  * Niveau 2 (Intermédiaire) : *Straddle 5s* ou *1 rep stricte*.
  * Niveau 3 (Maîtrise) : *Full Hold 5s* ou *5 reps strictes*.
* **Jauge d'XP globale** : Un pourcentage global de complétion de l'arbre athlétique.

### 3.2 Suivi de Qualité d'Exécution (Clean Form vs Kipping)
* **Problème résolu** : En callisthénie, 1 répétition propre (bras verrouillés, rétroversion du bassin PPT, scapulas protractées) est infiniment plus valorisante que 3 répétitions avec balancement (kipping) ou coudes pliés.
* **Fonctionnalités** :
  * Tag rapide de qualité lors du log :
    * 🟢 *Strict / Clean Form (Bras tendus, protraction)*
    * 🟡 *Forme limite (Léger fléchissement)*
    * 🔴 *Kipping / Assisté (Pour le volume)*
  * Permet de ne pas comparer un Front Lever parfait à un hold avec bassin creusé.

---

## ⚡ 4. Entraînements Spécifiques Callisthénie

### 4.1 Séries Dégressives Mécaniques (Mechanical Drop Sets)
* **Problème résolu** : Face à des mouvements très intenses (ex: Muscle-up ou HSPU), l'échec arrive en 1 à 3 répétitions. Pour continuer à accumuler du travail dans la même série, les pratiquants régressent immédiatement vers un levier plus facile (ex: *2 Muscle-up stricts ➔ 4 Tractions à la poitrine ➔ 4 Tractions classiques*).
* **Fonctionnalités** :
  * Saisie rapide d'un enchaînement dégressif dans la même série sans devoir créer un combo complexe.
  * Historique dédié pour suivre l'évolution des séries combinées.

### 4.2 Suivi Spécifique des Négatives & Temps d'Excentrique
* **Problème résolu** : Le travail excentrique lourd (ex: descente contrôlée de 8 secondes sur une traction à un bras ou descente lente depuis le Handstand) est le moteur principal de gain de force max pour les débuts de skills.
* **Fonctionnalités** :
  * Option de saisie du **tempo excentrique** (ex: *3 reps × 6s de descente*).
  * Calcul du volume excentrique total pour ne pas surcharger les tendons des coudes et des épaules.

---

## 📊 Matrice d'Implémentation Recommandée (Vue Callisthénie)

| Fonctionnalité | Impact Spécifique Callisthénie | Complexité | Priorité Suggérée |
|---|:---:|:---:|:---:|
| **Hold Timer (Chrono isométrique au tap)** | Vital pour tous les statiques | Faible | 🟢 Immédiate (Quick Win) |
| **Arbre de Levier & Level Up (Tuck ➔ Full)** | Résout le paradoxe du score | Moyenne | 🟢 Immédiate (Forte valeur) |
| **Volume Isométrique Cumulé (TUT/séance)** | Métrique reine de la discipline | Faible | 🟡 Court terme |
| **Calculateur de Charge Relative (% PDC)** | Essentiel pour le street lifting | Faible | 🟡 Court terme |
| **Gestion d'Assistance Élastique dégressive** | Répond aux réelles transitions | Moyenne | 🟡 Court terme |
| **Matrice de Maîtrise des Skills (Tree)** | Motivation & Vision long terme | Moyenne | 🟡 Court terme |
| **Séries Dégressives Mécaniques** | Idéal pour le volume sur skills | Moyenne | 🔵 Moyen terme |
| **Tempo & Suivi des Négatives/Excentriques** | Préservation tendineuse & force | Moyenne | 🔵 Moyen terme |
