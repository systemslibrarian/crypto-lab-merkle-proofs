def build_input(oracle) -> list[str]:
    leaves = oracle.info()["leaves"]

    # Go up the tree, level by level. While a level has an even number of nodes,
    # every node has a partner and nothing is copied. The next level has half as
    # many nodes, and there each node covers twice as many leaves.
    nodes = len(leaves)
    leaves_per_node = 1
    while nodes % 2 == 0:
        nodes = nodes // 2
        leaves_per_node = leaves_per_node * 2

    # Now the number of nodes is odd, so the last node of this level is a lone node.
    # The duplication rule hashes it together with a copy of itself. Turn this copy
    # into real leaves: add the leaves below the lone node once more at the end of
    # the list. The pair is the same as before, so every hash above it is the same too.
    return leaves + leaves[-leaves_per_node:]
