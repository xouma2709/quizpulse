import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { CATEGORIES } from '../src/lib/game-engine/categories.ts';
import { LOGIQUE_QUESTIONS } from '../src/lib/game-engine/questions/logique.ts';
import { MATHS_QUESTIONS } from '../src/lib/game-engine/questions/maths.ts';
import { CULTURE_G_QUESTIONS } from '../src/lib/game-engine/questions/culture_g.ts';
import { GEOGRAPHIE_QUESTIONS } from '../src/lib/game-engine/questions/geographie.ts';
import { CINEMA_QUESTIONS } from '../src/lib/game-engine/questions/cinema.ts';
import { PEOPLE_QUESTIONS } from '../src/lib/game-engine/questions/people.ts';
import { HISTOIRE_QUESTIONS } from '../src/lib/game-engine/questions/histoire.ts';
import { SCIENCES_QUESTIONS } from '../src/lib/game-engine/questions/sciences.ts';
import { MUSIQUE_QUESTIONS } from '../src/lib/game-engine/questions/musique.ts';
import { SPORT_QUESTIONS } from '../src/lib/game-engine/questions/sport.ts';
import { JEUX_VIDEO_QUESTIONS } from '../src/lib/game-engine/questions/jeux_video.ts';
import { LANGUE_QUESTIONS } from '../src/lib/game-engine/questions/langue.ts';

const sqlStr = (val: string) => `'${val.replace(/'/g, "''")}'`;
const sqlJson = (val: unknown) => `${sqlStr(JSON.stringify(val))}::jsonb`;

const allQuestions = [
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

const lines: string[] = [
  `-- QuizPulse — Seed SQL complet (${CATEGORIES.length} catégories × 50 questions = ${allQuestions.length} questions)`,
  '-- Exécutable en toute sécurité dans Supabase SQL Editor (remplace proprement les anciennes questions FR sans doublon)',
  '',
  'begin;',
  '',
  '-- 1. Les 12 catégories',
];

CATEGORIES.forEach((cat, idx) => {
  lines.push(
    `insert into public.categories (id, name, description, icon, color, is_procedural, sort_order) values (${sqlStr(
      cat.id
    )}, ${sqlStr(cat.name)}, ${sqlStr(cat.description)}, ${sqlStr(cat.emoji)}, ${sqlStr(
      cat.color
    )}, ${cat.isProcedural ? 'true' : 'false'}, ${idx}) on conflict (id) do update set name = excluded.name, description = excluded.description, icon = excluded.icon, color = excluded.color;`
  );
});

lines.push(
  '',
  '-- 2. Remplacement propre des questions francophones (préserve les parties existantes via ON DELETE SET NULL)',
  `delete from public.questions where locale = 'fr';`,
  '',
  `-- 3. Insertion des ${allQuestions.length} questions multi-mécaniques`
);

for (const q of allQuestions) {
  lines.push(
    `insert into public.questions (category_id, type, difficulty, prompt_payload, solution_payload, explanation, locale) values (${sqlStr(
      q.categoryId
    )}, ${sqlStr(q.type)}::public.question_type, ${q.difficulty}, ${sqlJson(q.prompt)}, ${sqlJson(
      q.solution
    )}, ${sqlStr(q.explanation)}, 'fr');`
  );
}

lines.push('', 'commit;', '');

const outPath = resolve(process.cwd(), 'supabase/seed/seed.sql');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Generated ${outPath} with ${CATEGORIES.length} categories and ${allQuestions.length} questions.`);
