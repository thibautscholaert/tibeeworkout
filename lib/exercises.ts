export interface Exercise {
  name: string;
  tags: ExerciseTag[];
  favorite: boolean;
  isPowerlifting: boolean;
  bodyweight: boolean;
  repType: 'reps' | 'time';
  repTypeUnit?: 'second' | 'minute';
  warmupProtocol?: { exo?: string; weight: string; reps: number; weightUnit: 'kg' | '%' }[];
  description?: {
    title: string;
    content: string;
  };
  category: ExerciseCategory[];
  strengthType?: 'strength' | 'hypertrophy' | 'power' | 'skill' | 'endurance';
  equipment: 'floor' | 'parallette' | 'rings' | 'bar' | 'dumbbell' | 'band' | 'barbell' | 'machine';
  restSecondsRange?: [number, number];
  exoVariants?: string[];
}

export const REST_SECONDS_BY_EXERCISE: Record<string, [number, number]> = {
  // ===== POWERLIFTING =====
  Squat: [180, 300],
  Deadlift: [180, 300],
  'Trap bar Deadlift': [180, 300],
  'Bench Press': [180, 300],

  // ===== CALISTHÉNIE - PULLING / STRENGTH =====
  'Pull up': [180, 300],

  'Eccentric OAP': [180, 300],
  'Assisted OAP': [180, 300],

  'Muscle up': [180, 300],

  'Face Pull': [45, 90],

  // Levers / skills statiques lourds
  'Front lever': [120, 300],
  'Front lever pull': [180, 300],
  'Back lever': [120, 300],

  // Hangs
  'Dead hang hold': [90, 180],
  'Active hang hold': [90, 180],

  // ===== CALISTHÉNIE - PUSHING =====
  'Push up': [120, 180],

  'Pseudo planche push up': [180, 300],
  'Planche lean hold': [120, 300],
  Planche: [180, 300],

  'Handstand push up': [180, 300],

  // Technique pure : repos plus court car pas forcément proche échec
  Handstand: [30, 90],
  'Handstand hold': [60, 180],

  Dips: [180, 300],

  'Ring support hold': [90, 180],

  // ===== CORE / SKILL =====
  'L-sit hold': [90, 180],
  'V-sit hold': [90, 180],
  'Hanging leg raise': [60, 120],
  'Toes to bar': [90, 180],
  'Dragon flag': [180, 300],
  'Human flag': [180, 300],

  Plank: [60, 120],
  'Side plank': [60, 120],
  'Hollow body hold': [60, 120],

  // ===== LEGS BODYWEIGHT =====
  'Pistol squat': [120, 240],

  'Overhead press': [180, 300],

  'Lateral raises': [45, 90],

  // ===== MUSCULATION PULL =====
  'Bicep curls': [45, 90],
  'Hammer curls': [45, 90],
  'Jefferson curls': [45, 90],

  Bike: [60, 180],
};

export const EXERCISE_TAGS = [
  'Legs',
  'Quads',
  'Glutes',
  'Compound',
  'Powerlifting',
  'Back',
  'Hamstrings',
  'Chest',
  'Triceps',
  'Shoulders',
  'Core',
  'Lats',
  'Biceps',
  'Pulling',
  'Abs',
  'Pushing',
  'Grip',
  'Isometric',
  'Balance',
  'Hip Flexors',
  'Obliques',
  'Calves',
  'Isolation',
  'Plyometric',
  'Traps',
  'Adductors',
  'Cardio',
  'Full Body',
  'Stretching',
] as const;

export type ExerciseCategory =
  | 'push_vertical'
  | 'push_horizontal'
  | 'pull_vertical'
  | 'pull_horizontal'
  | 'squat'
  | 'hinge'
  | 'core'
  | 'skill'
  | 'mobility'
  | 'cardio'
  | 'conditioning';

export type ExerciseTag = (typeof EXERCISE_TAGS)[number];

export const defaultWarmupProtocol = [
  { weight: '30', reps: 10, weightUnit: '%' },
  { weight: '60', reps: 5, weightUnit: '%' },
  { weight: '85', reps: 2, weightUnit: '%' },
];

function getDefaultRestSecondsRange(exercise: Exercise): [number, number] {
  if (exercise.isPowerlifting) {
    return [180, 300];
  }

  if (exercise.strengthType === 'power') {
    return [120, 180];
  }

  if (exercise.strengthType === 'skill') {
    return [120, 240];
  }

  if (exercise.strengthType === 'strength') {
    return [120, 240];
  }

  if (exercise.strengthType === 'hypertrophy') {
    const isIsolation = exercise.tags.includes('Isolation');
    return isIsolation ? [45, 90] : [60, 120];
  }

  if (exercise.strengthType === 'endurance') {
    return [30, 120];
  }

  return [60, 120];
}

const EXERCISE_DEFINITIONS: Exercise[] = [
  // ===== POWERLIFTING =====
  {
    name: 'Squat',
    tags: ['Legs', 'Quads', 'Glutes', 'Compound', 'Powerlifting'],
    favorite: false,
    isPowerlifting: true,
    bodyweight: false,
    repType: 'reps',
    category: ['squat', 'core'],
    strengthType: 'strength',
    equipment: 'barbell',
    warmupProtocol: [
      { weight: '20', reps: 10, weightUnit: 'kg' },
      { weight: '60', reps: 5, weightUnit: '%' },
      { weight: '85', reps: 2, weightUnit: '%' },
    ],
  },
  {
    name: 'Deadlift',
    tags: ['Back', 'Legs', 'Hamstrings', 'Glutes', 'Compound', 'Powerlifting'],
    favorite: false,
    isPowerlifting: true,
    bodyweight: false,
    repType: 'reps',
    category: ['hinge', 'core'],
    strengthType: 'strength',
    equipment: 'barbell',
    warmupProtocol: [
      { weight: '20', reps: 10, weightUnit: 'kg' },
      { weight: '40', reps: 8, weightUnit: '%' },
      { weight: '70', reps: 4, weightUnit: '%' },
      { weight: '90', reps: 1, weightUnit: '%' },
    ],
  },
  {
    name: 'Trap bar Deadlift',
    tags: ['Back', 'Legs', 'Quads', 'Glutes', 'Compound', 'Powerlifting'],
    favorite: false,
    isPowerlifting: true,
    bodyweight: false,
    repType: 'reps',
    category: ['hinge', 'squat', 'core'],
    strengthType: 'strength',
    equipment: 'barbell',
    warmupProtocol: [
      { weight: '20', reps: 10, weightUnit: 'kg' },
      { weight: '40', reps: 8, weightUnit: '%' },
      { weight: '70', reps: 4, weightUnit: '%' },
      { weight: '90', reps: 1, weightUnit: '%' },
    ],
  },
  {
    name: 'Bench Press',
    tags: ['Chest', 'Triceps', 'Shoulders', 'Compound', 'Powerlifting'],
    favorite: false,
    isPowerlifting: true,
    bodyweight: false,
    repType: 'reps',
    category: ['push_horizontal'],
    strengthType: 'strength',
    equipment: 'barbell',
  },
  // ===== CALISTHÉNIE - PULLING =====
  {
    name: 'Pull up',
    tags: ['Back', 'Lats', 'Biceps', 'Compound', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['pull_vertical'],
    strengthType: 'strength',
    equipment: 'bar',
    description: {
      title: 'Mindset focus : change brain instructions',
      content: `
      <ul class="list-disc pl-4 space-y-1">
        <li>Not pull you up : Push your chest up the ceiling</li>
        <li>Driving your elbows down and back</li>
        <li>Active scapula depress / shoulders down</li>
      </ul>  `,
    },
    exoVariants: ['scapula', 'archer', 'wide', 'close', 'hammer', 'typewriter', 'one arm', 'australian'],
  },
  {
    name: 'Muscle up',
    tags: ['Back', 'Lats', 'Triceps', 'Chest', 'Compound', 'Pulling', 'Pushing'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['pull_vertical', 'push_vertical'],
    strengthType: 'skill',
    equipment: 'bar',
  },
  {
    name: 'Front lever',
    tags: ['Back', 'Lats', 'Core', 'Abs', 'Isometric', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['skill', 'pull_vertical', 'core'],
    strengthType: 'skill',
    equipment: 'bar',
  },
  {
    name: 'Front lever pull',
    tags: ['Back', 'Lats', 'Biceps', 'Core', 'Compound', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['skill', 'pull_vertical', 'core'],
    strengthType: 'skill',
    equipment: 'bar',
  },
  {
    name: 'Back lever',
    tags: ['Back', 'Lats', 'Biceps', 'Core', 'Isometric', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['skill', 'pull_vertical', 'core'],
    strengthType: 'skill',
    equipment: 'bar',
  },
  {
    name: 'Dead hang hold',
    tags: ['Back', 'Lats', 'Grip', 'Isometric', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['pull_vertical'],
    strengthType: 'strength',
    equipment: 'bar',
    exoVariants: ['one arm'],
  },
  {
    name: 'Active hang hold',
    tags: ['Back', 'Lats', 'Biceps', 'Grip', 'Isometric', 'Pulling'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['pull_vertical'],
    strengthType: 'strength',
    equipment: 'bar',
    exoVariants: ['one arm'],
  },

  // ===== CALISTHÉNIE - PUSHING =====
  {
    name: 'Push up',
    tags: ['Chest', 'Triceps', 'Shoulders', 'Compound', 'Pushing'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['push_horizontal'],
    strengthType: 'strength',
    equipment: 'bar',
    exoVariants: ['diamond', 'pike', 'archer', 'wide'],
  },
  {
    name: 'planche push up',
    tags: ['Chest', 'Triceps', 'Shoulders', 'Compound', 'Pushing'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['push_horizontal', 'skill'],
    strengthType: 'skill',
    equipment: 'parallette',
  },
  {
    name: 'Pseudo planche push up',
    tags: ['Chest', 'Triceps', 'Shoulders', 'Compound', 'Pushing'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['push_horizontal', 'skill'],
    strengthType: 'skill',
    equipment: 'parallette',
  },
  {
    name: 'Planche lean hold',
    tags: ['Chest', 'Triceps', 'Shoulders', 'Compound', 'Pushing'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['skill', 'push_horizontal'],
    strengthType: 'skill',
    equipment: 'parallette',
  },

  {
    name: 'Handstand push up',
    tags: ['Shoulders', 'Triceps', 'Core', 'Compound', 'Pushing'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['push_vertical', 'skill'],
    strengthType: 'skill',
    equipment: 'parallette',
    exoVariants: ['90°'],
  },
  {
    name: 'Handstand',
    tags: ['Shoulders', 'Core', 'Balance', 'Pushing'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    repTypeUnit: 'minute',
    category: ['skill', 'push_vertical'],
    strengthType: 'skill',
    equipment: 'parallette',
    exoVariants: ['one arm', 'press', 'stalder'],
  },
  {
    name: 'Handstand hold',
    tags: ['Shoulders', 'Core', 'Balance', 'Isometric', 'Pushing'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    repTypeUnit: 'second',
    category: ['skill', 'push_vertical'],
    strengthType: 'skill',
    equipment: 'parallette',
  },
  {
    name: 'Dips',
    tags: ['Chest', 'Triceps', 'Shoulders', 'Compound', 'Pushing'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['push_vertical', 'push_horizontal'],
    strengthType: 'strength',
    equipment: 'bar',
    exoVariants: ['RTO', 'RTO full'],
  },
  {
    name: 'Ring support hold',
    tags: ['Triceps', 'Shoulders', 'Compound', 'Pushing'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['core', 'push_horizontal'],
    strengthType: 'strength',
    equipment: 'rings',
  },
  {
    name: 'Planche',
    tags: ['Chest', 'Triceps', 'Shoulders', 'Core', 'Isometric', 'Pushing'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['skill', 'push_horizontal', 'core'],
    strengthType: 'skill',
    equipment: 'parallette',
    exoVariants: ['bent arm'],
  },
  {
    name: 'Rows',
    tags: ['Back', 'Lats', 'Biceps', 'Compound', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['pull_horizontal', 'core'],
    strengthType: 'hypertrophy',
    equipment: 'rings',
  },

  // ===== CALISTHÉNIE - CORE =====
  {
    name: 'L-sit hold',
    tags: ['Core', 'Abs', 'Triceps', 'Isometric'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['core', 'skill'],
    strengthType: 'skill',
    equipment: 'bar',
  },
  {
    name: 'V-sit hold',
    tags: ['Core', 'Abs', 'Triceps', 'Isometric'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['core', 'skill'],
    strengthType: 'skill',
    equipment: 'bar',
  },
  {
    name: 'Hanging leg raise',
    tags: ['Core', 'Abs', 'Hip Flexors', 'Pulling'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['core', 'pull_vertical'],
    strengthType: 'hypertrophy',
    equipment: 'bar',
  },
  {
    name: 'Toes to bar',
    tags: ['Core', 'Abs', 'Back', 'Hip Flexors', 'Pulling'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['core', 'pull_vertical'],
    strengthType: 'strength',
    equipment: 'bar',
  },
  {
    name: 'Dragon flag',
    tags: ['Core', 'Abs', 'Hip Flexors', 'Isometric'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['core', 'skill'],
    strengthType: 'strength',
    equipment: 'bar',
  },
  {
    name: 'Human flag',
    tags: ['Core', 'Abs', 'Shoulders', 'Isometric'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['skill', 'core'],
    strengthType: 'skill',
    equipment: 'bar',
    exoVariants: ['downward low', 'low', 'high'],
  },
  {
    name: 'Plank',
    tags: ['Core', 'Abs', 'Isometric'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['core'],
    strengthType: 'strength',
    equipment: 'bar',
  },
  {
    name: 'Side plank',
    tags: ['Core', 'Abs', 'Obliques', 'Isometric'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['core'],
    strengthType: 'strength',
    equipment: 'bar',
  },
  {
    name: 'Hollow body hold',
    tags: ['Core', 'Abs', 'Isometric'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'time',
    category: ['core'],
    strengthType: 'skill',
    equipment: 'bar',
  },
  {
    name: 'Pistol squat',
    tags: ['Legs', 'Quads', 'Glutes', 'Balance', 'Compound'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: true,
    repType: 'reps',
    category: ['squat', 'skill'],
    strengthType: 'skill',
    equipment: 'floor',
  },

  {
    name: 'Overhead press',
    tags: ['Shoulders', 'Triceps', 'Core', 'Compound', 'Pushing'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'reps',
    category: ['push_vertical', 'core'],
    strengthType: 'strength',
    equipment: 'barbell',
    description: {
      title: 'Focus : Stabilité scapulaire & Force de poussée verticale.',
      content: ` <ul class="list-disc pl-4 space-y-1">
        <li><strong>Placement :</strong> Haltères aux épaules, coudes orientés à 45° vers l'avant (pas sur les côtés).</li>
        <li><strong>Exécution :</strong> Presse verticalement en gardant les abdos contractés pour ne pas cambrer.</li>
        <li><strong>Skill Transfer :</strong> Travaille la phase de verrouillage utile pour tes <strong>HSPU</strong>.</li>
      </ul>`,
    },
    exoVariants: ['standing'],
  },
  {
    name: 'Lateral raises',
    tags: ['Shoulders', 'Isolation', 'Pushing'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'reps',
    category: ['pull_horizontal'],
    strengthType: 'hypertrophy',
    equipment: 'dumbbell',
  },
  {
    name: 'Read delt flyes',
    tags: ['Shoulders', 'Isolation', 'Pushing'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'reps',
    category: ['pull_horizontal'],
    strengthType: 'hypertrophy',
    equipment: 'dumbbell',
  },

  {
    name: 'Face Pull',
    tags: ['Shoulders', 'Back', 'Isolation', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'reps',
    category: ['pull_horizontal'],
    strengthType: 'hypertrophy',
    equipment: 'rings',
  },

  {
    name: 'Bicep curls',
    tags: ['Biceps', 'Isolation', 'Pulling'],
    favorite: true,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'reps',
    category: ['pull_vertical'],
    strengthType: 'hypertrophy',
    equipment: 'dumbbell',
  },
  {
    name: 'Hemmer curls',
    tags: ['Biceps', 'Isolation', 'Pulling'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'reps',
    category: ['pull_vertical'],
    strengthType: 'hypertrophy',
    equipment: 'dumbbell',
  },
  {
    name: 'Jefferson curls',
    tags: ['Back', 'Legs', 'Hamstrings', 'Glutes', 'Compound', 'Pulling', 'Stretching'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'reps',
    category: ['pull_vertical'],
    strengthType: 'hypertrophy',
    equipment: 'dumbbell',
  },
  {
    name: 'Bike',
    tags: ['Legs', 'Cardio', 'Compound'],
    favorite: false,
    isPowerlifting: false,
    bodyweight: false,
    repType: 'time',
    repTypeUnit: 'minute',
    category: ['cardio', 'conditioning'],
    strengthType: 'endurance',
    equipment: 'machine',
  },
];

export const EXERCISES: Exercise[] = EXERCISE_DEFINITIONS.map(
  (exercise) =>
    ({
      ...exercise,
      warmupProtocol: exercise.warmupProtocol ? exercise.warmupProtocol : exercise.bodyweight ? undefined : defaultWarmupProtocol,
      restSecondsRange: exercise.restSecondsRange ?? REST_SECONDS_BY_EXERCISE[exercise.name] ?? getDefaultRestSecondsRange(exercise as Exercise),
    }) as Exercise
);

/** Returns the catalogue default; unknown exercises safely fall back to floor. */
export function getDefaultEquipment(exerciseName: string): Exercise['equipment'] {
  return EXERCISES.find((exercise) => exercise.name.toLowerCase() === exerciseName.toLowerCase())?.equipment ?? 'floor';
}

export type ExerciseName = Exercise['name'];
