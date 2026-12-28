import { SAMPLE_COURSE_CONTENT_JSON } from './adminCourseContentImport';
import { SAMPLE_EXAM_QUESTIONS_JSON } from './adminExamQuestionImport';
import { SAMPLE_KANJI_JSON } from '@/features/admin-kanji/adminKanjiJsonImport';
import { SAMPLE_THEORY_JSON } from '@/features/admin-theory/adminTheoryJsonImport';
import { SAMPLE_VOCABULARY_JSON } from '@/features/admin-vocabulary/adminVocabularyJsonImport';

export const SAMPLE_PUBLIC_SPOKEN_EXAM_JSON = {
  questions: [
    {
      structure: 'SPOKEN',
      spokenStimulus: 'LISTENING',
      prompt: 'Listen, then write your answer as a paragraph.',
      audioText: '駅で友達を待っています。電車が遅れています。',
      wordLimit: 120,
      modelAnswer: 'A person is waiting at the station because the train is late.',
      explanation: 'Write a short paragraph about what you heard.',
    },
    {
      structure: 'SPOKEN',
      spokenStimulus: 'IMAGE',
      prompt: 'Look at the picture, then write your answer as a paragraph.',
      imageUrl: 'https://example.com/spoken-scene.jpg',
      wordLimit: 120,
      modelAnswer: 'A person is waiting at the station.',
      explanation: 'Write a short paragraph about the picture.',
    },
  ],
};

export const SAMPLE_PUBLIC_EXAM_PAPER_JSON = {
  questions: [
    {
      structure: 'LISTENING',
      prompt: 'Look at the picture and choose what the speaker says.',
      japaneseText: '',
      audioText: 'おはようございます',
      imageUrl: 'https://example.com/listening-scene.jpg',
      options: ['Good morning', 'Good night', 'Thank you', 'Goodbye'],
      correctAnswer: 'Good morning',
      explanation: 'おはようございます means good morning.',
    },
    {
      structure: 'MULTIPLE_CHOICE',
      prompt: 'What does ありがとう mean?',
      options: ['Thank you', 'Good morning', 'Goodbye', 'Please'],
      correctAnswer: 'Thank you',
      explanation: 'ありがとう means thank you.',
    },
  ],
};

function pretty(value: unknown) {
  return JSON.stringify(value, null, 2);
}

export const EXAM_QUESTIONS_JSON_FORMAT = pretty(SAMPLE_EXAM_QUESTIONS_JSON);
export const PUBLIC_EXAM_PAPER_JSON_FORMAT = pretty(SAMPLE_PUBLIC_EXAM_PAPER_JSON);
export const PUBLIC_SPOKEN_EXAM_JSON_FORMAT = pretty(SAMPLE_PUBLIC_SPOKEN_EXAM_JSON);
export const COURSE_CONTENT_JSON_FORMAT = pretty(SAMPLE_COURSE_CONTENT_JSON);
export const THEORY_JSON_FORMAT = pretty(SAMPLE_THEORY_JSON);
export const VOCABULARY_JSON_FORMAT = pretty(SAMPLE_VOCABULARY_JSON);
export const KANJI_JSON_FORMAT = pretty(SAMPLE_KANJI_JSON);
