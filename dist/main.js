"use strict";
const COLOURS = ["#f27bb0", "#79d58a", "#f5cc35", "#6cc5ee"]; // pink, light green, yellow, sky blue
const LIGHT = ["#ffd3e6", "#d5f6da", "#fff0b3", "#d3f0ff"]; // soft tints for the highlight
const EMBLEMS = ["✿", "♣", "☀", "☾"];
// The 52 shared squares, beginning at Red's start square
const TRACK = ("1,6 2,6 3,6 4,6 5,6 6,5 6,4 6,3 6,2 6,1 6,0 7,0 8,0 8,1 8,2 8,3 8,4 8,5 " +
    "9,6 10,6 11,6 12,6 13,6 14,6 14,7 14,8 13,8 12,8 11,8 10,8 9,8 8,9 8,10 8,11 8,12 8,13 8,14 " +
    "7,14 6,14 6,13 6,12 6,11 6,10 6,9 5,8 4,8 3,8 2,8 1,8 0,8 0,7 0,6")
    .split(" ").map(s => s.split(",").map(Number));
// Turn a Red position into the same position for another colour
function rotate([x, y], times) {
    for (let i = 0; i < times; i++)
        [x, y] = [14 - y, x];
    return [x, y];
}
function position(colour, progress, token) {
    if (progress === BASE) {
        const spots = [[1.5, 1.5], [3.5, 1.5], [1.5, 3.5], [3.5, 3.5]];
        return rotate(spots[token], colour);
    }
    if (progress === FINISH)
        return rotate([6, 7], colour);
    if (progress > 50)
        return rotate([progress - 50, 7], colour);
    return TRACK[trackSquare(colour, progress)];
}
const el = (id) => document.getElementById(id);
let game;
let timer = 0;
function rect(x, y, size, fill) {
    return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${fill}" stroke="#56616b" stroke-width="0.04"/>`;
}
function drawBoard() {
    let svg = rect(0, 0, 15, "#fff");
    [[0, 0], [9, 0], [9, 9], [0, 9]].forEach(([x, y], c) => {
        svg += rect(x, y, 6, COLOURS[c]) + rect(x + 1, y + 1, 4, "#fff");
    });
    svg += "<defs>" + COLOURS.map((fill, c) => `<radialGradient id="ball${c}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset="0.35" stop-color="${fill}"/><stop offset="1" stop-color="${fill}"/></radialGradient>`).join("") + "</defs>";
    COLOURS.forEach((fill, c) => {
        for (let token = 0; token < 4; token++) {
            const [x, y] = position(c, BASE, token);
            svg += `<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.7" fill="${fill}" fill-opacity="0.2" stroke="${fill}" stroke-width="0.12"/>`;
        }
    });
    TRACK.forEach(([x, y], i) => {
        svg += rect(x, y, 1, i % 13 === 0 ? COLOURS[i / 13] : "#fff");
        if (SAFE.includes(i))
            svg += `<text x="${x + 0.5}" y="${y + 0.8}" font-size="0.85" text-anchor="middle" fill="#b8860b">♛\uFE0E</text>`;
    });
    COLOURS.forEach((fill, c) => {
        for (let step = 1; step <= 5; step++) {
            const [x, y] = rotate([step, 7], c);
            svg += rect(x, y, 1, fill);
        }
        const corners = [[6, 6], [6, 9]].map(([x, y]) => {
            // corners of the centre triangle, rotated around the board centre (7.5, 7.5)
            for (let i = 0; i < c; i++)
                [x, y] = [15 - y, x];
            return `${x},${y}`;
        });
        svg += `<polygon points="7.5,7.5 ${corners.join(" ")}" fill="${fill}" stroke="#fff" stroke-width="0.06"/>`;
    });
    svg += `<circle cx="7.5" cy="7.5" r="0.6" fill="#fff" stroke="#ffd43b" stroke-width="0.14"/><text x="7.5" y="7.8" font-size="0.85" text-anchor="middle" fill="#b8860b">♛\uFE0E</text>`;
    return svg;
}
function drawHomeGlow() {
    if (game.over)
        return "";
    const [x, y] = [[0, 0], [9, 0], [9, 9], [0, 9]][game.turn];
    // a lighter tint of the same colour on the frame of the home
    return `<path d="M${x} ${y}h6v6h-6z M${x + 1} ${y + 1}v4h4v-4z" fill="${LIGHT[game.turn]}"/>`;
}
// The pawn that is walking right now, and the square it has reached
let walking = null;
// Show the pawn on every square, then apply the real move from rules.ts
function walk(token) {
    if (walking || !legalMoves(game).includes(token))
        return;
    clearTimeout(timer);
    const colour = game.turn, from = game.tokens[colour][token];
    const end = target(from, game.dice);
    let progress = from;
    const hop = () => {
        if (progress === end) {
            walking = null;
            move(game, token);
            step();
            return;
        }
        progress = progress === BASE ? 0 : progress + 1;
        walking = { colour, token, progress };
        el("board").innerHTML = drawBoard() + drawHomeGlow() + drawTokens();
        beep([500]);
        timer = window.setTimeout(hop, 250); // time for one step
    };
    hop();
}
function drawTokens() {
    const movable = !walking && game.kinds[game.turn] === "human" ? legalMoves(game) : [];
    const seen = {}; // counts tokens sharing a square
    let normal = "", top = "";
    game.tokens.forEach((list, c) => {
        if (game.kinds[c] === "off")
            return;
        list.forEach((p, i) => {
            var _a;
            const walker = walking !== null && walking.colour === c && walking.token === i;
            const [x, y] = position(c, walker ? walking.progress : p, i);
            const n = (seen[`${x},${y}`] = ((_a = seen[`${x},${y}`]) !== null && _a !== void 0 ? _a : -1) + 1);
            const cx = x + 0.5 + (n % 4) * 0.14, cy = y + 0.5 - Math.floor(n / 4) * 0.18;
            const can = c === game.turn && movable.includes(i);
            // A princess pawn: gown, head and golden crown
            const fill = `url(#ball${c})`;
            const shape = `<g ${walker ? `class="hop"` : can ? `class="can" data-token="${i}"` : ""}>
        ${can ? `<circle class="ring" cx="${cx}" cy="${cy}" r="0.55"/>` : ""}
        <ellipse cx="${cx + 0.08}" cy="${cy + 0.36}" rx="0.42" ry="0.15" fill="#0006"/>
        <path d="M${cx - 0.1} ${cy - 0.18} Q${cx - 0.18} ${cy + 0.1} ${cx - 0.42} ${cy + 0.32} Q${cx} ${cy + 0.48} ${cx + 0.42} ${cy + 0.32} Q${cx + 0.18} ${cy + 0.1} ${cx + 0.1} ${cy - 0.18} Z" fill="${fill}" stroke="#ffd966" stroke-width="0.05"/>
        <circle cx="${cx}" cy="${cy - 0.31}" r="0.18" fill="#f3e6ff" stroke="#555" stroke-width="0.03"/>
        <path d="M${cx - 0.18} ${cy - 0.43} l-0.04 -0.22 l0.12 0.1 l0.1 -0.17 l0.1 0.17 l0.12 -0.1 l-0.04 0.22 Z" fill="#ffd43b" stroke="#8a6100" stroke-width="0.03"/>
        <text x="${cx}" y="${cy + 0.04}" font-size="0.22" text-anchor="middle" fill="#17232e">${EMBLEMS[c]}\uFE0E</text>
        <text x="${cx}" y="${cy + 0.3}" font-size="0.24" font-weight="700" text-anchor="middle" fill="#17232e">${i + 1}</text></g>`;
            if (can || walker)
                top += shape;
            else
                normal += shape; // movable tokens are drawn on top
        });
    });
    return normal + top;
}
let audio = null;
let muted = false;
// Play short notes one after another (no sound files needed)
function beep(notes) {
    if (muted || !audio)
        return;
    notes.forEach((pitch, i) => {
        const osc = audio.createOscillator(), volume = audio.createGain();
        const when = audio.currentTime + i * 0.09;
        osc.type = "triangle";
        osc.frequency.value = pitch;
        volume.gain.setValueAtTime(0.2, when);
        volume.gain.exponentialRampToValueAtTime(0.001, when + 0.12);
        osc.connect(volume).connect(audio.destination);
        osc.start(when);
        osc.stop(when + 0.12);
    });
}
// Browsers only allow sound after the person has clicked something
function unlockSound() {
    audio = audio !== null && audio !== void 0 ? audio : new AudioContext();
    void audio.resume();
}
let heardRolls = 0;
let before = [];
// Compare with the last drawing to find out what just happened
function playSounds() {
    const now = [].concat(...game.tokens);
    const moved = before.length > 0 && now.some((p, i) => p !== before[i]);
    if (moved) {
        if (game.over)
            beep([523, 659, 784, 1047]);
        else if (now.some((p, i) => p === BASE && before[i] !== BASE))
            beep([300, 200, 120]);
        else if (now.some((p, i) => p === FINISH && before[i] !== FINISH))
            beep([660, 880, 1100]);
        else
            beep([440, 550]);
    }
    else if (game.rolls > heardRolls)
        beep([200, 320, 250, 400]);
    heardRolls = game.rolls;
    before = now;
}
let paused = false; // true while a pop-up is open
let announced = 0; // how many winners we have already announced
function showPopup(title, button, action) {
    clearTimeout(timer);
    paused = true;
    el("popup").hidden = false;
    el("popup-title").textContent = title;
    el("popup-button").textContent = button;
    el("popup-button").onclick = () => {
        paused = false;
        el("popup").hidden = true;
        unlockSound();
        action();
    };
}
function render() {
    playSounds();
    el("board").innerHTML = drawBoard() + drawHomeGlow() + drawTokens();
    el("message").textContent = game.message;
    drawDie();
    drawPlayers();
    el("places").textContent = game.winners.map((c, i) => `${i + 1}. ${NAMES[c]}`).join("   ");
}
// Which of the 9 positions (3 x 3 grid) have a dot, for each dice number
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
let shownRolls = 0;
function drawDie() {
    const die = el("roll");
    die.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8]
        .map(n => `<i class="${PIPS[game.lastRoll - 1].includes(n) ? "pip" : ""}"></i>`).join("");
    die.disabled = paused || game.over || game.dice !== null || game.kinds[game.turn] !== "human";
    die.classList.toggle("ready", !die.disabled);
    die.setAttribute("aria-label", die.disabled ? `Dice shows ${game.lastRoll}` : "Roll dice");
    die.style.borderColor = COLOURS[game.turn];
    if (game.rolls !== shownRolls) { // a new roll: play the tumble animation again
        die.classList.remove("tumble");
        void die.offsetWidth;
        die.classList.add("tumble");
        shownRolls = game.rolls;
    }
}
let chances = [0, 0, 0, 0];
let chanceKey = "";
function drawPlayers() {
    const key = JSON.stringify([game.tokens, game.turn, game.dice, game.kinds]);
    if (key !== chanceKey) { // only recalculate when something changed
        chances = winChances(game);
        chanceKey = key;
    }
    el("players").innerHTML = game.kinds.map((kind, c) => {
        if (kind === "off")
            return "";
        const home = game.tokens[c].filter(p => p === FINISH).length;
        const active = c === game.turn && !game.over;
        return `<div class="player ${active ? "active" : ""}" style="--c:${COLOURS[c]}">
      <em>${chances[c]}% win</em><b>${NAMES[c]}</b><span>${home}/4 home</span></div>`;
    }).join("");
}
// Decide what happens next without a click: passing and computer turns
function step() {
    clearTimeout(timer);
    render();
    if (game.winners.length > 0 && (announced === 0 || game.over)) {
        announced = game.winners.length;
        const title = `🏆 ${NAMES[game.winners[0]]} won!`;
        if (game.over)
            showPopup(title, "Play again", openSetup);
        else
            showPopup(title, "Continue", step);
        render(); // draw again so the dice is disabled
        return;
    }
    const computer = game.kinds[game.turn] === "computer";
    const moves = legalMoves(game);
    const later = (action) => {
        timer = window.setTimeout(() => { action(); if (!walking)
            step(); }, 800);
    };
    if (game.dice === null) {
        if (computer)
            later(() => roll(game));
    }
    else if (moves.length === 0)
        later(() => pass(game));
    else if (computer)
        later(() => walk(bestMove(game)));
    else if (moves.length === 1)
        later(() => walk(moves[0])); // only one choice
}
// The start screen: the game waits here until Start is tapped
function openSetup() {
    clearTimeout(timer);
    paused = true;
    walking = null;
    el("popup").hidden = true;
    el("setup").hidden = false;
}
function start() {
    const multi = el("mode").value === "multi";
    const count = Number(el("count").value);
    // Two players sit diagonally (top left and bottom right)
    const seats = count === 2 ? [0, 2] : count === 3 ? [0, 1, 2] : [0, 1, 2, 3];
    const kinds = ["off", "off", "off", "off"];
    seats.forEach((colour, n) => {
        kinds[colour] = multi || n === 0 ? "human" : "computer";
        if (multi)
            NAMES[colour] = `Player ${n + 1}`;
        else
            NAMES[colour] = n === 0 ? "You" : count === 2 ? "Computer" : `Computer ${n}`;
    });
    game = newGame(kinds);
    game.message = `${NAMES[game.turn]} ${NAMES[game.turn] === "You" ? "start" : "starts"}. Roll the dice.`;
    before = [];
    heardRolls = 0;
    shownRolls = 0;
    announced = 0;
    chanceKey = "";
    walking = null;
    paused = false;
    el("setup").hidden = true;
    step();
}
function choose(event) {
    const token = event.target.closest("[data-token]");
    if (!token)
        return;
    walk(Number(token.getAttribute("data-token")));
}
el("roll").addEventListener("click", () => { unlockSound(); roll(game); step(); });
el("start").addEventListener("click", () => { unlockSound(); start(); });
el("new").addEventListener("click", openSetup);
el("board").addEventListener("click", e => { unlockSound(); choose(e); });
el("sound").addEventListener("click", () => {
    muted = !muted;
    unlockSound();
    el("sound").textContent = muted ? "Sound: off" : "Sound: on";
});
// Keyboard: press 1 to 4 to move that token
document.addEventListener("keydown", e => {
    const token = Number(e.key) - 1;
    if (paused || game.kinds[game.turn] !== "human" || !legalMoves(game).includes(token))
        return;
    unlockSound();
    walk(token);
});
// When the page opens: draw an empty board and show the start screen
game = newGame(["human", "off", "computer", "off"]);
NAMES[0] = "You";
NAMES[2] = "Computer";
game.message = "Choose your game and tap Start.";
paused = true;
render();
openSetup();
