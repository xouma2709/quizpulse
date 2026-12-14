import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { CATEGORIES } from '../src/lib/game-engine/categories.ts';
import { ALL_CURATED_QUESTIONS } from '../src/lib/game-engine/questions/index.ts';
import { ORIGINAL_600_QUESTIONS } from '../src/lib/game-engine/questions/original/index.ts';
import type { QuestionRecord } from '../src/types/game.ts';

const sqlStr = (val: string) => `'${val.replace(/'/g, "''")}'`;
const sqlJson = (val: unknown) => `${sqlStr(JSON.stringify(val))}::jsonb`;

function formatInsert(q: QuestionRecord): string {
  return `insert into public.questions (category_id, type, difficulty, prompt_payload, solution_payload, explanation, locale) values (${sqlStr(
    q.categoryId
  )}, ${sqlStr(q.type)}::public.question_type, ${q.difficulty}, ${sqlJson(q.prompt)}, ${sqlJson(
    q.solution
  )}, ${sqlStr(q.explanation)}, 'fr');`;
}

// 1. Seed complet (1 200 questions : remplace proprement les questions FR)
const fullLines: string[] = [
  `-- QuizPulse — Seed SQL COMPLET (${CATEGORIES.length} catégories × 100 questions = ${ALL_CURATED_QUESTIONS.length} questions)`,
  '-- Inclut les 600 nouvelles questions originales (0 QCM / 0 Vrai-Faux) + les 600 classiques',
  '-- Exécutable en toute sécurité dans Supabase SQL Editor (remplace proprement les questions FR sans doublon)',
  '',
  'begin;',
  '',
  '-- 1. Les 12 catégories',
];

CATEGORIES.forEach((cat, idx) => {
  fullLines.push(
    `insert into public.categories (id, name, description, icon, color, is_procedural, sort_order) values (${sqlStr(
      cat.id
    )}, ${sqlStr(cat.name)}, ${sqlStr(cat.description)}, ${sqlStr(cat.emoji)}, ${sqlStr(
      cat.color
    )}, ${cat.isProcedural ? 'true' : 'false'}, ${idx}) on conflict (id) do update set name = excluded.name, description = excluded.description, icon = excluded.icon, color = excluded.color;`
  );
});

fullLines.push(
  '',
  '-- 2. Remplacement propre des questions francophones (préserve les parties existantes via ON DELETE SET NULL)',
  `delete from public.questions where locale = 'fr';`,
  '',
  `-- 3. Insertion des ${ALL_CURATED_QUESTIONS.length} questions multi-mécaniques`
);

for (const q of ALL_CURATED_QUESTIONS) {
  fullLines.push(formatInsert(q));
}
fullLines.push('', 'commit;', '');

const fullPath = resolve(process.cwd(), 'supabase/seed/seed.sql');
mkdirSync(dirname(fullPath), { recursive: true });
writeFileSync(fullPath, fullLines.join('\n'), 'utf8');

// 2. Seed additionnel uniquement pour les 600 nouvelles questions originales
const origLines: string[] = [
  `-- QuizPulse — Pack ADDITIONNEL de ${ORIGINAL_600_QUESTIONS.length} nouvelles questions originales (0 QCM, 0 Vrai/Faux)`,
  '-- Mécaniques : Saisie rapide, Estimation Curseur, Remise en Ordre, Carte GeoPin, Défis Visuels (drapeaux, rébus, suites, matrices)',
  '-- À exécuter dans Supabase SQL Editor pour AJOUTER ces 600 questions à votre base existante (ou utilisez seed.sql pour tout recharger proprement)',
  '',
  'begin;',
  '',
];

for (const q of ORIGINAL_600_QUESTIONS) {
  origLines.push(formatInsert(q));
}
origLines.push('', 'commit;', '');

const origPath = resolve(process.cwd(), 'supabase/seed/seed_600_original.sql');
writeFileSync(origPath, origLines.join('\n'), 'utf8');

console.log(
  `Generated seed.sql (${ALL_CURATED_QUESTIONS.length} questions) and seed_600_original.sql (${ORIGINAL_600_QUESTIONS.length} original questions).`
);
