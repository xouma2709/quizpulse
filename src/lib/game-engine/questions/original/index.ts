import type { QuestionRecord } from '@/types/game';
import { ORIG_LOGIQUE_QUESTIONS } from './logique';
import { ORIG_MATHS_QUESTIONS } from './maths';
import { ORIG_CULTURE_G_QUESTIONS } from './culture_g';
import { ORIG_GEOGRAPHIE_QUESTIONS } from './geographie';
import { ORIG_CINEMA_QUESTIONS } from './cinema';
import { ORIG_PEOPLE_QUESTIONS } from './people';
import { ORIG_HISTOIRE_QUESTIONS } from './histoire';
import { ORIG_SCIENCES_QUESTIONS } from './sciences';
import { ORIG_MUSIQUE_QUESTIONS } from './musique';
import { ORIG_SPORT_QUESTIONS } from './sport';
import { ORIG_JEUX_VIDEO_QUESTIONS } from './jeux_video';
import { ORIG_LANGUE_QUESTIONS } from './langue';

/** 600 questions originales (0 QCM, 0 Vrai/Faux) : saisie rapide, curseur, ordre, carte GeoPin et défis visuels */
export const ORIGINAL_600_QUESTIONS: QuestionRecord[] = [
  ...ORIG_LOGIQUE_QUESTIONS,
  ...ORIG_MATHS_QUESTIONS,
  ...ORIG_CULTURE_G_QUESTIONS,
  ...ORIG_GEOGRAPHIE_QUESTIONS,
  ...ORIG_CINEMA_QUESTIONS,
  ...ORIG_PEOPLE_QUESTIONS,
  ...ORIG_HISTOIRE_QUESTIONS,
  ...ORIG_SCIENCES_QUESTIONS,
  ...ORIG_MUSIQUE_QUESTIONS,
  ...ORIG_SPORT_QUESTIONS,
  ...ORIG_JEUX_VIDEO_QUESTIONS,
  ...ORIG_LANGUE_QUESTIONS,
];
