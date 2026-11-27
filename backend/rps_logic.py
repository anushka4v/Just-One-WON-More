"""Simple pure-Python Rock Paper Scissors game logic."""

import random

CHOICES = ("rock", "paper", "scissors")

WIN_RULES = {
    "rock": "scissors",
    "paper": "rock",
    "scissors": "paper",
}


class InvalidChoiceError(Exception):
    """Raised when the player submits an invalid move."""

    pass


class RPSGame:
    """Runs a single round of Rock Paper Scissors against The House."""

    def play(self, player_choice):
        if not isinstance(player_choice, str):
            raise InvalidChoiceError("Please pick rock, paper, or scissors.")

        choice = player_choice.strip().lower()
        if choice not in CHOICES:
            raise InvalidChoiceError("Invalid choice. Pick rock, paper, or scissors.")

        computer_choice = random.choice(CHOICES)

        if choice == computer_choice:
            outcome = "tie"
        elif WIN_RULES[choice] == computer_choice:
            outcome = "win"
        else:
            outcome = "lose"

        return {
            "player": choice,
            "computer": computer_choice,
            "outcome": outcome,
        }
