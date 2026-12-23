/**
 * main.ts — Entry point for crypto-lab-merkle-proofs.
 *
 * The visible theme toggle lives in the shared Crypto Lab header, which owns the
 * click→flip→persist logic. This file only mounts the demo modules; it adds no
 * theme toggle of its own (per the standardization contract).
 */

import './merkle/index';
import { buildTreeFromStrings } from './merkle/tree';
import { renderTree } from './ui/tree-svg';
import { mountExplorer } from './ui/explorer';
import { mountEfficiency } from './ui/efficiency';
import { mountSecurity } from './ui/security';
import { mountConsistency } from './ui/consistency';
import { mountTrust } from './ui/trust';
import { mountCT } from './ui/ct';
import { mountLearn } from './ui/learn';
import { copyText } from './ui/dom';
import { toast } from './ui/toast';
import { mountMerkleProofsChallenge } from './student-challenge';

async function renderIntroDiagram(): Promise<void> {
  const el = document.getElementById('intro-diagram');
  if (!el) return;
  const tree = await buildTreeFromStrings(['data A', 'data B', 'data C', 'data D'], true);
  renderTree(el, tree);
}

/**
 * Status regions carry data-live in the HTML and are populated once during
 * mount. Promoting them to live regions AFTER that initial render means a
 * screen reader only announces state changes the user actually triggers, not
 * the content that was already there at page load.
 */
function activateLiveRegions(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-live]')) {
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.removeAttribute('data-live');
  }
}

function mountChallenge(): void {
  const challenge = document.getElementById('challenge');
  if (!challenge) return;
  mountMerkleProofsChallenge(challenge);

  // Earlier Challenge links in the Crypto Lab catalog used these two names.
  const openOldLinks = (): void => {
    if (location.hash !== '#student-adversary' && location.hash !== '#attack-challenge') return;
    history.replaceState(null, '', `${location.pathname}${location.search}#challenge`);
    challenge.scrollIntoView({ block: 'start' });
  };
  openOldLinks();
  window.addEventListener('hashchange', openOldLinks);
}

/**
 * The exhibit strip links to every numbered section and to the Challenge. Mark the link of the part being read with
 * aria-current: a part is current from the moment its top reaches the line just under the sticky top bar. Above the
 * first section, where the strip itself is in view, the mark stays on the part that was read last.
 */
function mountExhibitStrip(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('nav.exhibit-strip a.exhibit-strip-item')];
  const parts = links.map((link) => document.getElementById(link.hash.slice(1))?.closest('section') ?? null);
  const markCurrent = (): void => {
    let current = -1;
    parts.forEach((part, i) => {
      if (part && part.getBoundingClientRect().top <= 100) current = i;
    });
    if (current < 0) return;
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  markCurrent();
  window.addEventListener('scroll', markCurrent, { passive: true });
}

document.addEventListener('DOMContentLoaded', () => {
  mountExhibitStrip();
  void renderIntroDiagram();
  mountExplorer();
  mountEfficiency();
  mountSecurity();
  mountConsistency();
  mountTrust();
  mountCT();
  mountLearn();
  mountChallenge();
  // Let the synchronous initial renders settle, then make the regions live.
  setTimeout(activateLiveRegions, 0);

  // Click any full hash to copy it.
  document.addEventListener('click', (e) => {
    const code = (e.target as HTMLElement).closest<HTMLElement>('.mt-copy');
    const value = code?.textContent ?? '';
    if (code && value && !value.includes('…')) {
      void copyText(value).then((ok) => toast(ok ? 'Hash copied' : 'Copy failed'));
    }
  });
});
