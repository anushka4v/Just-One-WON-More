"""Simple pure-Python Tic Tac Toe game logic."""

import random

WIN_LINES = (
    (0, 1, 2), (3, 4, 5), (6, 7, 8),
    (0, 3, 6), (1, 4, 7), (2, 5, 8),
    (0, 4, 8), (2, 4, 6),
)


class InvalidMoveError(Exception):
    """Raised when a player picks an invalid or occupied cell."""
    pass


class TicTacToeGame:
    """Runs a 3x3 Tic Tac Toe turn against The House."""
    def get_win_line(self, board):
        for a, b, c in WIN_LINES:
            if board[a] != "" and board[a] == board[b] and board[b] == board[c]:
                return (a, b, c)
        return None

    def check_winner(self, board):
        win_line = self.get_win_line(board)
        if win_line is not None:
            return board[win_line[0]]
        if "" not in board:
            return "tie"
        return None

    def house_move(self, board, difficulty="easy", house_mark="O"):
        player_mark = "X" if house_mark == "O" else "O"
        empty = []
        for i in range(9):
            if board[i] == "":
                empty.append(i)
        if difficulty == "easy":
            return random.choice(empty)
        if difficulty == "medium":
            play_smart = random.choice((True, False))
            if not play_smart:
                return random.choice(empty)
        for mark in (house_mark, player_mark):
            for idx in empty:
                board[idx] = mark
                if self.check_winner(board) == mark:
                    board[idx] = ""
                    return idx
                board[idx] = ""
        return random.choice(empty)

    def play_turn(self, board, cell_index, difficulty="easy", player_mark="X"):
        if cell_index < 0 or cell_index > 8 or board[cell_index] != "":
            raise InvalidMoveError("Please choose an empty square.")
        if self.check_winner(board) is not None:
            raise InvalidMoveError("Round is already over. Start the next round.")

        house_mark = "O" if player_mark == "X" else "X"
        board[cell_index] = player_mark
        winner = self.check_winner(board)
        house_cell = None

        if winner is None:
            house_cell = self.house_move(board, difficulty, house_mark)
            board[house_cell] = house_mark
            winner = self.check_winner(board)

        return {
            "board": board,
            "winner": winner,
            "house_cell": house_cell,
            "win_line": self.get_win_line(board),
        }
