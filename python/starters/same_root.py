import hashlib


def hash_leaf(leaf: str) -> bytes:
    """The hash of one leaf: SHA-256 of the byte 00 followed by the text."""
    return hashlib.sha256(b"\x00" + leaf.encode("utf-8")).digest()


def hash_node(left: bytes, right: bytes) -> bytes:
    """The hash of one node: SHA-256 of the byte 01 followed by the two hashes below it."""
    return hashlib.sha256(b"\x01" + left + right).digest()


def duplication_root(leaves: list[str]) -> str:
    """Build the tree level by level and return its root as hex text."""
    level = [hash_leaf(leaf) for leaf in leaves]
    while len(level) > 1:
        if len(level) % 2 == 1:
            level.append(level[-1])  # the lone node gets a copy of itself as its partner
        level = [hash_node(level[i], level[i + 1]) for i in range(0, len(level), 2)]
    return level[0].hex()


def build_input(oracle) -> list[str]:
    info = oracle.info()
    leaves = info["leaves"]
    print(len(leaves), "leaves:", leaves)
    print("the root you received: ", info["root"])
    print("the root you calculate:", duplication_root(leaves))

    # TODO: return a different list of leaves that has the same root.
    # You can check a list with duplication_root(...) before you return it.
    # For now this returns the list you received, so it wins no game.
    return leaves
