import type { WorkoutEquipment, WorkoutVariant } from './schemas';
import type { WorkoutSet } from './types';

export type SkillCategory = 'push' | 'pull' | 'statics' | 'weighted';
export type SkillDifficulty = 1 | 2 | 3 | 4 | 5;
export type SkillHorizon = 'court' | 'moyen' | 'long' | 'fondation';

export interface MilestoneDefinition {
  id: string;
  title: string;
  subtitle?: string;
  category: SkillCategory;
  difficulty: SkillDifficulty;
  horizon?: SkillHorizon;
  exerciseNames: string[];
  equipments?: WorkoutEquipment[];
  requiredVariants?: WorkoutVariant[];
  excludedVariants?: WorkoutVariant[];
  requiredExoVariant?: string;
  excludedExoVariants?: string[];
  noExoVariant?: boolean;
  minWeight?: number;
  minReps?: number;
  iconSymbol: string;
  description: string;
}

export interface EvaluatedMilestone {
  definition: MilestoneDefinition;
  status: 'unlocked' | 'locked';
  unlockedAt?: Date;
  unlockedSet?: WorkoutSet;
  currentBest?: {
    weight: number;
    reps: number;
    set: WorkoutSet;
  };
  progressPercent: number;
}

export const DIFFICULTY_META: Record<SkillDifficulty, { label: string; color: string; bgColor: string; borderColor: string; points: number }> = {
  1: {
    label: 'Novice',
    color: 'text-emerald-500 dark:text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/20',
    points: 100,
  },
  2: {
    label: 'Intermédiaire',
    color: 'text-sky-500 dark:text-sky-400',
    bgColor: 'bg-sky-500/10',
    borderColor: 'border-sky-500/20',
    points: 250,
  },
  3: {
    label: 'Avancé',
    color: 'text-purple-500 dark:text-purple-400',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/20',
    points: 500,
  },
  4: {
    label: 'Expert',
    color: 'text-amber-500 dark:text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/20',
    points: 1000,
  },
  5: {
    label: 'Élite',
    color: 'text-rose-500 dark:text-rose-400',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/20',
    points: 2500,
  },
};

export const HORIZON_META: Record<SkillHorizon, { label: string; badgeColor: string; description: string }> = {
  court: {
    label: 'Court terme',
    badgeColor: 'bg-amber-500/10 text-amber-600 border-amber-500/30 dark:text-amber-400',
    description: 'Objectifs immédiats',
  },
  moyen: {
    label: 'Moyen terme',
    badgeColor: 'bg-purple-500/10 text-purple-600 border-purple-500/30 dark:text-purple-400',
    description: 'Objectifs intermédiaires',
  },
  long: {
    label: 'Long terme',
    badgeColor: 'bg-rose-500/10 text-rose-600 border-rose-500/30 dark:text-rose-400',
    description: 'Objectifs maîtres',
  },
  fondation: {
    label: 'Fondation',
    badgeColor: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-400',
    description: 'Acquis de base',
  },
};

export const CATEGORY_META: Record<SkillCategory, { label: string; icon: string }> = {
  push: { label: 'Push & Planche', icon: '🦅' },
  pull: { label: 'Pull & Muscle-Up', icon: '🦍' },
  statics: { label: 'Statiques & Levers', icon: '⚖️' },
  weighted: { label: 'Force Lestée', icon: '⚡' },
};

export const CALISTHENICS_MILESTONES: MilestoneDefinition[] = [
  // ================= PUSH & PLANCHE (PRINCIPAL / HANDSTAND / HSPU / PLANCHE) =================
  {
    id: 'push_planche_lean',
    title: 'Planche Lean hold 20s',
    category: 'push',
    difficulty: 1,
    horizon: 'fondation',
    exerciseNames: ['Planche lean hold'],
    minReps: 20,
    iconSymbol: '🤸',
    description: 'Conditionnement des épaules et poignets en protraction scapulaire.',
  },
  {
    id: 'push_hs_10',
    title: 'Handstand hold 10s',
    category: 'push',
    difficulty: 2,
    horizon: 'fondation',
    exerciseNames: ['Handstand hold', 'Handstand'],
    minReps: 10,
    iconSymbol: '🤸',
    description: 'Équilibre sur les mains sans assistance.',
  },
  {
    id: 'push_hs_30',
    title: 'Handstand hold 30s',
    category: 'push',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Handstand hold', 'Handstand'],
    minReps: 30,
    iconSymbol: '🤸',
    description: 'Maîtrise solide de l’équilibre et de l’alignement scapulaire.',
  },
  {
    id: 'push_hs_60',
    title: 'Handstand hold 60s',
    category: 'push',
    difficulty: 4,
    horizon: 'court',
    exerciseNames: ['Handstand hold', 'Handstand'],
    minReps: 60,
    iconSymbol: '🤸',
    description: 'Endurance de haut niveau en équilibre sur les mains.',
  },
  {
    id: 'push_hspu_1',
    title: '1ère Handstand Push-Up',
    category: 'push',
    difficulty: 3,
    horizon: 'fondation',
    exerciseNames: ['Handstand push up'],
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Flexion et repoussée complète en équilibre libre.',
  },
  {
    id: 'push_hspu_5',
    title: '5 Handstand Push-Ups',
    category: 'push',
    difficulty: 4,
    horizon: 'court',
    exerciseNames: ['Handstand push up'],
    minReps: 5,
    iconSymbol: '⚡',
    description: 'Série de 5 HSPU strictes consécutives.',
  },
  {
    id: 'push_hspu_90_single',
    title: '1ère 90° Bent Arm HSPU',
    category: 'push',
    difficulty: 4,
    horizon: 'court',
    exerciseNames: ['Handstand push up'],
    requiredExoVariant: '90°',
    minReps: 1,
    iconSymbol: '🔥',
    description: 'Descente à l’horizontale (90°) puis pressée verticale vers le handstand.',
  },
  {
    id: 'push_hspu_90_multi',
    title: '90° Bent Arm HSPU Multi-reps',
    category: 'push',
    difficulty: 5,
    horizon: 'moyen',
    exerciseNames: ['Handstand push up'],
    requiredExoVariant: '90°',
    minReps: 2,
    iconSymbol: '🔥',
    description: 'Enchaîner au moins 2 répétitions strictes de 90° HSPU sans toucher le sol.',
  },
  {
    id: 'push_tuck_planche',
    title: 'Tuck Planche hold 10s',
    category: 'push',
    difficulty: 2,
    horizon: 'fondation',
    exerciseNames: ['Planche'],
    requiredVariants: ['tuck'],
    excludedExoVariants: ['bent arm'],
    minReps: 10,
    iconSymbol: '🦅',
    description: 'Premier palier de planche pieds décollés du sol.',
  },
  {
    id: 'push_adv_tuck_planche_5',
    title: 'Advanced Tuck Planche 5s',
    category: 'push',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Planche'],
    requiredVariants: ['adv tuck'],
    excludedExoVariants: ['bent arm'],
    minReps: 5,
    iconSymbol: '🦅',
    description: 'Bassin ouvert à 90°, bras tendus verrouillés.',
  },
  {
    id: 'push_adv_tuck_planche_10',
    title: 'Advanced Tuck Planche 10s',
    category: 'push',
    difficulty: 4,
    horizon: 'court',
    exerciseNames: ['Planche'],
    requiredVariants: ['adv tuck'],
    excludedExoVariants: ['bent arm'],
    minReps: 10,
    iconSymbol: '🦅',
    description: 'Maîtrise solide de l’Advanced Tuck pour préparer la transition Straddle.',
  },
  {
    id: 'push_straddle_planche_3',
    title: 'Straddle Planche hold 3s',
    category: 'push',
    difficulty: 4,
    horizon: 'moyen',
    exerciseNames: ['Planche'],
    requiredVariants: ['straddle'],
    excludedExoVariants: ['bent arm'],
    minReps: 3,
    iconSymbol: '👑',
    description: 'Jambes écartées, corps rigide à l’horizontale tenu 3 secondes.',
  },
  {
    id: 'push_straddle_planche_5',
    title: 'Straddle Planche hold 5s',
    category: 'push',
    difficulty: 5,
    horizon: 'moyen',
    exerciseNames: ['Planche'],
    requiredVariants: ['straddle'],
    excludedExoVariants: ['bent arm'],
    minReps: 5,
    iconSymbol: '👑',
    description: 'Maintien consolidé de 5 secondes en Straddle Planche.',
  },
  {
    id: 'push_full_planche_3',
    title: 'Full Planche hold 3s',
    category: 'push',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Planche'],
    noExoVariant: true,
    excludedVariants: ['tuck', 'adv tuck', 'straddle', 'band assisted'],
    excludedExoVariants: ['bent arm'],
    minReps: 3,
    iconSymbol: '👑',
    description: 'Le graal de la poussée en callisthénie, jambes jointes.',
  },
  {
    id: 'push_planche_pu',
    title: 'Full Planche Push-Up',
    category: 'push',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['planche push up'],
    minReps: 1,
    iconSymbol: '👑',
    description: 'Pompe complète depuis la Full Planche bras tendus.',
  },
  {
    id: 'push_oahs',
    title: 'One Arm Handstand (OAHS) 3s',
    category: 'push',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Handstand'],
    requiredExoVariant: 'one arm',
    minReps: 3,
    iconSymbol: '👑',
    description: 'Équilibre sur un seul bras en équilibre libre.',
  },

  // ================= FRONT LEVER & STATIQUES (PRINCIPAL / LEVERS) =================
  {
    id: 'stat_lsit_15',
    title: 'L-sit hold 15s',
    category: 'statics',
    difficulty: 1,
    horizon: 'fondation',
    exerciseNames: ['L-sit hold'],
    minReps: 15,
    iconSymbol: '📐',
    description: 'Jambes tendues à 90°, fessiers et abdos verrouillés.',
  },
  {
    id: 'stat_lsit_30',
    title: 'L-sit hold 30s',
    category: 'statics',
    difficulty: 2,
    horizon: 'court',
    exerciseNames: ['L-sit hold'],
    minReps: 30,
    iconSymbol: '📐',
    description: 'Excellente compression abdominale et dépression scapulaire.',
  },
  {
    id: 'stat_fl_tuck',
    title: 'Tuck Front Lever 10s',
    category: 'statics',
    difficulty: 2,
    horizon: 'fondation',
    exerciseNames: ['Front lever'],
    requiredVariants: ['tuck'],
    minReps: 10,
    iconSymbol: '⚖️',
    description: 'Genoux à la poitrine, dos parallèle au sol.',
  },
  {
    id: 'stat_fl_adv_tuck_5',
    title: 'Adv Tuck Front Lever 5s',
    category: 'statics',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Front lever'],
    requiredVariants: ['adv tuck'],
    minReps: 5,
    iconSymbol: '⚖️',
    description: 'Genoux ouverts à 90° par rapport au torse.',
  },
  {
    id: 'stat_fl_adv_tuck_10',
    title: 'Adv Tuck Front Lever 10s',
    category: 'statics',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Front lever'],
    requiredVariants: ['adv tuck'],
    minReps: 10,
    iconSymbol: '⚖️',
    description: 'Consolidation de l’Advanced Tuck avant la transition Straddle.',
  },
  {
    id: 'stat_fl_straddle_3',
    title: 'Straddle Front Lever 3s',
    category: 'statics',
    difficulty: 4,
    horizon: 'court',
    exerciseNames: ['Front lever'],
    requiredVariants: ['straddle'],
    minReps: 3,
    iconSymbol: '⚖️',
    description: 'Jambes écartées en ouverture, corps parallèle au sol.',
  },
  {
    id: 'stat_fl_straddle_5',
    title: 'Straddle Front Lever 5s',
    category: 'statics',
    difficulty: 4,
    horizon: 'moyen',
    exerciseNames: ['Front lever'],
    requiredVariants: ['straddle'],
    minReps: 5,
    iconSymbol: '⚖️',
    description: 'Maintien de 5 secondes en Straddle Front Lever.',
  },
  {
    id: 'stat_fl_full_3',
    title: 'Full Front Lever hold 3s',
    category: 'statics',
    difficulty: 5,
    horizon: 'moyen',
    exerciseNames: ['Front lever'],
    noExoVariant: true,
    excludedVariants: ['tuck', 'adv tuck', 'straddle', 'band assisted'],
    minReps: 3,
    iconSymbol: '👑',
    description: 'Alignement horizontal complet jambes serrées pendant 3s.',
  },
  {
    id: 'stat_fl_full_5',
    title: 'Full Front Lever hold 5s',
    category: 'statics',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Front lever'],
    noExoVariant: true,
    excludedVariants: ['tuck', 'adv tuck', 'straddle', 'band assisted'],
    minReps: 5,
    iconSymbol: '👑',
    description: 'Corps rectiligne parfaitement horizontal maintenu 5 secondes.',
  },
  {
    id: 'stat_back_lever',
    title: 'Back Lever hold 5s',
    category: 'statics',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Back lever'],
    noExoVariant: true,
    excludedVariants: ['tuck', 'adv tuck', 'straddle', 'band assisted'],
    minReps: 5,
    iconSymbol: '🔄',
    description: 'Corps aligné à l’horizontale en supination ou pronation.',
  },
  {
    id: 'stat_back_lever_rings',
    title: 'Back Lever anneaux 5s',
    category: 'statics',
    difficulty: 4,
    horizon: 'court',
    exerciseNames: ['Back lever'],
    equipments: ['rings'],
    noExoVariant: true,
    excludedVariants: ['tuck', 'adv tuck', 'straddle', 'band assisted'],
    minReps: 5,
    iconSymbol: '⭕',
    description: 'Back lever complet tenu 5s aux anneaux avec stabilisation.',
  },
  {
    id: 'stat_back_lever_rings_supi',
    title: 'Back Lever anneaux supi 5s',
    category: 'statics',
    difficulty: 5,
    horizon: 'court',
    exerciseNames: ['Back lever'],
    equipments: ['rings'],
    requiredVariants: ['supi'],
    noExoVariant: true,
    excludedVariants: ['tuck', 'adv tuck', 'straddle', 'band assisted'],
    minReps: 5,
    iconSymbol: '👑',
    description: 'Maintien strict aux anneaux en supination complète (prise gymnique exigeante).',
  },
  {
    id: 'stat_vsit',
    title: 'V-sit hold 5s',
    category: 'statics',
    difficulty: 4,
    horizon: 'moyen',
    exerciseNames: ['V-sit hold'],
    minReps: 5,
    iconSymbol: '📐',
    description: 'Jambes montées au-delà de 45° par rapport à l’horizontale.',
  },
  {
    id: 'stat_human_flag_progression',
    title: 'Human Flag (progression / downward)',
    category: 'statics',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Human flag'],
    requiredExoVariant: 'downward',
    minReps: 3,
    iconSymbol: '🚩',
    description: 'Progression de drapeau en diagonale ou angle bas.',
  },
  {
    id: 'stat_human_flag_3',
    title: 'Human Flag hold 3s',
    category: 'statics',
    difficulty: 4,
    horizon: 'long',
    exerciseNames: ['Human flag'],
    noExoVariant: true,
    excludedExoVariants: ['downward', 'low', 'diagonal', 'tuck', 'straddle'],
    minReps: 3,
    iconSymbol: '🚩',
    description: 'Maintien du drapeau humain à l’horizontale stricte.',
  },
  {
    id: 'stat_human_flag_5',
    title: 'Human Flag hold 5s',
    category: 'statics',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Human flag'],
    noExoVariant: true,
    excludedExoVariants: ['downward', 'low', 'diagonal', 'tuck', 'straddle'],
    minReps: 5,
    iconSymbol: '👑',
    description: 'Drapeau humain parfait maintenu 5 secondes à l’horizontale.',
  },

  // ================= FORCE AUX ANNEAUX & TIRAGE (OAP / RINGS) =================
  {
    id: 'rings_support_30',
    title: 'Ring support hold 30s',
    category: 'pull',
    difficulty: 2,
    horizon: 'court',
    exerciseNames: ['Ring support hold'],
    minReps: 30,
    iconSymbol: '⭕',
    description: 'Maintien stable aux anneaux en position haute (tournés vers l’extérieur).',
  },
  {
    id: 'rings_dips_10',
    title: '10 Ring Dips stricts',
    category: 'push',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Ring dips', 'Dips'],
    equipments: ['rings'],
    minReps: 10,
    iconSymbol: '⭕',
    description: 'Dips stricts et stables aux anneaux.',
  },
  {
    id: 'rings_dips_weighted_20',
    title: 'Ring Dips lestés +20kg',
    category: 'push',
    difficulty: 4,
    horizon: 'court',
    exerciseNames: ['Ring dips', 'Dips'],
    equipments: ['rings'],
    minWeight: 20,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Répulsion lourde aux anneaux instables.',
  },
  {
    id: 'pull_muscleup_rings',
    title: '1er Ring Muscle-Up',
    category: 'pull',
    difficulty: 3,
    horizon: 'moyen',
    exerciseNames: ['Ring muscle up', 'Muscle up'],
    equipments: ['rings'],
    minReps: 1,
    iconSymbol: '⭕',
    description: 'Muscle up strict aux anneaux avec false grip.',
  },
  {
    id: 'rings_muscleup_5',
    title: '5 Ring Muscle-Ups',
    category: 'pull',
    difficulty: 4,
    horizon: 'moyen',
    exerciseNames: ['Ring muscle up', 'Muscle up'],
    equipments: ['rings'],
    minReps: 5,
    iconSymbol: '⭕',
    description: 'Enchaînement de 5 muscle-ups stricts aux anneaux.',
  },
  {
    id: 'pull_first_pullup',
    title: '1ère Traction stricte',
    category: 'pull',
    difficulty: 1,
    horizon: 'fondation',
    exerciseNames: ['Pull up'],
    excludedExoVariants: ['australian'],
    minReps: 1,
    minWeight: 0,
    iconSymbol: '🦍',
    description: 'Amplitude complète menton au-dessus de la barre.',
  },
  {
    id: 'pull_10_pullups',
    title: '10 Tractions strictes',
    category: 'pull',
    difficulty: 2,
    horizon: 'fondation',
    exerciseNames: ['Pull up'],
    excludedExoVariants: ['australian'],
    minReps: 10,
    minWeight: 0,
    iconSymbol: '🦍',
    description: 'Endurance de force fondamentale en tirage.',
  },
  {
    id: 'pull_20_pullups',
    title: '20 Tractions strictes',
    category: 'pull',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Pull up'],
    excludedExoVariants: ['australian'],
    minReps: 20,
    minWeight: 0,
    iconSymbol: '🦍',
    description: 'Excellente capacité de volume au poids de corps.',
  },
  {
    id: 'pull_muscleup_bar',
    title: '1er Muscle-Up barre',
    category: 'pull',
    difficulty: 2,
    horizon: 'court',
    exerciseNames: ['Muscle up'],
    equipments: ['bar'],
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Transition explosive au-dessus de la barre.',
  },
  {
    id: 'pull_muscleup_5',
    title: '5 Muscle-Ups barre',
    category: 'pull',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Muscle up'],
    equipments: ['bar'],
    minReps: 5,
    iconSymbol: '⚡',
    description: 'Série de 5 Muscle-ups propres enchaînés.',
  },
  {
    id: 'pull_oap_eccentric',
    title: 'Excentrique OAP contrôlée',
    category: 'pull',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Eccentric OAP'],
    minReps: 1,
    iconSymbol: '💪',
    description: 'Descente lente et contrôlée sur un seul bras.',
  },
  {
    id: 'pull_oap_assisted',
    title: 'Traction à un bras assistée',
    category: 'pull',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Assisted OAP', 'Pull up', 'Chin up'],
    requiredVariants: ['band assisted'],
    requiredExoVariant: 'one arm',
    minReps: 1,
    iconSymbol: '💪',
    description: 'Traction unilatérale avec assistance élastique.',
  },
  {
    id: 'pull_oap_first',
    title: '1ère One Arm Pull-Up (OAP)',
    category: 'pull',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Pull up', 'Chin up'],
    requiredExoVariant: 'one arm',
    minReps: 1,
    iconSymbol: '👑',
    description: 'Traction complète à un seul bras sans assistance.',
  },
  {
    id: 'pull_oap_2',
    title: 'One Arm Pull-Up 2+ reps',
    category: 'pull',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Pull up', 'Chin up'],
    requiredExoVariant: 'one arm',
    minReps: 2,
    iconSymbol: '👑',
    description: 'Série de plusieurs tractions strictes à un bras consécutives.',
  },

  // ================= FORCE LESTÉE =================
  {
    id: 'w_pullup_10',
    title: 'Traction lestée +10kg',
    category: 'weighted',
    difficulty: 2,
    horizon: 'fondation',
    exerciseNames: ['Pull up', 'Chin up'],
    excludedExoVariants: ['australian'],
    minWeight: 10,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Traction stricte avec 10kg de lest.',
  },
  {
    id: 'w_dips_20',
    title: 'Dips lestés +20kg',
    category: 'weighted',
    difficulty: 2,
    horizon: 'fondation',
    exerciseNames: ['Dips', 'Ring dips'],
    minWeight: 20,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Dips stricts avec 20kg de lest.',
  },
  {
    id: 'w_pullup_20',
    title: 'Traction lestée +20kg',
    category: 'weighted',
    difficulty: 2,
    horizon: 'fondation',
    exerciseNames: ['Pull up', 'Chin up'],
    excludedExoVariants: ['australian'],
    minWeight: 20,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Traction stricte avec 20kg de lest.',
  },
  {
    id: 'w_pullup_30',
    title: 'Traction lestée +30kg',
    category: 'weighted',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Pull up', 'Chin up'],
    excludedExoVariants: ['australian'],
    minWeight: 30,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Palier confirmé de tirage lourd.',
  },
  {
    id: 'w_dips_35',
    title: 'Dips lestés +35kg',
    category: 'weighted',
    difficulty: 3,
    horizon: 'court',
    exerciseNames: ['Dips', 'Ring dips'],
    minWeight: 35,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Palier confirmé de répulsion lourde.',
  },
  {
    id: 'w_pullup_40',
    title: 'Traction lestée +40kg',
    category: 'weighted',
    difficulty: 4,
    horizon: 'moyen',
    exerciseNames: ['Pull up', 'Chin up'],
    excludedExoVariants: ['australian'],
    minWeight: 40,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Force avancée en tirage vertical.',
  },
  {
    id: 'w_dips_50',
    title: 'Dips lestés +50kg',
    category: 'weighted',
    difficulty: 4,
    horizon: 'moyen',
    exerciseNames: ['Dips', 'Ring dips'],
    minWeight: 50,
    minReps: 1,
    iconSymbol: '⚡',
    description: 'Dips lourds à 50kg de lest.',
  },
  {
    id: 'w_pullup_50',
    title: 'Traction lestée +50kg',
    category: 'weighted',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Pull up', 'Chin up'],
    excludedExoVariants: ['australian'],
    minWeight: 50,
    minReps: 1,
    iconSymbol: '👑',
    description: 'Force d’élite en traction relative.',
  },
  {
    id: 'w_dips_70',
    title: 'Dips lestés +70kg',
    category: 'weighted',
    difficulty: 5,
    horizon: 'long',
    exerciseNames: ['Dips', 'Ring dips'],
    minWeight: 70,
    minReps: 1,
    iconSymbol: '👑',
    description: 'Puissance phénoménale en dips lestés.',
  },
];

function isEligibleCandidate(def: MilestoneDefinition, set: WorkoutSet): boolean {
  const matchesName = def.exerciseNames.some((name) => name.toLowerCase() === set.exerciseName.toLowerCase());
  if (!matchesName) return false;

  const setVariants = set.variants || [];

  // Reject 'band assisted' unless specifically required
  const allowsBand = def.requiredVariants?.includes('band assisted');
  if (!allowsBand && setVariants.includes('band assisted')) {
    return false;
  }

  // Reject 'negative' unless specifically required
  const allowsNegative = def.requiredVariants?.includes('negative');
  if (!allowsNegative && setVariants.includes('negative')) {
    return false;
  }

  if (def.equipments && def.equipments.length > 0) {
    if (!def.equipments.includes(set.equipment)) return false;
  }

  if (def.requiredVariants && def.requiredVariants.length > 0) {
    const hasAll = def.requiredVariants.every((rv) => setVariants.includes(rv));
    if (!hasAll) return false;
  }

  if (def.excludedVariants && def.excludedVariants.length > 0) {
    const hasExcluded = def.excludedVariants.some((ev) => setVariants.includes(ev));
    if (hasExcluded) return false;
  }

  const setExo = (set.exoVariant || '').trim().toLowerCase();

  // If definition forbids any exoVariant, reject any set with an exoVariant
  if (def.noExoVariant && setExo.length > 0) {
    return false;
  }

  if (def.requiredExoVariant) {
    const reqExo = def.requiredExoVariant.toLowerCase();
    if (!setExo.includes(reqExo)) return false;
  }

  if (def.excludedExoVariants && def.excludedExoVariants.length > 0) {
    const hasExcludedExo = def.excludedExoVariants.some((ee) => setExo.includes(ee.toLowerCase()));
    if (hasExcludedExo) return false;
  }

  return true;
}

function matchesCriteria(def: MilestoneDefinition, set: WorkoutSet): boolean {
  if (!isEligibleCandidate(def, set)) return false;

  if (def.minWeight !== undefined && set.weight < def.minWeight) {
    return false;
  }

  if (def.minReps !== undefined && set.reps < def.minReps) {
    return false;
  }

  return true;
}

export function evaluateMilestones(history: WorkoutSet[]): EvaluatedMilestone[] {
  // Sort history chronologically (oldest to newest)
  const sorted = [...history].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  return CALISTHENICS_MILESTONES.map((def) => {
    let unlockedSet: WorkoutSet | undefined;
    let unlockedAt: Date | undefined;
    let currentBest: { weight: number; reps: number; set: WorkoutSet } | undefined;

    for (const set of sorted) {
      // Track candidate for current best (must be an eligible candidate)
      if (isEligibleCandidate(def, set)) {
        if (!currentBest) {
          currentBest = { weight: set.weight, reps: set.reps, set };
        } else {
          // Compare score based on whether definition prioritizes weight or reps
          const isWeightFocus = def.minWeight !== undefined;
          if (isWeightFocus) {
            if (set.weight > currentBest.weight || (set.weight === currentBest.weight && set.reps > currentBest.reps)) {
              currentBest = { weight: set.weight, reps: set.reps, set };
            }
          } else {
            if (set.reps > currentBest.reps || (set.reps === currentBest.reps && set.weight > currentBest.weight)) {
              currentBest = { weight: set.weight, reps: set.reps, set };
            }
          }
        }
      }

      // Check if unlocked
      if (!unlockedSet && matchesCriteria(def, set)) {
        unlockedSet = set;
        unlockedAt = new Date(set.timestamp);
      }
    }

    const isUnlocked = Boolean(unlockedSet);
    let progressPercent = isUnlocked ? 100 : 0;

    if (!isUnlocked && currentBest) {
      if (def.minWeight && def.minWeight > 0) {
        progressPercent = Math.min(95, Math.round((currentBest.weight / def.minWeight) * 100));
      } else if (def.minReps && def.minReps > 0) {
        progressPercent = Math.min(95, Math.round((currentBest.reps / def.minReps) * 100));
      }
    }

    return {
      definition: def,
      status: isUnlocked ? 'unlocked' : 'locked',
      unlockedAt,
      unlockedSet,
      currentBest,
      progressPercent,
    };
  });
}

export function getMilestoneStats(evaluated: EvaluatedMilestone[]) {
  const total = evaluated.length;
  const unlocked = evaluated.filter((m) => m.status === 'unlocked');
  const locked = evaluated.filter((m) => m.status === 'locked');

  const totalPoints = evaluated.reduce((sum, m) => sum + DIFFICULTY_META[m.definition.difficulty].points, 0);
  const earnedPoints = unlocked.reduce((sum, m) => sum + DIFFICULTY_META[m.definition.difficulty].points, 0);

  const percent = total > 0 ? Math.round((unlocked.length / total) * 100) : 0;

  const countByDifficulty: Record<SkillDifficulty, { total: number; unlocked: number }> = {
    1: { total: 0, unlocked: 0 },
    2: { total: 0, unlocked: 0 },
    3: { total: 0, unlocked: 0 },
    4: { total: 0, unlocked: 0 },
    5: { total: 0, unlocked: 0 },
  };

  evaluated.forEach((m) => {
    countByDifficulty[m.definition.difficulty].total++;
    if (m.status === 'unlocked') {
      countByDifficulty[m.definition.difficulty].unlocked++;
    }
  });

  const recentUnlocks = [...unlocked].sort((a, b) => (b.unlockedAt?.getTime() ?? 0) - (a.unlockedAt?.getTime() ?? 0));

  return {
    total,
    unlockedCount: unlocked.length,
    lockedCount: locked.length,
    percent,
    totalPoints,
    earnedPoints,
    countByDifficulty,
    recentUnlocks,
  };
}
