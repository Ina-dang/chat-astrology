import cards from '@/data/tarot-cards.json';
import layouts from '@/data/spreads.json';

export { cards };
export type CardId = keyof typeof cards;
export type Orientation = 'upright' | 'reversed';
export type Spread = keyof typeof layouts.positions;
export const spreadTitles = {
  one: '한 장 · 지금의 핵심',
  three: '세 장 · 과거 / 현재 / 흐름',
  choice: 'A/B 선택 · 5장',
  relationship: '관계 · 5장',
  career: '직업 · 5장',
  celtic: '켈틱 크로스 · 10장',
};
export const inquiries = {
  general: '지금 살펴볼 것',
  career: '일과 진로',
  relationship: '연애와 관계',
  money: '돈과 자원',
  study: '배움',
  change: '변화와 선택',
};

export interface SelectedCard {
  id: CardId;
  orientation: Orientation;
}

export interface Reading {
  deck: CardId[];
  selected: SelectedCard[];
  spread: Spread;
  inquiry?: keyof typeof inquiries;
  combine?: boolean;
  questionId?: string;
}

export const cardIds = Object.keys(cards) as CardId[];
export const positionNames = {
  ...layouts.labels,
  focus: '지금의 핵심',
  past: '과거',
  present: '현재',
  future: '앞으로의 흐름',
} as const;
export const spreadPositions = layouts.positions as Record<Spread, (keyof typeof positionNames)[]>;
export const readingKey = 'tarot.reading.v2';

export function isSelection(value: unknown): value is SelectedCard[] {
  return (
    Array.isArray(value) &&
    value.every(
      (card) =>
        card &&
        typeof card === 'object' &&
        typeof card.id === 'string' &&
        Object.prototype.hasOwnProperty.call(cards, card.id) &&
        (card.orientation === 'upright' || card.orientation === 'reversed'),
    ) &&
    new Set(value.map((card) => card.id)).size === value.length
  );
}

export function createReading(spread: Spread = 'three'): Reading {
  const deck = [...cardIds];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { deck, selected: [], spread };
}

export function isReading(value: unknown): value is Reading {
  if (!value || typeof value !== 'object') return false;
  const reading = value as Partial<Reading>;
  return (
    typeof reading.spread === 'string' &&
    Object.prototype.hasOwnProperty.call(spreadPositions, reading.spread) &&
    (reading.inquiry === undefined || Object.prototype.hasOwnProperty.call(inquiries, reading.inquiry)) &&
    (reading.combine === undefined || typeof reading.combine === 'boolean') &&
    Array.isArray(reading.deck) &&
    reading.deck.length === cardIds.length &&
    reading.deck.every((id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(cards, id)) &&
    new Set(reading.deck).size === cardIds.length &&
    isSelection(reading.selected) &&
    reading.selected.length <= spreadPositions[reading.spread].length
  );
}

export function readReading(): Reading | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(readingKey) || 'null');
    if (isReading(saved)) return saved;
  } catch {
    // Storage may be unavailable or contain an older, invalid reading.
  }
  return null;
}

export function saveReading(reading: Reading) {
  try {
    sessionStorage.setItem(readingKey, JSON.stringify(reading));
  } catch {
    // The active reading remains usable through React state when storage is blocked.
  }
}
