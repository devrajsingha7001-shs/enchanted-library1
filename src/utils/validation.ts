import type { ClassLevel, SubjectName } from '../types';
import { SUBJECT_LIST } from '../data/books';

export const BLUEPRINT_LIMITS = {
  UID_MAX_LEN: 128,
  UID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  DISPLAY_NAME_MAX_LEN: 100,
  EMAIL_MAX_LEN: 160,
  PHOTO_URL_MAX_LEN: 500,
  TOPIC_MAX_LEN: 160,
  DOUBT_MIN_LEN: 3,
  DOUBT_MAX_LEN: 2000,
  SUMMARY_MAX_LEN: 2000,
  EXPLANATION_STEPS_MAX: 10,
  KEY_TERMS_MAX: 12,
  KEY_TAKEAWAYS_EXACT: 3,
  VIDEO_SCENES_MAX: 10,
  FLASHCARDS_MIN: 4,
  FLASHCARDS_MAX: 10,
  QUIZ_EXACT: 3,
} as const;

export function isValidSubject(val: string): val is SubjectName {
  return (SUBJECT_LIST as string[]).includes(val);
}

export function isValidClassLevel(val: string): val is ClassLevel {
  return [
    'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10',
    'Class 11',
    'Class 12',
  ].includes(val);
}

export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
