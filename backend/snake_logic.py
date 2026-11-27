"""Simple pure-Python Snake game logic."""

import random

GRID_SIZE = 10
DIRECTIONS = {"UP": (-1, 0), "DOWN": (1, 0), "LEFT": (0, -1), "RIGHT": (0, 1)}
OPPOSITES = {"UP": "DOWN", "DOWN": "UP", "LEFT": "RIGHT", "RIGHT": "LEFT"}


class InvalidDirectionError(Exception):
    """Raised when the player picks an invalid move direction."""
    pass


class SnakeGame:
    """Runs one Snake step against The House on a 10x10 board."""

    def spawn_food(self, snake):
        empty_cells = []
        for r in range(GRID_SIZE):
            for c in range(GRID_SIZE):
                if [r, c] not in snake:
                    empty_cells.append([r, c])
        if len(empty_cells) == 0:
            return None
        return random.choice(empty_cells)

    def step(self, snake, food, direction, new_dir, score):
        if new_dir not in DIRECTIONS:
            raise InvalidDirectionError("Invalid move direction.")
        if len(snake) > 1 and new_dir == OPPOSITES[direction]:
            return {
                "snake": snake,
                "food": food,
                "direction": direction,
                "score": score,
                "status": "playing",
            }
        direction = new_dir
        dr, dc = DIRECTIONS[direction]
        new_head = [snake[0][0] + dr, snake[0][1] + dc]
        hit_wall = (
            new_head[0] < 0 or new_head[0] >= GRID_SIZE
            or new_head[1] < 0 or new_head[1] >= GRID_SIZE
        )
        if hit_wall or new_head in snake[:-1]:
            return {
                "snake": snake,
                "food": food,
                "direction": direction,
                "score": score,
                "status": "game_over",
            }
        snake.insert(0, new_head)
        if new_head == food:
            score += 10
            food = self.spawn_food(snake)
            if food is None:
                status = "win"
            else:
                status = "playing"
        else:
            snake.pop()
            status = "playing"
        return {
            "snake": snake,
            "food": food,
            "direction": direction,
            "score": score,
            "status": status,
        }
