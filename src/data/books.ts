import type { BookMeta, DemoTopic, SubjectName } from '../types';

export const SUBJECT_BOOKS: BookMeta[] = [
  {
    id: 'history',
    subject: 'History',
    defaultClass: 'Class 12',
    coverColor: '#542B40',
    spineAccent: '#D4AF67',
    tagline: 'Empires, revolutions, archives, and turning points.',
    romanIndex: 'I',
    emblem: 'scroll',
  },
  {
    id: 'economics',
    subject: 'Economics',
    defaultClass: 'Class 12',
    coverColor: '#173D35',
    spineAccent: '#D4AF67',
    tagline: 'Markets, policy levers, equilibrium, and national income.',
    romanIndex: 'II',
    emblem: 'scales',
  },
  {
    id: 'biology',
    subject: 'Biology',
    defaultClass: 'Class 12',
    coverColor: '#1F4A3A',
    spineAccent: '#D4AF67',
    tagline: 'Cells, genetics, physiology, and ecological systems.',
    romanIndex: 'III',
    emblem: 'leaf',
  },
  {
    id: 'physics',
    subject: 'Physics',
    defaultClass: 'Class 12',
    coverColor: '#23324A',
    spineAccent: '#D4AF67',
    tagline: 'Mechanics, fields, optics, and quantum principles.',
    romanIndex: 'IV',
    emblem: 'atom',
  },
  {
    id: 'chemistry',
    subject: 'Chemistry',
    defaultClass: 'Class 11',
    coverColor: '#3E2B4D',
    spineAccent: '#D4AF67',
    tagline: 'Bonds, reactions, thermodynamics, and organic pathways.',
    romanIndex: 'V',
    emblem: 'flask',
  },
  {
    id: 'mathematics',
    subject: 'Mathematics',
    defaultClass: 'Class 12',
    coverColor: '#4A3122',
    spineAccent: '#D4AF67',
    tagline: 'Calculus, vectors, matrices, and rigorous proof.',
    romanIndex: 'VI',
    emblem: 'compass',
  },
  {
    id: 'geography',
    subject: 'Geography',
    defaultClass: 'Class 11',
    coverColor: '#26443F',
    spineAccent: '#D4AF67',
    tagline: 'Landforms, monsoons, resources, and human settlements.',
    romanIndex: 'VII',
    emblem: 'globe',
  },
  {
    id: 'computer-science',
    subject: 'Computer Science',
    defaultClass: 'Class 12',
    coverColor: '#243038',
    spineAccent: '#D4AF67',
    tagline: 'Algorithms, data structures, SQL, and networks.',
    romanIndex: 'VIII',
    emblem: 'circuit',
  },
  {
    id: 'political-science',
    subject: 'Political Science',
    defaultClass: 'Class 11',
    coverColor: '#5B2A30',
    spineAccent: '#D4AF67',
    tagline: 'Constitutions, governance, rights, and global politics.',
    romanIndex: 'IX',
    emblem: 'pillar',
  },
  {
    id: 'sociology',
    subject: 'Sociology',
    defaultClass: 'Class 11',
    coverColor: '#4A3A28',
    spineAccent: '#D4AF67',
    tagline: 'Institutions, social change, culture, and structure.',
    romanIndex: 'X',
    emblem: 'users',
  },
  {
    id: 'business-studies',
    subject: 'Business Studies',
    defaultClass: 'Class 12',
    coverColor: '#3A2E25',
    spineAccent: '#D4AF67',
    tagline: 'Management functions, finance, and marketing strategy.',
    romanIndex: 'XI',
    emblem: 'briefcase',
  },
  {
    id: 'english',
    subject: 'English',
    defaultClass: 'Class 12',
    coverColor: '#462632',
    spineAccent: '#D4AF67',
    tagline: 'Literature, rhetoric, comprehension, and composition.',
    romanIndex: 'XII',
    emblem: 'quill',
  },
];

export const SUBJECT_LIST: SubjectName[] = SUBJECT_BOOKS.map((b) => b.subject);

export function getBookBySubject(subject: SubjectName): BookMeta {
  return SUBJECT_BOOKS.find((b) => b.subject === subject) ?? SUBJECT_BOOKS[0];
}

export const DEMO_TOPICS: DemoTopic[] = [
  {
    subject: 'Biology',
    classLevel: 'Class 12',
    title: 'DNA Replication',
    prompt:
      'Explain semiconservative DNA replication in simple words. Why is one strand made continuously while the other forms Okazaki fragments?',
  },
  {
    subject: 'History',
    classLevel: 'Class 12',
    title: 'The Permanent Settlement of 1793',
    prompt:
      'Why did the British introduce the Permanent Settlement of 1793 in Bengal, and why did so many zamindars lose their estates under the Sunset Law?',
  },
  {
    subject: 'Economics',
    classLevel: 'Class 12',
    title: 'Inflation & Repo Rate',
    prompt:
      'I do not understand how raising the repo rate helps the central bank control inflation. Explain it step by step with a simple example.',
  },
  {
    subject: 'Physics',
    classLevel: 'Class 11',
    title: "Newton's First Law of Motion",
    prompt:
      "Explain Newton's First Law of Motion. Why do objects keep moving when no net external force acts on them, even though moving things stop in daily life?",
  },
  {
    subject: 'Geography',
    classLevel: 'Class 11',
    title: 'Plate Tectonics & Water Cycle',
    prompt:
      'How do tectonic plate movements build fold mountains like the Himalayas, and how do convection currents inside Earth drive them?',
  },
];

export const SUBJECT_EXAMPLE_PROMPTS: Record<SubjectName, string[]> = {
  Biology: [
    'How does the light reaction of photosynthesis produce ATP and NADPH?',
    'Why is DNA replication called semiconservative?',
    'Difference between mitosis and meiosis in simple steps',
  ],
  History: [
    'What caused the French Revolution of 1789?',
    'Explain the Permanent Settlement of 1793 and Sunset Law',
    'How did the Non-Cooperation Movement mobilize people in India?',
  ],
  Economics: [
    'How does raising the repo rate reduce inflation?',
    'Explain price elasticity of demand with a real-life example',
    'What is the difference between GDP and GNP?',
  ],
  Physics: [
    "Explain Newton's First Law of Motion (Law of Inertia) in simple words",
    "Explain Newton's Second Law of Motion (F = m × a) with an example",
    "Explain Newton's Third Law of Motion (Action and Reaction)",
  ],
  Chemistry: [
    "What is Le Chatelier's Principle and how does pressure affect equilibrium?",
    'Explain hybridization (sp, sp2, sp3) in simple terms',
    'Why do SN1 and SN2 reactions follow different mechanisms?',
  ],
  Mathematics: [
    'What does the derivative of a function really mean geometrically?',
    'Explain Bayes Theorem with a clear everyday example',
    'How do integration and differentiation relate in the Fundamental Theorem?',
  ],
  Geography: [
    'How do convection currents drive plate tectonics?',
    'Explain the mechanism of the Indian Southwest Monsoon',
    'What causes a rain-shadow region near mountain ranges?',
  ],
  'Computer Science': [
    'How does binary search beat linear search? Explain with steps',
    'What is recursion and why does every recursive function need a base case?',
    'Explain the difference between PRIMARY KEY and FOREIGN KEY in SQL',
  ],
  'Political Science': [
    'What is the difference between federalism and unitary government?',
    'Why is the doctrine of separation of powers important in a democracy?',
    'How do Fundamental Rights differ from Directive Principles?',
  ],
  Sociology: [
    'What is the difference between primary and secondary social groups?',
    'Explain social stratification using class and caste examples',
    'How does socialization shape individual identity?',
  ],
  'Business Studies': [
    "Explain Fayol's principles of unity of command vs. unity of direction",
    'What is the difference between working capital and fixed capital?',
    'How does delegation differ from decentralization in management?',
  ],
  English: [
    'How do I identify irony, metaphor, and symbolism in unseen poetry?',
    'What makes a persuasive analytical essay paragraph effective?',
    'How do tone and mood differ in literary analysis?',
  ],
};
