import type { CategoryId, CategoryMeta, QuestionType } from '@/types/game';

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'logique',
    name: 'Logique & Énigmes',
    shortName: 'Logique',
    description: 'Suites, intrus, matrices visuelles et déductions éclair',
    emoji: '🧩',
    color: '#0EA5E9',
    isProcedural: true,
  },
  {
    id: 'maths',
    name: 'Maths & Calcul',
    shortName: 'Maths',
    description: 'Calcul mental, pourcentages, suites et géométrie',
    emoji: '📐',
    color: '#F59E0B',
    isProcedural: true,
  },
  {
    id: 'culture_g',
    name: 'Culture Générale',
    shortName: 'Culture G',
    description: 'Incontournables, records du monde, arts et société',
    emoji: '🦉',
    color: '#FF5A36',
  },
  {
    id: 'geographie',
    name: 'Géographie',
    shortName: 'Géo',
    description: 'Cartes interactives, capitales, drapeaux et monuments',
    emoji: '🌍',
    color: '#10B981',
  },
  {
    id: 'cinema',
    name: 'Cinéma & Séries',
    shortName: 'Cinéma',
    description: 'Réalisateurs, films cultes, box-office et rébus émojis',
    emoji: '🎬',
    color: '#EF4444',
  },
  {
    id: 'people',
    name: 'People & Pop Culture',
    shortName: 'People',
    description: 'Célébrités, récompenses, tendances et faits marquants',
    emoji: '🌟',
    color: '#F97316',
  },
  {
    id: 'histoire',
    name: 'Histoire',
    shortName: 'Histoire',
    description: 'Dates clés, chronologies, civilisations et figures célèbres',
    emoji: '🏛️',
    color: '#D97706',
  },
  {
    id: 'sciences',
    name: 'Sciences & Tech',
    shortName: 'Sciences',
    description: 'Espace, biologie, physique, chimie et informatique',
    emoji: '🔬',
    color: '#06B6D4',
  },
  {
    id: 'musique',
    name: 'Musique',
    shortName: 'Musique',
    description: 'Artistes, tubes internationaux, albums et paroles',
    emoji: '🎧',
    color: '#EC4899',
  },
  {
    id: 'sport',
    name: 'Sport',
    shortName: 'Sport',
    description: 'Football, JO, tennis, records et légendes sportives',
    emoji: '🏆',
    color: '#22C55E',
  },
  {
    id: 'jeux_video',
    name: 'Jeux Vidéo & Geek',
    shortName: 'Gaming',
    description: 'Licences cultes, consoles, dates de sortie et univers',
    emoji: '🎮',
    color: '#3B82F6',
  },
  {
    id: 'langue',
    name: 'Langue & Mots',
    shortName: 'Mots',
    description: 'Anagrammes, expressions, étymologie et pièges du français',
    emoji: '✍️',
    color: '#14B8A6',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>
);

export const QUESTION_TYPE_META: Record<
  QuestionType,
  { label: string; shortLabel: string; emoji: string; description: string }
> = {
  mcq: {
    label: 'QCM Express',
    shortLabel: 'QCM',
    emoji: '⚡',
    description: '4 choix, le plus rapide rafle le jackpot',
  },
  true_false: {
    label: 'Vrai ou Faux',
    shortLabel: 'Vrai/Faux',
    emoji: '⚖️',
    description: 'Manche éclair en 10 secondes chrono',
  },
  quick_input: {
    label: 'Saisie Rapide',
    shortLabel: 'Saisie',
    emoji: '⌨️',
    description: 'Calcul mental ou réponse courte directe',
  },
  slider_estimate: {
    label: 'Estimation Curseur',
    shortLabel: 'Curseur',
    emoji: '🎯',
    description: 'Plus vous êtes proche de la cible, plus vous marquez',
  },
  ordering: {
    label: 'Remise en Ordre',
    shortLabel: 'Ordre',
    emoji: '📶',
    description: 'Classez les 4 éléments dans le bon ordre',
  },
  geo_pin: {
    label: 'Pin sur la Carte',
    shortLabel: 'Carte',
    emoji: '📍',
    description: 'Pointez le lieu exact sur la carte interactive',
  },
  visual_logic: {
    label: 'Défi Visuel',
    shortLabel: 'Visuel',
    emoji: '👁️',
    description: 'Drapeaux, rébus cinéma et matrices de logique',
  },
};

export const AVATAR_EMOJIS = [
  '⚡', '🦊', '🦁', '🐙', '🦉', '🐼', '🐯', '🚀', '🔥', '🎯', '🧠', '👑', '🐉', '🦈', '🦅', '🤖',
];

export const AVATAR_COLORS = [
  '#FF5A36', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#14B8A6', '#F97316', '#3B82F6',
];

export function getLeagueForElo(elo: number): { name: string; emoji: string; color: string; nextElo: number } {
  if (elo >= 1600) return { name: 'Légende', emoji: '👑', color: '#F59E0B', nextElo: 2000 };
  if (elo >= 1400) return { name: 'Diamant', emoji: '💎', color: '#38BDF8', nextElo: 1600 };
  if (elo >= 1200) return { name: 'Platine', emoji: '🛡️', color: '#2DD4BF', nextElo: 1400 };
  if (elo >= 1050) return { name: 'Or', emoji: '🥇', color: '#FBBF24', nextElo: 1200 };
  if (elo >= 920) return { name: 'Argent', emoji: '🥈', color: '#CBD5E1', nextElo: 1050 };
  return { name: 'Bronze', emoji: '🥉', color: '#D97706', nextElo: 920 };
}
