import type { Reading } from './tarot';
let current: { id: string; question: string } | undefined;
export function rememberQuestion(question: string) {
  const id = crypto.randomUUID();
  current = { id, question };
  return id;
}
export function getQuestion(reading: Reading) {
  return current && current.id === reading.questionId ? current.question : '';
}
