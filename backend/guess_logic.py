"""Simple pure-Python Number Guessing game logic."""

import random

MIN_NUM = 1
MAX_NUM = 100
MAX_ATTEMPTS = 7


class InvalidGuessError(Exception):
    """Raised when the player enters an invalid guess."""
    pass


class NumberGuessGame:
    """Runs a number guessing round against The House (1-100, 7 tries)."""

    def pick_secret(self):
        return random.randint(MIN_NUM, MAX_NUM)

    def get_zone(self, secret, guess):
        diff = guess - secret
        if diff == 0:
            return "exact"
        elif diff < -15:
            return "too_low"
        elif diff < 0:
            return "low"
        elif diff <= 15:
            return "high"
        else:
            return "too_high"

    def check_guess(self, secret, guess_value, guesses):
        try:
            guess = int(guess_value)
        except ValueError:
            raise InvalidGuessError("Please enter a valid number between 1 and 100.")
        if guess < MIN_NUM or guess > MAX_NUM:
            raise InvalidGuessError("Number must be between 1 and 100.")
        for item in guesses:
            if item["num"] == guess:
                raise InvalidGuessError("You already guessed that number!")
        zone = self.get_zone(secret, guess)
        guesses.append({"num": guess, "zone": zone})
        status = "playing"
        if zone == "exact":
            status = "win"
            hint = "Exact match!"
        elif len(guesses) >= MAX_ATTEMPTS:
            status = "lose"
            hint = "Out of attempts!"
        elif zone == "too_low":
            hint = "Too Low! Jump much higher."
        elif zone == "low":
            hint = "Low! You're close — go slightly higher."
        elif zone == "high":
            hint = "High! You're close — go slightly lower."
        else:
            hint = "Too High! Drop much lower."
        return {
            "guesses": guesses,
            "status": status,
            "hint": hint,
            "attempts_left": MAX_ATTEMPTS - len(guesses),
        }

    def calculate_score(self, attempts_used):
        return max(20, 110 - (attempts_used * 15))
