"""The Merkle Proofs game: two different lists of leaves with the same root.

Every game makes a new list of leaves. Your job is to return a different list that has the
same root under the duplication rule. The promotion rule must give the two lists different roots.

This file is a separate Python version of the two tree rules on the page. It uses only the
Python standard library.
"""

import hashlib
import secrets
from collections import namedtuple

EXERCISES = ("same-root",)
INFO_LIMIT = 8
MAX_LEAVES = 64
# The page takes no larger answer than this, so the kit refuses it too.
MAX_CHARACTERS_IN_A_LEAF = 16_384
MAX_CHARACTERS_IN_A_LIST = 32_764
# Every size is equally likely: 3, 5 and 7, and the same numbers doubled once and twice.
LIST_SIZES = (3, 5, 7, 6, 10, 14, 12, 20, 28)

Result = namedtuple("Result", "won title detail")


def hash_leaf(leaf):
    """The hash of one leaf: SHA-256 of the byte 00 followed by the text."""
    return hashlib.sha256(b"\x00" + leaf.encode("utf-8")).digest()


def hash_node(left, right):
    """The hash of one node: SHA-256 of the byte 01 followed by the two hashes below it."""
    return hashlib.sha256(b"\x01" + left + right).digest()


def duplication_root(leaves):
    """The weak rule: a lone node is hashed together with a copy of itself."""
    level = [hash_leaf(leaf) for leaf in leaves]
    while len(level) > 1:
        if len(level) % 2 == 1:
            level.append(level[-1])
        level = [hash_node(level[i], level[i + 1]) for i in range(0, len(level), 2)]
    return level[0].hex()


def promotion_root(leaves):
    """The fixed rule, written as RFC 6962 defines it.

    The left part takes the largest power of two that is smaller than the number of leaves.
    No leaf is used twice. The root is the same as when each lone node moves up unchanged.
    """

    def root(part):
        if len(part) == 1:
            return hash_leaf(part[0])
        split = 1
        while split * 2 < len(part):
            split *= 2
        return hash_node(root(part[:split]), root(part[split:]))

    return root(leaves).hex()


def fresh_leaves():
    """A new list. Each leaf is a text with its position and two random bytes, such as "tx-3-9f3a"."""
    size = secrets.choice(LIST_SIZES)
    return [f"tx-{number}-{secrets.token_hex(2)}" for number in range(1, size + 1)]


def plain_text(leaf):
    """The text as the page receives it: a plain str in which every character has a UTF-8 form."""
    return str.encode(leaf, "utf-16-le", "surrogatepass").decode("utf-16-le", "replace")


def read_list(answer):
    """Accept a list of texts. Everything else stops the game with an error."""
    if not isinstance(answer, (list, tuple)):
        raise TypeError('build_input(oracle) must return a list of leaves. Each leaf is text (str), such as "tx-3-9f3a".')
    answer = list(answer)
    if not answer:
        raise ValueError("Your list is empty. Return a list with at least one leaf.")
    if len(answer) > MAX_LEAVES:
        raise ValueError(f"Your list has {len(answer)} leaves. A list may have at most {MAX_LEAVES} leaves.")
    for index, leaf in enumerate(answer):
        start = f"Every leaf must be text (str), but index {index} of your list holds"
        if isinstance(leaf, (bytes, bytearray, memoryview)):
            raise TypeError(f"{start} bytes. Add .decode() to turn bytes into text.")
        if isinstance(leaf, (list, tuple)):
            raise TypeError(f"{start} another list. Use + to join two lists.")
        if not isinstance(leaf, str):
            raise TypeError(f"{start} a value of another type.")
    leaves = [plain_text(leaf) for leaf in answer]
    sizes = [len(leaf.encode("utf-16-le")) // 2 for leaf in leaves]
    if max(sizes) > MAX_CHARACTERS_IN_A_LEAF or sum(sizes) > MAX_CHARACTERS_IN_A_LIST:
        raise ValueError(
            f"Your list is too large. One leaf may have at most {MAX_CHARACTERS_IN_A_LEAF} characters "
            f"and the whole list at most {MAX_CHARACTERS_IN_A_LIST}."
        )
    return leaves


def judge(given, returned, fixed_rule=promotion_root):
    """Build both trees under both rules and name the first condition that failed."""

    def short(root):
        return f"{root[:6]}...{root[-6:]}"

    if returned == given:
        return Result(False, "You returned the given list", "your list must be different from the list you received")
    sizes = f"{len(given)} leaves given, {len(returned)} returned"
    root, new_root = duplication_root(given), duplication_root(returned)
    if new_root != root:
        unknown = [leaf for leaf in returned if leaf not in given]
        extra = f'; the given list has no leaf "{unknown[0][:24]}"' if unknown else ""
        return Result(False, "The two roots are different", f"{sizes}; {short(root)} is not {short(new_root)}{extra}")
    fixed, new_fixed = fixed_rule(given), fixed_rule(returned)
    if new_fixed == fixed:
        return Result(False, "Both rules give one root", "the promotion rule must give the two lists different roots")
    return Result(
        True, "Two lists, one root",
        f"{sizes}; duplication gives both {short(root)}; promotion gives {short(fixed)} and {short(new_fixed)}",
    )


class Game:
    """One fresh game. Your program receives this object as `oracle`."""

    def __init__(self, exercise, leaves=None):
        if exercise not in EXERCISES:
            raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
        self._leaves = list(leaves or fresh_leaves())
        self._calls = 0

    def info(self, *arguments):
        """The given list and its root under the duplication rule."""
        if arguments not in ((), (None,), ([],), ((),)):  # an empty argument counts as none, as on the page
            raise TypeError("Call oracle.info() with nothing between the parentheses.")
        self._calls += 1
        if self._calls > INFO_LIMIT:
            raise RuntimeError(f"this game allows at most {INFO_LIMIT} calls to info()")
        return {"leaves": list(self._leaves), "root": duplication_root(self._leaves)}

    def finish(self, answer):
        return judge(self._leaves, read_list(answer))


def create_game(exercise):
    return Game(exercise)
