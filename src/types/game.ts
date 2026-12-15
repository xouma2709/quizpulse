export type QuestionType =
  | 'mcq'
  | 'true_false'
  | 'quick_input'
  | 'slider_estimate'
  | 'ordering'
  | 'geo_pin'
  | 'visual_logic';

export type GameMode =
  | 'private'
  | 'duel_1v1'
  | 'arena'
  | 'battle_royale'
  | 'daily'
  | 'solo';

export type MatchStatus = 'lobby' | 'playing' | 'finished';

export type CategoryId =
  | 'logique'
  | 'maths'
  | 'culture_g'
  | 'geographie'
  | 'cinema'
  | 'people'
  | 'histoire'
  | 'sciences'
  | 'musique'
  | 'sport'
  | 'jeux_video'
  | 'langue';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  emoji: string;
  color: string;
  isProcedural?: boolean;
}

// ============================================================
// Payloads polymorphes pour les 7 mécaniques de questions
// ============================================================

export interface McqPrompt {
  question: string;
  choices: [string, string, string, string];
  subtitle?: string;
  visualEmoji?: string;
}
export interface McqSolution {
  correctIndex: number;
}

export interface TrueFalsePrompt {
  statement: string;
  subtitle?: string;
  visualEmoji?: string;
}
export interface TrueFalseSolution {
  correctBoolean: boolean;
}

export interface QuickInputPrompt {
  question: string;
  inputMode: 'numeric' | 'text';
  placeholder?: string;
  unit?: string;
  hint?: string;
}
export interface QuickInputSolution {
  acceptedAnswers: string[];
  displayAnswer: string;
}

export interface SliderEstimatePrompt {
  question: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  subtitle?: string;
}
export interface SliderEstimateSolution {
  target: number;
  tolerance: number;
}

export interface OrderingItem {
  id: string;
  label: string;
  sublabel?: string;
}
export interface OrderingPrompt {
  question: string;
  directionLabel: string; // ex: "Du plus ancien au plus récent"
  items: OrderingItem[];
}
export interface OrderingSolution {
  correctOrder: string[]; // IDs dans le bon ordre
  labelsByValue?: Record<string, string>; // ex: { a: "1994", b: "2001" }
}

export interface GeoPinPrompt {
  question: string;
  region: 'world' | 'europe';
  hint?: string;
}
export interface GeoPinSolution {
  lat: number;
  lng: number;
  placeName: string;
  maxRadiusKm: number;
}

export type VisualAsset =
  | {
      kind: 'flag';
      orientation: 'vertical' | 'horizontal' | 'cross' | 'circle' | 'nordic';
      colors: string[];
      accent?: string;
    }
  | {
      kind: 'emoji_rebus';
      emojis: string;
      tag: string;
    }
  | {
      kind: 'pattern_matrix';
      cells: Array<{
        shape: 'circle' | 'square' | 'triangle' | 'diamond' | 'star' | 'missing';
        color: string;
        count: number;
        rotation?: number;
      }>;
    }
  | {
      kind: 'sequence_cards';
      tokens: string[];
    };

export interface VisualLogicPrompt {
  question: string;
  visual: VisualAsset;
  choices: [string, string, string, string];
}
export interface VisualLogicSolution {
  correctIndex: number;
}

export type PromptPayload =
  | McqPrompt
  | TrueFalsePrompt
  | QuickInputPrompt
  | SliderEstimatePrompt
  | OrderingPrompt
  | GeoPinPrompt
  | VisualLogicPrompt;

export type SolutionPayload =
  | McqSolution
  | TrueFalseSolution
  | QuickInputSolution
  | SliderEstimateSolution
  | OrderingSolution
  | GeoPinSolution
  | VisualLogicSolution;

export interface QuestionRecord {
  id: string;
  categoryId: CategoryId;
  type: QuestionType;
  difficulty: 1 | 2 | 3 | 4 | 5;
  prompt: PromptPayload;
  solution: SolutionPayload;
  explanation: string;
}

// ============================================================
// Réponses joueur polymorphes
// ============================================================

export type AnswerPayload =
  | { type: 'mcq'; choiceIndex: number }
  | { type: 'visual_logic'; choiceIndex: number }
  | { type: 'true_false'; value: boolean }
  | { type: 'quick_input'; text: string }
  | { type: 'slider_estimate'; value: number }
  | { type: 'ordering'; order: string[] }
  | { type: 'geo_pin'; lat: number; lng: number };

export interface AnswerEvaluation {
  isCorrect: boolean;
  accuracy: number; // 0..1
  pointsAwarded: number;
  responseTimeMs: number;
  streak: number;
  distanceKm?: number;
  deltaValue?: number;
}

// ============================================================
// Joueurs, Profils & Parties temps réel
// ============================================================

export interface PlayerProfile {
  id: string;
  username: string;
  avatarEmoji: string;
  avatarColor: string;
  eloRating: number;
  crowns: number;
  xp: number;
  gamesPlayed: number;
  gamesWon: number;
  dailyStreak: number;
  lastDailyDate?: string | null;
  categoryStats: Record<string, { played: number; correct: number }>;
  isGuest: boolean;
}

export interface MatchSettings {
  categories: CategoryId[]; // vide = toutes les catégories
  types: QuestionType[]; // vide = toutes les mécaniques
  totalRounds: number;
  durationSec: number;
  includeProcedural: boolean;
  fillWithBots?: boolean;
}

export interface MatchPlayer {
  playerId: string;
  username: string;
  avatarEmoji: string;
  avatarColor: string;
  isBot: boolean;
  score: number;
  streak: number;
  bestStreak: number;
  lives: number;
  isEliminated: boolean;
  isReady: boolean;
  eloBefore: number;
  eloDelta: number;
  rank?: number;
  hasAnsweredCurrent?: boolean;
  lastPoints?: number;
  lastCorrect?: boolean;
}

export interface RoundPlayerAnswer {
  playerId: string;
  username: string;
  avatarEmoji: string;
  avatarColor: string;
  answered: boolean;
  answer?: AnswerPayload;
  isCorrect: boolean;
  accuracy: number;
  pointsAwarded: number;
  responseTimeMs: number;
}

export interface ActiveRoundState {
  id: string;
  roundIndex: number;
  totalRounds: number;
  categoryId: CategoryId;
  type: QuestionType;
  difficulty: 1 | 2 | 3 | 4 | 5;
  prompt: PromptPayload;
  durationSec: number;
  startedAt: number; // epoch ms
  endsAt: number; // epoch ms
  revealed: boolean;
  revealedAt?: number; // epoch ms (sert de référence au timer de 15s entre les questions)
  solution?: SolutionPayload;
  explanation?: string;
  answeredCount: number;
  activePlayersCount: number;
  playerAnswers?: RoundPlayerAnswer[];
}

export interface MatchState {
  id: string;
  mode: GameMode;
  code?: string;
  hostId: string;
  status: MatchStatus;
  settings: MatchSettings;
  currentRound: number;
  totalRounds: number;
  players: MatchPlayer[];
  activeRound?: ActiveRoundState;
  rematchMatchId?: string;
  reactions: Array<{ id: string; playerId: string; username: string; emoji: string; ts: number }>;
}

export interface DailyLeaderboardEntry {
  userId: string;
  username: string;
  avatarEmoji: string;
  avatarColor: string;
  score: number;
  correctCount: number;
  resultsGrid: string;
  completedAt: string;
}

export interface GlobalLeaderboardEntry {
  userId: string;
  username: string;
  avatarEmoji: string;
  avatarColor: string;
  eloRating: number;
  crowns: number;
  xp: number;
  gamesPlayed: number;
  gamesWon: number;
  dailyStreak: number;
}
