import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

// AsyncStorage uses the browser's localStorage outside a phone.
const saved = new Map<string, string>();
Object.assign(globalThis, {
  window: {
    localStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
      removeItem: (key: string) => void saved.delete(key),
    },
  },
});
beforeEach(() => saved.clear());

const load = async () => ({
  custom: await import("../src/utils/customDeckStorage"),
  decks: await import("../src/utils/deckStorage"),
  favorites: await import("../src/utils/favoritesStorage"),
  surprise: await import("../src/utils/surpriseStorage"),
  game: await import("../src/data/decks"),
});

test("a custom deck is cleaned up, saved and updated in place", async () => {
  const { custom } = await load();
  const made = await custom.saveCustomDeck({
    name: "  Ours ",
    description: " ",
    nsfw: false,
    cards: [{ truth: " Truth? ", dare: " Dare! " }],
  });
  assert.equal(made.name, "Ours");
  assert.equal(made.description, "Your own truths and dares.");
  assert.deepEqual(made.cards, [{ id: `${made.id}-1`, truth: "Truth?", dare: "Dare!" }]);

  await custom.saveCustomDeck({ ...made, nsfw: false, name: "Renamed" });
  const all = await custom.getCustomDecks();
  assert.deepEqual(all.map((d) => d.name), ["Renamed"]);

  await custom.deleteCustomDeck(made.id);
  assert.equal(await custom.getCustomDeck(made.id), null);
});

test("damaged storage falls back to an empty list", async () => {
  const { custom, favorites, surprise } = await load();
  saved.set("customDecks", "{broken");
  saved.set("favoriteCards", "{broken");
  saved.set("recentSurprises", "{broken");
  assert.deepEqual(await custom.getCustomDecks(), []);
  assert.deepEqual(await favorites.getFavoriteCards(), []);
  assert.deepEqual(await surprise.getRecentSurprises(), []);
});

test("a new player owns only the free deck until something is unlocked", async () => {
  const { decks, game } = await load();
  const free = game.getDefaultDeck().id;
  const other = game.allDecks.find((d) => !d.isDefault)!.id;
  assert.deepEqual(await decks.getUnlockedDecks(), [free]);
  await decks.unlockDeck(other);
  await decks.unlockDeck(other);
  assert.deepEqual(await decks.getUnlockedDecks(), [free, other]);
  await decks.unlockAllDecks();
  assert.equal((await decks.getUnlockedDecks()).length, game.allDecks.length);
});

test("the same card is a favorite only once", async () => {
  const { favorites } = await load();
  const card = { truth: "T", dare: "D" };
  await favorites.addFavoriteCard(card);
  await favorites.addFavoriteCard(card);
  assert.equal((await favorites.getFavoriteCards()).length, 1);
  assert.equal(favorites.buildFavoritesDeck([card]).cards[0]!.id, "fav-1");
  await favorites.removeFavoriteCard(card);
  assert.deepEqual(await favorites.getFavoriteCards(), []);
});

test("recent surprises keep the newest five, newest first", async () => {
  const { surprise } = await load();
  let recent: string[] = [];
  for (const id of ["a", "b", "c", "d", "e", "f", "b"]) {
    recent = surprise.addRecentSurprise(recent, id);
  }
  assert.deepEqual(recent, ["b", "f", "e", "d", "c"]);
});
