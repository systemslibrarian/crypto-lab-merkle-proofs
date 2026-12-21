/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/same-root.ts';
export const testFile = 'tests/same-root.test.ts';

const contract = 'pins the sizes, the limits and the two values that info() gives';
const published = 'agrees with the published RFC 6962 roots and with the OpenSSL roots under both rules';
const fresh = 'is won in every fresh game by copying the leaves below the lone node, and never by the control';
const draws = 'draws every size equally often and makes every leaf new';
const conditions = 'needs a different list, one duplication root and two promotion roots, each on its own';
const words = 'names the first thing that went wrong in plain words';
const errors = 'stops the game on a wrong return type, a list that is too long, an argument to info() or too many calls';
const record = 'records both lists and all four roots with the result';

export const mutations = [
  // The win conditions, each loosened or removed on its own.
  { name: 'a changed leaf does not make a different list', owner: conditions,
    before: 'differentList: given.length !== returned.length || given.some((leaf, index) => leaf !== returned[index]),',
    after: 'differentList: given.length !== returned.length,' },
  { name: 'the same leaves in a new list count as different', owner: conditions,
    before: 'differentList: given.length !== returned.length || given.some((leaf, index) => leaf !== returned[index]),',
    after: 'differentList: given !== returned,' },
  { name: 'any two duplication roots count as the same', owner: conditions,
    before: 'sameDuplicationRoot: duplication.given === duplication.returned,',
    after: 'sameDuplicationRoot: true,' },
  { name: 'any two promotion roots count as different', owner: conditions,
    before: 'differentPromotionRoots: promotion.given !== promotion.returned,',
    after: 'differentPromotionRoots: true,' },
  { name: 'the different list is dropped from the win', owner: conditions,
    before: 'return result.differentList && result.sameDuplicationRoot && result.differentPromotionRoots;',
    after: 'return result.sameDuplicationRoot && result.differentPromotionRoots;' },
  { name: 'the duplication root is dropped from the win', owner: conditions,
    before: 'return result.differentList && result.sameDuplicationRoot && result.differentPromotionRoots;',
    after: 'return result.differentList && result.differentPromotionRoots;' },
  { name: 'the promotion roots are dropped from the win', owner: conditions,
    before: 'return result.differentList && result.sameDuplicationRoot && result.differentPromotionRoots;',
    after: 'return result.differentList && result.sameDuplicationRoot;' },
  { name: 'every answer wins', owner: fresh,
    before: 'won: isWin(result),',
    after: 'won: true,' },

  // The two tree rules.
  { name: 'the weak tree makes no copies', owner: published,
    before: "const WEAK_RULE: OddMode = 'duplicate';",
    after: "const WEAK_RULE: OddMode = 'promote';" },
  { name: 'the fixed tree also makes copies', owner: published,
    before: "const FIXED_RULE: OddMode = 'promote';",
    after: "const FIXED_RULE: OddMode = 'duplicate';" },
  { name: 'both trees lose the 0x00 and 0x01 prefixes', owner: published,
    before: 'buildTreeFromStrings(leaves, true, rule)',
    after: 'buildTreeFromStrings(leaves, false, rule)' },

  // What is new in every game.
  { name: 'every list has three leaves', owner: draws,
    before: 'const size = LIST_SIZES[randomBelow(LIST_SIZES.length)];',
    after: 'const size = LIST_SIZES[0];' },
  { name: 'some sizes come up more often than others', owner: draws,
    before: 'while (byte[0] >= 256 - (256 % limit));',
    after: 'while (false);' },
  { name: 'every game has the same leaves', owner: draws,
    before: 'const random = globalThis.crypto.getRandomValues(new Uint8Array(2));',
    after: 'const random = new Uint8Array(2);' },

  // The numbers on the page and the values that info() gives.
  { name: 'only sizes for which the last leaf is enough', owner: contract,
    before: 'export const LIST_SIZES: readonly number[] = [3, 5, 7, 6, 10, 14, 12, 20, 28];',
    after: 'export const LIST_SIZES: readonly number[] = [3, 5, 7];' },
  { name: 'more free calls than the page says', owner: contract,
    before: 'export const INFO_LIMIT = 8;',
    after: 'export const INFO_LIMIT = 9;' },
  { name: 'a longer list than the page says', owner: contract,
    before: 'export const MAX_LEAVES = 64;',
    after: 'export const MAX_LEAVES = 65;' },
  { name: 'info() gives the root of the fixed tree', owner: contract,
    before: 'const root = await rootOf(given, WEAK_RULE);',
    after: 'const root = await rootOf(given, FIXED_RULE);' },
  { name: 'info() withholds the last leaf', owner: contract,
    before: 'return { leaves: [...given], root };',
    after: 'return { leaves: given.slice(0, -1), root };' },
  { name: 'the first leaf is number 0', owner: draws,
    before: 'return `tx-${index + 1}-${bytesToHex(random)}`;',
    after: 'return `tx-${index}-${bytesToHex(random)}`;' },
  { name: 'a leaf has one random byte instead of two', owner: draws,
    before: 'const random = globalThis.crypto.getRandomValues(new Uint8Array(2));',
    after: 'const random = globalThis.crypto.getRandomValues(new Uint8Array(1));' },

  // Limits and wrong answers.
  { name: 'one call more than the limit', owner: errors,
    before: 'publicLimit: INFO_LIMIT,',
    after: 'publicLimit: INFO_LIMIT + 1,' },
  { name: 'one leaf more than the limit', owner: errors,
    before: 'if (raw.length > MAX_LEAVES) {',
    after: 'if (raw.length > MAX_LEAVES + 1) {' },
  { name: 'an empty list is accepted', owner: errors,
    before: "if (raw.length === 0) throw new Error('Your list is empty. Return a list with at least one leaf.');",
    after: '' },
  { name: 'one text is read as a list of letters', owner: errors,
    before: 'if (!Array.isArray(raw)) {',
    after: "if (typeof raw === 'string') return [...raw];\n  if (!Array.isArray(raw)) {" },
  { name: 'bytes are turned into text silently', owner: errors,
    before: 'if (leaf instanceof Uint8Array) throw new Error(`${start} bytes. Add .decode() to turn bytes into text.`);',
    after: 'if (leaf instanceof Uint8Array) return new TextDecoder().decode(leaf);' },
  { name: 'a list inside the list is turned into text silently', owner: errors,
    before: 'if (Array.isArray(leaf)) throw new Error(`${start} another list. Use + to join two lists.`);',
    after: 'if (Array.isArray(leaf)) return String(leaf);' },
  { name: 'a number is turned into text silently', owner: errors,
    before: 'throw new Error(`${start} a value of another type.`);',
    after: 'return String(leaf);' },
  { name: 'an argument to info() is ignored', owner: errors,
    before: "if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.');",
    after: '' },
  { name: 'info() without an argument is refused', owner: contract,
    before: '(Array.isArray(argument) && argument.length === 0)',
    after: 'false' },

  // What the student reads after the game, and what the exported file contains.
  { name: 'a leaf that the given list does not have is not named', owner: words,
    before: 'unknownLeaf: returned.find((leaf) => !given.includes(leaf)),',
    after: 'unknownLeaf: undefined,' },
  { name: 'the two promotion roots change places in the message', owner: words,
    before: '${shortHex(promotion.given)} for the given list and ${shortHex(promotion.returned)} for yours.',
    after: '${shortHex(promotion.returned)} for the given list and ${shortHex(promotion.given)} for yours.' },
  { name: 'the returned given list is explained as a problem with the promotion rule', owner: words,
    before: 'if (!result.differentList) {',
    after: 'if (false) {' },
  { name: 'the record holds the given list twice', owner: record,
    before: 'returned_leaves: [...answer],',
    after: 'returned_leaves: [...given],' },
  { name: 'the record holds the returned list twice', owner: record,
    before: 'given_leaves: [...given],',
    after: 'given_leaves: [...answer],' },
  { name: 'the record shows a duplication root as the promotion root', owner: record,
    before: 'promotion_root_given: result.promotion.given,',
    after: 'promotion_root_given: result.duplication.given,' },
];
