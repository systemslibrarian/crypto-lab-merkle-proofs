/**
 * same-root.ts — The Challenge game: build a second list of leaves with the same root.
 *
 * Every game makes a new list of leaves. The student returns another list. The lab's own tree
 * code then builds both trees twice, once for each way to treat a lone node:
 *  - duplication (the weak rule of section 6, CVE-2012-2459): the lone node is hashed together
 *    with a copy of itself;
 *  - promotion (the fixed rule, RFC 6962): the lone node moves up unchanged.
 * Nothing here re-implements the trees or the hashes.
 */

import {
  createBudgetedGame,
  type KitJudgement,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments';

import { bytesToHex, shortHex } from '../merkle/hash';
import { buildTreeFromStrings } from '../merkle/tree';
import type { OddMode } from '../merkle/types';

/** `oracle.info()` is free and always returns the same values within one game. */
export const INFO_LIMIT = 8;
/** The longest list a program may return. No winning list has more than 32 leaves. */
export const MAX_LEAVES = 64;
/**
 * Every size is equally likely: 3, 5 and 7, and the same numbers doubled once and twice.
 * Each doubling moves the first lone node one level up. So the last leaf is itself the first
 * lone node in only 3 of the 9 sizes.
 */
export const LIST_SIZES: readonly number[] = [3, 5, 7, 6, 10, 14, 12, 20, 28];

const WEAK_RULE: OddMode = 'duplicate';
const FIXED_RULE: OddMode = 'promote';

/** The roots that one rule gives to the two lists. */
export interface RootPair {
  readonly given: string;
  readonly returned: string;
}

export interface ListEvaluation {
  /** The returned list is not equal to the given list. */
  readonly differentList: boolean;
  /** The duplication rule gives both lists the same root. */
  readonly sameDuplicationRoot: boolean;
  /** The promotion rule gives the two lists different roots. */
  readonly differentPromotionRoots: boolean;
  readonly duplication: RootPair;
  readonly promotion: RootPair;
  readonly givenSize: number;
  readonly returnedSize: number;
  /** The first returned leaf that the given list does not have. */
  readonly unknownLeaf?: string;
}

/** A whole number from 0 to limit - 1, each equally likely. A byte that would favour small numbers is drawn again. */
function randomBelow(limit: number): number {
  const byte = new Uint8Array(1);
  do globalThis.crypto.getRandomValues(byte);
  while (byte[0] >= 256 - (256 % limit));
  return byte[0] % limit;
}

/** A new list. Each leaf is a text with its position and two random bytes, such as "tx-3-9f3a". */
export function freshLeaves(): string[] {
  const size = LIST_SIZES[randomBelow(LIST_SIZES.length)];
  return Array.from({ length: size }, (_, index) => {
    const random = globalThis.crypto.getRandomValues(new Uint8Array(2));
    return `tx-${index + 1}-${bytesToHex(random)}`;
  });
}

/** The root of the lab's own tree. Both rules use the 0x00 and 0x01 prefixes. */
async function rootOf(leaves: readonly string[], rule: OddMode): Promise<string> {
  return (await buildTreeFromStrings(leaves, true, rule)).root.hashHex;
}

async function rootsOf(given: readonly string[], returned: readonly string[], rule: OddMode): Promise<RootPair> {
  return { given: await rootOf(given, rule), returned: await rootOf(returned, rule) };
}

/** Build both trees under both rules and state each win condition separately. */
export async function evaluateList(
  given: readonly string[],
  returned: readonly string[],
  fixedRule: OddMode = FIXED_RULE,
): Promise<ListEvaluation> {
  const duplication = await rootsOf(given, returned, WEAK_RULE);
  const promotion = await rootsOf(given, returned, fixedRule);
  return {
    differentList: given.length !== returned.length || given.some((leaf, index) => leaf !== returned[index]),
    sameDuplicationRoot: duplication.given === duplication.returned,
    differentPromotionRoots: promotion.given !== promotion.returned,
    duplication,
    promotion,
    givenSize: given.length,
    returnedSize: returned.length,
    unknownLeaf: returned.find((leaf) => !given.includes(leaf)),
  };
}

/** A game is won only when all three conditions hold. */
export function isWin(
  result: Pick<ListEvaluation, 'differentList' | 'sameDuplicationRoot' | 'differentPromotionRoots'>,
): boolean {
  return result.differentList && result.sameDuplicationRoot && result.differentPromotionRoots;
}

const count = (size: number): string => `${size} ${size === 1 ? 'leaf' : 'leaves'}`;

/** Say what happened in plain words, naming the first condition that failed. */
export function explainList(result: ListEvaluation): { readonly title: string; readonly detail: string } {
  const given = `the given list (${count(result.givenSize)})`;
  const returned = `your list (${count(result.returnedSize)})`;
  const { duplication, promotion, unknownLeaf } = result;
  if (!result.differentList) {
    return {
      title: 'You returned the given list',
      detail: 'Your list must be different from the list you received.',
    };
  }
  if (!result.sameDuplicationRoot) {
    const extra = unknownLeaf === undefined
      ? ''
      : ` Your list has the leaf "${unknownLeaf.slice(0, 24)}", which the given list does not have. A new leaf changes the root.`;
    return {
      title: 'The two roots are different',
      detail: `Under the duplication rule, ${given} has the root ${shortHex(duplication.given)} and ${returned} has the root ${shortHex(duplication.returned)}.${extra}`,
    };
  }
  if (!result.differentPromotionRoots) {
    return {
      title: 'Both rules give one root',
      detail: 'The promotion rule must give the two lists different roots. Here it also gave them the same root.',
    };
  }
  return {
    title: 'Two lists, one root',
    detail: `Under the duplication rule, ${given} and ${returned} both have the root ${shortHex(duplication.given)}. The promotion rule gives them different roots: ${shortHex(promotion.given)} for the given list and ${shortHex(promotion.returned)} for yours.`,
  };
}

/** Accept a list of texts. Everything else stops the game with a message that says what to change. */
function readList(raw: unknown): readonly string[] {
  if (!Array.isArray(raw)) {
    throw new Error('build_input(oracle) must return a list of leaves. Each leaf is text (str), such as "tx-3-9f3a".');
  }
  if (raw.length === 0) throw new Error('Your list is empty. Return a list with at least one leaf.');
  if (raw.length > MAX_LEAVES) {
    throw new Error(`Your list has ${raw.length} leaves. A list may have at most ${MAX_LEAVES} leaves.`);
  }
  return raw.map((leaf: unknown, index) => {
    if (typeof leaf === 'string') return leaf;
    const start = `Every leaf must be text (str), but index ${index} of your list holds`;
    if (leaf instanceof Uint8Array) throw new Error(`${start} bytes. Add .decode() to turn bytes into text.`);
    if (Array.isArray(leaf)) throw new Error(`${start} another list. Use + to join two lists.`);
    throw new Error(`${start} a value of another type.`);
  });
}

export interface SameRootOptions {
  /** A fixed list for tests. Real games always make a new one. */
  readonly leaves?: readonly string[];
}

/** One fresh game for the browser Challenge. */
export async function createSameRootChallenge(options: SameRootOptions = {}): Promise<StudentGame<readonly string[]>> {
  const given = options.leaves ?? freshLeaves();
  const root = await rootOf(given, WEAK_RULE);

  return createBudgetedGame<readonly string[]>({
    budget: 0,
    publicLimit: INFO_LIMIT,
    methods: {
      info: {
        counted: false,
        run(argument: unknown): WireValue {
          const empty = argument === null || argument === undefined || (Array.isArray(argument) && argument.length === 0);
          if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.');
          return { leaves: [...given], root };
        },
      },
    },
    parseResult: readList,
    async judge(answer: readonly string[]): Promise<KitJudgement> {
      const result = await evaluateList(given, answer);
      return {
        won: isWin(result),
        ...explainList(result),
        record: {
          exercise: 'same-root',
          given_leaves: [...given],
          returned_leaves: [...answer],
          duplication_root_given: result.duplication.given,
          duplication_root_returned: result.duplication.returned,
          promotion_root_given: result.promotion.given,
          promotion_root_returned: result.promotion.returned,
          different_list: result.differentList,
          same_duplication_root: result.sameDuplicationRoot,
          different_promotion_roots: result.differentPromotionRoots,
        },
      };
    },
  });
}
