// Partner pick screen (§18.4, redesigned in §23.1) and the Partneri intro panel (§18.8).
import gsap from 'gsap';
import type { AudioManager } from '../audio/audio';
import { GREETINGS, nextGreeting } from '../data/greetings';
import { getLang, t } from '../data/strings';
import { CHARACTER_IDS, CHARACTERS, PERKS, playStyle } from '../game/characters';
import type { CharacterId } from '../game/characters';
import { FORE } from '../game/fore';
import { PAIRS } from '../game/ladder4';
import type { DeckCard } from '../game/types';
import type { CardTextures } from '../render/cardMesh';
import { art, h } from './dom';

export interface PickOpts {
  ladderIndex: number;
  unlocked: CharacterId[];
  valid: CharacterId[];
  audio: AudioManager;
  /** show the English gloss under the greeting (settings.subtitles) */
  subtitles: boolean;
  onPick: (id: CharacterId) => void;
  onBack: () => void;
}

type FaceState = 'valid' | 'busy' | 'locked' | 'persona';

/**
 * §23.1 partner pick: a grid of faces; tapping one selects him, fills the detail panel and plays
 * one of his three greetings (§23.2). "Sidi s njim" confirms a valid partner.
 */
export function partnerPick(o: PickOpts): HTMLElement {
  const pair = PAIRS[o.ladderIndex];
  const hr = getLang() === 'hr';
  const bg = art.env('konoba');
  const el = h('div', { class: 'screen pick' + (bg ? '' : ' fallback'), 'data-screen': 'pick', style: bg ? `background:linear-gradient(rgba(20,10,5,0.72),rgba(20,10,5,0.84)),url(${bg}) center/cover` : 'background:rgba(20,10,5,0.85)' });
  el.append(h('h1', { text: t('pick.title') }));
  el.append(h('div', { class: 'pick-sub' },
    h('img', { src: art.portrait(pair.W), alt: '' }), h('img', { src: art.portrait(pair.E), alt: '' }),
    h('span', { text: t('pick.sub', { konoba: pair.konoba, w: CHARACTERS[pair.W].name, e: CHARACTERS[pair.E].name }) })));

  // fetch (and decode, once audio is unlocked) every greeting now, so the first tap is not silent
  for (const g of GREETINGS) void o.audio.readyVoice(g.persona, g.id);

  const stateOf = (id: CharacterId): FaceState =>
    o.valid.includes(id) ? 'valid' : id === pair.W || id === pair.E ? 'busy' : !o.unlocked.includes(id) ? 'locked' : 'persona';
  const TAG: Record<Exclude<FaceState, 'valid'>, string> = { busy: 'pick.tagBusy', locked: 'pick.tagLocked', persona: 'pick.tagPersona' };
  const REASON: Record<Exclude<FaceState, 'valid'>, string> = { busy: 'pick.busyLong', locked: 'pick.locked', persona: 'pick.personaLong' };

  const grid = h('div', { class: 'pick-faces' });
  const faces = new Map<CharacterId, HTMLElement>();
  // the six characters with a perk can ever be partners (Frane and Bepo never are)
  for (const id of CHARACTER_IDS.filter((c) => CHARACTERS[c].perk !== null)) {
    const st = stateOf(id);
    const face = h('button', { class: `pface ${st}`, type: 'button', 'data-partner': id, 'data-testid': st === 'valid' ? `pick-${id}` : undefined, 'aria-label': CHARACTERS[id].name },
      h('div', { class: 'portrait' }, h('img', { src: art.portrait(id), alt: '' })),
      h('div', { class: 'nameplate', text: CHARACTERS[id].name }),
      st !== 'valid' ? h('div', { class: 'ptag', text: t(TAG[st]) }) : null);
    face.addEventListener('click', () => select(id));
    faces.set(id, face);
    grid.append(face);
  }

  const detail = h('div', { class: 'pick-detail panel', 'data-testid': 'pick-detail' });
  const body = h('div', { class: 'pd-body' }, h('div', { class: 'pick-hint', text: t('pick.hint') }));
  const sit = h('button', { class: 'btn', 'data-testid': 'pick-sit', text: t('pick.sitWith'), disabled: 'disabled' });
  const back = h('button', { class: 'btn ghost', text: t('cancel') });
  detail.append(body, h('div', { class: 'pd-actions' }, back, sit));
  el.append(h('div', { class: 'pick-body' }, grid, detail));

  let selected: CharacterId | null = null;
  let speaking: { stop(fadeMs: number): void } | null = null;
  let talkTimer = 0;
  let token = 0;
  const lastLine = new Map<CharacterId, string>();

  const hush = () => {
    token += 1;
    speaking?.stop(120);
    speaking = null;
    window.clearTimeout(talkTimer);
    el.querySelectorAll('.talking').forEach((n) => n.classList.remove('talking'));
  };

  async function speak(id: CharacterId, sayEl: HTMLElement, bigPortrait: HTMLElement): Promise<void> {
    const g = nextGreeting(id, lastLine.get(id) ?? null);
    if (!g) return;
    lastLine.set(id, g.id);
    hush();
    const my = token;
    sayEl.replaceChildren(h('span', { class: 'pd-line', text: g.subtitleHr }));
    if (o.subtitles) sayEl.append(h('span', { class: 'gloss', text: g.glossEn }));
    gsap.fromTo(sayEl, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: 'back.out(2)' });
    await o.audio.readyVoice(g.persona, g.id);
    if (my !== token || selected !== id || !el.isConnected) return;
    const v = o.audio.playVoice(g.persona, g.id, CHARACTERS[id].rate);
    speaking = v;
    const ms = v.durationMs || 1200;
    for (const n of [faces.get(id)!, bigPortrait]) n.classList.add('talking');
    talkTimer = window.setTimeout(() => { for (const n of [faces.get(id)!, bigPortrait]) n.classList.remove('talking'); }, ms);
  }

  function select(id: CharacterId): void {
    const c = CHARACTERS[id];
    const st = stateOf(id);
    const perk = PERKS[c.perk!];
    const again = selected === id;
    selected = id;
    for (const [fid, f] of faces) f.classList.toggle('sel', fid === id);
    if (!again) {
      const big = h('div', { class: 'portrait big' + (st === 'valid' ? '' : ` ${st}`) }, h('img', { src: art.portrait(id), alt: '' }));
      const say = h('div', { class: 'pd-say' });
      const pips = h('span', { class: 'pips' });
      for (let i = 1; i <= 4; i++) pips.append(h('i', { class: i <= c.tier ? 'on' : '' }));
      body.replaceChildren(
        h('div', { class: 'pd-head' }, big,
          h('div', { class: 'pd-who' }, h('h2', { text: c.name }), h('div', { class: 'pd-bio', text: hr ? c.bioHr : c.bioEn }))),
        say,
        h('div', { class: 'pd-perk' },
          h('div', { class: 'pd-label', text: `${t('pick.perk')}: ${hr ? perk.nameHr : perk.nameEn}` }),
          h('div', { class: 'pd-desc', text: hr ? perk.descHr : perk.descEn })),
        h('div', { class: 'pd-stats' },
          h('span', null, h('b', { text: `${t('pick.style')}: ` }), t(`pick.style.${playStyle(c.aggression)}`)),
          h('span', null, h('b', { text: `${t('pick.skill')}: ` }), pips)));
      if (st !== 'valid') body.append(h('div', { class: `pd-reason ${st}`, text: t(REASON[st]) }));
      gsap.fromTo(body.children, { x: 24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.25, stagger: 0.035, ease: 'power2.out' });
      sit.disabled = st !== 'valid';
      sit.classList.toggle('hidden', st !== 'valid');
    }
    void speak(id, body.querySelector('.pd-say')!, body.querySelector('.portrait.big')!);
  }

  sit.addEventListener('click', () => {
    if (!selected || !o.valid.includes(selected)) return;
    const id = selected;
    const f = faces.get(id)!;
    f.classList.add('chosen');
    sit.disabled = true;
    gsap.to(f, { scale: 1.08, duration: 0.15, yoyo: true, repeat: 1, ease: 'power2.out', onComplete: () => o.onPick(id) });
  });
  back.addEventListener('click', () => { hush(); o.onBack(); });

  gsap.fromTo([...faces.values()], { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, stagger: 0.05, ease: 'back.out(1.5)' });
  gsap.fromTo(detail, { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.35, delay: 0.15, ease: 'power2.out' });
  return el;
}

export function intro4Panel(o: {
  ladderIndex: number; partner: CharacterId; marks: DeckCard[]; forgeries?: DeckCard[]; textures: CardTextures; onSit: () => void; onBack?: () => void;
}): HTMLElement {
  const pair = PAIRS[o.ladderIndex];
  const hr = getLang() === 'hr';
  const w = CHARACTERS[pair.W];
  const e = CHARACTERS[pair.E];
  const foreRow = (seat: 'W' | 'E') => {
    const list = h('div', { class: 'list' });
    const f = pair.fore[seat];
    if (!f.length) list.append(h('span', { text: t('intro.none') }));
    for (const id of f) list.append(h('div', { class: 'item' }, h('div', { class: 'fart', style: `background-image:url(${art.fora(id)})` }), h('span', { text: hr ? FORE[id].nameHr : FORE[id].nameEn })));
    return list;
  };
  const foreHead = (name: string, rakija: number) => `${name} · ${t('intro.fore')}${rakija > 0 ? ` (${t('intro.rakija', { n: rakija })})` : ''}:`;
  const marks = h('div', { class: 'list' });
  if (!o.marks.length) marks.append(h('span', { text: t('intro.none') }));
  for (const c of o.marks) marks.append(h('div', { class: 'mini-wrap' }, h('div', { class: 'mini', style: `background-image:url(${o.textures.faceUrl(c)})` })));
  const pc = CHARACTERS[o.partner];
  const perk = pc.perk ? PERKS[pc.perk] : null;
  const left = h('div', { class: 'left' },
    h('div', { class: 'pair' },
      h('div', { class: 'portrait' }, h('img', { src: art.portrait(pair.W), alt: '' })),
      h('div', { class: 'portrait' }, h('img', { src: art.portrait(pair.E), alt: '' }))),
    h('div', { class: 'meta', text: `${w.name} · ${e.name}` }));
  const right = h('div', { class: 'right' },
    h('h2', { text: pair.konoba }),
    h('div', { class: 'konoba', text: t('intro.match4', { i: o.ladderIndex + 1, n: PAIRS.length }) }),
    h('div', { class: 'sect', text: foreHead(w.name, pair.rakija.W) }), foreRow('W'),
    h('div', { class: 'sect', text: foreHead(e.name, pair.rakija.E) }), foreRow('E'),
    h('div', { class: 'sect', text: t('intro.marks', { n: o.marks.length }) }), marks,
    h('div', { class: 'sect', text: t('intro.forgeries', { n: (o.forgeries ?? []).length }) }),
    (() => { const l = h('div', { class: 'list' }); const f = o.forgeries ?? []; if (!f.length) l.append(h('span', { text: t('intro.none') })); for (const c of f) l.append(h('div', { class: 'mini-wrap' }, h('div', { class: 'mini', style: `background-image:url(${o.textures.faceUrl({ ...c, suit: c.forge!.suit, rank: c.forge!.rank })})` }))); return l; })(),
    h('div', { class: 'partner-line' }, h('img', { src: art.portrait(o.partner), alt: '' }),
      h('div', null, h('div', { class: 'sect', text: `${t('intro.partner')}: ${pc.name}` }), h('div', { class: 'bio', text: perk ? `${hr ? perk.nameHr : perk.nameEn}: ${hr ? perk.descHr : perk.descEn}` : '' }))));
  const actions = h('div', { class: 'actions' });
  if (o.onBack) actions.append(h('button', { class: 'btn ghost', text: t('cancel'), onclick: o.onBack }));
  actions.append(h('button', { class: 'btn', 'data-testid': 'sit', text: t('map.sit'), onclick: o.onSit }));
  return h('div', { class: 'panel intro intro4', 'data-testid': 'intro' }, left, right, actions);
}
