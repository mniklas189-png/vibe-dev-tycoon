// The arcade machine: one's own games as small playable ones. Only for fun, the studio earns nothing here.
import { SAVE_KEY } from '../core/save.js';

const KEY = `${SAVE_KEY}-arcade`; // records of this browser, by genre and name of the game

const keyOf = (game) => `${game.genre}:${game.name}`;
function records() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {}; // blocked or unreadable: start from scratch
  }
}
const bestOf = (all, game) => (Number.isFinite(all[keyOf(game)]) ? all[keyOf(game)] : 0);

export function bestScores(state) {
  const all = records();
  return Object.fromEntries(state.games.map((g) => [g.id, bestOf(all, g)]));
}

// Loads the mini-games only when somebody wants to play.
export async function openArcade(host, game, { sound, onRecord }) {
  const { startGame } = await import('../games/index.js');
  let best = bestOf(records(), game);
  return startGame(host, {
    genre: game.genre, name: game.name, seed: game.id, quality: Math.round(game.quality), best, sound,
    onEnd({ score }) {
      if (score <= best) return;
      best = score;
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...records(), [keyOf(game)]: score }));
      } catch { /* storage blocked: the record lasts until the page closes */ }
      onRecord(score);
    },
  });
}
