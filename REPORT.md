# Princess Ludo: project report

## 1. Introduction
This is a princess-themed Ludo board game, that runs in a web browser. Two to four players share one device, and each colour can be played by a person or by the computer.

## 2. Objectives
- Build a working Ludo game that follows clear rules.
- Write it in TypeScript that a beginner can read.
- Keep the game rules separate from the screen code.

## 3. Tools used
- **TypeScript** for the rules and the game logic.
- **HTML and CSS** for the page layout and design.
- **SVG** for drawing the board and tokens.

## 4. Features
- Animated dice.
- Pawns hop one square at a time.
- Princess pawns with crowns and emblems.
- Start screen to choose You vs Computer or Multiplayer, with 2 to 4 players.
- Two players sit diagonally.
- Sound effects with an on/off button.
- Estimated win chance for each player, from 300 simulated games that assume everyone plays like the computer.
- Computer opponents.
- Highlighting of the tokens you can move.
- Automatic move when only one move is possible.
- Player cards showing the current turn and tokens home.
- Finishing order for the players.

## 5. Game rules
- A 6 is needed to bring a token out of base.
- A 6, a capture or a token reaching home gives another roll.
- Three 6s in a row ends the turn.
- Landing on an opponent sends their token back to base.
- Tokens on crown and start squares are safe.
- The exact number is needed to reach home.
- Tokens never block each other.

## 6. Project structure
| File | Purpose |
| --- | --- |
| `rules.ts` | Game data, rules and computer player |
| `main.ts` | Drawing, clicks and timing |
| `index.html` | Page layout and styles |
| `tsconfig.json` | TypeScript settings |

## 7. How it works
The whole game is stored in one object called `Game`. Each token has a number called its progress: `-1` is base, `0` to `50` is the shared track, `51` to `55` is the home column and `56` is finished.

A turn has four steps:
1. `roll` picks a number from 1 to 6.
2. `legalMoves` finds the tokens that can use it.
3. `move` moves the chosen token and checks for captures and winners. `pass` is used if no token can move.
4. The screen is drawn again.

The computer player (`bestMove`) gives each possible move a score. It favours reaching home, capturing, leaving base and landing on safe squares.

## 8. How to run it
1. Install Node.js.
2. Open a terminal in the project folder.
3. Run `npx -p typescript tsc`.
4. Open `index.html` in a browser.

## 9. Testing
The code compiles in TypeScript's strict mode. In the first version, 2,000 computer-only games all played to the end. That test was not repeated after the dice and design update, and clicking and layout have not been tested in a real browser.

## 10. Limitations and future work
The app has no online multiplayer or saved games. These could be added later.

## 11. Conclusion
The project is a Ludo game for people and computer players, with the rules and the screen code kept apart so that each is easier to understand and change.
