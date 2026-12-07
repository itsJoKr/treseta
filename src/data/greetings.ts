// §23.2 partner-pick greetings: 3 per partner character, in his persona's voice. Never used in a match.
import { CHARACTERS } from '../game/characters';
import type { CharacterId } from '../game/characters';
import type { PersonaId } from '../game/types';
import { stripTags } from './voiceLines';

export interface Greeting {
  id: string;
  character: CharacterId;
  persona: PersonaId;
  tts: string;
  subtitleHr: string;
  glossEn: string;
}

/** [id, character, tts, gloss]: rows 61–78 of §23.2, in order. */
const RAW: [string, CharacterId, string, string][] = [
  ['greet_tonci_1', 'tonci', '[excited] Ajde, idemo igrat!', "Come on, let's play!"],
  ['greet_tonci_2', 'tonci', '[laughs] Ajde jebemu, mišaj karte!', 'Come on, damn it, shuffle the cards!'],
  ['greet_tonci_3', 'tonci', '[mischievously] Ti samo igraj, a ja ću akužat za obojicu!', "You just play, I'll do the declaring for both of us!"],
  ['greet_dino_1', 'dino', '[cheerful] E, lipo te vidit! Rakija je na mene.', "Hey, good to see you! The rakija's on me."],
  ['greet_dino_2', 'dino', '[mischievously] Ajde brzo, brate, cure me čekaju na rivi!', 'Quick, bro, the girls are waiting for me on the riva!'],
  ['greet_dino_3', 'dino', '[laughs] Konobar, dvi rakije! Danas mi dobivamo.', 'Waiter, two rakijas! Today we win.'],
  ['greet_jure_1', 'jure', '[laughs] Sidi, sidi... sve ide na crtu!', 'Sit, sit... it all goes on the tab!'],
  ['greet_jure_2', 'jure', '[gruff] Ajde, ali ako izgubimo, ti plaćaš rundu!', 'Fine, but if we lose, you buy the round!'],
  ['greet_jure_3', 'jure', '[proudly] Sa mnon za stolon se ne gubi. Ajmo!', "With me at the table, nobody loses. Let's go!"],
  ['greet_stipe_1', 'stipe', '[calm] Polako, polako... kamen po kamen.', 'Easy, easy... stone by stone.'],
  ['greet_stipe_2', 'stipe', 'Ja ne pričan puno. Ja zidan. Ajde, igraj.', "I don't talk much. I build. Come on, play."],
  ['greet_stipe_3', 'stipe', '[confident] Zadnju ruku ostavi meni. Tu ja zatvaran mur.', "Leave the last trick to me. That's where I close the wall."],
  ['greet_ive_1', 'ive', "[whispers] Znaš ča san čuja o njima? Sidi, pa ću ti reć.", "Know what I heard about them? Sit down and I'll tell you."],
  ['greet_ive_2', 'ive', '[laughs] Imaš pismo! Šalin se... ajde, mišaj.', "You've got mail! Just kidding... come on, shuffle."],
  ['greet_ive_3', 'ive', '[mischievously] Ja vidin ča oni imaju u ruci. Ne pitaj kako.', "I see what they've got in hand. Don't ask how."],
  ['greet_luka_1', 'luka', 'Sinko, znaš li ti igrati trešete?', 'Son, do you even know how to play trešeta?'],
  ['greet_luka_2', 'luka', '[grumbling] Ajde, sidi... samo mi nemoj bacat aša bez veze!', "Come on, sit down... just don't throw your ace away for nothing!"],
  ['greet_luka_3', 'luka', '[calm] Ja pamtin svaku kartu, sinko. Ti samo igraj.', 'I remember every card, son. You just play.'],
];

export const GREETINGS: Greeting[] = RAW.map(([id, character, tts, gloss]) => ({
  id, character, persona: CHARACTERS[character].persona, tts, subtitleHr: stripTags(tts), glossEn: gloss,
}));

export function greetingsFor(id: CharacterId): Greeting[] {
  return GREETINGS.filter((g) => g.character === id);
}

export function greetingsForPersona(p: PersonaId): Greeting[] {
  return GREETINGS.filter((g) => g.persona === p);
}

/** A greeting of `id` other than `lastId` (random among the rest). */
export function nextGreeting(id: CharacterId, lastId: string | null, rnd: () => number = Math.random): Greeting | null {
  const all = greetingsFor(id);
  if (!all.length) return null;
  const pool = all.length > 1 ? all.filter((g) => g.id !== lastId) : all;
  return pool[Math.floor(rnd() * pool.length) % pool.length];
}
