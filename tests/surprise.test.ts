import assert from "node:assert/strict";
import { test } from "node:test";
import type { Deck } from "../src/types/deck";
import { pickSurpriseDeck } from "../src/utils/surprisePicker";

const deck = (id: string, nsfw = false): Deck => ({
  id, name: id, description: "", icon: "", cards: [], nsfw,
});

/** Repeatable random numbers, so a failure can be reproduced. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

test("an empty pool gives nothing and a single deck gives that deck", () => {
  assert.equal(pickSurpriseDeck([], []), null);
  assert.equal(pickSurpriseDeck([deck("only")], ["only"])?.id, "only");
});

test("the same deck never comes twice in a row when there is a choice", () => {
  const pools = [
    [deck("a"), deck("b")],
    [deck("a"), deck("x", true)],
    [deck("a"), deck("b"), deck("x", true), deck("y", true)],
  ];
  for (const pool of pools) {
    const random = seeded(7);
    let recent: string[] = [];
    for (let i = 0; i < 500; i += 1) {
      const pick = pickSurpriseDeck(pool, recent, random)!;
      assert.notEqual(pick.id, recent[0]);
      recent = [pick.id, ...recent].slice(0, 5);
    }
  }
});

test("classic and spicy stay balanced for someone who owns mostly spicy decks", () => {
  const pool = [
    deck("a"), deck("b"),
    ...Array.from({ length: 8 }, (_, i) => deck(`s${i}`, true)),
  ];
  const random = seeded(42);
  let classic = 0;
  for (let i = 0; i < 4000; i += 1) {
    if (!pickSurpriseDeck(pool, [], random)!.nsfw) classic += 1;
  }
  assert.ok(Math.abs(classic / 4000 - 0.5) < 0.05, `${classic} of 4000 were classic`);
});
