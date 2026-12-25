export interface BilingualCommentaryInput {
  sport: string;
  eventType: string;
  sequenceNo?: number;
  actorName?: string | null;
  secondaryActorName?: string | null;
  teamName?: string | null;
  value?: number;
  payload?: Record<string, any> | null;
  customCommentary?: string | null;
}

export interface BilingualCommentaryOutput {
  commentaryEn: string;
  commentaryTa: string;
  isHighlightWorthy: boolean;
  highlightLabel?: string;
}

function pickTemplate(templates: Array<{ en: string; ta: string }>, seed: number) {
  const idx = Math.abs(seed) % templates.length;
  return templates[idx];
}

export function generateBilingualEventCommentary(
  input: BilingualCommentaryInput
): BilingualCommentaryOutput {
  const sport = String(input.sport || 'Cricket').trim().toLowerCase();
  const type = String(input.eventType || '').toUpperCase();
  const actor = input.actorName?.trim() || 'Player';
  const sec = input.secondaryActorName?.trim() || 'Opponent';
  const team = input.teamName?.trim() || 'Team';
  const val = Number(input.value || input.payload?.runs || input.payload?.points || 0);
  const seed = Number(input.sequenceNo || 1) + val * 3;
  const payload = input.payload || {};

  // Respect explicit scorer commentary if manually entered while still creating rich Tamil counterpart
  const custom = String(input.customCommentary || '').trim();

  if (sport === 'cricket') {
    if (type === 'DRS_REVIEW') {
      return {
        commentaryEn: custom || `DRS REVIEW by ${team}: ${payload.outcome || 'UPHELD'}!`,
        commentaryTa: `${team} DRS ரிவ்யூ: ${payload.outcome || 'நடுவர் முடிவு செல்லும்'}!`,
        isHighlightWorthy: true,
        highlightLabel: 'DRS Review',
      };
    }
    if (type === 'IMPACT_INTRODUCE') {
      return {
        commentaryEn: custom || `IMPACT PLAYER introduced: ${actor} enters for ${team} (${payload.window || 'OVER_END'}).`,
        commentaryTa: `இம்பேக்ட் வீரர்: ${actor} (${team}) களமிறங்கினார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Impact Player',
      };
    }
    if (type === 'PENALTY_RUNS') {
      return {
        commentaryEn: custom || `PENALTY RUNS (+${payload.runs || 5}) awarded to the batting side!`,
        commentaryTa: `அபராத ரன்கள் (+${payload.runs || 5}) வழங்கப்பட்டது!`,
        isHighlightWorthy: true,
        highlightLabel: 'Penalty Runs',
      };
    }
    if (type === 'DEAD_BALL') {
      return {
        commentaryEn: custom || `DEAD BALL signalled — delivery does not count.`,
        commentaryTa: `டெட் பால் — இந்தப் பந்து கணக்கில் சேராது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SUPER_OVER_BALL') {
      return {
        commentaryEn: custom || `SUPER OVER (Inn ${payload.soInnings || 1}): ${payload.isWicket ? 'WICKET!' : `${payload.runs || 0} run(s)!`}`,
        commentaryTa: `சூப்பர் ஓவர்: ${payload.isWicket ? 'விக்கெட்!' : `${payload.runs || 0} ரன்!`}`,
        isHighlightWorthy: true,
        highlightLabel: 'Super Over',
      };
    }
    if (type === 'WICKET' || payload.isWicket) {
      const how = String(payload.dismissalType || payload.wicketType || 'OUT').replace(/_/g, ' ');
      const t = pickTemplate(
        [
          {
            en: `WICKET! ${actor} departs (${how}) off ${sec} — huge breakthrough for ${team}!`,
            ta: `விக்கெட்! ${sec} பந்துவீச்சில் ${actor} ஆட்டமிழந்தார் (${how}) — ${team} அணிக்கு முக்கிய திருப்புமுனை!`,
          },
          {
            en: `GOT HIM! ${sec} breaks through ${actor}'s defence (${how}). Crowd erupts!`,
            ta: `அவுட்! ${actor} வெளியேறுகிறார் (${how})! ${sec} அசத்தலான பந்துவீச்சு!`,
          },
          {
            en: `BIG BLOW! ${actor} walks back (${how}). ${team} celebrates cleanly!`,
            ta: `பெரிய விக்கெட்! ${actor} பெவிலியன் திரும்புகிறார் (${how}) — ${team} கொண்டாட்டம்!`,
          },
        ],
        seed
      );
      return {
        commentaryEn: custom || t.en,
        commentaryTa: t.ta,
        isHighlightWorthy: true,
        highlightLabel: `Wicket (${how})`,
      };
    }

    if (val === 6 || type === 'SIX') {
      const t = pickTemplate(
        [
          {
            en: `MAXIMUM SIX! ${actor} launches ${sec} cleanly over the ropes for 6!`,
            ta: `பிரம்மாண்ட சிக்ஸர்! ${actor} பந்தை மைதானத்திற்கு வெளியே அனுப்பினார் — 6 ரன்கள்!`,
          },
          {
            en: `OUT OF THE GROUND! Towering strike from ${actor} — crisp SIX off ${sec}!`,
            ta: `வானத்தில் பறக்குது பந்து! ${actor} அடித்த மாஸ் SIX — ரசிகர்கள் ஆரவாரம்!`,
          },
          {
            en: `CRACKING HIT! ${actor} dispatches that cleanly into the stands for 6 runs!`,
            ta: `அடேங்கப்பா! ஸ்டாண்ட்ஸில் போய் விழுந்தது — ${actor} சிக்ஸர் மழை!`,
          },
        ],
        seed
      );
      return { commentaryEn: custom || t.en, commentaryTa: t.ta, isHighlightWorthy: true, highlightLabel: 'Six (6)' };
    }

    if (val === 4 || type === 'FOUR') {
      const t = pickTemplate(
        [
          {
            en: `FOUR! ${actor} pierces the gap brilliantly — races to the boundary off ${sec}!`,
            ta: `பவுண்டரி! ${actor} இடைவெளியில் அழகாக அடித்த பந்து — நச்சுனு FOUR!`,
          },
          {
            en: `CRISP BOUNDARY! Timed to perfection by ${actor} for 4 runs!`,
            ta: `செம ஷாட்! ${actor} பேட்டிலிருந்து பாய்ந்த 4 ரன்கள்!`,
          },
          {
            en: `ROCKET TO THE FENCE! ${actor} picks up 4 effortless runs off ${sec}.`,
            ta: `மின்னல் வேக பவுண்டரி! ${actor} எளிதாக எடுத்த 4 ரன்கள்!`,
          },
        ],
        seed
      );
      return { commentaryEn: custom || t.en, commentaryTa: t.ta, isHighlightWorthy: true, highlightLabel: 'Boundary (4)' };
    }

    if (type === 'WIDE' || type === 'NO_BALL') {
      const tag = type === 'WIDE' ? 'Wide ball' : 'No-ball (+Free Hit)';
      const tagTa = type === 'WIDE' ? 'வைட் பந்து' : 'நோ-பால் (+Free Hit)';
      return {
        commentaryEn: custom || `${tag} by ${sec} — extra run added to batting total (${team}).`,
        commentaryTa: `${sec} வீசிய ${tagTa} — ${team} அணிக்கு எக்ஸ்ட்ரா ரன்.`,
        isHighlightWorthy: type === 'NO_BALL',
      };
    }

    if (type === 'BYE' || type === 'LEG_BYE') {
      return {
        commentaryEn: custom || `${val} ${type === 'BYE' ? 'bye' : 'leg-bye'} run(s) sneaked safely by ${actor}.`,
        commentaryTa: `${actor} ஓடி எடுத்த ${val} ${type === 'BYE' ? 'பை' : 'லெக்-பை'} ரன்(கள்).`,
        isHighlightWorthy: false,
      };
    }

    if (val === 0) {
      const t = pickTemplate(
        [
          {
            en: `Dot ball! ${sec} hits a tight line — ${actor} plays safely, no run.`,
            ta: `டாட் பால்! ${sec} துல்லிய பந்துவீச்சு — ${actor} ரன் எடுக்கவில்லை.`,
          },
          {
            en: `Good discipline from ${sec}; ${actor} defends firmly back down the pitch.`,
            ta: `நல்ல பந்து! ${actor} தடுத்து ஆடினார் — ரன் இல்லை.`,
          },
          {
            en: `Beaten cleanly! Sharp delivery by ${sec} past ${actor}'s outside edge.`,
            ta: `அருமையான பந்து! மட்டை விளிம்பை தப்பிச் சென்ற டாட் பால்.`,
          },
        ],
        seed
      );
      return { commentaryEn: custom || t.en, commentaryTa: t.ta, isHighlightWorthy: false };
    }

    const rText = val === 1 ? 'single' : val === 2 ? 'quick brace' : `${val} hard-run runs`;
    const t = pickTemplate(
      [
        {
          en: `${actor} punches it smoothly for a ${rText} — keeps scoreboard ticking for ${team}.`,
          ta: `${actor} லாவகமாக தட்டி ${val} ரன் எடுத்தார் — ${team} ஸ்கோர் உயர்கிறது.`,
        },
        {
          en: `Good running between wickets! ${actor} turns ${sec}'s delivery into ${val} run(s).`,
          ta: `வேகமான ஓட்டம்! ${actor} மற்றும் இணை ஆட்டக்காரர் ${val} ரன்(கள்) சேர்த்தனர்.`,
        },
      ],
      seed
    );
    return { commentaryEn: custom || t.en, commentaryTa: t.ta, isHighlightWorthy: false };
  }

  if (sport === 'kabaddi') {
    if (type === 'TOSS') {
      const choice = String(payload.choice || 'court/raid');
      return {
        commentaryEn: custom || `TOSS: ${team} won the toss and elected ${choice}.`,
        commentaryTa: `டாஸ்: ${team} அணி டாஸ் வென்று ${choice} தேர்வு செய்தது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'HALF_TIME' || type === 'SECOND_HALF' || type === 'FULL_TIME') {
      const lblEn = type === 'HALF_TIME' ? 'Half-Time whistle! Teams change sides.' : type === 'SECOND_HALF' ? '2nd Half underway!' : 'Full-Time whistle! Match complete.';
      const lblTa = type === 'HALF_TIME' ? 'இடைவேளை விசில்! அணிகள் பக்கங்களை மாற்றுகின்றன.' : type === 'SECOND_HALF' ? 'இரண்டாம் பாதி ஆட்டம் தொடங்கியது!' : 'முழுநேர விசில்! ஆட்டம் நிறைவடைந்தது.';
      return { commentaryEn: custom || lblEn, commentaryTa: lblTa, isHighlightWorthy: type === 'FULL_TIME' };
    }
    if (type === 'RAID_EMPTY') {
      return {
        commentaryEn: custom || `Empty raid by ${actor} (${team}). Both teams remain intact.`,
        commentaryTa: `${actor} (${team}) செய்த வெற்று ரெய்டு — புள்ளி இல்லை.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'RAID_RESULT') {
      const touch = Number(payload.touchPoints || 0);
      const bonus = payload.bonusTaken ? 1 : 0;
      const tot = touch + bonus + Number(payload.technicalPoints || 0);
      const out = Boolean(payload.raiderOut);
      if (tot >= 3) {
        return {
          commentaryEn: custom || `SUPER RAID (${tot} pts)! ${actor} scores ${touch} touch${bonus ? ' + bonus' : ''} for ${team}${out ? ' (raider tackled after bonus)' : ''}!`,
          commentaryTa: `சூப்பர் ரெய்டு (${tot} புள்ளிகள்)! ${actor} (${team}) ${touch} டச்${bonus ? ' + போனஸ்' : ''} எடுத்தார்!`,
          isHighlightWorthy: true,
          highlightLabel: `Super Raid (${tot} pts)`,
        };
      }
      if (out) {
        return {
          commentaryEn: custom || `TACKLED! ${actor} (${team}) stopped short of midline${bonus ? ' — bonus point still counts!' : '.'}`,
          commentaryTa: `டேக்கிள்! ${actor} (${team}) மடக்கப்பட்டார்${bonus ? ' — போனஸ் புள்ளி சேர்க்கப்பட்டது!' : '.'}`,
          isHighlightWorthy: bonus > 0,
        };
      }
      if (tot > 0) {
        return {
          commentaryEn: custom || `SAFE RAID! ${actor} (${team}) returns with ${touch} touch${bonus ? ' + bonus' : ''}.`,
          commentaryTa: `பாதுகாப்பான ரெய்டு! ${actor} (${team}) ${touch} டச்${bonus ? ' + போனஸ்' : ''} புள்ளி(கள்) பெற்றார்.`,
          isHighlightWorthy: touch > 0 && bonus > 0,
          highlightLabel: touch > 0 && bonus > 0 ? 'Perfect Raid' : undefined,
        };
      }
      return {
        commentaryEn: custom || `Empty raid by ${actor} (${team}).`,
        commentaryTa: `${actor} (${team}) வெற்று ரெய்டு.`,
        isHighlightWorthy: false,
      };
    }
    if (type.includes('SUPER_RAID') || val >= 3) {
      return {
        commentaryEn: custom || `SUPER RAID! ${actor} sweeps ${val} defenders off the mat in a sensational raid for ${team}!`,
        commentaryTa: `சூப்பர் ரெய்டு! ${actor} ஒரே மூச்சில் ${val} புள்ளிகளை அள்ளி ${team} அணியை உற்சாகப்படுத்தினார்!`,
        isHighlightWorthy: true,
        highlightLabel: `Super Raid (${val} pts)`,
      };
    }
    if (type.includes('SUPER_TACKLE')) {
      return {
        commentaryEn: custom || `SUPER TACKLE (+2)! ${actor} locks the raider with <=3 defenders left — crucial ${team} defence!`,
        commentaryTa: `சூப்பர் டேக்கிள் (+2)! குறைந்த வீரர்களுடன் ${actor} செய்த அபார பிடி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Super Tackle (+2)',
      };
    }
    if (type.includes('ALL_OUT')) {
      return {
        commentaryEn: custom || `ALL OUT (LONA +2)! ${team} wipes the opposing mat clean!`,
        commentaryTa: `ஆல் அவுட் (+2 லோனா)! ${team} அணி முழு எதிரணியையும் வெளியேற்றியது!`,
        isHighlightWorthy: true,
        highlightLabel: 'All Out (+2)',
      };
    }
    if (type === 'BONUS_POINT') {
      return {
        commentaryEn: custom || `BONUS POINT (+1)! ${actor} (${team}) crosses the bonus line cleanly (no revival).`,
        commentaryTa: `போனஸ் புள்ளி (+1)! ${actor} (${team}) போனஸ் கோட்டைத் தாண்டி புள்ளி பெற்றார் (Revival இல்லை).`,
        isHighlightWorthy: false,
      };
    }
    if (type.includes('DO_OR_DIE')) {
      return {
        commentaryEn: custom || `DO-OR-DIE RAID! ${actor} steps across under immense pressure for ${val || 1} point(s).`,
        commentaryTa: `செய் அல்லது செத்துமடி ரெய்டு! ${actor} அழுத்தத்தில் ${val || 1} புள்ளி பெற்றார்.`,
        isHighlightWorthy: val >= 2,
        highlightLabel: 'Do-or-Die Raid',
      };
    }
    if (type === 'PURSUIT') {
      return {
        commentaryEn: custom || `PURSUIT POINT! ${actor} (${team}) chases down the defender out of bounds (+${val || 1}).`,
        commentaryTa: `பர்ஸ்யூட் புள்ளி! ${actor} (${team}) எதிரணி வீரரை துரத்திப் பிடித்து புள்ளி பெற்றார் (+${val || 1}).`,
        isHighlightWorthy: true,
      };
    }
    if (type === 'CANT_LOSS' || type === 'SELF_OUT' || type === 'RAIDER_OOB' || type === 'LOBBY_FOUL') {
      const labels: Record<string, { en: string; ta: string }> = {
        CANT_LOSS: { en: 'Cant lost', ta: 'கபடிக் குரல் முறிவு (Cant Loss)' },
        SELF_OUT: { en: 'Self out', ta: 'தானாக வெளியேறுதல் (Self Out)' },
        RAIDER_OOB: { en: 'Raider out of bounds', ta: 'ரெய்டர் எல்லைக் கோடு வெளியே (OOB)' },
        LOBBY_FOUL: { en: 'Lobby violation', ta: 'லாபி விதிமீறல்' },
      };
      const lbl = labels[type] || { en: type.replace(/_/g, ' '), ta: type.replace(/_/g, ' ') };
      return {
        commentaryEn: custom || `${lbl.en}: ${actor} (${team}) OUT — 1 defence point awarded.`,
        commentaryTa: `${lbl.ta}: ${actor} (${team}) அவுட் — எதிரணிக்கு 1 புள்ளி.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'DEFENDER_OOB') {
      return {
        commentaryEn: custom || `DEFENDER OUT OF BOUNDS! ${team} gains +${val || 1} point(s).`,
        commentaryTa: `டிஃபென்டர் எல்லை வெளியே! ${team} அணிக்கு +${val || 1} புள்ளி(கள்).`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'TECHNICAL_POINT') {
      return {
        commentaryEn: custom || `TECHNICAL POINT (+${val || 1}) awarded to ${team}.`,
        commentaryTa: `${team} அணிக்கு டெக்னிக்கல் புள்ளி (+${val || 1}) வழங்கப்பட்டது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SUBSTITUTION') {
      return {
        commentaryEn: custom || `SUBSTITUTION (${team}): ${sec} comes on for ${actor}.`,
        commentaryTa: `வீரர் மாற்றம் (${team}): ${actor} பதிலாக ${sec} களம் இறங்குகிறார்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'TIMEOUT' || type === 'OFFICIAL_TIMEOUT' || type === 'TIMEOUT_END') {
      if (type === 'TIMEOUT_END') {
        return { commentaryEn: custom || 'Time-out ended. Match resumes.', commentaryTa: 'நேர இடைவேளை முடிந்தது. ஆட்டம் தொடர்கிறது.', isHighlightWorthy: false };
      }
      if (type === 'OFFICIAL_TIMEOUT') {
        return { commentaryEn: custom || 'Official time-out called by referee.', commentaryTa: 'நடுவரால் அதிகாரப்பூர்வ நேர இடைவேளை அறிவிக்கப்பட்டது.', isHighlightWorthy: false };
      }
      return { commentaryEn: custom || `90s Team Time-out called by ${team}.`, commentaryTa: `${team} அணி 90 வினாடி நேர இடைவேளை எடுத்தது.`, isHighlightWorthy: false };
    }
    if (type === 'CARD' || type === 'CARD_RELEASE') {
      if (type === 'CARD_RELEASE') {
        return { commentaryEn: custom || `${actor} (${team}) suspension completed and cleared to return.`, commentaryTa: `${actor} (${team}) இடைநீக்கம் முடிந்து திரும்ப அனுமதிக்கப்பட்டார்.`, isHighlightWorthy: false };
      }
      const c = String(payload.cardColor || 'GREEN').toUpperCase();
      const cTa = c === 'RED' ? 'சிவப்பு அட்டை (வெளியேற்றம்)' : c === 'YELLOW' ? 'மஞ்சள் அட்டை (2 நிமிட இடைநீக்கம்)' : 'பச்சை அட்டை (எச்சரிக்கை)';
      return {
        commentaryEn: custom || `${c} CARD issued to ${actor} (${team}).`,
        commentaryTa: `${actor} (${team}) க்கு ${cTa}.`,
        isHighlightWorthy: c !== 'GREEN',
        highlightLabel: c !== 'GREEN' ? `${c} Card` : undefined,
      };
    }
    if (type === 'REVIEW') {
      const outcome = String(payload.outcome || 'RETAINED').toUpperCase();
      return {
        commentaryEn: custom || `CAPTAIN REVIEW (${team}): ${outcome}.`,
        commentaryTa: `கேப்டன் ரிவியூ (${team}): ${outcome === 'UNSUCCESSFUL' ? 'தோல்வி — ரிவியூ இழப்பு' : 'வெற்றி / ரிவியூ தக்கவைப்பு'}.`,
        isHighlightWorthy: true,
        highlightLabel: 'Captain Review',
      };
    }
    if (type === 'SHOOTOUT_RAID' || type === 'GOLDEN_RAID') {
      const labelEn = type === 'GOLDEN_RAID' ? 'GOLDEN RAID' : '5-RAID SHOOTOUT';
      const labelTa = type === 'GOLDEN_RAID' ? 'கோல்டன் ரெய்டு' : '5-ரெய்டு ஷூட்அவுட்';
      return {
        commentaryEn: custom || `${labelEn}! ${actor} (${team}) scores ${val} pt(s).`,
        commentaryTa: `${labelTa}! ${actor} (${team}) ${val} புள்ளி(கள்) பெற்றார்.`,
        isHighlightWorthy: true,
        highlightLabel: type === 'GOLDEN_RAID' ? 'Golden Raid' : 'Shootout Raid',
      };
    }
    if (type.includes('TACKLE')) {
      return {
        commentaryEn: custom || `SOLID TACKLE! ${actor} traps the raider before the midline — 1 point to ${team}.`,
        commentaryTa: `அருமையான டேக்கிள்! ${actor} ரெய்டரை மடக்கி ${team} அணிக்கு புள்ளி பெற்றுத் தந்தார்.`,
        isHighlightWorthy: false,
      };
    }
    return {
      commentaryEn: custom || `${actor} scores ${val || 1} raid point(s) with crisp footwork for ${team}.`,
      commentaryTa: `${actor} சுறுசுறுப்பான ஆட்டத்தில் ${team} அணிக்காக ${val || 1} ரெய்டு புள்ளி(கள்) எடுத்தார்.`,
      isHighlightWorthy: val >= 2,
    };
  }

  if (sport === 'football') {
    const minTag = payload.minute ? `[${payload.minute}] ` : '';
    if (type === 'HALF_TIME' || type === 'SECOND_HALF' || type === 'EXTRA_TIME_1' || type === 'EXTRA_TIME_2' || type === 'PENALTY_SHOOTOUT' || type === 'FULL_TIME') {
      const map: Record<string, { en: string; ta: string }> = {
        HALF_TIME: { en: 'Half-Time whistle! Teams head into the break.', ta: 'இடைவேளை விசில்! அணிகள் ஓய்வறைக்குச் செல்கின்றன.' },
        SECOND_HALF: { en: '2nd Half kicks off!', ta: 'இரண்டாம் பாதி ஆட்டம் தொடங்கியது!' },
        EXTRA_TIME_1: { en: 'Extra Time (1st period) underway!', ta: 'கூடுதல் நேரம் (முதல் பாதி) தொடங்கியது!' },
        EXTRA_TIME_2: { en: 'Extra Time (2nd period) underway!', ta: 'கூடுதல் நேரம் (இரண்டாம் பாதி) தொடங்கியது!' },
        PENALTY_SHOOTOUT: { en: 'Penalty Shoot-out begins!', ta: 'பெனால்டி ஷூட்அவுட் தொடங்குகிறது!' },
        FULL_TIME: { en: 'Full-Time whistle! Match complete.', ta: 'முழுநேர விசில்! போட்டி நிறைவடைந்தது.' },
      };
      const m = map[type];
      return { commentaryEn: custom || `${minTag}${m.en}`, commentaryTa: `${minTag}${m.ta}`, isHighlightWorthy: type === 'FULL_TIME' || type === 'PENALTY_SHOOTOUT' };
    }
    if (type === 'OWN_GOAL') {
      return {
        commentaryEn: custom || `${minTag}OWN GOAL! Unfortunate deflection by ${actor} (${team}).`,
        commentaryTa: `${minTag}சுய கோல் (Own Goal)! ${actor} (${team}) தவறுதலாக சொந்த வலையில் தள்ளினார்.`,
        isHighlightWorthy: true,
        highlightLabel: 'Own Goal',
      };
    }
    if (type === 'PENALTY_GOAL') {
      return {
        commentaryEn: custom || `${minTag}PENALTY GOAL! ${actor} (${team}) converts calmly from the spot!`,
        commentaryTa: `${minTag}பெனால்டி கோல்! ${actor} (${team}) ஸ்பாட்டில் இருந்து துல்லியமாக கோல் அடித்தார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Penalty Goal',
      };
    }
    if (type.includes('GOAL') && !type.includes('DISALLOWED')) {
      const gType = String(payload.goalType || 'OPEN_PLAY').toUpperCase();
      const gTag = gType === 'HEADER' ? ' (Header)' : gType === 'FREE_KICK' ? ' (Free Kick)' : '';
      const gTagTa = gType === 'HEADER' ? ' (ஹெட்டர்)' : gType === 'FREE_KICK' ? ' (ஃப்ரீ கிக்)' : '';
      const ast = input.secondaryActorName ? ` (Assist: ${input.secondaryActorName})` : '';
      const astTa = input.secondaryActorName ? ` (பாஸ்: ${input.secondaryActorName})` : '';
      return {
        commentaryEn: custom || `${minTag}GOOOAAAL${gTag}! ${actor} rifles it into the net for ${team}${ast}!`,
        commentaryTa: `${minTag}கோல்${gTagTa}!! ${actor} அசத்தலாக வலையில் தள்ளினார் — ${team}${astTa}!`,
        isHighlightWorthy: true,
        highlightLabel: 'Goal',
      };
    }
    if (type === 'GOAL_DISALLOWED') {
      return {
        commentaryEn: custom || `${minTag}GOAL DISALLOWED (${team}): ${payload.reason || 'Referee decision'}.`,
        commentaryTa: `${minTag}கோல் நிராகரிக்கப்பட்டது (${team}): ${payload.reason || 'நடுவர் முடிவு'}.`,
        isHighlightWorthy: true,
        highlightLabel: 'Disallowed Goal',
      };
    }
    if (type === 'VAR_CHECK') {
      return {
        commentaryEn: custom || `${minTag}VAR CHECK (${payload.checkType || 'REVIEW'}): ${payload.outcome || 'CHECK_COMPLETE'}.`,
        commentaryTa: `${minTag}VAR ஆய்வு (${payload.checkType || 'ஆய்வு'}): ${payload.outcome || 'நிறைவு'}.`,
        isHighlightWorthy: true,
        highlightLabel: 'VAR Check',
      };
    }
    if (type === 'PENALTY_MISSED' || type === 'PENALTY_SAVED') {
      return {
        commentaryEn: custom || `${minTag}PENALTY ${type === 'PENALTY_SAVED' ? 'SAVED' : 'MISSED'}! ${actor} (${team}) fails from the spot!`,
        commentaryTa: `${minTag}பெனால்டி ${type === 'PENALTY_SAVED' ? 'தடுக்கப்பட்டது' : 'தவறியது'}! ${actor} (${team}) கோல் அடிக்கத் தவறினார்!`,
        isHighlightWorthy: true,
      };
    }
    if (type === 'PENALTY_KICK') {
      const okPen = Boolean(payload.scored);
      return {
        commentaryEn: custom || `Shoot-out: ${actor} (${team}) ${okPen ? 'SCORES!' : 'MISSES / SAVED!'}`,
        commentaryTa: `ஷூட்அவுட்: ${actor} (${team}) ${okPen ? 'கோல் அடித்தார்!' : 'தவறவிட்டார்!'}`,
        isHighlightWorthy: true,
      };
    }
    if (type === 'RED_CARD' || type === 'SECOND_YELLOW') {
      const rsn = payload.reason ? ` (${payload.reason})` : '';
      return {
        commentaryEn: custom || `${minTag}RED CARD${rsn}! ${actor} (${team}) is sent off${payload.isOfficial ? ' from the touchline' : ' — team plays short'}!`,
        commentaryTa: `${minTag}ரெட் கார்டு${rsn}! ${actor} (${team}) வெளியேற்றப்பட்டார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Red Card',
      };
    }
    if (type === 'YELLOW_CARD') {
      const rsn = payload.reason ? ` (${payload.reason})` : '';
      return {
        commentaryEn: custom || `${minTag}YELLOW CARD${rsn} shown to ${actor} (${team}).`,
        commentaryTa: `${minTag}${actor} (${team}) க்கு மஞ்சள் அட்டை எச்சரிக்கை${rsn}.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SIN_BIN' || type === 'SIN_BIN_RELEASE') {
      return {
        commentaryEn: custom || `${minTag}${type === 'SIN_BIN' ? `SIN-BIN: ${actor} (${team}) temporarily suspended.` : `${actor} (${team}) returns from sin-bin.`}`,
        commentaryTa: `${minTag}${type === 'SIN_BIN' ? `சின்-பின்: ${actor} (${team}) தற்காலிக இடைநீக்கம்.` : `${actor} (${team}) சின்-பின்னிலிருந்து திரும்பினார்.`}`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SUBSTITUTION') {
      const conc = payload.isConcussion ? ' (Concussion Sub — permanent)' : '';
      const concTa = payload.isConcussion ? ' (மூளையதிர்ச்சி மாற்று — நிரந்தரம்)' : '';
      return {
        commentaryEn: custom || `${minTag}SUBSTITUTION (${team})${conc}: ${sec} comes on to replace ${actor}.`,
        commentaryTa: `${minTag}வீரர் மாற்றம் (${team})${concTa}: ${actor} பதிலாக ${sec} களம் இறங்குகிறார்.`,
        isHighlightWorthy: Boolean(payload.isConcussion),
      };
    }
    if (type === 'SAVE' || type === 'SHOT_ON_TARGET' || type === 'SHOT' || type === 'CORNER' || type === 'FREE_KICK' || type === 'OFFSIDE' || type === 'FOUL' || type === 'TACKLE' || type === 'INTERCEPTION' || type === 'CLEARANCE' || type === 'INJURY_STOPPAGE') {
      const labelTa: Record<string, string> = {
        SAVE: 'அபார கோல்கீப்பர் சேவ்',
        SHOT_ON_TARGET: 'இலக்கை நோக்கிய ஷாட்',
        SHOT: 'ஷாட் வெளியே',
        CORNER: 'கார்னர் கிக்',
        FREE_KICK: 'ஃப்ரீ கிக்',
        OFFSIDE: 'ஆஃப்சைட்',
        FOUL: 'பவுல்',
        TACKLE: 'டேக்கிள்',
        INTERCEPTION: 'இன்டர்செப்ஷன்',
        CLEARANCE: 'கிளியரன்ஸ்',
        INJURY_STOPPAGE: 'காயம் காரணமாக நிறுத்தம்',
      };
      return {
        commentaryEn: custom || `${minTag}${type.replace(/_/g, ' ')}: ${actor} (${team}).`,
        commentaryTa: `${minTag}${labelTa[type] || type}: ${actor} (${team}).`,
        isHighlightWorthy: type === 'SAVE',
      };
    }
    if (type === 'DRINKS_BREAK' || type === 'COOLING_BREAK' || type === 'ABANDONED' || type === 'FORFEIT') {
      const m: Record<string, { en: string; ta: string }> = {
        DRINKS_BREAK: { en: 'Drinks break called by referee.', ta: 'குடிநீர் இடைவேளை அறிவிக்கப்பட்டது.' },
        COOLING_BREAK: { en: 'Cooling break called by referee.', ta: 'குளிரூட்டும் இடைவேளை அறிவிக்கப்பட்டது.' },
        ABANDONED: { en: `Match ABANDONED: ${payload.reason || 'Referee decision'}.`, ta: `போட்டி கைவிடப்பட்டது: ${payload.reason || 'நடுவர் முடிவு'}.` },
        FORFEIT: { en: `Match FORFEITED by ${team}.`, ta: `${team} அணி தோல்வியை ஏற்றது (Forfeit).` },
      };
      return { commentaryEn: custom || `${minTag}${m[type].en}`, commentaryTa: `${minTag}${m[type].ta}`, isHighlightWorthy: type === 'ABANDONED' || type === 'FORFEIT' };
    }
    return {
      commentaryEn: custom || `${minTag}${type.replace(/_/g, ' ')}: ${actor} involved in key play for ${team}.`,
      commentaryTa: `${minTag}${team} அணி சார்பில் ${actor} முக்கிய ஆட்டத்தில் ஈடுபட்டுள்ளார்.`,
      isHighlightWorthy: type.includes('PENALTY'),
    };
  }

  if (sport === 'badminton') {
    const reason = String(payload.reason || payload.shotType || '').toUpperCase();
    if (type === 'ACE') {
      return {
        commentaryEn: custom || `SERVICE ACE! ${actor} deceives the receiver completely for ${team}!`,
        commentaryTa: `சர்வீஸ் ஏஸ்! ${actor} (${team}) நேரடி சர்வீஸ் புள்ளி வென்றார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Service Ace',
      };
    }
    if (type.includes('SMASH') || reason.includes('SMASH')) {
      return {
        commentaryEn: custom || `THUNDERING SMASH WINNER! ${actor} puts the shuttle away cleanly for ${team}!`,
        commentaryTa: `வேகமான ஸ்மாஷ்! ${actor} (${team}) அபார நேரடி புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Smash Winner',
      };
    }
    if (reason.includes('NET_KILL') || reason === 'NET_WINNER') {
      return {
        commentaryEn: custom || `CRISP NET KILL! ${actor} finishes tight at the net for ${team}!`,
        commentaryTa: `கூர்மையான நெட் கில்! ${actor} (${team}) வலையருகே புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Net Kill',
      };
    }
    if (reason.includes('DROP')) {
      return {
        commentaryEn: custom || `DELICATE DROP SHOT by ${actor} — opponent left stranded!`,
        commentaryTa: `அழகான டிராப் ஷாட்! ${actor} (${team}) புள்ளி பெற்றார்!`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'CHALLENGE') {
      const outcome = String(payload.outcome || 'REPLAY').toUpperCase();
      return {
        commentaryEn:
          custom ||
          (outcome === 'SUCCESSFUL'
            ? `IRS CHALLENGE SUCCESSFUL! ${team} wins the rally and retains the challenge!`
            : outcome === 'REPLAY'
            ? `IRS CHALLENGE — REPLAY! Shuttle clipped the line; ${team} retains challenge.`
            : `IRS CHALLENGE UNSUCCESSFUL! Call stands; ${team} loses a challenge.`),
        commentaryTa:
          outcome === 'SUCCESSFUL'
            ? `IRS சேலஞ்ச் வெற்றி! ${team} அணிக்கு புள்ளி — சேலஞ்ச் தக்கவைக்கப்பட்டது!`
            : outcome === 'REPLAY'
            ? `IRS சேலஞ்ச் — ரீபிளே! ${team} சேலஞ்ச் தக்கவைக்கப்பட்டது!`
            : `IRS சேலஞ்ச் தோல்வி! நடுவர் முடிவு செல்லும் — ${team} ஒரு சேலஞ்ச் இழந்தது.`,
        isHighlightWorthy: true,
        highlightLabel: 'IRS Challenge',
      };
    }
    if (type === 'CARD') {
      const card = String(payload.cardType || payload.card || 'YELLOW').toUpperCase();
      return {
        commentaryEn:
          custom ||
          (card === 'BLACK'
            ? `BLACK CARD! ${actor} (${team}) is DISQUALIFIED from the match!`
            : card === 'RED'
            ? `RED CARD FAULT! ${actor} (${team}) concedes a penalty point to the opponent!`
            : `YELLOW CARD warning issued to ${actor} (${team}) for misconduct/delay.`),
        commentaryTa:
          card === 'BLACK'
            ? `கருப்பு அட்டை! ${actor} (${team}) போட்டியிலிருந்து தகுதிநீக்கம்!`
            : card === 'RED'
            ? `சிவப்பு அட்டை! ${actor} (${team}) எதிரணிக்கு அபராதப் புள்ளி!`
            : `மஞ்சள் அட்டை எச்சரிக்கை — ${actor} (${team}).`,
        isHighlightWorthy: card !== 'YELLOW',
        highlightLabel: `${card} Card`,
      };
    }
    if (type === 'LET') {
      return {
        commentaryEn: custom || `LET called by the umpire — rally to be replayed.`,
        commentaryTa: `லெட் (LET) — ராலி மீண்டும் ஆடப்படும்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SHUTTLE_CHANGE') {
      return {
        commentaryEn: custom || `New shuttle approved and introduced into play.`,
        commentaryTa: `புதிய ஷட்டில் மாற்றப்பட்டது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'MEDICAL_TIMEOUT') {
      return {
        commentaryEn: custom || `Medical timeout requested for ${actor} (${team}).`,
        commentaryTa: `${actor} (${team}) மருத்துவ இடைவேளை.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'INTERVAL_COMPLETE') {
      return {
        commentaryEn: custom || `Interval complete — players return to court!`,
        commentaryTa: `இடைவேளை முடிந்தது — ஆட்டம் தொடர்கிறது!`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'CHANGE_ENDS_CONFIRMED') {
      return {
        commentaryEn: custom || `Players have changed ends — play resumes.`,
        commentaryTa: `வீரர்கள் பக்கம் மாறினர் — ஆட்டம் தொடர்கிறது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SERVICE_ERROR_CORRECTION') {
      return {
        commentaryEn: custom || `Umpire corrected service court error for ${team}.`,
        commentaryTa: `${team} சர்வீஸ் நிலை பிழை சரிசெய்யப்பட்டது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'NEXT_SET') {
      return {
        commentaryEn: custom || `Next game underway — previous game winner serves first!`,
        commentaryTa: `அடுத்த கேம் தொடங்கியது!`,
        isHighlightWorthy: true,
        highlightLabel: 'New Game',
      };
    }
    if (type === 'RETIREMENT' || type === 'WALKOVER' || type === 'NO_SHOW') {
      return {
        commentaryEn: custom || `${team} conceded the match (${type.replace(/_/g, ' ')}).`,
        commentaryTa: `${team} போட்டியிலிருந்து விலகினார் (${type.replace(/_/g, ' ')}).`,
        isHighlightWorthy: true,
        highlightLabel: type.replace(/_/g, ' '),
      };
    }
    if (type === 'FAULT') {
      const ft = String(payload.faultType || reason || 'FAULT').replace(/_/g, ' ');
      return {
        commentaryEn: custom || `Fault (${ft}) against ${actor} (${team}) — point to opponent.`,
        commentaryTa: `${actor} (${team}) தவறு (${ft}) — எதிரணிக்கு புள்ளி.`,
        isHighlightWorthy: false,
      };
    }
    if (type.includes('GAME_POINT') || type.includes('MATCH_POINT')) {
      return {
        commentaryEn: custom || `${type.replace(/_/g, ' ')} for ${team}!`,
        commentaryTa: `${team} அணிக்கு ${type.includes('MATCH') ? 'மேட்ச் பாயிண்ட்' : 'கேம் பாயிண்ட்'}!`,
        isHighlightWorthy: true,
        highlightLabel: type.replace(/_/g, ' '),
      };
    }
    return {
      commentaryEn: custom || `Rally won by ${actor} (${team})!`,
      commentaryTa: `அருமையான ராலி — ${actor} (${team}) புள்ளி பெற்றார்!`,
      isHighlightWorthy: false,
    };
  }

  if (sport === 'chess') {
    if (type === 'RESULT') {
      return {
        commentaryEn: custom || `RESULT: ${payload.result || '1/2-1/2'} (${payload.reason || 'CHECKMATE'}).`,
        commentaryTa: `முடிவு: ${payload.result || '1/2-1/2'} (${payload.reason || 'செக்மேட்'}).`,
        isHighlightWorthy: true,
        highlightLabel: `Result ${payload.result || ''}`,
      };
    }
    if (type === 'FLAG_FALL') {
      return {
        commentaryEn: custom || `FLAG FALL against ${team}${payload.insufficientMaterial ? ' — Draw (insufficient mating material)!' : '!'}.`,
        commentaryTa: `நேரம் முடிந்தது — ${team}${payload.insufficientMaterial ? ' (டிரா).' : '!'}`,
        isHighlightWorthy: true,
        highlightLabel: 'Flag Fall',
      };
    }
    if (type === 'ILLEGAL_MOVE') {
      return {
        commentaryEn: custom || `ILLEGAL MOVE by ${team} — arbiter applies FIDE penalty.`,
        commentaryTa: `தவறான நகர்வு — ${team} (நடுவர் அபராதம்).`,
        isHighlightWorthy: true,
        highlightLabel: 'Illegal Move',
      };
    }
    if (type === 'DRAW_CLAIM') {
      return {
        commentaryEn: custom || `DRAW CLAIM (${payload.claimType || 'AGREEMENT'}) verified by arbiter.`,
        commentaryTa: `டிரா கோரிக்கை (${payload.claimType || 'ஒப்பந்தம்'}) ஏற்றுக்கொள்ளப்பட்டது.`,
        isHighlightWorthy: true,
        highlightLabel: 'Draw',
      };
    }
    if (type === 'ARBITER_PENALTY') {
      return {
        commentaryEn: custom || `ARBITER PENALTY (${payload.penalty || 'WARNING'}) issued to ${team}.`,
        commentaryTa: `நடுவர் அபராதம் (${payload.penalty || 'எச்சரிக்கை'}) — ${team}.`,
        isHighlightWorthy: true,
        highlightLabel: 'Arbiter Penalty',
      };
    }
    if (type === 'PGN_IMPORT') {
      return {
        commentaryEn: custom || `PGN notation imported and attached to board record.`,
        commentaryTa: `PGN ஆட்டக் குறிப்பு இணைக்கப்பட்டது.`,
        isHighlightWorthy: false,
      };
    }
    return {
      commentaryEn: custom || `${team} — ${type.replace(/_/g, ' ').toLowerCase()}.`,
      commentaryTa: `${team} சதுரங்க நிகழ்வு.`,
      isHighlightWorthy: false,
    };
  }

  if (sport === 'swimming') {
    if (type === 'SWIM_RESULT') {
      const t = payload.timeSeconds != null ? `${Number(payload.timeSeconds).toFixed(2)}s` : '';
      return {
        commentaryEn: custom || `${actor} (${team}) touches the wall in ${t} (${payload.timingType || 'AUTO'})!`,
        commentaryTa: `${actor} (${team}) நேரம்: ${t}!`,
        isHighlightWorthy: true,
        highlightLabel: 'Swim Finish',
      };
    }
    if (type === 'FALSE_START') {
      return {
        commentaryEn: custom || `FALSE START! ${actor} (${team}) disqualified (one-start rule).`,
        commentaryTa: `தவறான தொடக்கம்! ${actor} (${team}) தகுதிநீக்கம்.`,
        isHighlightWorthy: true,
        highlightLabel: 'False Start DQ',
      };
    }
    if (type === 'DQ') {
      return {
        commentaryEn: custom || `DQ — ${actor} (${team}) disqualified (${payload.dqCode || 'STROKE_VIOLATION'}).`,
        commentaryTa: `தகுதிநீக்கம் — ${actor} (${team}): ${payload.dqCode || 'விதிமீறல்'}.`,
        isHighlightWorthy: true,
        highlightLabel: 'DQ',
      };
    }
    if (type === 'DNS' || type === 'DNF') {
      return {
        commentaryEn: custom || `${actor} (${team}) marked ${type}.`,
        commentaryTa: `${actor} (${team}) — ${type}.`,
        isHighlightWorthy: false,
      };
    }
    return {
      commentaryEn: custom || `${actor} (${team}) — ${type.replace(/_/g, ' ').toLowerCase()}.`,
      commentaryTa: `${actor} (${team}) நீச்சல் நிகழ்வு.`,
      isHighlightWorthy: false,
    };
  }

  if (sport === 'athletics') {
    if (type === 'TRACK_RESULT') {
      const t = payload.timeSeconds != null ? `${Number(payload.timeSeconds).toFixed(2)}s` : '';
      const w = payload.windMs != null ? ` (${payload.windMs > 2 ? 'w ' : ''}${payload.windMs > 0 ? '+' : ''}${payload.windMs} m/s)` : '';
      return {
        commentaryEn: custom || `${actor} (${team}) clocks ${t}${payload.isHandTime ? 'h' : ''}${w}!`,
        commentaryTa: `${actor} (${team}) நேரம்: ${t}${payload.isHandTime ? 'h' : ''}${w}!`,
        isHighlightWorthy: true,
        highlightLabel: 'Track Result',
      };
    }
    if (type === 'FIELD_TRIAL') {
      const mark = payload.code === 'X' ? 'FOUL (X)' : payload.code === '-' ? 'PASS (-)' : `${Number(payload.mark || 0).toFixed(2)}m`;
      return {
        commentaryEn: custom || `Field trial by ${actor} (${team}): ${mark}.`,
        commentaryTa: `${actor} (${team}) ஃபீல்ட் முயற்சி: ${mark}.`,
        isHighlightWorthy: payload.code === 'MARK',
        highlightLabel: 'Field Mark',
      };
    }
    if (type === 'VERTICAL_ATTEMPT') {
      return {
        commentaryEn: custom || `${actor} (${team}) at ${payload.height}m: ${payload.mark}.`,
        commentaryTa: `${actor} (${team}) ${payload.height}மீ முயற்சி: ${payload.mark}.`,
        isHighlightWorthy: payload.mark === 'O',
        highlightLabel: payload.mark === 'O' ? 'Cleared' : undefined,
      };
    }
    if (type === 'FALSE_START') {
      return {
        commentaryEn: custom || `FALSE START against ${actor} (${team})!`,
        commentaryTa: `${actor} (${team}) தவறான தொடக்கம் (False Start)!`,
        isHighlightWorthy: true,
        highlightLabel: 'False Start',
      };
    }
    if (['DQ', 'DNF', 'DNS'].includes(type)) {
      return {
        commentaryEn: custom || `${actor} (${team}) marked ${type} (${payload.reason || type}).`,
        commentaryTa: `${actor} (${team}) — ${type}.`,
        isHighlightWorthy: type === 'DQ',
        highlightLabel: type,
      };
    }
    return {
      commentaryEn: custom || `${actor} (${team}) — ${type.replace(/_/g, ' ').toLowerCase()}.`,
      commentaryTa: `${actor} (${team}) போட்டி நிகழ்வு.`,
      isHighlightWorthy: false,
    };
  }

  if (sport === 'hockey') {
    if (type === 'FIELD_GOAL' || type === 'GOAL') {
      return {
        commentaryEn: custom || `GOAL! ${actor} finishes cleanly from inside the circle for ${team}!`,
        commentaryTa: `கோல்! ${actor} (${team}) ஷூட்டிங் வட்டத்திலிருந்து அபார கோல்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Field Goal',
      };
    }
    if (type === 'PC_GOAL') {
      return {
        commentaryEn: custom || `PENALTY CORNER GOAL! ${actor} converts clinically for ${team}!`,
        commentaryTa: `பெனால்டி கார்னர் கோல்! ${actor} (${team}) துல்லியமாக கோல் அடித்தார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'PC Goal',
      };
    }
    if (type === 'PENALTY_STROKE_GOAL') {
      return {
        commentaryEn: custom || `PENALTY STROKE SCORED! ${actor} beats the keeper from 6.4m for ${team}!`,
        commentaryTa: `பெனால்டி ஸ்ட்ரோக் கோல்! ${actor} (${team}) 6.4மீட்டரில் இருந்து கோல்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Stroke Goal',
      };
    }
    if (type === 'PC_AWARDED' || type === 'PENALTY_CORNER') {
      return {
        commentaryEn: custom || `Penalty Corner awarded to ${team}! Defenders line up behind the back-line.`,
        commentaryTa: `${team} அணிக்கு பெனால்டி கார்னர் வழங்கப்பட்டது!`,
        isHighlightWorthy: true,
        highlightLabel: 'Penalty Corner',
      };
    }
    if (type === 'PC_SAVED') {
      return {
        commentaryEn: custom || `BRILLIANT SAVE! Goalkeeper ${actor} denies the penalty corner!`,
        commentaryTa: `அபார தடுப்பு! கோல்கீப்பர் ${actor} பெனால்டி கார்னரை தடுத்தார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'PC Save',
      };
    }
    if (type === 'PS_AWARDED' || type === 'PENALTY_STROKE') {
      return {
        commentaryEn: custom || `PENALTY STROKE awarded to ${team}!`,
        commentaryTa: `${team} அணிக்கு பெனால்டி ஸ்ட்ரோக் வழங்கப்பட்டது!`,
        isHighlightWorthy: true,
        highlightLabel: 'Penalty Stroke',
      };
    }
    if (type === 'CARD') {
      const card = String(payload.cardType || 'GREEN').toUpperCase();
      return {
        commentaryEn:
          custom ||
          (card === 'RED'
            ? `RED CARD! ${actor} (${team}) is sent off for the rest of the match!`
            : card === 'YELLOW'
            ? `YELLOW CARD! ${actor} (${team}) suspended (${payload.durationMinutes || 5} min).`
            : `GREEN CARD! ${actor} (${team}) receives a 2-minute suspension.`),
        commentaryTa:
          card === 'RED'
            ? `சிவப்பு அட்டை! ${actor} (${team}) போட்டியிலிருந்து வெளியேற்றம்!`
            : card === 'YELLOW'
            ? `மஞ்சள் அட்டை! ${actor} (${team}) ${payload.durationMinutes || 5} நிமிடம் இடைநீக்கம்.`
            : `பச்சை அட்டை! ${actor} (${team}) 2 நிமிடம் இடைநீக்கம்.`,
        isHighlightWorthy: card !== 'GREEN',
        highlightLabel: `${card} Card`,
      };
    }
    if (type === 'RELEASE_SUSPENSION') {
      return {
        commentaryEn: custom || `Suspension ended — ${actor} returns to the pitch for ${team}.`,
        commentaryTa: `இடைநீக்கம் முடிந்தது — ${actor} (${team}) மைதானத்திற்குத் திரும்பினார்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SUBSTITUTION') {
      return {
        commentaryEn: custom || `Rolling sub for ${team}: ${actor} off, ${sec} on.`,
        commentaryTa: `${team} மாற்றம்: ${actor} வெளியே, ${sec} உள்ளே.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'REFERRAL') {
      const out = String(payload.outcome || 'UNSUCCESSFUL').toUpperCase();
      return {
        commentaryEn: custom || `VIDEO REFERRAL by ${team}: ${out}!`,
        commentaryTa: `${team} வீடியோ ரெஃபரல்: ${out === 'SUCCESSFUL' ? 'வெற்றி!' : 'தோல்வி!'}`,
        isHighlightWorthy: true,
        highlightLabel: 'Video Referral',
      };
    }
    if (type === 'SHOOTOUT_GOAL') {
      return {
        commentaryEn: custom || `SHOOT-OUT GOAL! ${actor} (${team}) beats the keeper inside 8 seconds!`,
        commentaryTa: `ஷூட்-அவுட் கோல்! ${actor} (${team}) 8 விநாடியில் கோல்!`,
        isHighlightWorthy: true,
        highlightLabel: 'SO Goal',
      };
    }
    if (type === 'SHOOTOUT_MISS') {
      return {
        commentaryEn: custom || `SHOOT-OUT MISS/SAVE against ${actor} (${team})!`,
        commentaryTa: `ஷூட்-அவுட் தடுப்பு/தவறு — ${actor} (${team})!`,
        isHighlightWorthy: true,
        highlightLabel: 'SO Miss',
      };
    }
    if (type === 'NEXT_PERIOD' || type === 'END_PERIOD') {
      return {
        commentaryEn: custom || `Quarter ended — players head to the benches.`,
        commentaryTa: `கால்பகுதி முடிந்தது — இடைவேளை.`,
        isHighlightWorthy: false,
      };
    }
    return {
      commentaryEn: custom || `${actor} (${team}) — ${type.replace(/_/g, ' ').toLowerCase()}.`,
      commentaryTa: `${actor} (${team}) ஆட்டத்தில் ஈடுபட்டுள்ளார்.`,
      isHighlightWorthy: false,
    };
  }

  if (sport === 'table tennis') {
    const reason = String(payload.reason || '').toUpperCase();
    if (type === 'ACE' || reason === 'ACE') {
      return {
        commentaryEn: custom || `SERVICE ACE! ${actor} deceives the receiver with wicked spin for ${team}!`,
        commentaryTa: `சர்வீஸ் ஏஸ்! ${actor} (${team}) சுழல் பந்து நேரடி புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Service Ace',
      };
    }
    if (reason === 'FOREHAND_WINNER') {
      return {
        commentaryEn: custom || `THUNDERING FOREHAND LOOP by ${actor} (${team})!`,
        commentaryTa: `அபார ஃபோர்ஹேண்ட் வின்னர் — ${actor} (${team})!`,
        isHighlightWorthy: true,
        highlightLabel: 'FH Winner',
      };
    }
    if (reason === 'BACKHAND_WINNER') {
      return {
        commentaryEn: custom || `LIGHTNING BACKHAND FLICK by ${actor} (${team})!`,
        commentaryTa: `வேகமான பேக்ஹேண்ட் வின்னர் — ${actor} (${team})!`,
        isHighlightWorthy: true,
        highlightLabel: 'BH Winner',
      };
    }
    if (reason === 'EDGE_BALL') {
      return {
        commentaryEn: custom || `EDGE BALL! Lucky clip of the top edge gives ${team} the point!`,
        commentaryTa: `எட்ஜ் பால்! ${team} அணிக்கு அதிர்ஷ்ட புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Edge Ball',
      };
    }
    if (type === 'EXPEDITE_INTRODUCE') {
      return {
        commentaryEn: custom || `EXPEDITE SYSTEM introduced! Service alternates every point for the rest of the match.`,
        commentaryTa: `எக்ஸ்பிடைட் முறை அமல்! இனி ஒவ்வொரு புள்ளிக்கும் சர்வீஸ் மாறும்.`,
        isHighlightWorthy: true,
        highlightLabel: 'Expedite System',
      };
    }
    if (type === 'EXPEDITE_13_RETURNS') {
      return {
        commentaryEn: custom || `13 GOOD RETURNS in expedite — receiver wins the point!`,
        commentaryTa: `13 நல்ல ரிட்டர்ன்கள் — எக்ஸ்பிடைட் முறையில் ரிட்டர்னருக்கு புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: '13-Return Win',
      };
    }
    if (type === 'CARD') {
      const card = String(payload.cardType || 'YELLOW').toUpperCase();
      return {
        commentaryEn: custom || `${card} CARD issued to ${actor} (${team}) — ${payload.reason || 'conduct'}.`,
        commentaryTa: `${card} அட்டை — ${actor} (${team}).`,
        isHighlightWorthy: card !== 'YELLOW',
        highlightLabel: `${card} Card`,
      };
    }
    if (type === 'TIMEOUT') {
      return {
        commentaryEn: custom || `Time-out (60s) called by ${team} — "T" signal acknowledged.`,
        commentaryTa: `${team} 60 விநாடி டைம்-அவுட் கோரியது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'LET') {
      return {
        commentaryEn: custom || `LET called — serve replayed, score unchanged.`,
        commentaryTa: `லெட் (LET) — சர்வீஸ் மீண்டும் வீசப்படும்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SERVICE_ERROR_CORRECTION') {
      return {
        commentaryEn: custom || `Umpire corrected doubles/singles service order — score stands.`,
        commentaryTa: `சர்வீஸ் வரிசை சரிசெய்யப்பட்டது — புள்ளிகள் மாறாது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'NEXT_GAME' || type === 'NEXT_SET') {
      return {
        commentaryEn: custom || `Next game underway — ends swapped & server rotated!`,
        commentaryTa: `அடுத்த கேம் தொடங்கியது — பக்கம் மாற்றப்பட்டது!`,
        isHighlightWorthy: true,
        highlightLabel: 'New Game',
      };
    }
    if (['RETIREMENT', 'WALKOVER', 'DEFAULT', 'DISQUALIFICATION'].includes(type)) {
      return {
        commentaryEn: custom || `${team} conceded the match (${type}).`,
        commentaryTa: `${team} போட்டியிலிருந்து விலகினார் (${type}).`,
        isHighlightWorthy: true,
        highlightLabel: type,
      };
    }
    return {
      commentaryEn: custom || `Point won by ${actor} (${team})!`,
      commentaryTa: `${actor} (${team}) புள்ளி வென்றார்!`,
      isHighlightWorthy: false,
    };
  }

  if (sport === 'tennis') {
    const reason = String(payload.reason || '').toUpperCase();
    if (type === 'ACE' || reason === 'ACE') {
      return {
        commentaryEn: custom || `ACE! ${actor} blasts an untouchable serve down the line for ${team}!`,
        commentaryTa: `ஏஸ்! ${actor} (${team}) தடுக்க முடியாத சர்வீஸ் புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Ace',
      };
    }
    if (type === 'DOUBLE_FAULT' || type === 'SECOND_SERVE_FAULT') {
      return {
        commentaryEn: custom || `DOUBLE FAULT by ${actor} — free point handed to the returner.`,
        commentaryTa: `டபுள் ஃபால்ட் — ${actor} (${team}) எதிரணிக்கு புள்ளி வழங்கினார்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'FIRST_SERVE_FAULT') {
      return {
        commentaryEn: custom || `First serve fault by ${actor} — second serve to come.`,
        commentaryTa: `${actor} முதல் சர்வீஸ் தவறு — இரண்டாவது சர்வீஸ்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'WINNER' || reason.includes('WINNER')) {
      return {
        commentaryEn: custom || `CRISP WINNER by ${actor} (${reason.replace(/_/g, ' ') || 'clean strike'})!`,
        commentaryTa: `அபார வின்னர்! ${actor} (${team}) நேரடி புள்ளி வென்றார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Winner',
      };
    }
    if (type === 'UNFORCED_ERROR' || reason === 'UNFORCED_ERROR') {
      return {
        commentaryEn: custom || `Unforced error off the racquet of ${actor} (${team}).`,
        commentaryTa: `${actor} (${team}) கட்டாயமில்லாத பிழை.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'LET') {
      return {
        commentaryEn: custom || `LET called — serve clips the net cord, point replayed.`,
        commentaryTa: `லெட் (LET) — சர்வீஸ் மீண்டும் வீசப்படும்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'TIME_VIOLATION') {
      const role = String(payload.role || 'SERVER').toUpperCase();
      return {
        commentaryEn: custom || `TIME VIOLATION (${role}) issued against ${team} — serve clock exceeded.`,
        commentaryTa: `நேர விதிமீறல் (${role}) — ${team} அணிக்கு அபராதம்/எச்சரிக்கை.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'CODE_VIOLATION') {
      const r = String(payload.reason || 'CONDUCT').replace(/_/g, ' ');
      return {
        commentaryEn: custom || `CODE VIOLATION (${r}) issued against ${actor} (${team})!`,
        commentaryTa: `ஒழுங்கு விதிமீறல் (${r}) — ${actor} (${team})!`,
        isHighlightWorthy: true,
        highlightLabel: 'Code Violation',
      };
    }
    if (type === 'CHALLENGE') {
      const outcome = String(payload.outcome || 'UNSUCCESSFUL').toUpperCase();
      return {
        commentaryEn:
          custom ||
          (outcome === 'SUCCESSFUL'
            ? `HAWK-EYE CHALLENGE OVERTURNED! ${team} keeps the challenge!`
            : `HAWK-EYE CHALLENGE STANDS! ${team} loses a challenge.`),
        commentaryTa:
          outcome === 'SUCCESSFUL'
            ? `ஹாக்-ஐ சேலஞ்ச் வெற்றி! ${team} சேலஞ்ச் தக்கவைக்கப்பட்டது!`
            : `ஹாக்-ஐ சேலஞ்ச் தோல்வி! ${team} ஒரு சேலஞ்ச் இழந்தது.`,
        isHighlightWorthy: true,
        highlightLabel: 'Challenge',
      };
    }
    if (type === 'MEDICAL_TIMEOUT') {
      return {
        commentaryEn: custom || `Medical timeout (3 min) granted to ${actor} (${team}).`,
        commentaryTa: `${actor} (${team}) 3 நிமிட மருத்துவ இடைவேளை.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SUSPEND_PLAY') {
      return {
        commentaryEn: custom || `Play suspended (${payload.reason || 'WEATHER'}) — state preserved.`,
        commentaryTa: `போட்டி தற்காலிகமாக நிறுத்தப்பட்டது (${payload.reason || 'வானிலை'}).`,
        isHighlightWorthy: true,
        highlightLabel: 'Suspended',
      };
    }
    if (type === 'RESUME_PLAY') {
      return {
        commentaryEn: custom || `Players return to court — match resumed!`,
        commentaryTa: `வீரர்கள் மைதானத்திற்குத் திரும்பினர் — ஆட்டம் மீண்டும் தொடங்கியது!`,
        isHighlightWorthy: true,
        highlightLabel: 'Resumed',
      };
    }
    if (type === 'RETIREMENT' || type === 'WALKOVER' || type === 'DEFAULT') {
      return {
        commentaryEn: custom || `${team} concedes the match (${type}).`,
        commentaryTa: `${team} போட்டியிலிருந்து விலகினார் (${type}).`,
        isHighlightWorthy: true,
        highlightLabel: type,
      };
    }
    return {
      commentaryEn: custom || `Point won by ${actor} (${team})!`,
      commentaryTa: `${actor} (${team}) புள்ளி வென்றார்!`,
      isHighlightWorthy: false,
    };
  }

  if (sport === 'volleyball') {
    if (type === 'ACE') {
      return {
        commentaryEn: custom || `SERVICE ACE! ${actor} rockets an unreturnable serve for ${team}!`,
        commentaryTa: `சர்வீஸ் ஏஸ்! ${actor} (${team}) தடுக்க முடியாத சர்வீஸ் புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Service Ace',
      };
    }
    if (type === 'BLOCK') {
      return {
        commentaryEn: custom || `MONSTER BLOCK! ${actor} shuts the net down cleanly for ${team}!`,
        commentaryTa: `சுவர் போன்ற பிளாக்! ${actor} (${team}) எதிரணியை தடுத்தார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Block',
      };
    }
    if (type === 'ATTACK_KILL' || type.includes('SPIKE')) {
      return {
        commentaryEn: custom || `POWER SPIKE by ${actor} — crisp point for ${team}!`,
        commentaryTa: `பவர் ஸ்பைக்! ${actor} (${team}) அபார புள்ளி!`,
        isHighlightWorthy: true,
        highlightLabel: 'Attack Kill',
      };
    }
    if (type === 'LIBERO_REPLACE') {
      return {
        commentaryEn: custom || `LIBERO REPLACEMENT (${team}): ${sec} replaces ${actor} in the back row.`,
        commentaryTa: `லிபரோ மாற்றம் (${team}): ${actor} பதிலாக ${sec} பின் வரிசையில் இறங்குகிறார்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SUBSTITUTION') {
      return {
        commentaryEn: custom || `SUBSTITUTION (${team}): ${sec} comes on for ${actor}.`,
        commentaryTa: `வீரர் மாற்றம் (${team}): ${actor} பதிலாக ${sec} இறங்குகிறார்.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'TIMEOUT') {
      return {
        commentaryEn: custom || `30s Time-out called by ${team}.`,
        commentaryTa: `${team} அணி 30 வினாடி நேர இடைவேளை எடுத்தது.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'SANCTION') {
      const s = String(payload.sanctionType || 'YELLOW').toUpperCase();
      return {
        commentaryEn: custom || `SANCTION (${s}) on ${actor} (${team})${s === 'RED' ? ' — point & service awarded to opponent!' : '.'}`,
        commentaryTa: `நடவடிக்கை (${s}) — ${actor} (${team})${s === 'RED' ? ' — எதிரணிக்கு புள்ளி & சர்வீஸ்!' : '.'}`,
        isHighlightWorthy: s !== 'YELLOW',
      };
    }
    if (type === 'CHALLENGE') {
      return {
        commentaryEn: custom || `VIDEO CHALLENGE (${team}): ${payload.outcome || 'COMPLETED'}.`,
        commentaryTa: `வீடியோ சவால் (${team}): ${payload.outcome || 'முடிவு'}.`,
        isHighlightWorthy: true,
      };
    }
    if (['FAULT', 'POSITIONAL_FAULT', 'ROTATION_FAULT', 'NET_TOUCH', 'DOUBLE_CONTACT', 'FOUR_HITS', 'ATTACK_ERROR', 'SERVICE_ERROR'].includes(type)) {
      return {
        commentaryEn: custom || `${type.replace(/_/g, ' ')} (${team}) — +1 point to opponent.`,
        commentaryTa: `${type.replace(/_/g, ' ')} தவறு (${team}) — எதிரணிக்கு +1 புள்ளி.`,
        isHighlightWorthy: false,
      };
    }
    if (type === 'NEXT_SET') {
      return {
        commentaryEn: custom || 'Set complete — next set underway!',
        commentaryTa: 'செட் நிறைவு — அடுத்த செட் தொடங்கியது!',
        isHighlightWorthy: true,
      };
    }
    if (type === 'FORFEIT') {
      return {
        commentaryEn: custom || `FORFEIT: Match awarded against ${team}.`,
        commentaryTa: `போட்டி கைவிடப்பட்டது (${team}) — எதிரணிக்கு வெற்றி.`,
        isHighlightWorthy: true,
      };
    }
    if (type === 'DIG' || type === 'ASSIST' || type === 'RECEPTION') {
      return {
        commentaryEn: custom || `${type} by ${actor} (${team}).`,
        commentaryTa: `${actor} (${team}) ${type}.`,
        isHighlightWorthy: false,
      };
    }
    return {
      commentaryEn: custom || `Point for ${team}${actor ? ` (${actor})` : ''}!`,
      commentaryTa: `${team} அணிக்கு புள்ளி${actor ? ` (${actor})` : ''}!`,
      isHighlightWorthy: false,
    };
  }

  // Basketball (FIBA 5v5 & 3x3)
  if (type === 'THREE_POINTER' || type === 'ARC_2PT') {
    return {
      commentaryEn: custom || `FROM DOWNTOWN! ${actor} (${team}) drains the ${type === 'ARC_2PT' ? '2-pointer' : '3-pointer'}!`,
      commentaryTa: `தூரத்திலிருந்து ${type === 'ARC_2PT' ? '2-பாயிண்டர்' : '3-பாயிண்டர்'}! ${actor} (${team}) துல்லியமான ஷாட்!`,
      isHighlightWorthy: true,
      highlightLabel: type === 'ARC_2PT' ? '2PT Arc' : '3-Pointer',
    };
  }
  if (type === 'TWO_POINTER' || type === 'ARC_1PT') {
    return {
      commentaryEn: custom || `${actor} (${team}) finishes cleanly for +${type === 'ARC_1PT' ? 1 : 2} PT!`,
      commentaryTa: `${actor} (${team}) +${type === 'ARC_1PT' ? 1 : 2} புள்ளி சேர்த்தார்!`,
      isHighlightWorthy: false,
    };
  }
  if (type === 'FREE_THROW') {
    return {
      commentaryEn: custom || `FREE THROW MADE! ${actor} (${team}) converts from the stripe (+1).`,
      commentaryTa: `ஃப்ரீ த்ரோ கோல்! ${actor} (${team}) +1 புள்ளி பெற்றார்.`,
      isHighlightWorthy: false,
    };
  }
  if (type === 'TWO_MISS' || type === 'THREE_MISS' || type === 'FT_MISS') {
    const lbl = type === 'THREE_MISS' ? '3PT' : type === 'FT_MISS' ? 'Free throw' : '2PT';
    return {
      commentaryEn: custom || `${lbl} missed by ${actor} (${team}).`,
      commentaryTa: `${actor} (${team}) அடித்த ${lbl} தவறியது.`,
      isHighlightWorthy: false,
    };
  }
  if (type === 'AND_ONE') {
    return {
      commentaryEn: custom || `AND-ONE! ${actor} (${team}) scores through contact + earns 1 free throw!`,
      commentaryTa: `ஆண்ட்-ஒன்! ${actor} (${team}) புள்ளியுடன் 1 ஃப்ரீ த்ரோ வாய்ப்பையும் பெற்றார்!`,
      isHighlightWorthy: true,
      highlightLabel: 'And-One',
    };
  }
  if (type === 'BUZZER_BEATER') {
    const valid = payload.releasedBeforeBuzzer !== false;
    return {
      commentaryEn: custom || (valid ? `BUZZER BEATER! ${actor} (${team}) beats the horn!` : `Shot waved off — released after the buzzer!`),
      commentaryTa: valid ? `பஸர் பீட்டர்! ${actor} (${team}) இறுதி வினாடியில் அபார ஷாட்!` : `நேரம் முடிந்த பிறகு வீசப்பட்டதால் புள்ளி இல்லை.`,
      isHighlightWorthy: valid,
      highlightLabel: valid ? 'Buzzer Beater' : undefined,
    };
  }
  if (type === 'GOALTENDING') {
    return {
      commentaryEn: custom || `GOALTENDING called! Basket awarded to ${team}.`,
      commentaryTa: `கோல்டெண்டிங்! ${team} அணிக்கு புள்ளி வழங்கப்பட்டது.`,
      isHighlightWorthy: true,
    };
  }
  if (type === 'REBOUND' || type === 'ASSIST' || type === 'STEAL' || type === 'BLOCK' || type === 'TURNOVER' || type === 'SHOT_CLOCK_VIOLATION') {
    const map: Record<string, { en: string; ta: string }> = {
      REBOUND: { en: `${payload.type === 'OFF' ? 'Offensive' : 'Defensive'} rebound by ${actor} (${team}).`, ta: `${actor} (${team}) ரீபவுண்ட் பிடித்தார்.` },
      ASSIST: { en: `Crisp assist by ${actor} (${team}).`, ta: `${actor} (${team}) அழகான அசிஸ்ட்!` },
      STEAL: { en: `STEAL by ${actor} (${team})! Fast-break opportunity.`, ta: `${actor} (${team}) பந்தை பறித்தார் (Steal)!` },
      BLOCK: { en: `HUGE BLOCK by ${actor} (${team})!`, ta: `${actor} (${team}) அபார பிளாக்!` },
      TURNOVER: { en: `Turnover by ${actor} (${team}).`, ta: `${actor} (${team}) டர்ன்ஓவர்.` },
      SHOT_CLOCK_VIOLATION: { en: `SHOT CLOCK VIOLATION (${team}) — turnover.`, ta: `ஷாட் கிளாக் விதிமீறல் (${team}) — டர்ன்ஓவர்.` },
    };
    return { commentaryEn: custom || map[type].en, commentaryTa: map[type].ta, isHighlightWorthy: type === 'BLOCK' || type === 'STEAL' };
  }
  if (type.includes('FOUL')) {
    const lblTa =
      type === 'DISQUALIFYING_FOUL'
        ? 'வெளியேற்ற பவுல் (Disqualifying)'
        : type === 'UNSPORTSMANLIKE_FOUL'
        ? 'அன்ஸ்போர்ட்ஸ்மேன்லைக் பவுல்'
        : type === 'TECHNICAL_FOUL'
        ? 'டெக்னிக்கல் பவுல்'
        : 'பர்சனல் பவுல்';
    return {
      commentaryEn: custom || `${type.replace(/_/g, ' ')} called on ${actor} (${team}).`,
      commentaryTa: `${actor} (${team}) மீது ${lblTa} அறிவிப்பு.`,
      isHighlightWorthy: type === 'UNSPORTSMANLIKE_FOUL' || type === 'DISQUALIFYING_FOUL',
    };
  }
  if (type === 'TIMEOUT' || type === 'SUBSTITUTION' || type === 'POSSESSION_ARROW' || type === 'IRS_REVIEW' || type === 'NEXT_QUARTER' || type === 'HALF_TIME' || type === 'OVERTIME') {
    const m: Record<string, { en: string; ta: string }> = {
      TIMEOUT: { en: `Time-out called by ${team}.`, ta: `${team} அணி நேர இடைவேளை எடுத்தது.` },
      SUBSTITUTION: { en: `SUB (${team}): ${sec} replaces ${actor}.`, ta: `மாற்றம் (${team}): ${actor} பதிலாக ${sec} இறங்குகிறார்.` },
      POSSESSION_ARROW: { en: `Alternating possession arrow flipped.`, ta: `பொஸஷன் அம்புக்குறி மாற்றப்பட்டது.` },
      IRS_REVIEW: { en: `IRS / Challenge (${payload.checkType || 'REVIEW'}): ${payload.outcome || 'DONE'}.`, ta: `IRS ஆய்வு (${payload.checkType || 'ஆய்வு'}): ${payload.outcome || 'முடிந்தது'}.` },
      NEXT_QUARTER: { en: 'Next quarter underway.', ta: 'அடுத்த கால்பகுதி (Quarter) தொடங்கியது.' },
      HALF_TIME: { en: 'Half-time break.', ta: 'இடைவேளை நேரம்.' },
      OVERTIME: { en: 'OVERTIME period underway!', ta: 'ஓவர்டைம் ஆட்டம் தொடங்கியது!' },
    };
    return { commentaryEn: custom || m[type].en, commentaryTa: m[type].ta, isHighlightWorthy: type === 'OVERTIME' || type === 'IRS_REVIEW' };
  }
  return {
    commentaryEn: custom || `${actor} (${team}) converts ${val || 1} point(s) cleanly on the break!`,
    commentaryTa: `${actor} (${team}) ${val || 1} புள்ளி(கள்) சேர்த்தார்!`,
    isHighlightWorthy: val >= 2,
    highlightLabel: val >= 2 ? `${val}PT Basket` : undefined,
  };
}
