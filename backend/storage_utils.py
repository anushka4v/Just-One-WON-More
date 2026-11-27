"""
storage_utils.py - Player Validation & High Score File Storage

College Python Syllabus Concepts Demonstrated:
- Module 1: Conditionals (if/elif/else), loops, try/except, boolean operators
- Module 2: String methods (.strip(), .split()), list traversal and sorting
- Module 3: Dictionaries, functions
- Module 4: Classes, __init__, instance methods, user-defined exceptions
- Module 5: Regular expressions (re) and file handling with open()
"""

import os
import re


class InvalidPlayerNameError(Exception):
    """
    User-defined exception raised when an arcade player name fails validation.
    """

    pass


def validate_player_name(name):
    """
    Validate an arcade player callsign using a regular expression.

    Rules:
    - Must be a string
    - Must contain only 3 to 12 alphanumeric characters or underscores
    - Pattern: ^[A-Za-z0-9_]{3,12}$

    Args:
        name (str): The player name entered by the user.

    Returns:
        str: The validated player name.

    Raises:
        InvalidPlayerNameError: If the name is not a string or does not match.
    """
    if not isinstance(name, str) or "\n" in name or "\r" in name:
        raise InvalidPlayerNameError(
            "Player name must be a single line of text (3-12 characters)."
        )

    pattern = r"^[A-Za-z0-9_]{3,12}$"
    if not re.match(pattern, name):
        raise InvalidPlayerNameError(
            "Player name must be 3-12 characters using only letters, numbers, or underscores."
        )

    return name


class ScoreManager:
    """
    Manages reading and writing arcade high scores in a plain-text file.

    Each line in the file follows the pipe-delimited format:
        GAME|PLAYER|SCORE
    """

    def __init__(self, filepath="data/highscores.txt"):
        """
        Initialize the ScoreManager with the path to the high scores file.

        Args:
            filepath (str): Path to the .txt file storing high scores.
        """
        self.filepath = filepath

    def load_scores(self):
        """
        Read all valid scores from the high scores text file.

        Returns:
            list[dict]: A list of score dictionaries sorted from highest to lowest,
                        each containing 'game', 'player', and 'score' keys.
        """
        scores = []

        try:
            with open(self.filepath, "r", encoding="utf-8") as score_file:
                for line in score_file:
                    cleaned_line = line.strip()

                    # Skip blank lines or comment lines
                    if not cleaned_line or cleaned_line.startswith("#"):
                        continue

                    parts = cleaned_line.split("|")
                    if len(parts) != 3:
                        continue

                    game_name = parts[0].strip()
                    player_name = parts[1].strip()
                    raw_score = parts[2].strip()

                    try:
                        numeric_score = int(raw_score)
                    except ValueError:
                        # Ignore malformed score rows safely
                        continue

                    if game_name and player_name:
                        scores.append(
                            {
                                "game": game_name,
                                "player": player_name,
                                "score": numeric_score,
                            }
                        )
        except FileNotFoundError:
            # Return an empty leaderboard if the file does not exist yet
            return []
        except OSError:
            return []

        # Sort highest scores first using a simple key function
        scores.sort(key=lambda entry: entry["score"], reverse=True)
        return scores

    def save_score(self, game_name, player_name, score):
        """
        Validate a player name and append a new score record to the text file.

        Args:
            game_name (str): Name of the arcade game.
            player_name (str): Player callsign (validated via validate_player_name).
            score (int): Numeric score achieved.

        Returns:
            dict: The saved score record.

        Raises:
            InvalidPlayerNameError: If player_name fails regex validation.
            ValueError: If game_name is empty or score is not an integer.
        """
        validated_player = validate_player_name(player_name)

        if not isinstance(game_name, str) or not game_name.strip():
            raise ValueError("Game name cannot be empty.")

        clean_game = game_name.strip().replace("|", "-")
        numeric_score = int(score)

        record_line = f"{clean_game}|{validated_player}|{numeric_score}\n"

        try:
            parent_dir = os.path.dirname(self.filepath)
            if parent_dir:
                os.makedirs(parent_dir, exist_ok=True)

            with open(self.filepath, "a", encoding="utf-8") as score_file:
                score_file.write(record_line)
        except OSError as error:
            raise OSError(f"Unable to save high score to file: {error}") from error

        return {
            "game": clean_game,
            "player": validated_player,
            "score": numeric_score,
        }
