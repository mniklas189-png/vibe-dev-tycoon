import { run } from './kit.js';
import { create as puzzle } from './puzzle.js';
import { create as roguelike } from './roguelike.js';
import { create as party } from './party.js';
import { create as simulation } from './simulation.js';
import { create as horror } from './horror.js';
import { create as racing } from './racing.js';
import { create as strategy } from './strategy.js';
import { create as rpg } from './rpg.js';

const CREATE = { puzzle, roguelike, party, simulation, horror, racing, strategy, rpg };

export const GENRES = ['puzzle', 'roguelike', 'party', 'simulation', 'horror', 'racing', 'strategy', 'rpg'];

export const HELP = {
  puzzle: 'Tausche Nachbarn zu Dreierreihen: ziehen oder antippen. Tasten: Pfeile, Leertaste.',
  roguelike: 'Finde die Treppe, ramme Monster. Feld neben dir antippen oder Pfeiltasten.',
  party: 'Drück schnell das gezeigte Ding: antippen oder Pfeiltasten.',
  simulation: 'Gieß rechtzeitig, aber nicht zu viel: Topf antippen oder Pfeile und Leertaste.',
  horror: 'Drei Schlüssel, dann zur Tür. Licht hält Es auf. Halten oder Pfeile, Leertaste: umdrehen.',
  racing: 'Weich dem Verkehr aus: links oder rechts antippen oder Pfeiltasten.',
  strategy: 'Erobere die Mehrheit der Felder. Feld antippen oder Pfeile und Leertaste.',
  rpg: 'Fünf Gegner. Holt er aus, dann blocken. Knopf antippen oder Pfeile und Leertaste.',
};

// Starts the mini-game of a genre inside `host` (an empty element). Returns { destroy() }.
export function startGame(host, { genre, name, seed, quality, best = 0, sound = () => {}, onEnd = () => {} }) {
  if (!CREATE[genre]) throw new Error(`unknown genre: ${genre}`);
  return run(host, { genre, name, seed, quality, best, sound, onEnd, help: HELP[genre] }, CREATE[genre]);
}
