# Merkle Proofs Python kit

This kit plays the same game as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-merkle-proofs/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/same_root.py` and read it. It already contains a function that builds the tree.
2. Run it. It returns the list it received, so it wins no games yet.

   ```sh
   python3 run_game.py starters/same_root.py
   ```

3. Change the program until it wins every game.

On Windows, type `py` instead of `python3`.

## The exercise

| Your program receives | It must return |
| --- | --- |
| `oracle.info()["leaves"]`, a list of leaves, and `oracle.info()["root"]`, its root under the duplication rule | a different list of leaves with the same root |

Every game makes a new list with 3, 5, 6, 7, 10, 12, 14, 20 or 28 leaves. Each size is equally likely.
Each leaf is a short text such as `tx-3-9f3a`.

The two rules differ in one thing. When a level of the tree has an odd number of nodes, its last node
has no partner. It is the lone node.

- The **duplication rule** hashes the lone node together with a copy of itself.
- The **promotion rule** moves the lone node up unchanged.

You win a game when all three are true:

1. Your list is different from the list you received.
2. The duplication rule gives both lists the same root.
3. The promotion rule gives the two lists different roots.

You may call `oracle.info()` up to 8 times per game. You return one list, with at most 64 leaves.

`run_game.py` prints what happened in each game, then your success rate with a 95% interval.
Add `--trials 20` to play more games.

As on the page, your program runs in its own Python process and gets only the methods of the oracle.
The secret values stay in the other process. Your program may use 4 seconds for each game. An error, a
broken rule or more time than that ends the whole run, and the stopped game is not a win and not a loss.

## What is in the kit

- `starters/same_root.py`: the program for you to finish.
- `solutions/same_root.py`: one worked answer. Try it yourself first.
- `oracle.py`: the two tree rules and the rules of the game.
- `run_game.py`: plays the games and counts the wins.
- `labkit/separate_process.py`: runs your program in its own process.
- `labkit/`: small helper functions. You do not need to read it.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

The trees here are small teaching programs. Your result is about these two rules, not about any real
software.
