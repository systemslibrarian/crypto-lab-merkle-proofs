# crypto-lab-merkle-proofs

## What It Is

This is an interactive demo of **Merkle trees** and **Merkle inclusion proofs**, built on **SHA-256** via the browser's WebCrypto API. A Merkle tree hashes a set of data blocks into a single root hash that commits to all of them at once; an inclusion proof is the short list of sibling hashes that lets anyone re-derive that root from a single leaf. The security model is purely **hash-based**: it relies on the collision and second-preimage resistance of SHA-256, with no keys or signatures involved. Hashing follows **RFC 6962** domain separation (`leaf = SHA-256(0x00 ∥ data)`, `node = SHA-256(0x01 ∥ left ∥ right)`), which is what makes the second-preimage defense in the demo real rather than decorative. It is a teaching tool, not a production library. In the **Challenge**, students write the odd-node attack themselves in Python and measure how often it works.

## Where This Sits Next to crypto-lab-merkle-vault

Two labs in this catalog cover Merkle trees, and they are not interchangeable. **This one is about
proof semantics**: where the trusted root must come from, the exact bytes hashed at every step, RFC
9162 index-based verification, consistency proofs with the history attacks they catch, the
second-preimage and CVE-2012-2459 constructions broken on the page, and a pinned real Certificate
Transparency entry verified against Google's Argon log.
**[crypto-lab-merkle-vault](https://systemslibrarian.github.io/crypto-lab-merkle-vault/) is about
the structure**: the tree drawn with parent-to-child connectors, a single proof walked one level at
a time with the corresponding nodes lighting up as the running hash rises, and the recomputed and
committed roots asserted equal byte for byte at the top. Start there for *what a Merkle tree is and
how one climb works*; come here for *what a proof does and does not entitle you to believe*.

## When to Use It

- **To prove one element belongs to a large committed set, cheaply.** A proof contains at most `⌈log₂ n⌉` sibling hashes, so a single transaction can be shown to be in a block of millions without sending the block.
- **To detect tampering against a trusted root.** If you already hold the root, you can verify any leaf+proof and reject anything that doesn't recompute to it.
- **To give light clients integrity without full state.** SPV wallets and stateless clients check membership against a header's root instead of downloading everything.
- **To make a log verifiably append-only.** Certificate Transparency uses exactly this RFC 6962 construction.
- **Use an index-aware inclusion proof to check position.** With a trusted root and tree size, RFC 9162 verification checks an entry at a particular index. A single inclusion proof does not establish that the entire log is sorted or that a different entry is absent.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-merkle-proofs](https://systemslibrarian.github.io/crypto-lab-merkle-proofs/)**

Add or remove data blocks to build a tree live, choose any leaf to generate its inclusion proof, then verify it — recomputing the root from only the leaf and its sibling hashes. You can **step through or animate** the recompute one hash at a time (watching the running hash climb the tree), expand **“show bytes”** on any step to see the exact SHA-256 preimage (`0x00 ∥ data` for leaves, `0x01 ∥ L ∥ R` for nodes), tamper with the leaf or flip a bit in any proof step and watch verification flip to REJECTED, and scale a slider to see proofs stay logarithmic up to 2³⁰ leaves (plus build real 256–4,096-leaf trees). A **trust-model demo** stages the classic misconception directly: a prover who supplies leaf, proof, *and root* produces a triple that verifies — and proves nothing. Two security demos let you toggle RFC 6962 domain separation on/off to make the second-preimage forgery succeed then fail, and compare Bitcoin's odd-node duplication against RFC 6962 promotion to reproduce the **CVE-2012-2459** root collision. **Consistency (append-only) proofs** get their own visualization — the old tree shaded inside the new one, with the proof's subtree roots marked — plus three history-tampering attacks (rewrite, delete, reorder) that the proof catches. Finally, the page verifies a **real Certificate Transparency entry**: a pinned Let's Encrypt certificate at index 1,234,567,890 of Google's Argon2026h1 log (2.8 billion certificates), shown included in that captured snapshot using 32 sibling hashes and RFC 9162 index-based verification. It shares the builder’s hashing rules and also checks the claimed position against the captured tree size. Learning objectives, predict-then-reveal prompts, self-check quizzes, glossary tooltips, a recap table, and further reading support active learning; **“Copy link to this tree”** deep-links any tree state for slides or assignments.

## Challenge: Build a Second List With the Same Root

The [Challenge panel](https://systemslibrarian.github.io/crypto-lab-merkle-proofs/#challenge) lets
students write and run Python in the page. It has one exercise, at intermediate level. It uses the
weakness from section 6, CVE-2012-2459: when a level of the tree has an odd number of nodes, the
duplication rule hashes the last one, the lone node, together with a copy of itself.

| What the program receives | What it must return |
| --- | --- |
| a list of leaves and its root under the duplication rule | a different list of leaves with the same root |

Every game makes a new list of 3, 5, 6, 7, 10, 12, 14, 20 or 28 leaves. Each size is equally likely.
A game is won only when all of these are true:

1. The returned list is different from the given list.
2. The duplication rule gives both lists the same root.
3. The promotion rule of RFC 6962, which moves a lone node up unchanged, gives the two lists
   different roots.

Section 6 repeats the last leaf of a list of three. That step works only when the last leaf is itself
the lone node, which means that the number of leaves is odd. This is true for 3 of the 9 sizes, so a
program that always repeats the last leaf wins one game in three on average. The worked solution
goes up the tree to the first lone node and repeats all the leaves below it. It wins every game. So does
a program that tries 1, 2 and 4 repeated leaves and checks each list with the starter's
`duplication_root`. The starter wins none, and neither does a program that repeats the right number
of leaves from the start of the list.

The page counts wins over 10 to 20 fresh games and shows the success rate with a 95% interval. An
exception, a wrong return type or a timeout stops the run as an error and is never counted as a win.
The result is about the two tree rules in this lab, not about any real software.

The trees are the same ones the exhibits use, in `src/merkle/tree.ts`. The rules of the game are in
`src/challenge/same-root.ts`. Python runs in the browser with Pyodide, which is served from this
site and is loaded only after the first run.

**Python kit.** The panel links to `merkle-proofs-python-kit.zip`, which plays the same game on
your own computer. It needs Python 3.10 or newer and nothing else. Its source is in
[`python/`](python/), with its own [README](python/README.md).

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-merkle-proofs
cd crypto-lab-merkle-proofs
npm install
npm run dev
```

There are no environment variables. Run the test suite (RFC 6962 vectors, proof round-trips, tamper rejection, the second-preimage attack/defense, consistency proofs, fuzzing against an independent reference implementation, and the pinned real-world CT proof) with `npm test`.

`npm run test:a11y` runs the browser gate (Playwright). `e2e/claims.spec.ts` drives the real page and re-derives every verdict from what the page printed — INCLUDED only when the recomputed root shown equals the trusted root shown, ROOTS COLLIDE only when the two roots printed are equal, the efficiency headline from its own arithmetic — and walks each tamper path (leaf, proof bit, log rewrite/delete/reorder, the CT certificate bit-flip) to assert it reaches rejection, names the cause, and recovers. `e2e/a11y.spec.ts` is the axe-core WCAG A/AA scan. Both run in CI before every Pages deploy.

## Build & Verify

```bash
npm test                          # unit tests and the Python kit tests
npm run build                     # small checks, type check and production build
npm run test:a11y                 # browser and accessibility tests on a new build
npm run test:challenge-mutations  # proves that the Challenge tests notice a broken rule
```

- **88 unit tests**, 10 of them for the Challenge.
- **18 tests for the Python kit**, which has its own separate Python version of both tree rules.
- **28 browser tests**, 13 of them for the Challenge. The Challenge tests run the starter, the
  solution and several wrong programs with real Python in the page. They also check the finished
  panel for accessibility problems on a desktop, a phone and a small phone screen.
- **36 deliberate mistakes** in the rules of the Challenge, applied one at a time. Each one
  changes the production build and makes a named test fail. The measured hashes are in
  `mutation-evidence-challenge.json`.

`python/fixtures/same-root.json` holds the roots that the page and the kit must both reproduce. They
were computed with the OpenSSL command line, not with this lab's code. The same OpenSSL script also
reproduced the eight RFC 6962 test roots that are published in the open-source library
[transparency-dev/merkle](https://github.com/transparency-dev/merkle/blob/main/testonly/constants.go).

## Teaching With It

See **[TEACHING.md](TEACHING.md)** for an instructor guide: a 50-minute lesson flow, discussion questions, the misconceptions each section is designed to break, and homework extensions.

## Part of the Crypto-Lab Suite

> One of the live browser demos at
> [systemslibrarian.github.io/crypto-lab](https://systemslibrarian.github.io/crypto-lab/)
> — spanning Atbash (600 BCE) through NIST FIPS 203/204/205 (2024).

---

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Merkle tree signature paper.** R. C. Merkle. A Digital Signature Based on a Conventional Encryption Function. Advances in Cryptology — CRYPTO ’87, pp. 369–378, Springer, 1988. [doi:10.1007/3-540-48184-2_32](https://doi.org/10.1007/3-540-48184-2_32). Merkle's published tree-authentication signature scheme, built from a conventional encryption function: many values are authenticated under one root by a path of sibling hashes, the inclusion proof that sections 3 and 4 generate and verify.
- **Certificate Transparency tree format.** B. Laurie, A. Langley, E. Kasper. Certificate Transparency. RFC 6962, 2013. [doi:10.17487/RFC6962](https://doi.org/10.17487/RFC6962). The published reference for the domain-separated leaf and node encodings.
- **Certificate Transparency version 2.0.** B. Laurie, E. Messeri, R. Stradling. Certificate Transparency Version 2.0. RFC 9162, 2021. [doi:10.17487/RFC9162](https://doi.org/10.17487/RFC9162). Obsoletes RFC 6962 and gives the verification algorithms this lab runs: the consistency check of section 7 and the index-based inclusion check of section 8, which derives each sibling's side from the entry's index and the tree size.
- **Security analysis of Certificate Transparency logs.** B. Dowling, F. Günther, U. Herath, D. Stebila. Secure Logging Schemes and Certificate Transparency. Computer Security – ESORICS 2016, pp. 140–158, Springer, 2016. [doi:10.1007/978-3-319-45741-3_8](https://doi.org/10.1007/978-3-319-45741-3_8). Defines security for public logs such as Certificate Transparency and analyses CT's Merkle-tree log, whose inclusion and consistency proofs are the two proofs of sections 4 and 7 and the defence against the history rewrites that section 7 attempts.
- **Leaf hashing and position binding.** T. Coratger, D. Khovratovich, B. Mennink, B. Wagner. The Billion Dollar Merkle Tree. Proceedings of the 2026 ACM SIGSAC Conference on Computer and Communications Security (CCS ’26), pp. 3070–3084, 2026. [doi:10.1145/3830454.3832730](https://doi.org/10.1145/3830454.3832730). Analyses a widely deployed Merkle tree whose two-to-one node function is not collision-resistant and proves that hashing the data before it becomes a leaf still makes the tree position-binding, so one position cannot be opened to two values: a research view of section 6's lesson that the leaf and node hashing rules decide what an inclusion proof guarantees.
- **SHA-256 hash function.** National Institute of Standards and Technology (US). Secure Hash Standard (SHS). FIPS 180-4, NIST, 2015. [doi:10.6028/NIST.FIPS.180-4](https://doi.org/10.6028/NIST.FIPS.180-4). The defining hash standard for the tree digests.

<!-- END GENERATED FURTHER READING -->

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Merkle Vault](https://systemslibrarian.github.io/crypto-lab-merkle-vault/)
- [PKI Chain](https://systemslibrarian.github.io/crypto-lab-pki-chain/)
- [LMS/XMSS](https://systemslibrarian.github.io/crypto-lab-lms-xmss/)
- [Accumulator](https://systemslibrarian.github.io/crypto-lab-accumulator/)

<!-- END GENERATED RELATED DEMOS -->

The page and these two lists share `src/reading.json` and `src/related.json`. Run `npm run reading:write` in the application directory after editing either; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.
