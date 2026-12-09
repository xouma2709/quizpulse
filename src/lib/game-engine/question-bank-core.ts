import type { QuestionRecord } from '@/types/game';

/**
 * Questions curatées : QCM (mcq), Vrai/Faux (true_false) et Saisie Rapide (quick_input)
 * Couvre les 12 catégories : Logique, Maths, Culture G, Géographie, Cinéma, People, Histoire, Sciences, Musique, Sport, Jeux Vidéo, Langue.
 */
export const CORE_QUESTIONS: QuestionRecord[] = [
  // ==================== LOGIQUE ====================
  {
    id: 'q_log_01',
    categoryId: 'logique',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Un escargot grimpe un mur de 10 mètres. Chaque jour il monte de 3 m et glisse de 2 m la nuit. En combien de jours atteint-il le sommet ?',
      choices: ['10 jours', '9 jours', '8 jours', '7 jours'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Au bout de 7 jours complets il est à 7 m. Le 8e jour, il monte de 3 m et atteint 10 m avant la nuit !',
  },
  {
    id: 'q_log_02',
    categoryId: 'logique',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Vous dépassez la personne en 2e position dans une course. À quelle place êtes-vous maintenant ?',
      choices: ['1re place', '2e place', '3e place', 'Ex-aequo 1er'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Si vous dépassez le 2e, vous prenez tout simplement sa 2e place (le 1er est toujours devant).',
  },
  {
    id: 'q_log_03',
    categoryId: 'logique',
    type: 'quick_input',
    difficulty: 2,
    prompt: {
      question: 'Une batte et une balle coûtent 1,10 € au total. La batte coûte 1,00 € de plus que la balle. Combien coûte la balle (en centimes) ?',
      inputMode: 'numeric',
      unit: 'centimes',
      placeholder: 'Ex: 10',
    },
    solution: { acceptedAnswers: ['5', '5 centimes', '0.05'], displayAnswer: '5 centimes' },
    explanation: 'Si la balle coûte 5 centimes, la batte coûte 1,05 €, et 1,05 + 0,05 = 1,10 € !',
  },
  {
    id: 'q_log_04',
    categoryId: 'logique',
    type: 'mcq',
    difficulty: 3,
    prompt: {
      question: 'Tous les Bloups sont des Zigs. Certains Zigs sont des Taks. Que peut-on affirmer avec certitude ?',
      choices: [
        'Tous les Bloups sont des Taks',
        'Certains Bloups sont des Taks',
        'Aucun Bloup n\'est un Tak',
        'On ne peut rien conclure entre Bloups et Taks',
      ],
    },
    solution: { correctIndex: 3 },
    explanation: 'Les Zigs qui sont des Taks peuvent très bien ne pas faire partie du sous-ensemble des Bloups.',
  },
  {
    id: 'q_log_05',
    categoryId: 'logique',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'Dans une année non bissextile, il y a exactement 7 mois qui comptent 31 jours.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! Janvier, mars, mai, juillet, août, octobre et décembre comptent tous 31 jours.',
  },
  {
    id: 'q_log_06',
    categoryId: 'logique',
    type: 'quick_input',
    difficulty: 3,
    prompt: {
      question: '5 machines produisent 5 objets en 5 minutes. Combien de minutes faut-il à 100 machines pour produire 100 objets ?',
      inputMode: 'numeric',
      unit: 'min',
      placeholder: 'Minutes',
    },
    solution: { acceptedAnswers: ['5', '5 minutes'], displayAnswer: '5 minutes' },
    explanation: 'Chaque machine met 5 minutes pour produire 1 objet : 100 machines en parallèle mettent donc toujours 5 minutes.',
  },

  // ==================== MATHS ====================
  {
    id: 'q_mat_01',
    categoryId: 'maths',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quelle est la somme des angles intérieurs d\'un pentagone ?',
      choices: ['360°', '540°', '720°', '450°'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Formule : (n - 2) × 180°. Pour un pentagone (n = 5) : 3 × 180° = 540°.',
  },
  {
    id: 'q_mat_02',
    categoryId: 'maths',
    type: 'true_false',
    difficulty: 1,
    prompt: {
      statement: 'Le nombre 2 est le seul nombre premier pair.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! Tout autre nombre pair est divisible par 2 et possède donc au moins 3 diviseurs.',
  },
  {
    id: 'q_mat_03',
    categoryId: 'maths',
    type: 'quick_input',
    difficulty: 2,
    prompt: {
      question: 'Quelle est la racine carrée de 196 ?',
      inputMode: 'numeric',
      placeholder: 'Nombre entier',
    },
    solution: { acceptedAnswers: ['14'], displayAnswer: '14' },
    explanation: '14 × 14 = 196.',
  },
  {
    id: 'q_mat_04',
    categoryId: 'maths',
    type: 'mcq',
    difficulty: 3,
    prompt: {
      question: 'Un article à 100 € augmente de 20 %, puis baisse de 20 %. Quel est son prix final ?',
      choices: ['100 €', '96 €', '98 €', '104 €'],
    },
    solution: { correctIndex: 1 },
    explanation: '100 × 1,20 = 120 €, puis 120 × 0,80 = 96 €.',
  },
  {
    id: 'q_mat_05',
    categoryId: 'maths',
    type: 'quick_input',
    difficulty: 3,
    prompt: {
      question: 'Que vaut 2 puissance 8 (2⁸) ?',
      inputMode: 'numeric',
      placeholder: 'Nombre entier',
    },
    solution: { acceptedAnswers: ['256'], displayAnswer: '256' },
    explanation: '2⁸ = 256 (c\'est aussi le nombre de valeurs possibles dans un octet !).',
  },

  // ==================== CULTURE GÉNÉRALE ====================
  {
    id: 'q_cg_01',
    categoryId: 'culture_g',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Quel peintre est l\'auteur du tableau « La Nuit étoilée » (1889) ?',
      choices: ['Claude Monet', 'Vincent van Gogh', 'Pablo Picasso', 'Paul Cézanne'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Vincent van Gogh a peint « La Nuit étoilée » depuis sa chambre de l\'asile de Saint-Rémy-de-Provence.',
  },
  {
    id: 'q_cg_02',
    categoryId: 'culture_g',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Combien de touches compte un piano moderne standard ?',
      choices: ['76', '84', '88', '92'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Un piano standard possède 88 touches : 52 blanches et 36 noires.',
  },
  {
    id: 'q_cg_03',
    categoryId: 'culture_g',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'La tour Eiffel grandit de plusieurs centimètres en été sous l\'effet de la chaleur.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! La dilatation thermique du fer puddlé peut faire gagner jusqu\'à 15 cm à la tour Eiffel en été.',
  },
  {
    id: 'q_cg_04',
    categoryId: 'culture_g',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel est le symbole chimique de l\'or dans le tableau périodique ?',
      choices: ['Ag', 'Or', 'Au', 'Gd'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Au vient du latin « aurum » (l\'or), tandis que Ag correspond à l\'argent (« argentum »).',
  },
  {
    id: 'q_cg_05',
    categoryId: 'culture_g',
    type: 'quick_input',
    difficulty: 2,
    prompt: {
      question: 'Dans la mythologie grecque, quel dieu règne sur les océans ?',
      inputMode: 'text',
      placeholder: 'Nom du dieu',
    },
    solution: { acceptedAnswers: ['poseidon', 'posseidon'], displayAnswer: 'Poséidon' },
    explanation: 'Poséidon (Neptune chez les Romains) règne sur les mers et brandit son célèbre trident.',
  },
  {
    id: 'q_cg_06',
    categoryId: 'culture_g',
    type: 'mcq',
    difficulty: 3,
    prompt: {
      question: 'Quel pays a inventé l\'imprimerie à caractères mobiles en métal au XVe siècle en Europe ?',
      choices: ['L\'Italie', 'La France', 'L\'Allemagne', 'Les Pays-Bas'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Johannes Gutenberg a mis au point sa presse à Mayence (Allemagne) vers 1450.',
  },

  // ==================== GÉOGRAPHIE ====================
  {
    id: 'q_geo_01',
    categoryId: 'geographie',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quelle est la capitale de l\'Australie ?',
      choices: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Canberra a été choisie en 1908 comme compromis entre les deux grandes rivales Sydney et Melbourne.',
  },
  {
    id: 'q_geo_02',
    categoryId: 'geographie',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'Le plus long fleuve d\'Europe est la Volga.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! La Volga mesure environ 3 530 km, devant le Danube (2 850 km).',
  },
  {
    id: 'q_geo_03',
    categoryId: 'geographie',
    type: 'quick_input',
    difficulty: 2,
    prompt: {
      question: 'Quelle est la capitale du Canada ?',
      inputMode: 'text',
      placeholder: 'Nom de la ville',
    },
    solution: { acceptedAnswers: ['ottawa'], displayAnswer: 'Ottawa' },
    explanation: 'Ottawa, en Ontario, est la capitale fédérale du Canada (et non Toronto ni Montréal).',
  },
  {
    id: 'q_geo_04',
    categoryId: 'geographie',
    type: 'mcq',
    difficulty: 3,
    prompt: {
      question: 'Quel pays possède le plus grand nombre de fuseaux horaires (territoires d\'outre-mer inclus) ?',
      choices: ['La Russie', 'Les États-Unis', 'La France', 'La Chine'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Grâce à ses territoires répartis sur tous les océans, la France couvre 12 fuseaux horaires !',
  },
  {
    id: 'q_geo_05',
    categoryId: 'geographie',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Dans quel pays se trouve la cité antique de Pétra ?',
      choices: ['Égypte', 'Jordanie', 'Maroc', 'Liban'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Pétra, la célèbre cité nabatéenne sculptée dans la roche rose, se trouve en Jordanie.',
  },

  // ==================== CINÉMA & SÉRIES ====================
  {
    id: 'q_cin_01',
    categoryId: 'cinema',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Qui a réalisé le film « Inception » (2010) ?',
      choices: ['Denis Villeneuve', 'Christopher Nolan', 'Ridley Scott', 'David Fincher'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Christopher Nolan a écrit et réalisé « Inception », avec Leonardo DiCaprio dans le rôle de Dom Cobb.',
  },
  {
    id: 'q_cin_02',
    categoryId: 'cinema',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel film sud-coréen est devenu le premier film non anglophone à remporter l\'Oscar du Meilleur Film ?',
      choices: ['Oldboy', 'Parasite', 'Dernier train pour Busan', 'Memories of Murder'],
    },
    solution: { correctIndex: 1 },
    explanation: '« Parasite » de Bong Joon-ho a marqué l\'histoire aux Oscars 2020 avec 4 statuettes majeures.',
  },
  {
    id: 'q_cin_03',
    categoryId: 'cinema',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'Dans la série « Breaking Bad », le pseudonyme de Walter White est « Heisenberg ».',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! C\'est un hommage au physicien allemand Werner Heisenberg, prix Nobel de physique.',
  },
  {
    id: 'q_cin_04',
    categoryId: 'cinema',
    type: 'quick_input',
    difficulty: 2,
    prompt: {
      question: 'Quel acteur incarne Iron Man / Tony Stark dans le Marvel Cinematic Universe ?',
      inputMode: 'text',
      placeholder: 'Prénom et Nom',
    },
    solution: {
      acceptedAnswers: ['robert downey jr', 'robert downey junior', 'downey jr', 'robert downey'],
      displayAnswer: 'Robert Downey Jr.',
    },
    explanation: 'Robert Downey Jr. a lancé le MCU en 2008 avec le premier « Iron Man ».',
  },
  {
    id: 'q_cin_05',
    categoryId: 'cinema',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel studio japonais a produit « Le Voyage de Chihiro » et « Mon Voisin Totoro » ?',
      choices: ['Toei Animation', 'Studio Ghibli', 'Madhouse', 'MAPPA'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Le Studio Ghibli a été cofondé par Hayao Miyazaki et Isao Takahata en 1985.',
  },
  {
    id: 'q_cin_06',
    categoryId: 'cinema',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Dans « Le Seigneur des Anneaux », quel personnage prononce « Vous ne passerez pas ! » ?',
      choices: ['Aragorn', 'Gandalf', 'Saroumane', 'Frodon'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Gandalf le Gris affronte le Balrog sur le pont de Khazad-dûm dans « La Communauté de l\'Anneau ».',
  },

  // ==================== PEOPLE & POP CULTURE ====================
  {
    id: 'q_pep_01',
    categoryId: 'people',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Quel est le véritable prénom de la chanteuse Rihanna ?',
      choices: ['Robyn', 'Rachel', 'Regina', 'Rihanna'],
    },
    solution: { correctIndex: 0 },
    explanation: 'Son nom complet est Robyn Rihanna Fenty — Rihanna est en fait son deuxième prénom !',
  },
  {
    id: 'q_pep_02',
    categoryId: 'people',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel acteur français a remporté l\'Oscar du Meilleur Acteur en 2012 pour « The Artist » ?',
      choices: ['Omar Sy', 'Vincent Cassel', 'Jean Dujardin', 'Gilles Lellouche'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Jean Dujardin est le premier acteur français à avoir remporté l\'Oscar du Meilleur Acteur.',
  },
  {
    id: 'q_pep_03',
    categoryId: 'people',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'Beyoncé est l\'artiste la plus récompensée de l\'histoire des Grammy Awards.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! Beyoncé a dépassé le record historique de Georg Solti (31 Grammys) dès 2023.',
  },
  {
    id: 'q_pep_04',
    categoryId: 'people',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quelle célèbre chanteuse a baptisé sa tournée mondiale record « The Eras Tour » ?',
      choices: ['Dua Lipa', 'Taylor Swift', 'Billie Eilish', 'Ariana Grande'],
    },
    solution: { correctIndex: 1 },
    explanation: '« The Eras Tour » de Taylor Swift est devenue la première tournée de l\'histoire à dépasser le milliard de dollars.',
  },
  {
    id: 'q_pep_05',
    categoryId: 'people',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel acteur joue Paul Atréides dans « Dune » et Willy Wonka dans « Wonka » ?',
      choices: ['Tom Holland', 'Timothée Chalamet', 'Austin Butler', 'Jacob Elordi'],
    },
    solution: { correctIndex: 1 },
    explanation: 'L\'acteur franco-américain Timothée Chalamet incarne ces deux rôles phares.',
  },
  {
    id: 'q_pep_06',
    categoryId: 'people',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'Leonardo DiCaprio a remporté son premier Oscar dès 1998 grâce à « Titanic ».',
    },
    solution: { correctBoolean: false },
    explanation: 'Faux ! Il n\'était même pas nommé pour « Titanic » et a attendu 2016 pour gagner avec « The Revenant ».',
  },

  // ==================== HISTOIRE ====================
  {
    id: 'q_his_01',
    categoryId: 'histoire',
    type: 'quick_input',
    difficulty: 1,
    prompt: {
      question: 'En quelle année a eu lieu la chute du mur de Berlin ?',
      inputMode: 'numeric',
      placeholder: 'Ex: 1989',
    },
    solution: { acceptedAnswers: ['1989'], displayAnswer: '1989' },
    explanation: 'Le mur de Berlin est tombé dans la nuit du 9 au 10 novembre 1989.',
  },
  {
    id: 'q_his_02',
    categoryId: 'histoire',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quelle reine d\'Égypte fut alliée à Jules César puis à Marc Antoine ?',
      choices: ['Néfertiti', 'Cléopâtre VII', 'Hatchepsout', 'Isis'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Cléopâtre VII fut la dernière souveraine de la dynastie lagide en Égypte antique.',
  },
  {
    id: 'q_his_03',
    categoryId: 'histoire',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'L\'université d\'Oxford est plus ancienne que l\'Empire aztèque.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! L\'enseignement à Oxford remonte à 1096, alors que Tenochtitlán (capitale aztèque) fut fondée en 1325.',
  },
  {
    id: 'q_his_04',
    categoryId: 'histoire',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel roi de France était surnommé le « Roi-Soleil » ?',
      choices: ['François Ier', 'Henri IV', 'Louis XIV', 'Louis XVI'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Louis XIV a régné 72 ans (1643–1715), le plus long règne documenté d\'un monarque européen.',
  },

  // ==================== SCIENCES & TECH ====================
  {
    id: 'q_sci_01',
    categoryId: 'sciences',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Quelle planète du Système solaire possède les anneaux les plus spectaculaires ?',
      choices: ['Jupiter', 'Saturne', 'Uranus', 'Neptune'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Les anneaux de Saturne sont principalement constitués de milliards de particules de glace et de roche.',
  },
  {
    id: 'q_sci_02',
    categoryId: 'sciences',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'La lumière du Soleil met environ 8 minutes pour atteindre la Terre.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! À environ 300 000 km/s sur 150 millions de km, la lumière met précisément ~8 min 20 s.',
  },
  {
    id: 'q_sci_03',
    categoryId: 'sciences',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel organe du corps humain consomme proportionnellement le plus d\'énergie (environ 20 % du glucose) ?',
      choices: ['Le cœur', 'Le foie', 'Le cerveau', 'Les muscles'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Bien qu\'il ne représente que ~2 % du poids du corps, le cerveau consomme près de 20 % de son énergie.',
  },
  {
    id: 'q_sci_04',
    categoryId: 'sciences',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Qui est considérée comme la première programmeuse informatique de l\'histoire ?',
      choices: ['Marie Curie', 'Ada Lovelace', 'Grace Hopper', 'Margaret Hamilton'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Ada Lovelace a rédigé en 1843 le premier algorithme destiné à la machine analytique de Charles Babbage.',
  },
  {
    id: 'q_sci_05',
    categoryId: 'sciences',
    type: 'quick_input',
    difficulty: 2,
    prompt: {
      question: 'Combien de chromosomes possède une cellule humaine normale ?',
      inputMode: 'numeric',
      placeholder: 'Ex: 46',
    },
    solution: { acceptedAnswers: ['46'], displayAnswer: '46' },
    explanation: 'L\'être humain possède 23 paires de chromosomes, soit 46 chromosomes au total.',
  },

  // ==================== MUSIQUE ====================
  {
    id: 'q_mus_01',
    categoryId: 'musique',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Quel duo français casqué a composé « Get Lucky » et « One More Time » ?',
      choices: ['Justice', 'Air', 'Daft Punk', 'Phoenix'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Thomas Bangalter et Guy-Manuel de Homem-Christo ont formé Daft Punk de 1993 à 2021.',
  },
  {
    id: 'q_mus_02',
    categoryId: 'musique',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'De quel pays est originaire le groupe ABBA ?',
      choices: ['Norvège', 'Suède', 'Danemark', 'Finlande'],
    },
    solution: { correctIndex: 1 },
    explanation: 'ABBA est un groupe pop suédois fondé à Stockholm en 1972, vainqueur de l\'Eurovision 1974 avec « Waterloo ».',
  },
  {
    id: 'q_mus_03',
    categoryId: 'musique',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'L\'album « Thriller » de Michael Jackson est l\'album le plus vendu de tous les temps.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! Sorti en 1982, « Thriller » dépasse les 65 à 70 millions d\'exemplaires vendus dans le monde.',
  },
  {
    id: 'q_mus_04',
    categoryId: 'musique',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel artiste belge est l\'auteur de « Papaoutai » et « Formidable » ?',
      choices: ['Angèle', 'Stromae', 'Damso', 'Loïc Nottet'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Stromae (Paul Van Haver) a connu un succès mondial avec son album « Racine carrée » (2013).',
  },

  // ==================== SPORT ====================
  {
    id: 'q_spo_01',
    categoryId: 'sport',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Quel joueur de tennis détient le record de titres à Roland-Garros (14 sacres) ?',
      choices: ['Roger Federer', 'Novak Djokovic', 'Rafael Nadal', 'Björn Borg'],
    },
    solution: { correctIndex: 2 },
    explanation: 'Rafael Nadal, surnommé le roi de la terre battue, a remporté Roland-Garros à 14 reprises entre 2005 et 2022.',
  },
  {
    id: 'q_spo_02',
    categoryId: 'sport',
    type: 'quick_input',
    difficulty: 1,
    prompt: {
      question: 'Combien de joueurs d\'une même équipe de football sont sur le terrain au coup d\'envoi ?',
      inputMode: 'numeric',
      placeholder: 'Nombre',
    },
    solution: { acceptedAnswers: ['11'], displayAnswer: '11' },
    explanation: 'Une équipe de football aligne 11 joueurs sur le terrain (1 gardien + 10 joueurs de champ).',
  },
  {
    id: 'q_spo_03',
    categoryId: 'sport',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel pays a remporté la Coupe du monde de football 2022 au Qatar ?',
      choices: ['France', 'Brésil', 'Argentine', 'Croatie'],
    },
    solution: { correctIndex: 2 },
    explanation: 'L\'Argentine de Lionel Messi a battu la France aux tirs au but après une finale légendaire (3-3).',
  },
  {
    id: 'q_spo_04',
    categoryId: 'sport',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'Usain Bolt détient toujours le record du monde du 100 mètres en 9,58 secondes.',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! Usain Bolt a établi ce chrono mythique aux Mondiaux de Berlin en août 2009.',
  },

  // ==================== JEUX VIDÉO & GEEK ====================
  {
    id: 'q_jv_01',
    categoryId: 'jeux_video',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Quel jeu vidéo est le plus vendu de tous les temps (plus de 300 millions d\'exemplaires) ?',
      choices: ['GTA V', 'Minecraft', 'Tetris', 'Wii Sports'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Créé par Markus « Notch » Persson (Mojang), Minecraft trône en tête des ventes mondiales.',
  },
  {
    id: 'q_jv_02',
    categoryId: 'jeux_video',
    type: 'mcq',
    difficulty: 1,
    prompt: {
      question: 'Comment s\'appelle le héros jouable vêtu de vert dans « The Legend of Zelda » ?',
      choices: ['Zelda', 'Link', 'Ganondorf', 'Sora'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Zelda est la princesse ! Le héros courageux que l\'on contrôle s\'appelle Link.',
  },
  {
    id: 'q_jv_03',
    categoryId: 'jeux_video',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'Mario s\'appelait à l\'origine « Jumpman » dans sa première apparition dans Donkey Kong (1981).',
    },
    solution: { correctBoolean: true },
    explanation: 'Vrai ! Il a ensuite été renommé Mario en clin d\'œil à Mario Segale, le propriétaire des locaux de Nintendo of America.',
  },
  {
    id: 'q_jv_04',
    categoryId: 'jeux_video',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Quel studio français a créé les licences « Assassin\'s Creed » et « Rayman » ?',
      choices: ['Ankama', 'Ubisoft', 'Quantic Dream', 'Arkane'],
    },
    solution: { correctIndex: 1 },
    explanation: 'Ubisoft a été fondé en Bretagne en 1986 par les cinq frères Guillemot.',
  },

  // ==================== LANGUE & MOTS ====================
  {
    id: 'q_lan_01',
    categoryId: 'langue',
    type: 'mcq',
    difficulty: 2,
    prompt: {
      question: 'Lequel de ces mots est un palindrome (se lit identiquement à l\'endroit et à l\'envers) ?',
      choices: ['Kayak', 'Pirogue', 'Canoë', 'Radeau'],
    },
    solution: { correctIndex: 0 },
    explanation: 'K-A-Y-A-K se lit exactement de la même manière dans les deux sens !',
  },
  {
    id: 'q_lan_02',
    categoryId: 'langue',
    type: 'quick_input',
    difficulty: 2,
    prompt: {
      question: 'Trouvez l\'anagramme du mot « CHIEN » désignant une petite cavité dans un mur (5 lettres) :',
      inputMode: 'text',
      placeholder: 'Mot de 5 lettres',
    },
    solution: { acceptedAnswers: ['niche'], displayAnswer: 'NICHE' },
    explanation: 'CHIEN et NICHE utilisent exactement les mêmes 5 lettres !',
  },
  {
    id: 'q_lan_03',
    categoryId: 'langue',
    type: 'mcq',
    difficulty: 3,
    prompt: {
      question: 'Que signifie l\'adjectif « amphigourique » ?',
      choices: [
        'Qui vit à la fois sur terre et dans l\'eau',
        'Confus, obscur et volontairement compliqué',
        'D\'une extrême beauté architecturale',
        'Qui porte bonheur lors d\'un voyage',
      ],
    },
    solution: { correctIndex: 1 },
    explanation: 'Un discours amphigourique est volontairement confus, alambiqué ou burlesque.',
  },
  {
    id: 'q_lan_04',
    categoryId: 'langue',
    type: 'true_false',
    difficulty: 2,
    prompt: {
      statement: 'En français, le mot « amour » est toujours masculin, au singulier comme au pluriel.',
    },
    solution: { correctBoolean: false },
    explanation: 'Faux ! Comme « délice » et « orgue », « amour » est masculin au singulier mais traditionnellement féminin au pluriel (de folles amours).',
  },
];
