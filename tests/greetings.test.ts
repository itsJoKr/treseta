import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AssetManifest } from '../src/assets/defaultManifest';
import { GREETINGS, greetingsFor, nextGreeting } from '../src/data/greetings';
import { CHARACTER_IDS, CHARACTERS } from '../src/game/characters';

const json = JSON.parse(readFileSync(resolve(process.cwd(), 'public/assets/manifest.json'), 'utf8')) as AssetManifest;
const doc = readFileSync(resolve(process.cwd(), 'docs/GAME_DESIGN.md'), 'utf8');

describe('partner-pick greetings (§23.2)', () => {
  const partners = CHARACTER_IDS.filter((c) => CHARACTERS[c].perk !== null);

  it('three per partner character, in his persona voice, all in the manifest', () => {
    expect(GREETINGS.length).toBe(18);
    for (const id of partners) {
      const gs = greetingsFor(id);
      expect(gs.length).toBe(3);
      for (const g of gs) {
        expect(g.persona).toBe(CHARACTERS[id].persona);
        expect(json.audio.voice[g.persona][g.id]).toBe(`audio/voice/${g.persona}/${g.id}.mp3`);
      }
    }
    expect(new Set(GREETINGS.map((g) => g.id)).size).toBe(18);
  });

  it('the data matches the §23.2 table (the TTS text the files were made from)', () => {
    for (const g of GREETINGS) expect(doc).toContain(`| \`${g.id}\` | ${g.character} | ${g.persona} | \`${g.tts}\` |`);
  });

  it("the user's lines are verbatim", () => {
    const by = Object.fromEntries(GREETINGS.map((g) => [g.id, g.subtitleHr]));
    expect(by.greet_tonci_1).toBe('Ajde, idemo igrat!');
    expect(by.greet_tonci_2).toBe('Ajde jebemu, mišaj karte!');
    expect(by.greet_luka_1).toBe('Sinko, znaš li ti igrati trešete?');
  });

  it('never repeats the line he said last', () => {
    let last: string | null = null;
    for (let i = 0; i < 50; i++) {
      const g: { id: string } = nextGreeting('luka', last)!;
      expect(g.id).not.toBe(last);
      last = g.id;
    }
  });
});
