/* =========================================================
   JUST ONE MORE — Frontend UI & Device-Only Personal Scores
   Note: Game rules and score sorting/validation live in pure
   Python inside backend/. This script stores personal bests
   strictly per-device in browser localStorage.
   ========================================================= */

const DEVICE_SCORES_STORAGE_KEY = "just_one_more_device_scores";
const GAME_STATE_STORAGE_PREFIX = "just_one_more_game_state_";
let scoreboardSyncVersion = 0;

function readDeviceScores() {
    try {
        const raw = window.localStorage.getItem(DEVICE_SCORES_STORAGE_KEY);
        if (!raw) {
            return {};
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return {};
        }

        const sanitized = {};
        Object.entries(parsed).forEach(([slug, value]) => {
            if (typeof slug === "string" && typeof value === "number" && Number.isInteger(value) && value >= 0) {
                sanitized[slug] = value;
            }
        });
        return sanitized;
    } catch (_err) {
        return {};
    }
}

function writeDeviceScores(scores) {
    try {
        window.localStorage.setItem(DEVICE_SCORES_STORAGE_KEY, JSON.stringify(scores));
        return true;
    } catch (_err) {
        return false;
    }
}

function renderDeviceScoreboard(summary) {
    const tbody = document.getElementById("device-scores-body");
    const totalPointsEl = document.getElementById("device-total-points");
    const topCalloutEl = document.getElementById("top-game-callout");
    const topCopyEl = document.getElementById("top-game-copy");

    if (!tbody || !summary) {
        return;
    }

    if (totalPointsEl) {
        totalPointsEl.textContent = String(summary.total_points ?? 0);
    }

    if (topCopyEl && topCalloutEl) {
        topCopyEl.textContent = "";
        if (summary.top_game) {
            topCalloutEl.classList.add("has-top-score");

            const badge = document.createElement("strong");
            badge.textContent = `Highest Score: ${summary.top_game.title}`;
            topCopyEl.appendChild(badge);
            topCopyEl.appendChild(
                document.createTextNode(` — ${summary.top_game.score} pts (#1 Across All Games)`)
            );
        } else {
            topCalloutEl.classList.remove("has-top-score");

            const emptyStrong = document.createElement("strong");
            emptyStrong.textContent = "No top score yet";
            topCopyEl.appendChild(emptyStrong);
            topCopyEl.appendChild(
                document.createTextNode(" — play a cabinet to set your first personal best on this device!")
            );
        }
    }

    tbody.textContent = "";
    const rankedGames = Array.isArray(summary.ranked_games) ? summary.ranked_games : [];

    rankedGames.forEach((entry) => {
        const row = document.createElement("tr");
        if (entry.is_top) {
            row.classList.add("top-rank");
        }

        const rankCell = document.createElement("td");
        const rankBadge = document.createElement("span");
        rankBadge.className = "rank-badge";
        rankBadge.textContent = `#${entry.rank}`;
        rankCell.appendChild(rankBadge);

        const titleCell = document.createElement("td");
        titleCell.className = "player-name";
        titleCell.textContent = entry.title;

        const statusCell = document.createElement("td");
        const statusPill = document.createElement("span");
        if (entry.is_top) {
            statusPill.className = "score-status-pill is-top";
            statusPill.textContent = "Highest Score";
        } else if (entry.played) {
            statusPill.className = "score-status-pill is-played";
            statusPill.textContent = "Personal Best";
        } else {
            statusPill.className = "score-status-pill is-unplayed";
            statusPill.textContent = "Not Played";
        }
        statusCell.appendChild(statusPill);

        const scoreCell = document.createElement("td");
        scoreCell.className = "score-value text-right";
        scoreCell.textContent = String(entry.score);

        row.appendChild(rankCell);
        row.appendChild(titleCell);
        row.appendChild(statusCell);
        row.appendChild(scoreCell);
        tbody.appendChild(row);
    });
}

async function syncDeviceScoreboard() {
    const panel = document.getElementById("device-scores-panel");
    const scores = readDeviceScores();
    const syncVersion = ++scoreboardSyncVersion;

    try {
        const response = await fetch("/api/my-scores", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scores }),
        });

        if (!response.ok) {
            console.error(`Leaderboard sync failed (${response.status}).`);
            return null;
        }

        const summary = await response.json();
        if (panel && syncVersion === scoreboardSyncVersion) {
            renderDeviceScoreboard(summary);
        }
        return summary;
    } catch (error) {
        console.error("Leaderboard sync failed.", error);
        return null;
    }
}

/**
 * Global helper exposed for all 5 arcade games to record a personal best
 * strictly on the current player's device.
 *
 * @param {string} gameSlug - Canonical slug (e.g. 'tic-tac-toe', 'snake').
 * @param {number} score - Non-negative whole number score achieved.
 * @returns {object} Result metadata including whether a new personal best was set.
 */
window.saveDeviceGameScore = function saveDeviceGameScore(gameSlug, score) {
    if (typeof gameSlug !== "string" || !gameSlug.trim()) {
        throw new Error("gameSlug must be a non-empty string.");
    }

    const numericScore = Number(score);
    if (!Number.isInteger(numericScore) || numericScore < 0) {
        throw new Error("score must be a non-negative whole integer.");
    }

    const cleanSlug = gameSlug.trim().toLowerCase();
    const currentScores = readDeviceScores();
    const previousBest = Object.prototype.hasOwnProperty.call(currentScores, cleanSlug)
        ? currentScores[cleanSlug]
        : null;

    const isNewBest = previousBest === null || numericScore > previousBest;
    const bestScore = isNewBest ? numericScore : previousBest;
    currentScores[cleanSlug] = bestScore;

    const persisted = writeDeviceScores(currentScores);
    syncDeviceScoreboard();

    return {
        saved: persisted,
        isNewBest,
        bestScore,
        scores: currentScores,
    };
};

window.resetDeviceGameScore = function resetDeviceGameScore(gameSlug) {
    if (typeof gameSlug !== "string" || !gameSlug.trim()) {
        throw new Error("gameSlug must be a non-empty string.");
    }

    const scores = readDeviceScores();
    delete scores[gameSlug.trim().toLowerCase()];
    const persisted = writeDeviceScores(scores);
    syncDeviceScoreboard();
    return { saved: persisted, scores };
};

    function readGameState(gameSlug, initialState) {
        try {
            const stored = window.localStorage.getItem(`${GAME_STATE_STORAGE_PREFIX}${gameSlug}`);
            if (!stored) {
                return initialState;
            }
            const parsed = JSON.parse(stored);
            return parsed && typeof parsed === "object" && !Array.isArray(parsed)
                ? { ...initialState, ...parsed }
                : initialState;
        } catch (_error) {
            return initialState;
        }
    }

    function writeGameState(gameSlug, state) {
        try {
            window.localStorage.setItem(`${GAME_STATE_STORAGE_PREFIX}${gameSlug}`, JSON.stringify(state));
        } catch (error) {
            console.error(`Could not save ${gameSlug} game state.`, error);
        }
    }

    function getCabinetState(cabinet, gameSlug) {
        const initialState = JSON.parse(cabinet.dataset.gameState);
        return readGameState(gameSlug, initialState);
    }

    function persistCabinetState(gameSlug, state) {
        writeGameState(gameSlug, state);
    }

    function setBanner(banner, type, message, headingClass = "rps-outcome-heading") {
        banner.className = `rps-result-banner is-${type}`;
        banner.replaceChildren();
        const paragraph = document.createElement("p");
        paragraph.className = headingClass;
        paragraph.textContent = message;
        banner.appendChild(paragraph);
    }

    function randomItem(items) {
        return items[Math.floor(Math.random() * items.length)];
    }

    function setupTicTacToe(cabinet) {
        const slug = "tic-tac-toe";
        const state = getCabinetState(cabinet, slug);
        const boardEl = cabinet.querySelector(".ttt-board");
        const banner = cabinet.querySelector("#ttt-status-banner");
        const cells = Array.from(boardEl.querySelectorAll(".ttt-cell"));
        const statValues = cabinet.querySelectorAll(".ttt-scoreboard .rps-stat-value");
        const markButtons = cabinet.querySelectorAll('[name="mark"]');
        const difficultyButtons = cabinet.querySelectorAll('[name="difficulty"]');
        const winLines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

        function findWinLine() {
            return winLines.find(([a, b, c]) => state.board[a] && state.board[a] === state.board[b] && state.board[b] === state.board[c]) || null;
        }

        function getWinner() {
            const line = findWinLine();
            if (line) return state.board[line[0]];
            return state.board.includes("") ? null : "tie";
        }

        function houseMove() {
            const houseMark = state.player_mark === "X" ? "O" : "X";
            const playerMark = state.player_mark;
            const empty = state.board.map((mark, index) => mark === "" ? index : -1).filter((index) => index >= 0);
            if (state.difficulty === "easy") return randomItem(empty);
            if (state.difficulty === "medium" && !randomItem([true, false])) return randomItem(empty);
            for (const mark of [houseMark, playerMark]) {
                for (const index of empty) {
                    state.board[index] = mark;
                    const wins = getWinner() === mark;
                    state.board[index] = "";
                    if (wins) return index;
                }
            }
            return randomItem(empty);
        }

        function freshBoard() {
            state.board = Array(9).fill("");
            state.winner = null;
            state.win_line = null;
            state.last_house_cell = null;
            if (state.player_mark === "O") {
                const firstCell = houseMove();
                state.board[firstCell] = "X";
                state.last_house_cell = firstCell;
            }
        }

        function render() {
            const houseMark = state.player_mark === "X" ? "O" : "X";
            statValues[0].textContent = String(state.wins);
            statValues[1].textContent = String(state.losses);
            statValues[2].textContent = String(state.ties);
            const activeMode = cabinet.querySelector(".ttt-active-mode");
            const playerMark = document.createElement("strong");
            playerMark.textContent = state.player_mark;
            const difficulty = document.createElement("strong");
            difficulty.textContent = `${state.difficulty[0].toUpperCase()}${state.difficulty.slice(1)}`;
            activeMode.replaceChildren(
                document.createTextNode("Playing as "),
                playerMark,
                document.createTextNode(" • House Difficulty: "),
                difficulty
            );
            cabinet.querySelector(".ttt-scoreboard .rps-stat:nth-child(1) .rps-stat-label").textContent = `Your Wins (${state.player_mark})`;
            cabinet.querySelector(".ttt-scoreboard .rps-stat:nth-child(2) .rps-stat-label").textContent = `The House (${houseMark})`;

            const winningLine = state.win_line || [];
            cells.forEach((cell, index) => {
                const mark = state.board[index];
                cell.className = "ttt-cell";
                if (index !== state.last_house_cell) {
                    if (mark === "X") cell.classList.add("is-x");
                    if (mark === "O") cell.classList.add("is-o");
                }
                if (winningLine.includes(index)) cell.classList.add("winning-cell");
                cell.disabled = Boolean(mark) || state.winner !== null;
                cell.setAttribute("aria-label", `Square ${index + 1}${mark ? `: ${mark}` : ""}`);
                if (mark && index === state.last_house_cell) {
                    const tile = document.createElement("span");
                    tile.className = `house-move-tile is-${mark.toLowerCase()}`;
                    tile.textContent = mark;
                    cell.replaceChildren(tile);
                } else {
                    cell.textContent = mark;
                }
            });

            markButtons.forEach((button) => button.classList.toggle("is-active", button.value === state.player_mark));
            difficultyButtons.forEach((button) => button.classList.toggle("is-active", button.value === state.difficulty));
            if (state.winner === state.player_mark) setBanner(banner, "win", "JUST WON MORE! You beat The House!", "rps-win-flash ttt-win-flash");
            else if (state.winner === "tie") setBanner(banner, "tie", "It’s a Draw!");
            else if (state.winner !== null) setBanner(banner, "lose", "The House Wins This Round!");
            else setBanner(banner, "idle", `Your Turn (${state.player_mark}) — Challenge The House! (${state.difficulty[0].toUpperCase()}${state.difficulty.slice(1)})`);
            boardEl.dataset.houseCell = state.last_house_cell === null ? "" : String(state.last_house_cell);
            persistCabinetState(slug, state);
        }

        cabinet.querySelectorAll("form").forEach((form) => form.addEventListener("submit", (event) => {
            event.preventDefault();
            const submitter = event.submitter;
            if (!submitter) return;
            if (submitter.name === "mark" && ["X", "O"].includes(submitter.value)) {
                state.player_mark = submitter.value;
                freshBoard();
            } else if (submitter.name === "difficulty" && ["easy", "medium", "hard"].includes(submitter.value)) {
                state.difficulty = submitter.value;
                freshBoard();
            } else if (submitter.value === "new_round") {
                freshBoard();
            } else if (submitter.value === "reset_all") {
                Object.assign(state, { board: Array(9).fill(""), wins: 0, losses: 0, ties: 0, winner: null, win_line: null, difficulty: "easy", player_mark: "X", last_house_cell: null });
                window.resetDeviceGameScore(slug);
            } else if (submitter.name === "cell" && state.winner === null) {
                const cell = Number(submitter.value);
                if (!Number.isInteger(cell) || state.board[cell] !== "") return;
                state.board[cell] = state.player_mark;
                state.last_house_cell = null;
                state.winner = getWinner();
                if (state.winner === null) {
                    const houseCell = houseMove();
                    state.board[houseCell] = state.player_mark === "X" ? "O" : "X";
                    state.last_house_cell = houseCell;
                    state.winner = getWinner();
                }
                state.win_line = findWinLine();
                if (state.winner === state.player_mark) state.wins += 1;
                else if (state.winner === "tie") state.ties += 1;
                else if (state.winner !== null) state.losses += 1;
                if (state.winner !== null) window.saveDeviceGameScore(slug, state.wins);
            }
            render();
        }));

        render();
    }

    function setupRockPaperScissors(cabinet) {
        const slug = "rock-paper-scissors";
        const state = getCabinetState(cabinet, slug);
        const form = cabinet.querySelector(".rps-form");
        const banner = cabinet.querySelector(".rps-result-banner");
        const statsEls = cabinet.querySelectorAll(".rps-scoreboard .rps-stat-value");
        const choices = { rock: "✊", paper: "✋", scissors: "✌️" };
        let roundTimer = null;

        function render() {
            [state.wins, state.losses, state.ties, state.streak, state.best_streak].forEach((value, index) => { statsEls[index].textContent = String(value); });
            const heading = state.outcome === "win" ? "JUST WON MORE!" : state.outcome === "lose" ? "The House Wins!" : state.outcome === "tie" ? "It’s a Tie!" : "Make your move below to challenge The House!";
            const type = state.outcome || "idle";
            setBanner(banner, type, heading, state.outcome === "win" ? "rps-win-flash" : "rps-outcome-heading");
            const matchup = document.createElement("div");
            matchup.className = "rps-matchup";
            [state.player_choice, state.house_choice].forEach((choice, index) => {
                if (index === 1) {
                    const vs = document.createElement("span");
                    vs.className = "rps-vs";
                    vs.setAttribute("aria-hidden", "true");
                    vs.textContent = "VS";
                    matchup.appendChild(vs);
                }
                const pick = document.createElement("div");
                pick.className = `rps-pick ${choice ? "is-revealed" : "is-covered"}`;
                const label = document.createElement("span");
                label.className = "rps-pick-label";
                label.textContent = index === 0 ? "You" : "The House";
                const emoji = document.createElement("span");
                emoji.className = choice ? "rps-pick-emoji" : "rps-pick-question";
                emoji.setAttribute("aria-hidden", "true");
                emoji.textContent = choice ? choices[choice] : "?";
                pick.append(label, emoji);
                if (choice) {
                    const name = document.createElement("span");
                    name.className = "rps-pick-name";
                    name.textContent = choice[0].toUpperCase() + choice.slice(1);
                    pick.appendChild(name);
                }
                matchup.appendChild(pick);
            });
            banner.appendChild(matchup);
            persistCabinetState(slug, state);
        }

        cabinet.querySelectorAll("form").forEach((item) => item.addEventListener("submit", (event) => {
            event.preventDefault();
            const submitter = event.submitter;
            if (!submitter) return;
            if (submitter.name === "action" && submitter.value === "reset") {
                window.clearTimeout(roundTimer);
                Object.assign(state, { wins: 0, losses: 0, ties: 0, streak: 0, best_streak: 0, player_choice: null, house_choice: null, outcome: null });
                window.resetDeviceGameScore(slug);
            } else if (submitter.name === "choice") {
                window.clearTimeout(roundTimer);
                const player = submitter.value;
                const house = randomItem(["rock", "paper", "scissors"]);
                const outcome = player === house ? "tie" : ({ rock: "scissors", paper: "rock", scissors: "paper" }[player] === house ? "win" : "lose");
                Object.assign(state, { player_choice: player, house_choice: house, outcome });
                if (outcome === "win") {
                    state.wins += 1;
                    state.streak += 1;
                    state.best_streak = Math.max(state.best_streak, state.streak);
                } else if (outcome === "lose") {
                    state.losses += 1;
                    state.streak = 0;
                } else state.ties += 1;
                window.saveDeviceGameScore(slug, state.best_streak);
                roundTimer = window.setTimeout(() => {
                    state.player_choice = null;
                    state.house_choice = null;
                    state.outcome = null;
                    render();
                }, 1400);
            }
            render();
        }));

        render();
    }

    function setupNumberGuess(cabinet) {
        const slug = "number-guessing";
        const state = getCabinetState(cabinet, slug);
        const form = cabinet.querySelector(".guess-form");
        const input = form.querySelector(".guess-input");
        const submit = form.querySelector(".guess-submit");
        const banner = cabinet.querySelector(".rps-result-banner");
        const values = cabinet.querySelectorAll(".guess-scoreboard .rps-stat-value");
        const guessGrid = cabinet.querySelector(".guess-grid");

        function startRound(wins, bestScore) {
            Object.assign(state, { secret: Math.floor(Math.random() * 100) + 1, guesses: [], attempts_left: 7, status: "playing", hint: "Guess The House's secret number (1–100)!", error: null, wins, best_score: bestScore, last_score: 0 });
        }

        function render() {
            values[0].textContent = `${state.attempts_left} / 7`;
            values[1].textContent = String(state.wins);
            values[2].textContent = String(state.best_score);
            const done = state.status === "win" || state.status === "lose";
            input.disabled = done;
            submit.disabled = done;
            const secret = form.querySelector(".guess-secret");
            secret.classList.toggle("is-revealed", done);
            secret.querySelector(".guess-secret-value").textContent = done ? String(state.secret) : "?";
            if (state.status === "win") setBanner(banner, "win", `JUST WON MORE! You guessed ${state.secret} (+${state.last_score} pts)!`, "guess-single-line");
            else if (state.status === "lose") setBanner(banner, "lose", `The House Wins! The secret number was ${state.secret}.`, "guess-single-line");
            else if (state.error) setBanner(banner, "lose", state.error, "guess-single-line");
            else setBanner(banner, "tie", state.hint, "guess-single-line");
            guessGrid.replaceChildren();
            if (!state.guesses.length) {
                const empty = document.createElement("span");
                empty.className = "guess-label guess-empty";
                empty.textContent = "Your guesses will appear here";
                guessGrid.appendChild(empty);
            } else {
                state.guesses.forEach(({ num, zone }) => {
                    const pill = document.createElement("span");
                    pill.className = `guess-pill zone-${zone}`;
                    pill.textContent = `${num} ${zone === "exact" ? "✓" : zone === "low" || zone === "too_low" ? "↑" : "↓"}`;
                    guessGrid.appendChild(pill);
                });
            }
            persistCabinetState(slug, state);
        }

        cabinet.querySelectorAll("form").forEach((item) => item.addEventListener("submit", (event) => {
            event.preventDefault();
            const submitter = event.submitter;
            if (item === form) {
                const rawGuess = input.value.trim();
                const guess = Number(rawGuess);
                state.error = null;
                if (!rawGuess || !Number.isInteger(guess)) state.error = "Please enter a valid number between 1 and 100.";
                else if (guess < 1 || guess > 100) state.error = "Number must be between 1 and 100.";
                else if (state.guesses.some((entry) => entry.num === guess)) state.error = "You already guessed that number!";
                else if (state.status === "playing") {
                    const diff = guess - state.secret;
                    const zone = diff === 0 ? "exact" : diff < -15 ? "too_low" : diff < 0 ? "low" : diff <= 15 ? "high" : "too_high";
                    state.guesses.push({ num: guess, zone });
                    state.attempts_left = 7 - state.guesses.length;
                    if (zone === "exact") {
                        state.status = "win";
                        state.hint = "Exact match!";
                        state.wins += 1;
                        state.last_score = Math.max(20, 110 - state.guesses.length * 15);
                        state.best_score = Math.max(state.best_score, state.last_score);
                    } else if (state.guesses.length >= 7) {
                        state.status = "lose";
                        state.hint = "Out of attempts!";
                    } else {
                        state.hint = zone === "too_low" ? "Too Low! Jump much higher." : zone === "low" ? "Low! You're close — go slightly higher." : zone === "high" ? "High! You're close — go slightly lower." : "Too High! Drop much lower.";
                    }
                    if (state.status !== "playing") window.saveDeviceGameScore(slug, state.best_score);
                }
                input.value = "";
            } else if (submitter && submitter.value === "new_round") {
                startRound(state.wins, state.best_score);
            } else if (submitter && submitter.value === "reset_all") {
                startRound(0, 0);
                window.resetDeviceGameScore(slug);
            }
            render();
        }));

        if (!Number.isInteger(state.secret) || state.secret < 1 || state.secret > 100) startRound(state.wins || 0, state.best_score || 0);
        render();
    }

    function setupMemoryMatch(cabinet) {
        const slug = "memory-match";
        const state = getCabinetState(cabinet, slug);
        const form = cabinet.querySelector("#memoryCardForm");
        const grid = cabinet.querySelector(".memory-grid");
        const banner = cabinet.querySelector(".rps-result-banner");
        const values = cabinet.querySelectorAll(".ttt-scoreboard .rps-stat-value");
        const symbols = ["🚀", "🎮", "⚡", "🏆", "🎯", "💎"];
        let mismatchTimer = null;

        function newGame(bestScore) {
            state.cards = [...symbols, ...symbols].sort(() => Math.random() - 0.5);
            Object.assign(state, { matched: [], flipped: [], moves: 0, best_score: bestScore, last_score: 0, status: "start" });
        }

        function render() {
            values[0].textContent = `${state.matched.length / 2} / 6`;
            values[1].textContent = String(state.moves);
            values[2].textContent = String(state.best_score);
            grid.replaceChildren();
            state.cards.forEach((symbol, index) => {
                const button = document.createElement("button");
                button.type = "submit";
                button.name = "card";
                button.value = String(index);
                button.className = "memory-card";
                const matched = state.matched.includes(index);
                const flipped = state.flipped.includes(index);
                if (matched) button.classList.add("is-matched");
                else if (flipped) button.classList.add("is-flipped");
                else button.classList.add("is-hidden");
                button.disabled = matched || (flipped && state.status !== "mismatch") || state.status === "win" || state.status === "mismatch";
                button.textContent = matched || flipped ? symbol : "?";
                button.setAttribute("aria-label", matched ? `Matched card ${index + 1}: ${symbol}` : flipped ? `Flipped card ${index + 1}: ${symbol}` : `Face-down card ${index + 1}`);
                grid.appendChild(button);
            });
            if (state.status === "win") setBanner(banner, state.last_score >= 70 ? "win" : "tie", state.last_score >= 70 ? `JUST WON MORE! You beat The House with ${state.last_score} pts!` : `Board Cleared! Score: ${state.last_score} pts (House Par: 70)`, state.last_score >= 70 ? "rps-win-flash ttt-win-flash" : "rps-outcome-heading memory-single-line");
            else if (state.status === "match") setBanner(banner, "win", "Nice Match! Keep going!", "rps-outcome-heading memory-single-line");
            else if (state.status === "mismatch") setBanner(banner, "lose", "Not a match — flipping back...", "rps-outcome-heading memory-single-line");
            else setBanner(banner, "idle", "Find all 6 pairs to beat The House’s 70-pt par!", "rps-outcome-heading memory-single-line");
            persistCabinetState(slug, state);
        }

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const submitter = event.submitter;
            if (!submitter) return;
            if (submitter.name === "action" && submitter.value === "new_game") {
                window.clearTimeout(mismatchTimer);
                newGame(state.best_score);
            } else if (submitter.name === "action" && submitter.value === "reset_all") {
                window.clearTimeout(mismatchTimer);
                newGame(0);
                window.resetDeviceGameScore(slug);
            } else if (submitter.name === "card" && !["mismatch", "win"].includes(state.status)) {
                const index = Number(submitter.value);
                if (!Number.isInteger(index) || index < 0 || index >= state.cards.length || state.matched.includes(index) || state.flipped.includes(index)) return;
                if (state.flipped.length === 2) state.flipped = [];
                state.flipped.push(index);
                state.status = "flip_one";
                if (state.flipped.length === 2) {
                    state.moves += 1;
                    if (state.cards[state.flipped[0]] === state.cards[state.flipped[1]]) {
                        state.matched.push(...state.flipped);
                        state.flipped = [];
                        state.status = state.matched.length === state.cards.length ? "win" : "match";
                        if (state.status === "win") {
                            state.last_score = Math.max(10, 100 - (state.moves - 6) * 5);
                            state.best_score = Math.max(state.best_score, state.last_score);
                            window.saveDeviceGameScore(slug, state.best_score);
                        }
                    } else {
                        state.status = "mismatch";
                        mismatchTimer = window.setTimeout(() => {
                            state.flipped = [];
                            state.status = "playing";
                            render();
                        }, 800);
                    }
                }
            }
            render();
        });

        cabinet.querySelectorAll(".ttt-actions button").forEach((button) => button.addEventListener("click", (event) => {
            event.preventDefault();
            button.form.requestSubmit(button);
        }));
        if (!Array.isArray(state.cards) || state.cards.length !== 12) newGame(state.best_score || 0);
        if (state.status === "mismatch" && state.flipped.length === 2) {
            mismatchTimer = window.setTimeout(() => {
                state.flipped = [];
                state.status = "playing";
                render();
            }, 800);
        }
        render();
    }

    function setupSnake(cabinet) {
        const slug = "snake";
        const state = getCabinetState(cabinet, slug);
        const board = cabinet.querySelector(".snake-board");
        const controlForm = cabinet.querySelector("#snakeControlForm");
        const controls = Array.from(controlForm.querySelectorAll(".snake-dir"));
        const banner = cabinet.querySelector(".rps-result-banner");
        const stats = cabinet.querySelectorAll(".snake-scoreboard .rps-stat-value");
        const directions = { UP: [-1, 0], DOWN: [1, 0], LEFT: [0, -1], RIGHT: [0, 1] };
        const opposites = { UP: "DOWN", DOWN: "UP", LEFT: "RIGHT", RIGHT: "LEFT" };
        let loop = null;

        function spawnFood() {
            const empty = [];
            for (let row = 0; row < 10; row += 1) for (let col = 0; col < 10; col += 1) {
                if (!state.snake.some(([r, c]) => r === row && c === col)) empty.push([row, col]);
            }
            return empty.length ? randomItem(empty) : null;
        }

        function render() {
            stats[0].textContent = String(state.score);
            stats[1].textContent = String(state.snake.length);
            stats[2].textContent = String(state.best_score);
            board.replaceChildren();
            const body = new Set(state.snake.map(([row, col]) => `${row},${col}`));
            for (let row = 0; row < 10; row += 1) for (let col = 0; col < 10; col += 1) {
                const cell = document.createElement("span");
                cell.className = "snake-cell";
                cell.setAttribute("role", "gridcell");
                if (state.snake[0][0] === row && state.snake[0][1] === col) {
                    cell.classList.add("is-head");
                    cell.setAttribute("aria-label", "Snake head");
                } else if (body.has(`${row},${col}`)) {
                    cell.classList.add("is-body");
                    cell.setAttribute("aria-label", "Snake body");
                } else if (state.food && state.food[0] === row && state.food[1] === col) {
                    cell.classList.add("is-food");
                    cell.setAttribute("aria-label", "Apple");
                    cell.textContent = "🍎";
                } else {
                    cell.setAttribute("aria-label", "Empty");
                }
                board.appendChild(cell);
            }
            controls.forEach((button) => { button.disabled = state.status !== "playing" || (state.snake.length > 1 && button.value === opposites[state.direction]); });
            if (state.status === "win") setBanner(banner, "win", `JUST WON MORE! You cleared the entire board (${state.score} pts)!`, "snake-single-line");
            else if (state.status === "game_over" && state.score >= 50) setBanner(banner, "win", `You crashed! You scored ${state.score} pts and beat The House!`, "snake-single-line");
            else if (state.status === "game_over") setBanner(banner, "lose", `You crashed! You scored ${state.score} pts (House Par: 50).`, "snake-single-line");
            else setBanner(banner, "tie", "Use Arrow Keys or Buttons to eat apples (+10 pts each)!", "snake-single-line");
            persistCabinetState(slug, state);
        }

        function move() {
            if (state.status !== "playing") return;
            const [dr, dc] = directions[state.direction];
            const head = [state.snake[0][0] + dr, state.snake[0][1] + dc];
            const eating = state.food && head[0] === state.food[0] && head[1] === state.food[1];
            const collisionBody = eating ? state.snake : state.snake.slice(0, -1);
            if (head[0] < 0 || head[0] >= 10 || head[1] < 0 || head[1] >= 10 || collisionBody.some(([r, c]) => r === head[0] && c === head[1])) {
                state.status = "game_over";
            } else {
                state.snake.unshift(head);
                if (eating) {
                    state.score += 10;
                    state.food = spawnFood();
                    if (!state.food) state.status = "win";
                } else state.snake.pop();
            }
            if (state.score > state.best_score) state.best_score = state.score;
            if (state.status !== "playing") {
                window.clearInterval(loop);
                window.saveDeviceGameScore(slug, state.best_score);
            }
            render();
        }

        function startGame(resetScore) {
            Object.assign(state, { snake: [[5, 4], [5, 3], [5, 2]], food: null, direction: "RIGHT", score: 0, status: "playing" });
            if (resetScore) state.best_score = 0;
            state.food = spawnFood();
            render();
            window.clearInterval(loop);
            loop = window.setInterval(move, 220);
        }

        controlForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const direction = event.submitter && event.submitter.value;
            if (state.status === "playing" && directions[direction] && !(state.snake.length > 1 && direction === opposites[state.direction])) {
                state.direction = direction;
                render();
            }
        });
        cabinet.querySelectorAll(".snake-actions form").forEach((form) => form.addEventListener("submit", (event) => {
            event.preventDefault();
            const action = event.submitter && event.submitter.value;
            if (action === "new_game") startGame(false);
            else if (action === "reset_all") {
                startGame(true);
                window.resetDeviceGameScore(slug);
            }
        }));
        document.addEventListener("keydown", (event) => {
            const keys = { ArrowUp: "UP", ArrowDown: "DOWN", ArrowLeft: "LEFT", ArrowRight: "RIGHT", w: "UP", s: "DOWN", a: "LEFT", d: "RIGHT" };
            const direction = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
            if (direction && state.status === "playing" && !(state.snake.length > 1 && direction === opposites[state.direction])) {
                event.preventDefault();
                state.direction = direction;
                render();
            }
        });
        cabinet.querySelectorAll(".snake-actions button").forEach((button) => button.addEventListener("click", (event) => {
            event.preventDefault();
            button.form.requestSubmit(button);
        }));

        if (!Array.isArray(state.snake) || state.snake.length === 0) startGame(false);
        else {
            render();
            if (state.status === "playing") loop = window.setInterval(move, 220);
        }
    }

document.addEventListener("DOMContentLoaded", () => {
    const gameSetups = [
        [".snake-cabinet", setupSnake],
        [".ttt-cabinet", setupTicTacToe],
        [".rps-cabinet", setupRockPaperScissors],
        [".guess-cabinet", setupNumberGuess],
        [".memory-cabinet", setupMemoryMatch],
    ];
    gameSetups.forEach(([selector, setup]) => {
        const cabinet = document.querySelector(selector);
        if (cabinet) setup(cabinet);
    });

    const gameCards = document.querySelectorAll("[data-game-card]");
    gameCards.forEach((card) => {
        card.addEventListener("mouseenter", () => {
            card.classList.add("is-hovered");
        });

        card.addEventListener("mouseleave", () => {
            card.classList.remove("is-hovered");
        });
    });

    if (document.getElementById("device-scores-panel")) {
        syncDeviceScoreboard();
    }

    const resetButton = document.getElementById("reset-device-scores");
    if (resetButton) {
        resetButton.addEventListener("click", () => {
            try {
                window.localStorage.removeItem(DEVICE_SCORES_STORAGE_KEY);
            } catch (_err) {
                // Ignore storage errors cleanly
            }
            syncDeviceScoreboard();
        });
    }
});
