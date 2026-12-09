import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { CATEGORIES } from '../src/lib/game-engine/categories.ts';
import { CORE_QUESTIONS } from '../src/lib/game-engine/question-bank-core.ts';
import { SPECIAL_QUESTIONS } from '../src/lib/game-engine/question-bank-special.ts';

const sqlStr = (val: string) => `'${val.replace(/'/g, "''")}'`;
const sqlJson = (val: unknown) => `${sqlStr(JSON.stringify(val))}::jsonb`;

const lines: string[] = [
  '-- QuizPulse — Seed SQL généré automatiquement depuis la banque TypeScript',
  '-- À exécuter dans Supabase SQL Editor après 001_initial_schema.sql et 002_rpc_functions.sql',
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

lines.push('', '-- 2. Banque curatée multi-mécaniques (7 formats × 12 catégories)');

const allQuestions = [...CORE_QUESTIONS, ...SPECIAL_QUESTIONS];
for (const q of allQuestions) {
  lines.push(
    `insert into public.questions (category_id, type, difficulty, prompt_payload, solution_payload, explanation, locale) values (${sqlStr(
      q.categoryId
    )}, ${sqlStr(q.type)}::public.question_type, ${q.difficulty}, ${sqlJson(q.prompt)}, ${sqlJson(
      q.solution
    )}, ${sqlStr(q.explanation)}, 'fr');`
  );
}

lines.push('');

const outPath = resolve(process.cwd(), 'supabase/seed/seed.sql');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Generated ${outPath} with ${CATEGORIES.length} categories and ${allQuestions.length} questions.`);
