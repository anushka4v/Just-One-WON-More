# PROJECT CONVENTION: Always refer to the computer opponent as "The House" across all games.
"""
app.py - Main Flask Application for JUST ONE MORE ("JUST WON MORE!")

Routes:
- /                  : Arcade homepage with 5 game cards and My Device Scores panel
- /game/<game_name>  : Stage 1.5 cabinet placeholder page (coming_soon.html)
- /api/my-scores     : POST endpoint ranking device-only personal scores via Python OOP
"""

from flask import Flask, jsonify, render_template, request, session

from backend.guess_logic import InvalidGuessError, NumberGuessGame
from backend.memory_logic import InvalidCardError, MemoryMatchGame
from backend.rps_logic import InvalidChoiceError, RPSGame
from backend.score_utils import InvalidScoreDataError, PersonalScoreTracker
from backend.snake_logic import InvalidDirectionError, SnakeGame
from backend.ttt_logic import InvalidMoveError, TicTacToeGame

app = Flask(__name__)
app.secret_key = "just_one_more_arcade"

# Catalog of the 5 arcade games displayed on the homepage
ARCADE_GAMES = [
    {
        "slug": "tic-tac-toe",
        "title": "Tic Tac Toe",
        "tag": "STRATEGY • 3x3 GRID",
        "accent": "cyan",
        "icon": "✕○",
        "description": "Outsmart The House on the classic 3x3 grid before your opponent lines up three.",
    },
    {
        "slug": "rock-paper-scissors",
        "title": "Rock Paper Scissors",
        "tag": "REFLEX • BEST OF ROUNDS",
        "accent": "magenta",
        "icon": "✊✋✌",
        "description": "Face off against randomized throws from The House in a fast-paced duel of instinct and luck.",
    },
    {
        "slug": "number-guessing",
        "title": "Number Guessing Game",
        "tag": "LOGIC • BINARY HUNT",
        "accent": "gold",
        "icon": "#?",
        "description": "Crack the secret number using smart hints, limited attempts, and streak multipliers.",
    },
    {
        "slug": "snake",
        "title": "Snake Game",
        "tag": "ARCADE • ENDLESS LOOP",
        "accent": "cyan",
        "icon": "🐍",
        "description": "Steer the classic serpent, collect energy orbs, and dodge every arena wall.",
    },
    {
        "slug": "memory-match",
        "title": "Memory Match",
        "tag": "MIND • PAIR FLIP",
        "accent": "magenta",
        "icon": "🂠",
        "description": "Flip retro arcade tiles, remember symbol positions, and clear the board in record turns.",
    },
]

# Lookup dictionary for fast slug -> game dictionary resolution
GAMES_BY_SLUG = {game["slug"]: game for game in ARCADE_GAMES}


@app.route("/")
def index():
    """
    Render the JUST ONE MORE arcade homepage with all 5 games and default device scoreboard.
    """
    initial_scoreboard = PersonalScoreTracker({}).get_summary()
    return render_template(
        "index.html",
        games=ARCADE_GAMES,
        initial_scoreboard=initial_scoreboard,
    )


@app.route("/api/my-scores", methods=["POST"])
def api_my_scores():
    """
    Accept a device's local score dictionary, sort and summarize it via
    PersonalScoreTracker, and return the ranked personal scoreboard as JSON.
    """
    payload = request.get_json(silent=True)

    if payload is None:
        if request.data and request.data.strip():
            return jsonify({"error": "Request body must be valid JSON."}), 400
        raw_scores = {}
    elif isinstance(payload, dict) and "scores" in payload:
        raw_scores = payload["scores"]
    else:
        raw_scores = payload

    try:
        tracker = PersonalScoreTracker(raw_scores)
        summary = tracker.get_summary()
    except InvalidScoreDataError as error:
        return jsonify({"error": str(error)}), 400

    return jsonify(summary), 200


@app.route("/game/tic-tac-toe", methods=["GET", "POST"])
def tic_tac_toe():
    """
    Play Tic Tac Toe against The House using pure Python logic and Flask session state.
    """
    def start_fresh_board(game_state):
        game_state["board"] = [""] * 9
        game_state["winner"] = None
        game_state["win_line"] = None
        game_state["last_house_cell"] = None
        if game_state["player_mark"] == "O":
            first_cell = TicTacToeGame().house_move(
                game_state["board"], game_state["difficulty"], "X"
            )
            game_state["board"][first_cell] = "X"
            game_state["last_house_cell"] = first_cell

    default_state = {
        "board": [""] * 9,
        "wins": 0,
        "losses": 0,
        "ties": 0,
        "winner": None,
        "win_line": None,
        "difficulty": "easy",
        "player_mark": "X",
        "last_house_cell": None,
    }
    saved = session.get("ttt_state", default_state)
    state = {
        "board": list(saved.get("board", [""] * 9)),
        "wins": saved.get("wins", 0),
        "losses": saved.get("losses", 0),
        "ties": saved.get("ties", 0),
        "winner": saved.get("winner", None),
        "win_line": saved.get("win_line", None),
        "difficulty": saved.get("difficulty", "easy"),
        "player_mark": saved.get("player_mark", "X"),
        "last_house_cell": saved.get("last_house_cell", None),
    }
    error_message = None

    if request.method == "POST":
        action = request.form.get("action")
        if action == "set_difficulty":
            chosen = request.form.get("difficulty")
            if chosen in ("easy", "medium", "hard"):
                state["difficulty"] = chosen
                start_fresh_board(state)
        elif action == "set_mark":
            chosen_mark = request.form.get("mark")
            if chosen_mark in ("X", "O"):
                state["player_mark"] = chosen_mark
                start_fresh_board(state)
        elif action == "new_round":
            start_fresh_board(state)
        elif action == "reset_all":
            state = {
                "board": [""] * 9,
                "wins": 0,
                "losses": 0,
                "ties": 0,
                "winner": None,
                "win_line": None,
                "difficulty": "easy",
                "player_mark": "X",
                "last_house_cell": None,
            }
        else:
            try:
                cell = int(request.form.get("cell", ""))
                result = TicTacToeGame().play_turn(
                    state["board"],
                    cell,
                    state.get("difficulty", "easy"),
                    state.get("player_mark", "X"),
                )
                state["board"] = result["board"]
                state["winner"] = result["winner"]
                state["win_line"] = result["win_line"]
                state["last_house_cell"] = result["house_cell"]
                if state["winner"] == state["player_mark"]:
                    state["wins"] += 1
                elif state["winner"] == "tie":
                    state["ties"] += 1
                elif state["winner"] is not None:
                    state["losses"] += 1
            except (InvalidMoveError, ValueError) as error:
                error_message = str(error)

        session["ttt_state"] = state

    return render_template(
        "tictactoe.html",
        state=state,
        error_message=error_message,
    )


@app.route("/game/rock-paper-scissors", methods=["GET", "POST"])
def rock_paper_scissors():
    """
    Play Rock Paper Scissors using pure Python logic and Flask session stats.
    """
    default_stats = {
        "wins": 0,
        "losses": 0,
        "ties": 0,
        "streak": 0,
        "best_streak": 0,
    }
    default_round = {
        "player_choice": None,
        "house_choice": None,
        "outcome": None,
    }
    stats = dict(session.get("rps_stats", default_stats))
    state = dict(session.get("rps_state", default_round))
    error_message = None

    if "rps_state" not in session:
        session["rps_state"] = state

    if request.method == "POST":
        action = request.form.get("action")
        if action == "reset":
            stats = dict(default_stats)
            state = dict(default_round)
        elif action == "clear_round":
            state["player_choice"] = None
            state["house_choice"] = None
            state["outcome"] = None
        else:
            choice = request.form.get("choice")
            try:
                result = RPSGame().play(choice)
                state["player_choice"] = result["player"]
                state["house_choice"] = result["computer"]
                state["outcome"] = result["outcome"]
                if result["outcome"] == "win":
                    stats["wins"] += 1
                    stats["streak"] += 1
                    if stats["streak"] > stats["best_streak"]:
                        stats["best_streak"] = stats["streak"]
                elif result["outcome"] == "lose":
                    stats["losses"] += 1
                    stats["streak"] = 0
                else:
                    stats["ties"] += 1
            except InvalidChoiceError as error:
                error_message = str(error)

        session["rps_stats"] = stats
        session["rps_state"] = state

    return render_template(
        "rps.html",
        stats=stats,
        state=state,
        error_message=error_message,
    )


@app.route("/game/memory-match", methods=["GET", "POST"])
def memory_match():
    """
    Play Memory Match (6 pairs) using pure Python logic and Flask session state.
    """
    def new_memory_state(best_score=0):
        return {
            "cards": MemoryMatchGame().create_board(),
            "matched": [],
            "flipped": [],
            "moves": 0,
            "best_score": best_score,
            "last_score": 0,
            "status": "start",
        }

    if "memory_state" not in session:
        session["memory_state"] = new_memory_state()

    saved = session["memory_state"]
    state = {
        "cards": list(saved.get("cards", [])),
        "matched": list(saved.get("matched", [])),
        "flipped": list(saved.get("flipped", [])),
        "moves": saved.get("moves", 0),
        "best_score": saved.get("best_score", 0),
        "last_score": saved.get("last_score", 0),
        "status": saved.get("status", "start"),
    }
    if len(state["cards"]) != 12:
        state = new_memory_state(state.get("best_score", 0))

    error_message = None

    if request.method == "POST":
        action = request.form.get("action")
        if action == "new_game":
            best_score = state.get("best_score", 0)
            state = new_memory_state(best_score)
        elif action == "reset_all":
            state = new_memory_state(0)
        elif action == "clear_mismatch":
            if state["status"] == "mismatch":
                state["flipped"] = []
                state["status"] = "playing"
        else:
            try:
                card_index = int(request.form.get("card", ""))
                result = MemoryMatchGame().flip_card(
                    state["cards"],
                    state["matched"],
                    state["flipped"],
                    card_index,
                )
                state["matched"] = result["matched"]
                state["flipped"] = result["flipped"]
                state["moves"] += result["moves_added"]
                state["status"] = result["status"]
                if state["status"] == "win":
                    score = MemoryMatchGame().calculate_score(state["moves"])
                    state["last_score"] = score
                    if score > state["best_score"]:
                        state["best_score"] = score
            except (InvalidCardError, ValueError) as error:
                error_message = str(error)

        session["memory_state"] = state

    return render_template(
        "memory.html",
        state=state,
        error_message=error_message,
    )


@app.route("/game/number-guessing", methods=["GET", "POST"])
def number_guessing():
    """
    Play Number Guessing against The House using pure Python and Flask session state.
    """
    def new_guess_state(wins=0, best_score=0):
        return {
            "secret": NumberGuessGame().pick_secret(),
            "guesses": [],
            "attempts_left": 7,
            "status": "playing",
            "hint": "Guess The House's secret number (1–100)!",
            "error": None,
            "wins": wins,
            "best_score": best_score,
            "last_score": 0,
        }

    if "guess_state" not in session:
        session["guess_state"] = new_guess_state()

    state = dict(session["guess_state"])

    if request.method == "POST":
        state["error"] = None
        action = request.form.get("action")
        if action == "new_round":
            state = new_guess_state(state["wins"], state["best_score"])
        elif action == "reset_all":
            state = new_guess_state(0, 0)
        elif state["status"] == "playing":
            raw_guess = request.form.get("guess", "")
            try:
                result = NumberGuessGame().check_guess(
                    state["secret"], raw_guess, state["guesses"]
                )
                state["guesses"] = result["guesses"]
                state["attempts_left"] = result["attempts_left"]
                state["status"] = result["status"]
                state["hint"] = result["hint"]
                if state["status"] == "win":
                    state["wins"] += 1
                    score = NumberGuessGame().calculate_score(len(state["guesses"]))
                    state["last_score"] = score
                    if score > state["best_score"]:
                        state["best_score"] = score
            except InvalidGuessError as e:
                state["error"] = str(e)

        session["guess_state"] = state

    return render_template("guess.html", state=state)


@app.route("/game/snake", methods=["GET", "POST"])
def snake_game():
    """
    Play Snake against The House using pure Python and Flask session state.
    """
    def new_snake_state(best_score=0):
        snake = [[5, 4], [5, 3], [5, 2]]
        return {
            "snake": snake,
            "food": SnakeGame().spawn_food(snake),
            "direction": "RIGHT",
            "score": 0,
            "best_score": best_score,
            "status": "playing",
        }

    if "snake_state" not in session:
        session["snake_state"] = new_snake_state()

    state = dict(session["snake_state"])

    if request.method == "POST":
        action = request.form.get("action")
        if action == "new_game":
            state = new_snake_state(state.get("best_score", 0))
        elif action == "reset_all":
            state = new_snake_state(0)
        elif state["status"] == "playing":
            move_dir = request.form.get("dir", state["direction"])
            try:
                result = SnakeGame().step(
                    state["snake"], state["food"], state["direction"],
                    move_dir, state["score"],
                )
                state["snake"] = result["snake"]
                state["food"] = result["food"]
                state["direction"] = result["direction"]
                state["score"] = result["score"]
                state["status"] = result["status"]
                if state["score"] > state["best_score"]:
                    state["best_score"] = state["score"]
            except InvalidDirectionError:
                pass

        session["snake_state"] = state

    return render_template("snake.html", state=state, grid_size=10)


@app.route("/game/<game_name>")
def game_placeholder(game_name):
    """
    Route for individual games. Renders coming_soon.html until Stage 2 gameplay unlocks.
    """
    game = GAMES_BY_SLUG.get(game_name)

    if game is None:
        formatted_title = game_name.replace("-", " ").replace("_", " ").title()
        game = {
            "slug": game_name,
            "title": formatted_title,
            "tag": "ARCADE CABINET",
            "accent": "gold",
            "icon": "🕹️",
            "description": "This arcade cabinet is currently being wired in pure Python.",
        }

    return render_template("coming_soon.html", game=game)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
