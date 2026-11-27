/* =========================================================
   JUST ONE MORE — Frontend UI & Device-Only Personal Scores
   Note: Game rules and score sorting/validation live in pure
   Python inside backend/. This script stores personal bests
   strictly per-device in browser localStorage.
   ========================================================= */

const DEVICE_SCORES_STORAGE_KEY = "just_one_more_device_scores";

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
    if (!panel) {
        return null;
    }

    const scores = readDeviceScores();

    try {
        const response = await fetch("/api/my-scores", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scores }),
        });

        if (!response.ok) {
            return null;
        }

        const summary = await response.json();
        renderDeviceScoreboard(summary);
        return summary;
    } catch (_err) {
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

document.addEventListener("DOMContentLoaded", () => {
    const gameCards = document.querySelectorAll("[data-game-card]");
    gameCards.forEach((card) => {
        card.addEventListener("mouseenter", () => {
            card.classList.add("is-hovered");
        });

        card.addEventListener("mouseleave", () => {
            card.classList.remove("is-hovered");
        });
    });

    syncDeviceScoreboard();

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
