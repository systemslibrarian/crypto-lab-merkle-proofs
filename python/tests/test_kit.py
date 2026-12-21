"""Checks for the take-home kit. Run from this folder's parent: python3 -m unittest discover -s tests"""

import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import oracle  # noqa: E402
import run_game  # noqa: E402

FIXTURE = json.loads((ROOT / "fixtures" / "same-root.json").read_text(encoding="utf-8"))
EXERCISE = "same-root"


def list_of(size):
    return FIXTURE["leaves"][:size]


def copies(size):
    """The largest power of two that divides the size: the number of leaves below the first lone node."""
    return size & -size


def solve(given):
    return given + given[-copies(len(given)):]


def copy_from_start(given):
    """The control: as many leaves as the solution copies, but from the start of the list."""
    return given + given[:copies(len(given))]


class TreeTests(unittest.TestCase):
    def test_published_rfc_6962_roots_are_reproduced(self):
        leaves = [bytes.fromhex(leaf).decode("ascii") for leaf in FIXTURE["published_leaves_hex"]]
        for number, root in enumerate(FIXTURE["published_promotion_roots"], 1):
            self.assertEqual(oracle.promotion_root(leaves[:number]), root, number)

    def test_openssl_roots_are_reproduced_under_both_rules(self):
        self.assertEqual(sorted(case["size"] for case in FIXTURE["cases"]), sorted(oracle.LIST_SIZES))
        for case in FIXTURE["cases"]:
            given = list_of(case["size"])
            answer = given + given[-case["copies"]:]
            self.assertEqual(answer, solve(given))
            self.assertEqual(oracle.duplication_root(given), case["given_duplication_root"])
            self.assertEqual(oracle.duplication_root(answer), case["answer_duplication_root"])
            self.assertEqual(oracle.duplication_root(given + given[-1:]), case["last_leaf_only_duplication_root"])
            self.assertEqual(oracle.promotion_root(given), case["given_promotion_root"])
            self.assertEqual(oracle.promotion_root(answer), case["answer_promotion_root"])


class GameTests(unittest.TestCase):
    def winning_sizes(self, strategy):
        """The list sizes for which a strategy wins, played in real games with fixed lists."""
        sizes = []
        for size in oracle.LIST_SIZES:
            game = oracle.Game(EXERCISE, list_of(size))
            if game.finish(strategy(game.info()["leaves"])).won:
                sizes.append(size)
        return sizes

    def test_the_solution_always_wins_the_control_never_and_the_naive_answer_for_3_of_9_sizes(self):
        self.assertEqual(oracle.LIST_SIZES, (3, 5, 7, 6, 10, 14, 12, 20, 28))
        self.assertEqual(self.winning_sizes(solve), list(oracle.LIST_SIZES))
        self.assertEqual(self.winning_sizes(copy_from_start), [])
        self.assertEqual(self.winning_sizes(lambda given: given + given[-1:]), [3, 5, 7])
        self.assertEqual(self.winning_sizes(lambda given: given + given[-2:]), [6, 10, 14])
        self.assertEqual(self.winning_sizes(lambda given: given + given[-4:]), [12, 20, 28])

    def test_each_win_condition_matters_on_its_own(self):
        given = list_of(6)

        def title(returned, **options):
            result = oracle.judge(given, returned, **options)
            self.assertEqual(result.won, result.title == "Two lists, one root")
            return result.title

        self.assertEqual(title(solve(given)), "Two lists, one root")
        self.assertEqual(title(list(given)), "You returned the given list")
        wrong_roots = (
            given[:5] + ["tx-7"], [given[1], given[0]] + given[2:], given[:5], given + given[-1:], copy_from_start(given),
        )
        for returned in wrong_roots:
            self.assertEqual(title(returned), "The two roots are different")
        # If the fixed tree also made copies, the right answer would not be a win.
        self.assertEqual(title(solve(given), fixed_rule=oracle.duplication_root), "Both rules give one root")

    def test_a_leaf_that_was_not_given_is_named(self):
        given = list_of(6)
        self.assertIn('the given list has no leaf "t"', oracle.judge(given, given + list("tx-6")).detail)
        self.assertNotIn("no leaf", oracle.judge(given, given + given[-1:]).detail)

    def test_info_gives_a_copy_of_the_list_and_its_root_and_every_game_is_new(self):
        game = oracle.Game(EXERCISE, list_of(6))
        facts = game.info()
        self.assertEqual(facts, {"leaves": list_of(6), "root": FIXTURE["cases"][2]["given_duplication_root"]})
        # A program that changes its own list does not change the game.
        facts["leaves"].append("tx-6")
        self.assertEqual(game.finish(facts["leaves"]).title, "The two roots are different")

        lists = [oracle.create_game(EXERCISE).info()["leaves"] for _ in range(300)]
        self.assertEqual({len(leaves) for leaves in lists}, set(oracle.LIST_SIZES))
        self.assertEqual(len({tuple(leaves) for leaves in lists}), len(lists))
        for leaves in lists:
            for number, leaf in enumerate(leaves, 1):
                self.assertRegex(leaf, rf"^tx-{number}-[0-9a-f]{{4}}$")

    def test_wrong_answers_and_extra_calls_stop_the_game(self):
        given = list_of(6)
        for wrong, message in (
            (None, "must return a list"), ("tx-1", "must return a list"), (7, "must return a list"),
            (b"tx-1", "must return a list"), ({"leaves": given}, "must return a list"),
            (given + [b"tx-6"], r"index 6 of your list holds bytes.*\.decode\(\)"),
            (given + [memoryview(b"tx-6")], r"index 6 of your list holds bytes"),
            (given + [["tx-6"]], r"index 6 of your list holds another list"),
            ([6] + given, "index 0 of your list holds a value of another type"),
        ):
            with self.assertRaisesRegex(TypeError, message):
                oracle.Game(EXERCISE, given).finish(wrong)
        with self.assertRaisesRegex(ValueError, "Your list is empty"):
            oracle.Game(EXERCISE, given).finish([])
        self.assertFalse(oracle.Game(EXERCISE, given).finish(["x"] * oracle.MAX_LEAVES).won)
        with self.assertRaisesRegex(ValueError, "has 65 leaves.*at most 64 leaves"):
            oracle.Game(EXERCISE, given).finish(["x"] * 65)

        game = oracle.Game(EXERCISE, given)
        for _ in range(8):
            game.info()
        with self.assertRaisesRegex(RuntimeError, "at most 8 calls"):
            game.info()
        for wrong in (("leaves",), (0,), (None, None), ({},)):
            with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
                oracle.Game(EXERCISE, given).info(*wrong)
        # As on the page, an empty argument counts as no argument.
        for nothing in (None, [], ()):
            self.assertEqual(oracle.Game(EXERCISE, given).info(nothing)["leaves"], given)

    def test_an_answer_is_read_as_the_page_reads_it(self):
        given = list_of(6)

        class Changing(str):
            """A text that gives other bytes each time and is never equal to anything."""

            def encode(self, *_):
                self.calls = getattr(self, "calls", 0) + 1
                return str(self).encode() if self.calls == 1 else b"other"

            def __eq__(self, other):
                return False

            __hash__ = str.__hash__

        result = oracle.Game(EXERCISE, given).finish([Changing(leaf) for leaf in given])
        self.assertEqual(result.title, "You returned the given list")
        # Half of a surrogate pair has no UTF-8 form. It becomes U+FFFD, as in the browser.
        self.assertEqual(oracle.read_list(["\ud800a", "\ud83d\ude00"]), ["\ufffda", "\U0001f600"])

        # The page counts characters as JavaScript does: an emoji has two.
        self.assertFalse(oracle.Game(EXERCISE, given).finish(["x" * 16_384, "y" * 16_380]).won)
        for too_large in (["x" * 16_385], ["\U0001f600" * 8_193], ["x" * 16_384, "y" * 16_381]):
            with self.assertRaisesRegex(ValueError, "Your list is too large"):
                oracle.Game(EXERCISE, given).finish(too_large)


class ProgramTests(unittest.TestCase):
    def test_the_solution_wins_200_fresh_games(self):
        solution = run_game.load_program(ROOT / "solutions" / "same_root.py")
        for _ in range(200):
            self.assertTrue(run_game.play(solution(), EXERCISE).won)

    def test_the_starter_calculates_the_root_that_the_game_gives(self):
        starter = run_game.load_program(ROOT / "starters" / "same_root.py")()
        for case in FIXTURE["cases"]:
            root = starter.__globals__["duplication_root"](list_of(case["size"]))
            self.assertEqual(root, case["given_duplication_root"])

    def test_the_command_line_picks_the_exercise_and_counts(self):
        for folder, line in (("solutions", "same-root: 2/2 wins"), ("starters", "same-root: 0/2 wins")):
            command = [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / folder / "same_root.py"), "--trials", "2"]
            done = subprocess.run(command, capture_output=True, text=True, check=True)
            self.assertIn(line, done.stdout)


if __name__ == "__main__":
    unittest.main()
