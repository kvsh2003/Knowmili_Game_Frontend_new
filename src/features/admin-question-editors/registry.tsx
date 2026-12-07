import type { ComponentType } from 'react';

export interface AdminQuestionEditorProps {
  questionType: string;
  initialValue?: Record<string, unknown>;
  onSave: (payload: Record<string, unknown>) => void;
}

const editorRegistry = new Map<string, ComponentType<AdminQuestionEditorProps>>();

export function registerAdminQuestionEditor(
  questionType: string,
  component: ComponentType<AdminQuestionEditorProps>,
): void {
  editorRegistry.set(questionType, component);
}

export function getAdminQuestionEditor(
  questionType: string,
): ComponentType<AdminQuestionEditorProps> | undefined {
  return editorRegistry.get(questionType);
}
