// RULES ONLY. Nothing in this file touches the screen.
// A token's "progress" tells where it is:
//   -1 = in base, 0..50 = shared track, 51..55 = home column, 56 = finished
const BASE = -1, FINISH = 56, TRACK_SIZE = 52;
const NAMES = ["Rose", "Ivy", "Marigold", "Selene"];
// Track squares where nobody can be captured (4 start squares + 4 stars)
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];

type Kind = "human" | "computer" | "off";

interface Game {
  kinds: Kind[];        // one entry per colour
  tokens: number[][];   // tokens[colour][token] = progress
  turn: number;         // colour whose turn it is
  dice: number | null;  // null = waiting for a roll
  sixes: number;        // sixes rolled in a row
  lastRoll: number;     // number shown on the dice
  rolls: number;        // how many rolls so far
  winners: number[];    // colours in finishing order
  over: boolean;
  message: string;
}

function newGame(kinds: Kind[]): Game {
  const turn = kinds.findIndex(k => k !== "off");
  return {
    kinds, turn, dice: null, sixes: 0, lastRoll: 1, rolls: 0, winners: [], over: false,
    tokens: kinds.map(() => [BASE, BASE, BASE, BASE]),
    message: NAMES[turn] + " starts. Roll the dice.",
  };
}

// Convert a colour's own progress into a square number on the shared track
function trackSquare(colour: number, progress: number): number {
  return (colour * 13 + progress) % TRACK_SIZE;
}

// Where would a token end up? Returns null if it cannot move.
function target(progress: number, dice: number): number | null {
  if (progress === BASE) return dice === 6 ? 0 : null; // need a 6 to leave
  const next = progress + dice;
  return next <= FINISH ? next : null;                 // exact roll to finish
}

function legalMoves(g: Game): number[] {
  const dice = g.dice;
  if (dice === null) return [];
  return [0, 1, 2, 3].filter(i => target(g.tokens[g.turn][i], dice) !== null);
}

// Pass the dice to the next colour that is still playing
function nextTurn(g: Game): void {
  g.dice = null;
  g.sixes = 0;
  do {
    g.turn = (g.turn + 1) % 4;
  } while (g.kinds[g.turn] === "off" || g.winners.includes(g.turn));
}

function roll(g: Game, value = Math.floor(Math.random() * 6) + 1): void {
  if (g.over || g.dice !== null) return; // cannot roll twice
  g.dice = value;
  g.lastRoll = value;
  g.rolls++;
  g.sixes = value === 6 ? g.sixes + 1 : 0;
  g.message = `${NAMES[g.turn]} rolled ${value}.`;
  if (g.sixes === 3) {
    g.message = `${NAMES[g.turn]} rolled three 6s in a row. Turn lost.`;
    nextTurn(g);
  }
}

// Used when a roll has no legal move
function pass(g: Game): void {
  if (g.dice === null || legalMoves(g).length > 0) return;
  const name = NAMES[g.turn], dice = g.dice;
  if (dice === 6) g.dice = null; // a 6 still earns another roll
  else nextTurn(g);
  g.message = `${name} rolled ${dice} but cannot move.`;
}

// Opponent tokens standing on a track square
function enemiesAt(g: Game, square: number): [number, number][] {
  const found: [number, number][] = [];
  g.tokens.forEach((list, colour) => {
    if (colour === g.turn) return;
    list.forEach((p, i) => {
      if (p >= 0 && p <= 50 && trackSquare(colour, p) === square) found.push([colour, i]);
    });
  });
  return found;
}

function move(g: Game, token: number): void {
  if (g.over || g.dice === null || !legalMoves(g).includes(token)) return;
  const colour = g.turn, dice = g.dice;
  const end = target(g.tokens[colour][token], dice)!;
  g.tokens[colour][token] = end;
  g.message = `${NAMES[colour]} moved ${dice}.`;
  let bonus = dice === 6;

  // Capture: only on the shared track and not on a safe square
  if (end <= 50) {
    const square = trackSquare(colour, end);
    const victims = SAFE.includes(square) ? [] : enemiesAt(g, square);
    victims.forEach(([c, i]) => (g.tokens[c][i] = BASE));
    if (victims.length > 0) {
      bonus = true;
      g.message = `${NAMES[colour]} captured ${NAMES[victims[0][0]]}!`;
    }
  }
  if (end === FINISH) {
    bonus = true;
    g.message = `${NAMES[colour]} got a token home!`;
  }

  // Has this colour finished? Has the game ended?
  if (g.tokens[colour].every(p => p === FINISH)) {
    g.winners.push(colour);
    bonus = false;
    g.message = `${NAMES[colour]} finished in place ${g.winners.length}!`;
    const left = [0, 1, 2, 3].filter(c => g.kinds[c] !== "off" && !g.winners.includes(c));
    if (left.length === 1) {
      g.winners.push(left[0]);
      g.over = true;
      g.dice = null;
      g.message = `Game over. ${NAMES[g.winners[0]]} won!`;
      return;
    }
  }

  if (bonus) {
    g.dice = null;
    g.message += " Roll again.";
  } else nextTurn(g);
}

// Computer player: give every legal move a score and pick the best one
function bestMove(g: Game): number {
  const score = (i: number): number => {
    const from = g.tokens[g.turn][i];
    const to = target(from, g.dice!)!;
    let points = to;
    if (to === FINISH) points += 1000;
    if (from === BASE) points += 300;
    if (to <= 50) {
      const square = trackSquare(g.turn, to);
      if (SAFE.includes(square)) points += 100;
      else if (enemiesAt(g, square).length > 0) points += 500;
    }
    return points;
  };
  return legalMoves(g).sort((a, b) => score(b) - score(a))[0];
}

// Win chance: play the rest of the game many times and count who wins first
function winChances(g: Game, games = 300): number[] {
  const wins = [0, 0, 0, 0];
  if (g.winners.length > 0) {
    wins[g.winners[0]] = 100; // first place is already decided
    return wins;
  }
  for (let n = 0; n < games; n++) {
    const copy: Game = { ...g, tokens: g.tokens.map(t => [...t]), winners: [] };
    for (let s = 0; s < 5000 && copy.winners.length === 0; s++) {
      if (copy.dice === null) roll(copy);
      else if (legalMoves(copy).length > 0) move(copy, bestMove(copy));
      else pass(copy);
    }
    if (copy.winners.length > 0) wins[copy.winners[0]]++;
  }
  return wins.map(w => Math.round((w / games) * 100));
}
