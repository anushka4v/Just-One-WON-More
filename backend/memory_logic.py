"""Simple pure-Python Memory Match game logic."""

import random

SYMBOLS = ("🚀", "🎮", "⚡", "🏆", "🎯", "💎")


class InvalidCardError(Exception):
    """Raised when a player picks an invalid or already flipped card."""
    pass


class MemoryMatchGame:
    """Runs a 12-card (6-pair) Memory Match game."""
    def create_board(self):
        cards = []
        for symbol in SYMBOLS:
            cards.append(symbol)
            cards.append(symbol)
        random.shuffle(cards)
        return cards

    def flip_card(self, cards, matched, flipped, index):
        if index < 0 or index >= len(cards) or index in matched:
            raise InvalidCardError("Please pick a valid face-down card.")

        if len(flipped) == 2:
            flipped = []

        if index in flipped:
            raise InvalidCardError("Card is already flipped.")

        flipped.append(index)
        status = "flip_one"
        moves_added = 0

        if len(flipped) == 2:
            moves_added = 1
            if cards[flipped[0]] == cards[flipped[1]]:
                matched.append(flipped[0])
                matched.append(flipped[1])
                flipped = []
                if len(matched) == len(cards):
                    status = "win"
                else:
                    status = "match"
            else:
                status = "mismatch"

        return {
            "matched": matched,
            "flipped": flipped,
            "status": status,
            "moves_added": moves_added,
        }

    def calculate_score(self, moves):
        return max(10, 100 - (moves - 6) * 5)
