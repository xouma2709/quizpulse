import type { QuestionRecord } from '@/types/game';
import { LOGIQUE_QUESTIONS } from './logique';
import { MATHS_QUESTIONS } from './maths';
import { CULTURE_G_QUESTIONS } from './culture_g';
import { GEOGRAPHIE_QUESTIONS } from './geographie';
import { CINEMA_QUESTIONS } from './cinema';
import { PEOPLE_QUESTIONS } from './people';
import { HISTOIRE_QUESTIONS } from './histoire';
import { SCIENCES_QUESTIONS } from './sciences';
import { MUSIQUE_QUESTIONS } from './musique';
import { SPORT_QUESTIONS } from './sport';
import { JEUX_VIDEO_QUESTIONS } from './jeux_video';
import { LANGUE_QUESTIONS } from './langue';

export const ALL_CURATED_QUESTIONS: QuestionRecord[] = [
  ...LOGIQUE_QUESTIONS,
  ...MATHS_QUESTIONS,
  ...CULTURE_G_QUESTIONS,
  ...GEOGRAPHIE_QUESTIONS,
  ...CINEMA_QUESTIONS,
  ...PEOPLE_QUESTIONS,
  ...HISTOIRE_QUESTIONS,
  ...SCIENCES_QUESTIONS,
  ...MUSIQUE_QUESTIONS,
  ...SPORT_QUESTIONS,
  ...JEUX_VIDEO_QUESTIONS,
  ...LANGUE_QUESTIONS,
];
