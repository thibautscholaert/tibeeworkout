# 🤸 Propositions de Nouvelles Fonctionnalités — Vue Callisthénie & Street Workout

Ce document adapte la feuille de route de **TibeeWorkout** aux spécificités de la **Callisthénie et du Street Workout**.

Contrairement à la musculation classique où la surcharge se résume à `Charge × Répétitions`, la progression au poids du corps repose sur :

- Les **variations de levier mécanique** (_Tuck ➔ Adv. Tuck ➔ Straddle ➔ Full_).
- Le **temps sous tension isométrique** (_Holds en secondes_) plutôt que des répétitions.
- L'**assistance élastique dégressive** (_diminution de l'aide vers le strict_).
- La **force relative** (_charge rapportée au poids de corps qui fluctue_).
- Le **travail excentrique / tempo** (_négatives lentes pour débloquer les skills_).

---

## ⚡ Récemment Implémenté

- [x] **Mode "Hold Timer / Tap-to-Hold" pour les Statiques (2.1)** : Chrono interactif dédié aux exercices à maintien (`repType === 'time'`) avec départ 3-2-1 sonore/vibreur, mode tap-and-hold tactile, alertes aux paliers cibles et injection automatique de la durée dans le champ de temps.
- [x] **Volume Isométrique Cumulé / Cumulative TUT (2.2)** : Suivi du temps sous tension cumulé par figure et par filière (Push vs Pull Statique), jauge compacte intégrée, projection en direct de la série en cours et calibrage réaliste adapté à la force pure (10-15s min efficace, 15-35s zone optimale).
- [x] **Échelle de Levier & Détection de "Level Up" (1.1)** : Hiérarchisation des 6 paliers biomécaniques (`Tuck` ➔ `Adv. Tuck` ➔ `One Leg` ➔ `Straddle` ➔ `Half Lay` ➔ `Full`), reconnaissance des records absolus de palier (célébration Level Up haptique + toast), normalisation continue de l'effort (Score de levier), carte dédiée aux statistiques et progression spécifique 90° HSPU (Straddle vs Full).
- [x] **Bouton d'Action Sticky / Fixed Bottom** : Bouton d'enregistrement ancré juste au-dessus de la navigation inférieure pour une validation instantanée sous le pouce sans devoir scroller.
- [x] **Mini-Graphique Sparkline Dépliable (Expandable)** : Carte de progression repliable avec bandeau synthétique par défaut pour préserver la lisibilité et l'espace vertical sur smartphone.
- [x] **Sticky Rest Time avec Donut interactif** : Jauge circulaire animée tri-phase (En cours, Optimal, Dépassé) qui glisse à droite au scroll pour garder en visu le temps de récupération entre les séries lourdes de skills.
- [x] **Vibreur Haptique (Haptic Feedback)** : Vibrations distinctes sur fins de repos (minimum / dépassement), validation de série et déblocage de Level Up.
- [x] **Keep-Awake (Screen Wake Lock API)** : Empêche le smartphone de se verrouiller pendant les holds et les temps de repos.
- [x] **Raccourcis Dynamiques de Poids & Reps** : Remplacement des boutons statiques par vos paliers de charge et de répétitions réels issus de l'historique de l'exercice.

---

## 📐 1. Mesure de Progression & Leviers Mécaniques

### 1.2 Calculateur de Force Relative (% du Poids de Corps)

- **Problème résolu** : Sur des Dips ou Tractions lestées, soulever +30 kg quand on pèse 70 kg (+43% du PDC) représente un niveau de force bien supérieur à la même charge chez un athlète de 90 kg (+33% du PDC). De plus, perdre ou prendre 2 kg modifie l'intensité même au poids du corps strict.
- **Fonctionnalités** :
  - Calcul automatique du ratio de charge totale : `(PDC + Lest) / PDC`.
  - Affichage de la surcharge en `% du PDC` sur les mouvements lestés.
  - Historique indépendant des fluctuations du poids de corps pour mesurer la vraie progression nerveuse.

---

## ⏱️ 2. Chronométrage Isométrique & Entraînement en Direct

### 2.3 Suivi d'Assistance Élastique Dégressive (Banded Progression)

- **Problème résolu** : L'apprentissage des mouvements comme le _Muscle-up_, le _Front lever_ ou la _Traction à un bras (OAP)_ passe par des bandes élastiques dont la tension diminue au fil des mois.
- **Fonctionnalités** :
  - Sélecteur de bande : _Élastique Violet (30kg) ➔ Vert (20kg) ➔ Noir (15kg) ➔ Rouge (5kg) ➔ Sans élastique ➔ Lesté_.
  - Courbe d'historique inversée : valorise la réduction de l'assistance élastique jusqu'à l'exécution au poids du corps strict.

---

## 🌳 3. Arbre des Skills & Gamification Street Workout

### 3.1 Matrice de Maîtrise des Skills (Skill Tree)

- **Concept** : Un tableau de bord visuel inspiré des arbres de compétences RPG pour suivre sa maîtrise des grandes figures de callisthénie réparties par filière :
  - **Push** : _Planche_, _Handstand (Équilibre)_, _Handstand Pushup (HSPU)_, _Dips aux anneaux_, _90° Pushup_.
  - **Pull** : _Front Lever_, _Muscle Up (Barre / Anneaux)_, _Traction à un bras (OAP)_, _Back Lever_.
  - **Core / Statiques** : _L-Sit_, _V-Sit_, _Dragon Flag_, _Human Flag_, _Manna_.
- **Critères de validation progressifs** :
  - Niveau 1 (Apprentissage) : _Adv. Tuck 8s_ ou _3 reps négatives lentes_.
  - Niveau 2 (Intermédiaire) : _Straddle 5s_ ou _1 rep stricte_.
  - Niveau 3 (Maîtrise) : _Full Hold 5s_ ou _5 reps strictes_.
- **Jauge d'XP globale** : Un pourcentage global de complétion de l'arbre athlétique.

### 3.2 Suivi de Qualité d'Exécution (Clean Form vs Kipping)

- **Problème résolu** : En callisthénie, 1 répétition propre (bras verrouillés, rétroversion du bassin PPT, scapulas protractées) est infiniment plus valorisante que 3 répétitions avec balancement (kipping) ou coudes pliés.
- **Fonctionnalités** :
  - Tag rapide de qualité lors du log :
    - 🟢 _Strict / Clean Form (Bras tendus, protraction)_
    - 🟡 _Forme limite (Léger fléchissement)_
    - 🔴 _Kipping / Assisté (Pour le volume)_
  - Permet de ne pas comparer un Front Lever parfait à un hold avec bassin creusé.

---

## ⚡ 4. Entraînements Spécifiques Callisthénie

### 4.1 Séries Dégressives Mécaniques (Mechanical Drop Sets)

- **Problème résolu** : Face à des mouvements très intenses (ex: Muscle-up ou HSPU), l'échec arrive en 1 à 3 répétitions. Pour continuer à accumuler du travail dans la même série, les pratiquants régressent immédiatement vers un levier plus facile (ex: _2 Muscle-up stricts ➔ 4 Tractions à la poitrine ➔ 4 Tractions classiques_).
- **Fonctionnalités** :
  - Saisie rapide d'un enchaînement dégressif dans la même série sans devoir créer un combo complexe.
  - Historique dédié pour suivre l'évolution des séries combinées.

### 4.2 Suivi Spécifique des Négatives & Temps d'Excentrique

- **Problème résolu** : Le travail excentrique lourd (ex: descente contrôlée de 8 secondes sur une traction à un bras ou descente lente depuis le Handstand) est le moteur principal de gain de force max pour les débuts de skills.
- **Fonctionnalités** :
  - Option de saisie du **tempo excentrique** (ex: _3 reps × 6s de descente_).
  - Calcul du volume excentrique total pour ne pas surcharger les tendons des coudes et des épaules.

---

## 📊 Matrice des Prochaines Fonctionnalités à Implémenter

| Fonctionnalité                                |  Impact Spécifique Callisthénie  | Complexité | Priorité Suggérée |
| --------------------------------------------- | :------------------------------: | :--------: | :---------------: |
| **Calculateur de Charge Relative (% PDC)**    | Essentiel pour le street lifting |   Faible   |  🟢 Court terme   |
| **Gestion d'Assistance Élastique dégressive** |  Répond aux réelles transitions  |  Moyenne   |  🟡 Court terme   |
| **Matrice de Maîtrise des Skills (Tree)**     |  Motivation & Vision long terme  |  Moyenne   |  🟡 Court terme   |
| **Suivi Qualité d'Exécution (Clean/Kipping)** |   Standardisation de la forme    |   Faible   |  🟡 Court terme   |
| **Séries Dégressives Mécaniques**             | Idéal pour le volume sur skills  |  Moyenne   |  🔵 Moyen terme   |
| **Tempo & Suivi des Négatives/Excentriques**  | Préservation tendineuse & force  |  Moyenne   |  🔵 Moyen terme   |
