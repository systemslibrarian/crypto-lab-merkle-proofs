/**
 * student-challenge.ts — The words and settings of the Challenge panel.
 *
 * The panel itself is a shared component. The game and its rules are in challenge/same-root.ts.
 */

import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import sameRootSolution from '../python/solutions/same_root.py?raw';
import sameRootStarter from '../python/starters/same_root.py?raw';
import { INFO_LIMIT, MAX_LEAVES, createSameRootChallenge } from './challenge/same-root';

/** The shared panel can also run JavaScript. This lab offers Python only, so this is never shown. */
const UNUSED_JAVASCRIPT = 'async function attack() { return []; }';

const API_HINT =
  'def build_input(oracle) -> list[str]. Call oracle.info() with nothing between the parentheses. It returns a dictionary with "leaves", the given list, and "root", its root under the duplication rule as hex text. Return a list of texts, not bytes.';

const QUICK_REFERENCE =
  'In this lab, <code>build_input(oracle)</code> returns a list of texts, for example <code>return ["tx-1-9f3a", "tx-2-07c4"]</code>. <code>leaves[0]</code> is one text, <code>leaves[:2]</code> is a list with the first two texts, and <code>+</code> joins two lists.';

export const sameRoot: StudentExercise<readonly string[]> = {
  id: 'merkle-same-root',
  label: 'Build a second list with the same root',
  description:
    'Each pair of nodes in a tree is hashed together to make the node above it. When a level has an odd number of nodes, the last node has no partner. This is the lone node. The duplication rule gives it a copy of itself as its partner.',
  inputHint:
    'Return a list of leaves. Each leaf is text, as in the list you receive. Your list may have a different number of leaves.',
  apiHint: API_HINT,
  metric: {
    kind: 'build',
    explanation:
      'Success is the share of fresh games you won. A game counts as won only when your list is different from the given list, the duplication rule gives both lists the same root, and the promotion rule gives them different roots. The result is about the two tree rules in this lab. It says nothing about any real software.',
  },
  card: {
    construction:
      'Both trees use SHA-256 and the prefixes from section 6: 0x00 for a leaf and 0x01 for a node. They differ only in what happens to a lone node. The duplication rule hashes it together with a copy of itself. The promotion rule moves it up one level unchanged. In section 6 these are the choices “Bitcoin: duplicate” and “RFC 6962: promote”.',
    game:
      'You receive a list of leaves and its root under the duplication rule. Return a different list that has the same root under this rule. The lab then builds both trees again with the promotion rule and checks that those two roots are different.',
    budget: `Reading the list is free, and you may do it up to ${INFO_LIMIT} times. You get one answer per game: a list of at most ${MAX_LEAVES} leaves.`,
    predict:
      'In section 6, the first list has three leaves, and the second list repeats the last leaf once. For which of the nine list sizes does the same step work here? What success rate do you expect from it?',
    notes: ['The starter has a function that calculates the root under the duplication rule. Use it to check a list before you return it.'],
    links: [
      { href: 'https://doi.org/10.17487/RFC6962', label: 'RFC 6962, section 2.1: the definition of the tree that the promotion rule builds' },
    ],
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: sameRootStarter, apiHint: API_HINT },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: sameRootSolution,
    title: 'Repeat all the leaves below the lone node',
    prediction: 'Every fresh game is won: 100% success.',
    explanation:
      'The program goes up the tree until a level has an odd number of nodes. The last node of that level is the lone node, and the duplication rule hashes it together with a copy of itself. The program turns this copy into real leaves: it adds the leaves below the lone node once more. With 6 leaves, the next level has 3 nodes, and its lone node covers leaves 5 and 6. So the new list ends with 5, 6, 5, 6. The hashes above are the same as before, and so is the root. Repeating only the last leaf works when the number of leaves is odd, which is true for 3 of the 9 sizes. A program can also try 1, 2 and 4 repeated leaves and check each list with duplication_root. It wins every game too, but it does not show you why each list needs a different number. The promotion rule makes no copy, so the added leaves change the root there.',
  },
  createGame: () => createSameRootChallenge(),
};

export function mountMerkleProofsChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace');
  return mountStudentWorkspace(panel, {
    exercises: [sameRoot],
    kind: 'Build',
    level: 'Intermediate',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Build a different list of leaves that has the same root as the list you are given.',
    intro:
      'Section 6 showed two different lists with the same root, a weakness known as CVE-2012-2459. Now you write a Python program that does the same for new lists of many sizes. It is possible because the duplication rule hashes a lone node, which is a node without a partner, together with a copy of itself. The promotion rule makes no copies, so it gives your two lists different roots, and the lab checks this in every game.',
    rules:
      'Every game makes a new list of 3, 5, 6, 7, 10, 12, 14, 20 or 28 leaves. Each of these nine sizes is equally likely. You win a game when all three are true: your list is different from the given list, the duplication rule gives both lists the same root, and the promotion rule gives them different roots. An exception, a wrong return type or a timeout stops the run as an error. It is never counted as a win.',
    runtimeHint:
      'Every game starts your program again from the beginning, with a new list. Your Python runs inside this page, in a separate worker. A program that needs more than 4 seconds for one game is stopped, and the next run starts clean.',
    traceHint:
      'This shows the list that your program received and why you won or lost. The exported file also contains the list you returned and the roots of both lists under both rules.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Draw the tree for six leaves under the duplication rule. Mark the lone node and the leaves below it.',
        'Write a program that always repeats the last leaf once. Predict its success rate from the nine list sizes.',
        'Run this program for 20 games and compare the result with your prediction.',
        'Change the program so that it wins every game. For each of the nine sizes, write down how many leaves it adds.',
        'Explain why the promotion rule gives your two lists different roots, and why no game uses 4, 8 or 16 leaves.',
      ],
      handIn: 'Hand in your program, your drawing, the exported results and your answer to the last step.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: { href: 'merkle-proofs-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'merkle-proofs-challenge.json',
    onMount: (mounted) => {
      // The shared quick reference says that build_input() returns bytes. In this lab it returns a list of texts.
      for (const item of mounted.querySelectorAll('#student-python-reference li')) {
        const text = item.textContent ?? '';
        if (text.includes('serialized bytes')) item.innerHTML = QUICK_REFERENCE;
        else if (text.includes('byte format on the card')) item.remove();
      }
    },
  });
}
