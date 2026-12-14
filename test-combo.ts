import assert from 'node:assert/strict';
import test from 'node:test';
import { comboFormSchema } from './lib/schemas.ts';
import { getTodaySession, groupTodaySession } from './lib/today-session.ts';
import type { WorkoutSet } from './lib/types.ts';

test('comboFormSchema validates combo form data', () => {
  // Should fail with fewer than 2 exercises
  const invalidCombo = {
    name: 'Short combo',
    exercises: [
      {
        exerciseName: 'Muscle up',
        variants: ['default' as const],
        equipment: 'bar' as const,
        weight: 0,
        reps: 3,
      },
    ],
  };
  assert.equal(comboFormSchema.safeParse(invalidCombo).success, false);

  // Should succeed with 2 or more valid exercises
  const validCombo = {
    name: 'L-sit > Handstand',
    exercises: [
      {
        exerciseName: 'L-sit hold',
        variants: ['default' as const],
        equipment: 'parallette' as const,
        weight: 0,
        reps: 15,
      },
      {
        exerciseName: 'Handstand hold',
        variants: ['default' as const],
        equipment: 'parallette' as const,
        weight: 0,
        reps: 20,
      },
    ],
  };
  const result = comboFormSchema.safeParse(validCombo);
  assert.equal(result.success, true);
});

test('groupTodaySession correctly groups standalone exercises and combos', () => {
  const now = new Date();
  const sets: WorkoutSet[] = [
    // Standalone pull ups
    {
      id: '1',
      exerciseName: 'Pull up',
      variants: ['default'],
      equipment: 'bar',
      weight: 10,
      reps: 5,
      timestamp: new Date(now.getTime() - 10000),
    },
    {
      id: '2',
      exerciseName: 'Pull up',
      variants: ['default'],
      equipment: 'bar',
      weight: 10,
      reps: 5,
      timestamp: new Date(now.getTime() - 8000),
    },
    // Combo 1
    {
      id: '3',
      exerciseName: 'L-sit hold',
      variants: [],
      equipment: 'parallette',
      weight: 0,
      reps: 15,
      timestamp: new Date(now.getTime() - 5000),
      comboId: 'combo-uuid-1',
      comboName: 'Calisthenics Flow',
      comboOrder: 1,
    },
    {
      id: '4',
      exerciseName: 'Handstand push up',
      variants: [],
      equipment: 'parallette',
      weight: 0,
      reps: 4,
      timestamp: new Date(now.getTime() - 5000),
      comboId: 'combo-uuid-1',
      comboName: 'Calisthenics Flow',
      comboOrder: 2,
    },
    // Standalone Dips
    {
      id: '5',
      exerciseName: 'Dips',
      variants: [],
      equipment: 'bar',
      weight: 20,
      reps: 8,
      timestamp: new Date(now.getTime() - 1000),
    },
  ];

  const todaySets = getTodaySession(sets);
  assert.equal(todaySets.length, 5);

  const groups = groupTodaySession(todaySets);
  assert.equal(groups.length, 3);

  // Group 0: Pull up (standalone, 2 sets)
  assert.equal(groups[0].type, 'exercise');
  if (groups[0].type === 'exercise') {
    assert.equal(groups[0].exerciseName, 'Pull up');
    assert.equal(groups[0].totalSets, 2);
  }

  // Group 1: Combo (2 exercises)
  assert.equal(groups[1].type, 'combo');
  if (groups[1].type === 'combo') {
    assert.equal(groups[1].comboId, 'combo-uuid-1');
    assert.equal(groups[1].comboName, 'Calisthenics Flow');
    assert.equal(groups[1].sets.length, 2);
    assert.equal(groups[1].sets[0].exerciseName, 'L-sit hold');
    assert.equal(groups[1].sets[1].exerciseName, 'Handstand push up');
  }

  // Group 2: Dips (standalone, 1 set)
  assert.equal(groups[2].type, 'exercise');
  if (groups[2].type === 'exercise') {
    assert.equal(groups[2].exerciseName, 'Dips');
    assert.equal(groups[2].totalSets, 1);
  }
});
