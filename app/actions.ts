'use server';

import { getDefaultEquipment } from '@/lib/exercises';
import {
  WORKOUT_EQUIPMENT,
  WORKOUT_VARIANTS,
  type ComboFormData,
  type NoteFormData,
  type SetFormData,
  type WorkoutEquipment,
  type WorkoutVariant,
} from '@/lib/schemas';
import { ExerciseNote, Profile, Program, TutorialVideo } from '@/lib/types';
import { calculateEstimated1RM } from '@/lib/utils';
import { extractYouTubeId } from '@/lib/youtube';
import { JWT } from 'google-auth-library';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import { revalidatePath } from 'next/cache';

// Configuration de l'authentification
const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const auth = new JWT({
  email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  scopes: SCOPES,
});

const doc = new GoogleSpreadsheet(process.env.GOOGLE_SHEET_ID || '', auth);

const WORKOUTS_HEADERS = ['Exercise', 'Variant', 'Exo Variant', 'Equipement', 'Weight', 'Reps', 'Timestamp', 'Combo ID', 'Combo Name', 'Combo Order'];

const PROGRAM_HEADERS = [
  'Titre',
  'Session',
  'Jour',
  'Bloc',
  'Exercice',
  'Variant',
  'Exo Variant',
  'Equipement',
  'Séries',
  'Reps',
  'Charge / Objectif',
  'Récup',
  'Notes / Focus Technique',
];

function normalizeWorkoutVariant(value?: string): WorkoutVariant[] {
  const list: WorkoutVariant[] = [];
  if (value && value.length > 0) {
    const variants = value.split(',');
    for (const rawVariant of variants) {
      const variant = rawVariant.trim();
      if (WORKOUT_VARIANTS.includes(variant as WorkoutVariant)) {
        list.push(variant as WorkoutVariant);
      }
    }
  }

  return list;
}

function normalizeWorkoutEquipment(value: unknown, exerciseName: string): WorkoutEquipment {
  return WORKOUT_EQUIPMENT.includes(value as WorkoutEquipment) ? (value as WorkoutEquipment) : getDefaultEquipment(exerciseName);
}

function normalizeOptionalWorkoutEquipment(value: unknown): WorkoutEquipment | undefined {
  return WORKOUT_EQUIPMENT.includes(value as WorkoutEquipment) ? (value as WorkoutEquipment) : undefined;
}

async function ensureHeaders(sheet: any, headers: string[]) {
  if (sheet.rowCount <= 1 && sheet.columnCount <= 1) {
    await sheet.setHeaderRow(headers);
    return;
  }

  await sheet.loadHeaderRow();
  const currentHeaders = sheet.headerValues || [];
  const missingHeaders = headers.filter((header) => !currentHeaders.includes(header));

  if (missingHeaders.length > 0) {
    const nextHeaders = [...currentHeaders, ...missingHeaders];
    if (nextHeaders.length > sheet.columnCount) {
      await sheet.resize({ rowCount: sheet.rowCount, columnCount: nextHeaders.length });
    }
    await sheet.setHeaderRow(nextHeaders);
  }
}

async function getOrCreateTutoSheet() {
  await doc.loadInfo();
  let sheet = doc.sheetsByTitle['Tuto'];

  if (!sheet) {
    sheet = await doc.addSheet({
      title: 'Tuto',
      headerValues: ['id', 'exerciseName', 'youtubeId', 'label', 'timestamp'],
    });
  }

  await ensureHeaders(sheet, ['id', 'exerciseName', 'youtubeId', 'label', 'timestamp']);
  return sheet;
}

export async function saveWorkoutSet(data: SetFormData & { timestamp: Date }) {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Workouts'] || doc.sheetsByIndex[0];

    await ensureHeaders(sheet, WORKOUTS_HEADERS);

    const newRow = {
      Timestamp: data.timestamp.toISOString(),
      Exercise: data.exerciseName,
      Variant: data.variants.join(','),
      'Exo Variant': data.exoVariant || '',
      Equipement: data.equipment,
      Weight: data.weight.toString(),
      Reps: data.reps.toString(),
      'Combo ID': '',
      'Combo Name': '',
      'Combo Order': '',
    };

    await sheet.addRow(newRow);

    // On force Next.js à rafraîchir les données sur les pages qui utilisent cette action
    revalidatePath('/log');
    revalidatePath('/history');
    revalidatePath('/stats');

    return { success: true, id: crypto.randomUUID() };
  } catch (error) {
    console.error('Error saving to Google Sheets:', error);
    return { success: false, error: 'Failed to save data' };
  }
}

export async function saveWorkoutCombo(data: ComboFormData & { timestamp: Date }) {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Workouts'] || doc.sheetsByIndex[0];

    await ensureHeaders(sheet, WORKOUTS_HEADERS);

    const comboId = crypto.randomUUID();
    const timestampIso = data.timestamp.toISOString();

    const rows = data.exercises.map((exercise, index) => ({
      Timestamp: timestampIso,
      Exercise: exercise.exerciseName,
      Variant: exercise.variants.join(','),
      'Exo Variant': exercise.exoVariant || '',
      Equipement: exercise.equipment,
      Weight: exercise.weight.toString(),
      Reps: exercise.reps.toString(),
      'Combo ID': comboId,
      'Combo Name': data.name || '',
      'Combo Order': (index + 1).toString(),
    }));

    await sheet.addRows(rows);

    revalidatePath('/log');
    revalidatePath('/history');
    revalidatePath('/stats');

    return { success: true, comboId };
  } catch (error) {
    console.error('Error saving combo to Google Sheets:', error);
    return { success: false, error: 'Failed to save combo' };
  }
}

function isSameStoredTimestamp(storedTimestamp: string, targetTimestamp: string) {
  if (storedTimestamp === targetTimestamp) return true;

  const storedTime = new Date(storedTimestamp).getTime();
  const targetTime = new Date(targetTimestamp).getTime();

  return Number.isFinite(storedTime) && Number.isFinite(targetTime) && storedTime === targetTime;
}

export async function deleteWorkoutSet(data: { exerciseName: string; timestamp: string; comboId?: string; comboOrder?: number }) {
  try {
    if (!data.exerciseName || !data.timestamp) {
      return { success: false, error: 'Missing workout set data' };
    }

    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Workouts'] || doc.sheetsByIndex[0];
    const rows = await sheet.getRows();
    const existingRow = rows.find((row: any) => {
      const matchName = row.get('Exercise') === data.exerciseName;
      const matchTime = isSameStoredTimestamp(row.get('Timestamp') || '', data.timestamp);
      if (!matchName || !matchTime) return false;
      if (data.comboId && row.get('Combo ID') !== data.comboId) return false;
      if (data.comboOrder !== undefined) {
        const rowOrder = row.get('Combo Order') ? parseInt(row.get('Combo Order'), 10) : undefined;
        if (rowOrder !== data.comboOrder) return false;
      }
      return true;
    });

    if (!existingRow) {
      return { success: false, error: 'Workout set not found' };
    }

    await existingRow.delete();

    revalidatePath('/log');
    revalidatePath('/history');
    revalidatePath('/stats');

    return { success: true };
  } catch (error) {
    console.error('Error deleting workout set from Google Sheets:', error);
    return { success: false, error: 'Failed to delete workout set' };
  }
}

export async function deleteWorkoutCombo(comboId: string) {
  try {
    if (!comboId) {
      return { success: false, error: 'Missing combo ID' };
    }

    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Workouts'] || doc.sheetsByIndex[0];
    const rows = await sheet.getRows();
    const rowsToDelete = rows.filter((row: any) => row.get('Combo ID') === comboId);

    if (rowsToDelete.length === 0) {
      return { success: false, error: 'Combo not found' };
    }

    for (const row of rowsToDelete) {
      await row.delete();
    }

    revalidatePath('/log');
    revalidatePath('/history');
    revalidatePath('/stats');

    return { success: true };
  } catch (error) {
    console.error('Error deleting combo from Google Sheets:', error);
    return { success: false, error: 'Failed to delete combo' };
  }
}

export async function saveNote(data: NoteFormData & { timestamp: Date; exerciseName: string }) {
  try {
    await doc.loadInfo();
    let sheet = doc.sheetsByTitle['Notes'];

    // Create Notes sheet if it doesn't exist
    if (!sheet) {
      sheet = await doc.addSheet({
        title: 'Notes',
        headerValues: ['Exercise', 'Note', 'Timestamp'],
      });
    }

    // Check if sheet has headers and set them if needed
    if (sheet.rowCount <= 1 && sheet.columnCount <= 1) {
      await sheet.setHeaderRow(['Exercise', 'Note', 'Timestamp']);
    }

    // Get all rows to find existing entry for this exercise
    const rows = await sheet.getRows();
    const existingRow = rows.find((row) => row.get('Exercise') === data.exerciseName);

    if (existingRow) {
      // Update existing row
      existingRow.set('Note', data.note);
      existingRow.set('Timestamp', data.timestamp.toISOString());
      await existingRow.save();
    } else {
      // Create new row if no existing entry found
      const newRow = {
        Timestamp: data.timestamp.toISOString(),
        Exercise: data.exerciseName,
        Note: data.note,
      };
      await sheet.addRow(newRow);
    }

    // Revalidate paths that might use notes
    revalidatePath('/log');

    return { success: true, id: crypto.randomUUID() };
  } catch (error) {
    console.error('Error saving note to Google Sheets:', error);
    return { success: false, error: 'Failed to save note' };
  }
}

export async function getWorkoutHistory() {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Workouts'] || doc.sheetsByIndex[0];
    const rows = await sheet.getRows();

    const history = rows.map((row) => {
      const weight = parseFloat(row.get('Weight')) || 0;
      const reps = parseInt(row.get('Reps'), 10) || 0;
      const exerciseName = row.get('Exercise');
      const variants = normalizeWorkoutVariant(row.get('Variant'));
      const exoVariant = row.get('Exo Variant') || undefined;
      const equipment = normalizeWorkoutEquipment(row.get('Equipement'), exerciseName);
      const comboId = row.get('Combo ID') || undefined;
      const comboName = row.get('Combo Name') || undefined;
      const rawOrder = row.get('Combo Order');
      const comboOrder = rawOrder ? parseInt(rawOrder, 10) : undefined;

      return {
        timestamp: row.get('Timestamp'),
        exerciseName,
        variants,
        exoVariant,
        equipment,
        weight,
        reps,
        oneRM: calculateEstimated1RM(weight, reps, exerciseName),
        comboId,
        comboName,
        comboOrder,
      };
    });

    return { success: true, data: history };
  } catch (error) {
    console.error('Error fetching from Google Sheets:', error);
    return { success: false, data: [], error: 'Failed to fetch data' };
  }
}

export async function getPrograms() {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Program'];

    if (!sheet) {
      console.error('Program sheet not found');
      return { success: false, data: [], error: 'Program sheet not found' };
    }

    const rows = await sheet.getRows();

    // Grouper par Titre -> Session -> Bloc -> Exercices
    const programsMap = new Map<string, Program>();

    rows.forEach((row: any) => {
      const title = row.get('Titre') || '';
      const session = row.get('Session') || '';
      const day = row.get('Jour') || '';
      const bloc = row.get('Bloc') || '';
      const exerciseName = row.get('Exercice') || '';
      const variants = normalizeWorkoutVariant(row.get('Variant') || row.get('Variant'));
      const exoVariant = row.get('Exo Variant') || undefined;
      const equipment = normalizeOptionalWorkoutEquipment(row.get('Equipement') || row.get('Equipment'));
      const sets = parseInt(row.get('Séries') || '0');
      const reps = row.get('Reps') || '';
      const charge = row.get('Charge / Objectif') || '';
      const recovery = row.get('Récup') || '';
      const notes = row.get('Notes / Focus Technique') || '';

      if (!title || !exerciseName || !session) return;

      // Créer le programme s'il n'existe pas
      if (!programsMap.has(title)) {
        programsMap.set(title, {
          id: crypto.randomUUID(),
          title,
          sessions: [],
        });
      }

      const program: Program = programsMap.get(title) as Program;

      // Trouver ou créer la session
      let sessionObj = program.sessions.find((s: any) => s.session === session);
      if (!sessionObj) {
        sessionObj = { id: crypto.randomUUID(), session, day, blocs: [] };
        program.sessions.push(sessionObj);
      }

      // Trouver ou créer le bloc
      let blocObj = sessionObj.blocs.find((b: any) => b.name === bloc);
      if (!blocObj) {
        blocObj = { id: crypto.randomUUID(), name: bloc, exercises: [] };
        sessionObj.blocs.push(blocObj);
      }

      // Ajouter l'exercice
      blocObj.exercises.push({
        id: crypto.randomUUID(),
        exerciseName,
        variants,
        exoVariant,
        equipment,
        sets,
        reps,
        charge,
        recovery,
        notes,
      });
    });

    const programs = Array.from(programsMap.values());
    return { success: true, data: programs };
  } catch (error) {
    console.error('Error fetching programs from Google Sheets:', error);
    return { success: false, data: [], error: 'Failed to fetch programs' };
  }
}

export async function saveProgram(program: Program, originalTitle?: string) {
  try {
    await doc.loadInfo();
    let sheet = doc.sheetsByTitle['Program'];

    if (!sheet) {
      sheet = await doc.addSheet({
        title: 'Program',
        headerValues: PROGRAM_HEADERS,
      });
    }

    await ensureHeaders(sheet, PROGRAM_HEADERS);

    const targetTitle = originalTitle || program.title;
    const rows = await sheet.getRows();

    // Conserver les lignes des autres programmes
    const otherRows = rows
      .filter((row: any) => row.get('Titre') !== targetTitle)
      .map((row: any) => {
        const obj: Record<string, string> = {};
        for (const header of PROGRAM_HEADERS) {
          obj[header] = row.get(header) || '';
        }
        return obj;
      });

    // Construire les nouvelles lignes du programme
    const newRows: Record<string, string>[] = [];
    for (const session of program.sessions) {
      for (const bloc of session.blocs) {
        for (const exercise of bloc.exercises) {
          newRows.push({
            Titre: program.title,
            Session: session.session,
            Jour: session.day,
            Bloc: bloc.name,
            Exercice: exercise.exerciseName,
            Variant: (exercise.variants || []).join(','),
            'Exo Variant': exercise.exoVariant || '',
            Equipement: exercise.equipment || '',
            Séries: (exercise.sets || 1).toString(),
            Reps: exercise.reps || '',
            'Charge / Objectif': exercise.charge || '',
            Récup: exercise.recovery || '',
            'Notes / Focus Technique': exercise.notes || '',
          });
        }
      }
    }

    await sheet.clearRows();

    const allRows = [...otherRows, ...newRows];
    if (allRows.length > 0) {
      await sheet.addRows(allRows);
    }

    revalidatePath('/programs');
    return { success: true };
  } catch (error) {
    console.error('Error saving program to Google Sheets:', error);
    return { success: false, error: 'Failed to save program' };
  }
}

export async function deleteProgram(title: string) {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Program'];
    if (!sheet) return { success: false, error: 'Program sheet not found' };

    const rows = await sheet.getRows();
    const remainingRows = rows
      .filter((row: any) => row.get('Titre') !== title)
      .map((row: any) => {
        const obj: Record<string, string> = {};
        for (const header of PROGRAM_HEADERS) {
          obj[header] = row.get(header) || '';
        }
        return obj;
      });

    await sheet.clearRows();

    if (remainingRows.length > 0) {
      await sheet.addRows(remainingRows);
    }

    revalidatePath('/programs');
    return { success: true };
  } catch (error) {
    console.error('Error deleting program from Google Sheets:', error);
    return { success: false, error: 'Failed to delete program' };
  }
}

export async function getNotes() {
  try {
    await doc.loadInfo();
    let sheet = doc.sheetsByTitle['Notes'];

    // Return empty array if Notes sheet doesn't exist yet
    if (!sheet) {
      return { success: true, data: [] };
    }

    const rows = await sheet.getRows();

    const notes: ExerciseNote[] = rows.map((row, index) => ({
      id: `note-${index}-${row.get('Timestamp')}`,
      exerciseName: row.get('Exercise') || '',
      note: row.get('Note') || '',
      timestamp: new Date(row.get('Timestamp') || Date.now()),
    }));

    return { success: true, data: notes };
  } catch (error) {
    console.error('Error fetching notes from Google Sheets:', error);
    return { success: false, data: [], error: 'Failed to fetch notes' };
  }
}

export async function getTutorialVideos() {
  try {
    const sheet = await getOrCreateTutoSheet();
    const rows = await sheet.getRows();

    const videos: TutorialVideo[] = rows
      .map((row: any) => {
        const youtubeId = extractYouTubeId(row.get('youtubeId') || '');
        if (!youtubeId) return null;

        return {
          id: row.get('id') || `row-${row.rowNumber}`,
          exerciseName: row.get('exerciseName') || '',
          youtubeId,
          label: row.get('label') || '',
          timestamp: new Date(row.get('timestamp') || Date.now()),
        };
      })
      .filter((video: TutorialVideo | null): video is TutorialVideo => Boolean(video?.exerciseName && video.youtubeId));

    return { success: true, data: videos };
  } catch (error) {
    console.error('Error fetching tutorial videos from Google Sheets:', error);
    return { success: false, data: [], error: 'Failed to fetch tutorial videos' };
  }
}

export async function addTutorialVideo(data: { exerciseName: string; youtubeInput: string; label?: string }) {
  try {
    const youtubeId = extractYouTubeId(data.youtubeInput);

    if (!data.exerciseName || !youtubeId) {
      return { success: false, error: 'Invalid tutorial video data' };
    }

    const sheet = await getOrCreateTutoSheet();
    const id = crypto.randomUUID();

    await sheet.addRow({
      id,
      exerciseName: data.exerciseName,
      youtubeId,
      label: data.label?.trim() || 'Tutoriel',
      timestamp: new Date().toISOString(),
    });

    revalidatePath('/log');

    return { success: true, id };
  } catch (error) {
    console.error('Error adding tutorial video to Google Sheets:', error);
    return { success: false, error: 'Failed to add tutorial video' };
  }
}

export async function deleteTutorialVideo(id: string) {
  try {
    if (!id) {
      return { success: false, error: 'Missing tutorial video id' };
    }

    const sheet = await getOrCreateTutoSheet();
    const rows = await sheet.getRows();
    const existingRow = rows.find((row: any) => row.get('id') === id || `row-${row.rowNumber}` === id);

    if (!existingRow) {
      return { success: false, error: 'Tutorial video not found' };
    }

    await existingRow.delete();
    revalidatePath('/log');

    return { success: true };
  } catch (error) {
    console.error('Error deleting tutorial video from Google Sheets:', error);
    return { success: false, error: 'Failed to delete tutorial video' };
  }
}

export async function getProfile() {
  try {
    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['Profile'];

    if (!sheet) {
      console.error('Profile sheet not found');
      return { success: false, data: null, error: 'Profile sheet not found' };
    }

    const rows = await sheet.getRows();

    if (rows.length === 0) {
      console.error('No data found in Profile sheet');
      return { success: false, data: null, error: 'No data found in Profile sheet' };
    }

    // Get first row data
    const firstRow = rows[0];
    const profile: Profile = {
      name: firstRow.get('Name') || '',
      dob: firstRow.get('DOB') || '',
      weight: parseFloat(firstRow.get('Weight') || '0'),
      size: firstRow.get('Size') || '',
    };

    return { success: true, data: profile };
  } catch (error) {
    console.error('Error fetching profile from Google Sheets:', error);
    return { success: false, data: null, error: 'Failed to fetch profile data' };
  }
}
