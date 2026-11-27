"""
score_utils.py - Device-Only Personal Score Tracking & Ranking

College Python Syllabus Concepts Demonstrated:
- Module 1: Conditionals (if/elif/else), loops, try/except, boolean checks
- Module 2: Lists, tuples, string methods (.strip()), custom sorting
- Module 3: Dictionaries, functions, comprehensions
- Module 4: Classes, __init__, instance methods, user-defined exceptions
- Module 5: Regular expressions (re) for slug and score validation
"""

import re


# Immutable tuple catalog of the 5 arcade cabinets: (slug, title)
ARCADE_GAME_CATALOG = (
    ("tic-tac-toe", "Tic Tac Toe"),
    ("rock-paper-scissors", "Rock Paper Scissors"),
    ("number-guessing", "Number Guessing Game"),
    ("snake", "Snake Game"),
    ("memory-match", "Memory Match"),
)

SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SCORE_PATTERN = re.compile(r"^\d+$")


class InvalidScoreDataError(Exception):
    """
    User-defined exception raised when device score data fails validation.
    """

    pass


def validate_game_slug(slug):
    """
    Validate that a game slug is a lowercase hyphenated identifier.

    Args:
        slug (str): Game slug identifier (e.g., 'tic-tac-toe').

    Returns:
        str: Cleaned game slug.

    Raises:
        InvalidScoreDataError: If slug is not a valid lowercase hyphenated string.
    """
    if not isinstance(slug, str):
        raise InvalidScoreDataError("Game slug must be a string.")

    cleaned = slug.strip()
    if not cleaned or not SLUG_PATTERN.match(cleaned):
        raise InvalidScoreDataError(
            f"Invalid game slug '{slug}'. Must use lowercase letters, digits, and hyphens."
        )

    return cleaned


def validate_score_value(score):
    """
    Validate that a score is a non-negative integer (rejecting booleans/floats/negatives).

    Args:
        score (int | str): Numeric score value for a game.

    Returns:
        int: Validated non-negative integer score.

    Raises:
        InvalidScoreDataError: If score is invalid or negative.
    """
    if isinstance(score, bool):
        raise InvalidScoreDataError("Score cannot be a boolean value.")

    if isinstance(score, int):
        if score < 0:
            raise InvalidScoreDataError("Score cannot be negative.")
        return score

    if isinstance(score, str):
        cleaned = score.strip()
        if not SCORE_PATTERN.match(cleaned):
            raise InvalidScoreDataError(
                f"Invalid score '{score}'. Score must be a non-negative whole number."
            )
        return int(cleaned)

    raise InvalidScoreDataError("Score must be a non-negative whole number.")


class PersonalScoreTracker:
    """
    Processes and ranks a player's device-only personal best scores across
    all 5 JUST ONE MORE arcade cabinets.
    """

    def __init__(self, device_scores=None, game_catalog=ARCADE_GAME_CATALOG):
        """
        Initialize the tracker with the device's score dictionary.

        Args:
            device_scores (dict | None): Mapping of game slug -> personal best score.
            game_catalog (tuple): Tuple of (slug, title) pairs for supported games.

        Raises:
            InvalidScoreDataError: If device_scores is not a dict or contains invalid entries.
        """
        self.game_catalog = tuple(game_catalog)
        self._catalog_titles = {slug: title for slug, title in self.game_catalog}
        self.scores = self._validate_device_scores(device_scores)

    def _validate_device_scores(self, device_scores):
        """
        Validate all keys and score values in the incoming device score dictionary.
        """
        if device_scores is None:
            return {}

        if not isinstance(device_scores, dict):
            raise InvalidScoreDataError("Device scores payload must be a dictionary.")

        validated = {}
        for raw_slug, raw_score in device_scores.items():
            slug = validate_game_slug(raw_slug)
            score = validate_score_value(raw_score)

            if slug in self._catalog_titles:
                existing = validated.get(slug, 0)
                validated[slug] = max(existing, score)

        return validated

    def get_ranked_games(self):
        """
        Return all 5 arcade games sorted from highest personal best to lowest.

        Returns:
            list[dict]: Ranked list of game score records containing rank, slug,
                        title, score, played, and is_top flags.
        """
        sortable_entries = []
        for catalog_index, (slug, title) in enumerate(self.game_catalog):
            best_score = self.scores.get(slug, 0)
            played = slug in self.scores and best_score >= 0
            sortable_entries.append(
                (
                    catalog_index,
                    {
                        "slug": slug,
                        "title": title,
                        "score": best_score,
                        "played": played,
                    },
                )
            )

        # Highest score first; preserve canonical catalog order for ties
        sortable_entries.sort(key=lambda item: (-item[1]["score"], item[0]))

        highest_score = sortable_entries[0][1]["score"] if sortable_entries else 0
        has_positive_top = highest_score > 0

        ranked_games = []
        for rank_index, (_, entry) in enumerate(sortable_entries, start=1):
            is_top = rank_index == 1 and has_positive_top
            ranked_games.append(
                {
                    "rank": rank_index,
                    "slug": entry["slug"],
                    "title": entry["title"],
                    "score": entry["score"],
                    "played": entry["played"],
                    "is_top": is_top,
                }
            )

        return ranked_games

    def get_top_game(self, ranked_games=None):
        """
        Return the highest-scoring game on this device, or None if no points
        have been scored yet.
        """
        games = ranked_games if ranked_games is not None else self.get_ranked_games()
        if not games or games[0]["score"] <= 0:
            return None

        leader = games[0]
        return {
            "rank": leader["rank"],
            "slug": leader["slug"],
            "title": leader["title"],
            "score": leader["score"],
        }

    def get_total_points(self, ranked_games=None):
        """
        Return the sum of the player's personal best scores across all 5 games.
        """
        games = ranked_games if ranked_games is not None else self.get_ranked_games()
        return sum(entry["score"] for entry in games)

    def get_summary(self):
        """
        Compute the full device-only personal scoreboard summary.

        Returns:
            dict: Keys 'top_game', 'ranked_games', and 'total_points'.
        """
        ranked_games = self.get_ranked_games()
        return {
            "top_game": self.get_top_game(ranked_games),
            "ranked_games": ranked_games,
            "total_points": self.get_total_points(ranked_games),
        }
