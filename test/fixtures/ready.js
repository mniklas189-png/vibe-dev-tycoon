// Skips the making of a game: the project is built, tested and free of bugs.
export function ready(p, points = 20) {
  return Object.assign(p, { planned: points, done: points, phase: 'test', conceptLeft: 0, tested: 99, bugs: 0 });
}
