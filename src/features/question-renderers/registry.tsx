import type { ComponentType } from 'react';
import {
  FillInBlanksRenderer,
  ImageSelectionRenderer,
  ListeningRenderer,
  MatchingPairsRenderer,
  MultipleChoiceRenderer,
  SentenceBuildingRenderer,
  TranslationTypingRenderer,
  TrueOrFalseRenderer,
} from './mvp-renderers';

export interface QuestionRendererProps {
  questionId: string;
  questionType: string;
  prompt: Record<string, unknown>;
  options: Array<{ id: string; optionKey: string; content: Record<string, unknown> }>;
  selectedValue: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
}

const rendererRegistry = new Map<string, ComponentType<QuestionRendererProps>>();

export function registerQuestionRenderer(
  questionType: string,
  component: ComponentType<QuestionRendererProps>,
): void {
  rendererRegistry.set(questionType, component);
}

export function getQuestionRenderer(
  questionType: string,
): ComponentType<QuestionRendererProps> | undefined {
  return rendererRegistry.get(questionType);
}

// Register the 8 MVP reusable question renderers
registerQuestionRenderer('MULTIPLE_CHOICE', MultipleChoiceRenderer);
registerQuestionRenderer('IMAGE_SELECTION', ImageSelectionRenderer);
registerQuestionRenderer('MATCHING_PAIRS', MatchingPairsRenderer);
registerQuestionRenderer('SENTENCE_BUILDING', SentenceBuildingRenderer);
registerQuestionRenderer('FILL_IN_BLANKS', FillInBlanksRenderer);
registerQuestionRenderer('LISTENING', ListeningRenderer);
registerQuestionRenderer('TRUE_OR_FALSE', TrueOrFalseRenderer);
registerQuestionRenderer('TRANSLATION_TYPING', TranslationTypingRenderer);
