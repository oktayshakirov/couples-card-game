import assert from "node:assert/strict";
import { test } from "node:test";
import { allDecks, getDefaultDeck } from "../src/data/decks";

const texts = allDecks.flatMap((deck) =>
  deck.cards.flatMap((card) => [
    { where: `${deck.id}/${card.id} truth`, text: card.truth },
    { where: `${deck.id}/${card.id} dare`, text: card.dare },
  ]),
);

test("exactly one deck is free", () => {
  assert.equal(allDecks.filter((deck) => deck.isDefault).length, 1);
  assert.equal(getDefaultDeck().isDefault, true);
});

test("deck ids are unique, because purchases are stored by id", () => {
  assert.equal(new Set(allDecks.map((deck) => deck.id)).size, allDecks.length);
});

test("card ids are unique inside each deck", () => {
  for (const deck of allDecks) {
    const ids = deck.cards.map((card) => card.id);
    assert.equal(new Set(ids).size, ids.length, deck.id);
  }
});

test("every card has a truth and a dare", () => {
  for (const { where, text } of texts) assert.ok(text.trim().length > 5, where);
});

test("cards only use the two player placeholders", () => {
  for (const { where, text } of texts) {
    const left = text.replaceAll("{player1}", "").replaceAll("{player2}", "");
    assert.doesNotMatch(left, /[{}]|player\s?[12]/i, where);
  }
});

test("no question or dare appears twice", () => {
  const seen = new Map<string, string>();
  const repeated: string[] = [];
  for (const { where, text } of texts) {
    const key = text.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seen.has(key)) repeated.push(`${where} = ${seen.get(key)}`);
    seen.set(key, where);
  }
  assert.deepEqual(repeated, []);
});
