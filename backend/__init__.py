"""
Backend package for the JUST ONE MORE arcade project.

All core game rules, personal score ranking, and input validation live here
in pure Python, completely separated from HTML and JavaScript.
"""

from backend.score_utils import (
    ARCADE_GAME_CATALOG,
    InvalidScoreDataError,
    PersonalScoreTracker,
    validate_game_slug,
    validate_score_value,
)

__all__ = [
    "ARCADE_GAME_CATALOG",
    "InvalidScoreDataError",
    "PersonalScoreTracker",
    "validate_game_slug",
    "validate_score_value",
]
