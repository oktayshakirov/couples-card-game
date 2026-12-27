import { useRef, useState, useMemo } from "react";
import React from "react";
import { Card } from "../types/card";

export interface CardDeck {
  cards: Card[];
  currentCard: Card | null;
  getCardRef: (cardId: string) => React.RefObject<any>;
  removeCard: (cardId: string) => void;
  /** Shuffles the given cards and starts from the top. */
  startDeck: (deckCards: Card[]) => void;
  resetDeck: () => void;
}

const generateUniqueId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

const shuffleAndAssignIds = (cards: Card[]): Card[] => {
  const shuffled = [...cards];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.map((card) => ({
    ...card,
    id: generateUniqueId(),
  }));
};

/**
 * The cards left in the current game. Lives above the screens, so a visit to
 * the menu, the player setup or the deck library does not restart the deck.
 */
export const useCardDeck = (): CardDeck => {
  const [cards, setCards] = useState<Card[]>([]);
  const childRefs = useRef<Map<string, React.RefObject<any>>>(new Map());
  const deckCardsRef = useRef<Card[]>([]);

  const getCardRef = (cardId: string): React.RefObject<any> => {
    if (!childRefs.current.has(cardId)) {
      childRefs.current.set(cardId, React.createRef<any>());
    }
    return childRefs.current.get(cardId)!;
  };

  const removeCard = (cardId: string) => {
    setCards((prevCards) => prevCards.filter((card) => card.id !== cardId));
    childRefs.current.delete(cardId);
  };

  const startDeck = (deckCards: Card[]) => {
    deckCardsRef.current = deckCards;
    setCards(shuffleAndAssignIds(deckCards));
    childRefs.current.clear();
  };

  const resetDeck = () => startDeck(deckCardsRef.current);

  const currentCard = useMemo(
    () => (cards.length > 0 ? cards[cards.length - 1] : null),
    [cards]
  );

  return {
    cards,
    currentCard,
    getCardRef,
    removeCard,
    startDeck,
    resetDeck,
  };
};
