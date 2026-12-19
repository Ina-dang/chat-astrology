import { createContext, useContext } from 'react';
import type { Subject } from './terms';

export const Guide = createContext<{
  easy: boolean;
  subject: Subject;
  explain: (term: string, subject?: Subject) => void;
} | null>(null);

export function useReading() {
  const guide = useContext(Guide);
  if (!guide) throw new Error('Reading terms require a ReadingGuide');
  return guide;
}
