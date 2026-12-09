import type { QuestionRecord, VisualAsset } from '@/types/game';

/** PRNG déterministe (Mulberry32) afin que tous les joueurs reçoivent exactement les mêmes questions procédurales. */
export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Génère une question de calcul mental (saisie rapide numérique) */
export function generateMathQuickInput(seed: string, difficulty: 1 | 2 | 3 | 4 | 5 = 2): QuestionRecord {
  const rng = createSeededRng(`math_input_${seed}`);
  const variant = randInt(rng, 0, 3);

  if (variant === 0) {
    // Multiplication rapide
    const a = randInt(rng, difficulty <= 2 ? 6 : 12, difficulty <= 2 ? 15 : 24);
    const b = randInt(rng, 4, difficulty <= 2 ? 9 : 13);
    const ans = a * b;
    return {
      id: `proc_math_${seed}`,
      categoryId: 'maths',
      type: 'quick_input',
      difficulty,
      prompt: {
        question: `Combien font ${a} × ${b} ?`,
        inputMode: 'numeric',
        placeholder: 'Votre résultat',
      },
      solution: {
        acceptedAnswers: [String(ans)],
        displayAnswer: String(ans),
      },
      explanation: `${a} × ${b} = ${ans} (astuce : décomposez ${a} × 10 puis ajustez).`,
    };
  }

  if (variant === 1) {
    // Pourcentage rapide
    const percents = [10, 15, 20, 25, 30, 40, 50, 75];
    const p = percents[randInt(rng, 0, percents.length - 1)];
    const base = randInt(rng, 2, 16) * 20;
    const ans = Math.round((p / 100) * base);
    return {
      id: `proc_math_${seed}`,
      categoryId: 'maths',
      type: 'quick_input',
      difficulty,
      prompt: {
        question: `Combien font ${p}% de ${base} ?`,
        inputMode: 'numeric',
        placeholder: 'Nombre entier',
      },
      solution: {
        acceptedAnswers: [String(ans)],
        displayAnswer: String(ans),
      },
      explanation: `${p}% de ${base} = (${p} × ${base}) / 100 = ${ans}.`,
    };
  }

  if (variant === 2) {
    // Opération combinée (priorité opératoire)
    const a = randInt(rng, 5, 25);
    const b = randInt(rng, 3, 9);
    const c = randInt(rng, 3, 9);
    const ans = a + b * c;
    return {
      id: `proc_math_${seed}`,
      categoryId: 'maths',
      type: 'quick_input',
      difficulty,
      prompt: {
        question: `Calculez : ${a} + ${b} × ${c}`,
        inputMode: 'numeric',
        placeholder: 'Attention aux priorités',
      },
      solution: {
        acceptedAnswers: [String(ans)],
        displayAnswer: String(ans),
      },
      explanation: `La multiplication est prioritaire : ${b} × ${c} = ${b * c}, puis ${a} + ${b * c} = ${ans}.`,
    };
  }

  // Équation simple
  const x = randInt(rng, 4, 18);
  const mult = randInt(rng, 2, 6);
  const offset = randInt(rng, 3, 15);
  const total = mult * x + offset;
  return {
    id: `proc_math_${seed}`,
    categoryId: 'maths',
    type: 'quick_input',
    difficulty,
    prompt: {
      question: `Si ${mult}x + ${offset} = ${total}, que vaut x ?`,
      inputMode: 'numeric',
      placeholder: 'Valeur de x',
    },
    solution: {
      acceptedAnswers: [String(x)],
      displayAnswer: String(x),
    },
    explanation: `${mult}x = ${total} - ${offset} = ${total - offset}, donc x = ${total - offset} / ${mult} = ${x}.`,
  };
}

/** Génère une suite logique visuelle (sequence_cards) */
export function generateLogicSequence(seed: string, difficulty: 1 | 2 | 3 | 4 | 5 = 2): QuestionRecord {
  const rng = createSeededRng(`logic_seq_${seed}`);
  const patternType = randInt(rng, 0, 2);

  let seq: number[] = [];
  let nextVal = 0;
  let ruleText = '';

  if (patternType === 0) {
    // Progression à pas croissant (+d, +d+step, +d+2*step...)
    const start = randInt(rng, 2, 12);
    const baseStep = randInt(rng, 2, 5);
    const inc = randInt(rng, 1, 3);
    seq = [start];
    let cur = start;
    for (let i = 0; i < 4; i++) {
      cur += baseStep + i * inc;
      seq.push(cur);
    }
    nextVal = cur + baseStep + 4 * inc;
    ruleText = `On ajoute un pas croissant : +${baseStep}, +${baseStep + inc}, +${baseStep + 2 * inc}, +${baseStep + 3 * inc}, puis +${baseStep + 4 * inc}.`;
  } else if (patternType === 1) {
    // ×2 + k
    const start = randInt(rng, 2, 5);
    const k = randInt(rng, 1, 3);
    seq = [start];
    let cur = start;
    for (let i = 0; i < 3; i++) {
      cur = cur * 2 + k;
      seq.push(cur);
    }
    nextVal = cur * 2 + k;
    ruleText = `Chaque terme est obtenu en faisant (×2 + ${k}) sur le précédent.`;
  } else {
    // Fibonacci décalé
    const a = randInt(rng, 1, 6);
    const b = randInt(rng, 2, 7);
    seq = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
    nextVal = seq[3] + seq[4];
    ruleText = `Chaque nombre est la somme des deux précédents (${seq[3]} + ${seq[4]} = ${nextVal}).`;
  }

  const distractors = new Set<number>([nextVal]);
  const offsets = [-6, -4, -2, -1, 1, 2, 3, 4, 6, 8];
  while (distractors.size < 4) {
    const candidate = Math.max(1, nextVal + offsets[randInt(rng, 0, offsets.length - 1)]);
    distractors.add(candidate);
  }
  const choicesArr = shuffleWithRng(Array.from(distractors), rng);
  const correctIndex = choicesArr.indexOf(nextVal);

  const visual: VisualAsset = {
    kind: 'sequence_cards',
    tokens: [...seq.map(String), '?'],
  };

  return {
    id: `proc_logic_seq_${seed}`,
    categoryId: 'logique',
    type: 'visual_logic',
    difficulty,
    prompt: {
      question: 'Quel nombre complète logiquement cette suite ?',
      visual,
      choices: choicesArr.map(String) as [string, string, string, string],
    },
    solution: { correctIndex },
    explanation: ruleText,
  };
}

/** Génère une matrice de logique visuelle (3×3 formes / couleurs) */
export function generateVisualMatrix(seed: string, difficulty: 1 | 2 | 3 | 4 | 5 = 3): QuestionRecord {
  const rng = createSeededRng(`logic_mat_${seed}`);
  const shapes = shuffleWithRng(['circle', 'square', 'triangle', 'diamond'] as const, rng).slice(0, 3);
  const colors = shuffleWithRng(['#FF5A36', '#0EA5E9', '#10B981', '#F59E0B'], rng).slice(0, 3);
  const shapeNames: Record<string, string> = {
    circle: 'Cercle',
    square: 'Carré',
    triangle: 'Triangle',
    diamond: 'Losange',
  };
  const colorNames: Record<string, string> = {
    '#FF5A36': 'Corail',
    '#0EA5E9': 'Bleu',
    '#10B981': 'Vert',
    '#F59E0B': 'Or',
  };

  // Carré latin 3x3 : chaque ligne et chaque colonne possède les 3 formes et les 3 couleurs
  const cells: Array<{
    shape: 'circle' | 'square' | 'triangle' | 'diamond' | 'missing';
    color: string;
    count: number;
  }> = [];

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r === 2 && c === 2) {
        cells.push({ shape: 'missing', color: '#334155', count: 1 });
      } else {
        cells.push({
          shape: shapes[(r + c) % 3],
          color: colors[(r + 2 * c) % 3],
          count: 1,
        });
      }
    }
  }

  const targetShape = shapes[(2 + 2) % 3];
  const targetColor = colors[(2 + 4) % 3];
  const correctLabel = `${shapeNames[targetShape]} ${colorNames[targetColor]}`;

  const options = new Set<string>([correctLabel]);
  for (const s of shapes) {
    for (const col of colors) {
      if (options.size < 4) {
        const lbl = `${shapeNames[s]} ${colorNames[col]}`;
        if (lbl !== correctLabel && rng() > 0.35) options.add(lbl);
      }
    }
  }
  while (options.size < 4) {
    const s = shapes[randInt(rng, 0, 2)];
    const col = colors[randInt(rng, 0, 2)];
    options.add(`${shapeNames[s]} ${colorNames[col]}`);
  }

  const shuffled = shuffleWithRng(Array.from(options), rng);
  return {
    id: `proc_logic_mat_${seed}`,
    categoryId: 'logique',
    type: 'visual_logic',
    difficulty,
    prompt: {
      question: 'Quelle pièce manque pour compléter cette matrice logique ?',
      visual: { kind: 'pattern_matrix', cells },
      choices: shuffled as [string, string, string, string],
    },
    solution: { correctIndex: shuffled.indexOf(correctLabel) },
    explanation: `Chaque ligne et chaque colonne contient une seule fois chaque forme et chaque couleur : il manque le ${correctLabel.toLowerCase()}.`,
  };
}

/** Génère un lot varié de questions procédurales (Maths + Logique) */
export function generateProceduralBatch(seed: string, count: number): QuestionRecord[] {
  const results: QuestionRecord[] = [];
  for (let i = 0; i < count; i++) {
    const mod = i % 3;
    const diff = ((i % 3) + 2) as 2 | 3 | 4;
    if (mod === 0) results.push(generateMathQuickInput(`${seed}_${i}`, diff));
    else if (mod === 1) results.push(generateLogicSequence(`${seed}_${i}`, diff));
    else results.push(generateVisualMatrix(`${seed}_${i}`, diff));
  }
  return results;
}
