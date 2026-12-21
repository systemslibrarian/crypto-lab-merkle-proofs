import { readFileSync } from 'node:fs';
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  INFO_LIMIT,
  LIST_SIZES,
  MAX_LEAVES,
  createSameRootChallenge,
  evaluateList,
  explainList,
  freshLeaves,
  isWin,
} from '../src/challenge/same-root';
import { hexToBytes, utf8 } from '../src/merkle/hash';

/** Published RFC 6962 roots, and roots computed with the OpenSSL command line. */
const fixture = JSON.parse(
  readFileSync(new URL('../python/fixtures/same-root.json', import.meta.url), 'utf8'),
) as {
  published_leaves_hex: string[];
  published_promotion_roots: string[];
  leaves: string[];
  cases: {
    size: number;
    copies: number;
    given_duplication_root: string;
    answer_duplication_root: string;
    last_leaf_only_duplication_root: string;
    given_promotion_root: string;
    answer_promotion_root: string;
  }[];
};

const listOf = (size: number): string[] => fixture.leaves.slice(0, size);
/** The largest power of two that divides the size: the number of leaves below the first lone node. */
const belowLoneNode = (size: number): number => size & -size;
const solve = (given: readonly string[]): string[] => [...given, ...given.slice(-belowLoneNode(given.length))];
/** The control: as many leaves as the solution copies, but from the start of the list. */
const copyFromStart = (given: readonly string[]): string[] => [...given, ...given.slice(0, belowLoneNode(given.length))];
/** The naive answer copies a fixed number of leaves from the end of every list. */
const copyLast = (given: readonly string[], leaves: number): string[] => [...given, ...given.slice(-leaves)];

type Info = { leaves: string[]; root: string };
const info = async (game: StudentGame<readonly string[]>): Promise<Info> =>
  await game.oracles.info(null) as unknown as Info;

/** Play one game with a given strategy. */
async function play(strategy: (given: readonly string[]) => readonly string[], leaves?: readonly string[]) {
  const game = await createSameRootChallenge({ leaves });
  return game.finish(game.parseResult(strategy((await info(game)).leaves)));
}

/** The list sizes for which a strategy wins. */
async function winningSizes(strategy: (given: readonly string[]) => readonly string[]): Promise<number[]> {
  const sizes: number[] = [];
  for (const size of LIST_SIZES) if ((await play(strategy, listOf(size))).won) sizes.push(size);
  return sizes;
}

afterEach(() => { vi.restoreAllMocks(); });

describe('same-root Challenge', () => {
  it('pins the sizes, the limits and the two values that info() gives', async () => {
    expect(LIST_SIZES).toEqual([3, 5, 7, 6, 10, 14, 12, 20, 28]);
    expect(INFO_LIMIT).toBe(8);
    expect(MAX_LEAVES).toBe(64);
    const { size, given_duplication_root: root } = fixture.cases.find((entry) => entry.size === 10)!;
    const game = await createSameRootChallenge({ leaves: listOf(size) });
    const first = await info(game);
    expect(first).toEqual({ leaves: listOf(10), root });
    // A caller that changes its own copy does not change the game.
    first.leaves.push('tx-11');
    expect(await info(game)).toEqual({ leaves: listOf(10), root });
    // The page sends an empty list when a program writes nothing between the parentheses.
    for (const nothing of [[], undefined]) expect(await game.oracles.info(nothing)).toEqual({ leaves: listOf(10), root });
  });

  it('agrees with the published RFC 6962 roots and with the OpenSSL roots under both rules', async () => {
    const published = fixture.published_leaves_hex.map((hex) => new TextDecoder().decode(hexToBytes(hex)));
    for (const [index, root] of fixture.published_promotion_roots.entries()) {
      const list = published.slice(0, index + 1);
      expect((await evaluateList(list, list)).promotion.given).toBe(root);
    }
    expect(fixture.cases.map(({ size }) => size).sort()).toEqual([...LIST_SIZES].sort());
    for (const expected of fixture.cases) {
      const given = listOf(expected.size);
      expect(belowLoneNode(expected.size)).toBe(expected.copies);
      const answer = await evaluateList(given, solve(given));
      expect(answer.duplication).toEqual({ given: expected.given_duplication_root, returned: expected.answer_duplication_root });
      expect(answer.promotion).toEqual({ given: expected.given_promotion_root, returned: expected.answer_promotion_root });
      expect(isWin(answer)).toBe(true);
      const naive = await evaluateList(given, copyLast(given, 1));
      expect(naive.duplication.returned).toBe(expected.last_leaf_only_duplication_root);
      expect(isWin(naive)).toBe(expected.size % 2 === 1);
    }
  });

  it('is won in every fresh game by copying the leaves below the lone node, and never by the control', async () => {
    for (let trial = 0; trial < 12; trial += 1) {
      expect(await play(solve)).toMatchObject({ won: true, title: 'Two lists, one root' });
      expect(await play(copyFromStart)).toMatchObject({ won: false, title: 'The two roots are different' });
      expect(await play((given) => given)).toMatchObject({ won: false, title: 'You returned the given list' });
    }
  });

  it('lets the naive answer win for exactly 3 of the 9 sizes', async () => {
    expect(await winningSizes(solve)).toEqual([...LIST_SIZES]);
    expect(await winningSizes(copyFromStart)).toEqual([]);
    expect(await winningSizes((given) => copyLast(given, 1))).toEqual([3, 5, 7]);
    expect(await winningSizes((given) => copyLast(given, 2))).toEqual([6, 10, 14]);
    expect(await winningSizes((given) => copyLast(given, 4))).toEqual([12, 20, 28]);
  });

  it('accepts every list that writes out more of the copies that the rule makes', async () => {
    for (const [size, lengths] of [[5, [6, 7, 8]], [10, [12, 14, 16]], [20, [24, 28, 32]]] as const) {
      const given = listOf(size);
      const block = given.slice(-belowLoneNode(size));
      const full = [...given, ...block, ...block, ...block];
      const won: number[] = [];
      for (let length = 1; length <= full.length; length += 1) {
        if (isWin(await evaluateList(given, full.slice(0, length)))) won.push(length);
      }
      expect(won).toEqual(lengths);
    }
  });

  it('draws every size equally often and makes every leaf new', () => {
    const tally = new Map<number, number>();
    let drawnAgain = 0;
    for (let first = 0; first < 256; first += 1) {
      const sizeBytes = [first, 0];
      const spy = vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(((array: Uint8Array) => {
        if (array.length === 1) array[0] = sizeBytes.shift()!;
        return array;
      }) as never);
      const size = freshLeaves().length;
      spy.mockRestore();
      if (sizeBytes.length === 0) drawnAgain += 1;
      else tally.set(size, (tally.get(size) ?? 0) + 1);
    }
    expect(drawnAgain).toBe(4); // 256 = 9 × 28 + 4
    expect([...tally.keys()]).toEqual([...LIST_SIZES]);
    expect([...tally.values()]).toEqual(LIST_SIZES.map(() => 28));

    const lists = Array.from({ length: 40 }, () => freshLeaves());
    for (const list of lists) {
      list.forEach((leaf, index) => expect(leaf).toMatch(new RegExp(`^tx-${index + 1}-[0-9a-f]{4}$`)));
      expect(new Set(list.map((leaf) => leaf.slice(-4))).size).toBeGreaterThan(1);
    }
    expect(new Set(lists.map((list) => list.join())).size).toBe(lists.length);
  });

  it('needs a different list, one duplication root and two promotion roots, each on its own', async () => {
    for (const differentList of [true, false]) {
      for (const sameDuplicationRoot of [true, false]) {
        for (const differentPromotionRoots of [true, false]) {
          const facts = { differentList, sameDuplicationRoot, differentPromotionRoots };
          expect(isWin(facts), JSON.stringify(facts)).toBe(Object.values(facts).every(Boolean));
        }
      }
    }

    const given = listOf(6);
    const facts = async (returned: readonly string[], fixedRule?: 'duplicate'): Promise<boolean[]> => {
      const result = await evaluateList(given, returned, fixedRule);
      return [result.differentList, result.sameDuplicationRoot, result.differentPromotionRoots];
    };
    expect(await facts(solve(given))).toEqual([true, true, true]);
    // The same list, in a new array, is not an answer.
    expect(await facts([...given])).toEqual([false, true, false]);
    // One leaf changed, two leaves swapped, one leaf missing, one leaf too many.
    expect(await facts([...given.slice(0, 5), 'tx-7'])).toEqual([true, false, true]);
    expect(await facts([given[1], given[0], ...given.slice(2)])).toEqual([true, false, true]);
    expect(await facts(given.slice(0, 5))).toEqual([true, false, true]);
    expect(await facts([...given, given[5]])).toEqual([true, false, true]);
    // If the fixed tree also made copies, the right answer would not be a win.
    expect(await facts(solve(given), 'duplicate')).toEqual([true, true, false]);
  });

  it('names the first thing that went wrong in plain words', async () => {
    const given = listOf(6);
    const explain = async (returned: readonly string[], fixedRule?: 'duplicate'): Promise<string> => {
      const { title, detail } = explainList(await evaluateList(given, returned, fixedRule));
      return `${title}: ${detail}`;
    };
    expect(await explain(solve(given))).toBe(
      'Two lists, one root: Under the duplication rule, the given list (6 leaves) and your list (8 leaves) both have the root b84cb6…80bcd4. '
      + 'The promotion rule gives them different roots: b4824d…d5cfeb for the given list and b84cb6…80bcd4 for yours.',
    );
    expect(await explain(given)).toBe('You returned the given list: Your list must be different from the list you received.');
    expect(await explain([...given, 'tx-6'])).toBe(
      'The two roots are different: Under the duplication rule, the given list (6 leaves) has the root b84cb6…80bcd4 and your list (7 leaves) has the root 2e2572…280288.',
    );
    // leaves += leaves[-1] adds the letters of a text one by one. The message shows the first of them.
    expect(await explain([...given, ...'tx-6'])).toContain('your list (10 leaves)');
    expect(await explain([...given, ...'tx-6'])).toContain('Your list has the leaf "t", which the given list does not have.');
    expect(await explain(['x'.repeat(60)])).toContain(`your list (1 leaf) has the root`);
    expect(await explain(['x'.repeat(60)])).toContain(`the leaf "${'x'.repeat(24)}", which`);
    expect(await explain(solve(given), 'duplicate')).toContain('Both rules give one root: The promotion rule must give');
  });

  it('stops the game on a wrong return type, a list that is too long, an argument to info() or too many calls', async () => {
    const given = listOf(6);
    const game = await createSameRootChallenge({ leaves: given });
    expect(game.parseResult(solve(given))).toEqual(solve(given));
    for (const wrong of ['tx-1', 7, null, true, { leaves: given }, utf8('tx-1')]) {
      expect(() => game.parseResult(wrong)).toThrow(/must return a list of leaves/);
    }
    expect(() => game.parseResult([])).toThrow(/Your list is empty/);
    expect(game.parseResult(Array(MAX_LEAVES).fill('x'))).toHaveLength(64);
    expect(() => game.parseResult(Array(MAX_LEAVES + 1).fill('x'))).toThrow(/has 65 leaves.*at most 64 leaves/);
    expect(() => game.parseResult([...given, utf8('tx-6')])).toThrow(/index 6 of your list holds bytes.*\.decode\(\)/);
    expect(() => game.parseResult([...given, ['tx-6']])).toThrow(/index 6 of your list holds another list.*\+ to join/);
    for (const wrong of [6, null, true, {}]) {
      expect(() => game.parseResult([wrong, ...given])).toThrow(/index 0 of your list holds a value of another type/);
    }
    for (const wrong of ['leaves', 0, [null, null], {}]) {
      const stopped = await createSameRootChallenge({ leaves: given });
      await expect(stopped.oracles.info(wrong)).rejects.toThrow(/nothing between the parentheses/);
      // The game has ended, so even the right answer cannot win it now.
      await expect(stopped.oracles.info(null)).rejects.toThrow(/ended/);
      await expect(stopped.finish(solve(given))).rejects.toThrow(/ended/);
    }

    const busy = await createSameRootChallenge({ leaves: given });
    for (let call = 0; call < INFO_LIMIT; call += 1) await busy.oracles.info(null);
    await expect(busy.oracles.info(null)).rejects.toThrow(/at most 8 calls/);
  });

  it('records both lists and all four roots with the result', async () => {
    const expected = fixture.cases.find((entry) => entry.size === 12)!;
    const given = listOf(12);
    expect((await play(solve, given)).record).toEqual({
      exercise: 'same-root',
      given_leaves: given,
      returned_leaves: solve(given),
      duplication_root_given: expected.given_duplication_root,
      duplication_root_returned: expected.answer_duplication_root,
      promotion_root_given: expected.given_promotion_root,
      promotion_root_returned: expected.answer_promotion_root,
      different_list: true,
      same_duplication_root: true,
      different_promotion_roots: true,
    });
    expect((await play((leaves) => leaves, given)).record).toMatchObject({
      different_list: false, same_duplication_root: true, different_promotion_roots: false,
    });
  });
});
