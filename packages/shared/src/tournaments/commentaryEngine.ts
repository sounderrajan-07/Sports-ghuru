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
    if (type.includes('GOAL') && !type.includes('OWN')) {
      const ast = input.secondaryActorName ? ` (Assist: ${input.secondaryActorName})` : '';
      const astTa = input.secondaryActorName ? ` (பாஸ்: ${input.secondaryActorName})` : '';
      return {
        commentaryEn: custom || `GOOOAAAL! ${actor} rifles it into the net for ${team}${ast}!`,
        commentaryTa: `கோல்!! ${actor} அசத்தலாக வலையில் தள்ளினார் — ${team}${astTa}!`,
        isHighlightWorthy: true,
        highlightLabel: 'Goal',
      };
    }
    if (type.includes('RED_CARD') || type.includes('SECOND_YELLOW')) {
      return {
        commentaryEn: custom || `RED CARD! ${actor} is sent off — ${team} down a player!`,
        commentaryTa: `ரெட் கார்டு! ${actor} மைதானத்தை விட்டு வெளியேற்றப்பட்டார்!`,
        isHighlightWorthy: true,
        highlightLabel: 'Red Card',
      };
    }
    if (type.includes('YELLOW_CARD')) {
      return {
        commentaryEn: custom || `YELLOW CARD shown to ${actor} for a late challenge.`,
        commentaryTa: `${actor} க்கு மஞ்சள் அட்டை எச்சரிக்கை.`,
        isHighlightWorthy: false,
      };
    }
    if (type.includes('SUBSTITUTION')) {
      return {
        commentaryEn: custom || `SUBSTITUTION (${team}): ${sec} comes on to replace ${actor}.`,
        commentaryTa: `வீரர் மாற்றம் (${team}): ${actor} பதிலாக ${sec} களம் இறங்குகிறார்.`,
        isHighlightWorthy: false,
      };
    }
    return {
      commentaryEn: custom || `${type.replace(/_/g, ' ')}: ${actor} involved in key play for ${team}.`,
      commentaryTa: `${team} அணி சார்பில் ${actor} முக்கிய ஆட்டத்தில் ஈடுபட்டுள்ளார்.`,
      isHighlightWorthy: type.includes('PENALTY'),
    };
  }

  if (sport === 'badminton') {
    const isSmash = type.includes('SMASH') || String(payload.shotType || '').toUpperCase().includes('SMASH');
    const isBig = isSmash || type.includes('GAME_POINT') || type.includes('MATCH_POINT');
    return {
      commentaryEn:
        custom ||
        (isSmash
          ? `THUNDERING SMASH WINNER! ${actor} puts the shuttle away cleanly for ${team}!`
          : `Rally won by ${actor} (${team}) — ${type.replace(/_/g, ' ').toLowerCase()}!`),
      commentaryTa:
        isSmash
          ? `வேகமான ஸ்மாஷ்! ${actor} (${team}) நேரடி புள்ளி வென்றார்!`
          : `அருமையான ராலி — ${actor} (${team}) புள்ளி பெற்றார்!`,
      isHighlightWorthy: isBig,
      highlightLabel: isBig ? (isSmash ? 'Smash Winner' : type.replace(/_/g, ' ')) : undefined,
    };
  }

  if (sport === 'volleyball') {
    const isBig = type.includes('SPIKE') || type.includes('BLOCK') || type.includes('ACE');
    return {
      commentaryEn:
        custom ||
        (type.includes('ACE')
          ? `SERVICE ACE! ${actor} rockets an unreturnable serve for ${team}!`
          : type.includes('BLOCK')
            ? `MONSTER BLOCK! ${actor} shuts the net down cleanly for ${team}!`
            : `POWER SPIKE by ${actor} — crisp point for ${team}!`),
      commentaryTa:
        type.includes('ACE')
          ? `சர்வீஸ் ஏஸ்! ${actor} (${team}) தடுக்க முடியாத சர்வீஸ் புள்ளி!`
          : type.includes('BLOCK')
            ? `சுவர் போன்ற பிளாக்! ${actor} (${team}) எதிரணியை தடுத்தார்!`
            : `பவர் ஸ்பைக்! ${actor} (${team}) அபார புள்ளி!`,
      isHighlightWorthy: isBig,
      highlightLabel: isBig ? type.replace(/_/g, ' ') : undefined,
    };
  }

  // Basketball
  if (val === 3 || type.includes('THREE')) {
    return {
      commentaryEn: custom || `FROM DOWNTOWN FOR THREE! ${actor} drills the 3-pointer for ${team}!`,
      commentaryTa: `தூரத்திலிருந்து 3-பாயிண்டர்! ${actor} (${team}) துல்லியமான ஷாட்!`,
      isHighlightWorthy: true,
      highlightLabel: '3-Pointer',
    };
  }
  if (type.includes('FOUL')) {
    return {
      commentaryEn: custom || `FOUL called on ${actor} (${team}) — clock stops cleanly.`,
      commentaryTa: `${actor} (${team}) மீது பவுல் அறிவிப்பு.`,
      isHighlightWorthy: false,
    };
  }
  return {
    commentaryEn: custom || `${actor} (${team}) converts ${val || 1} point(s) cleanly on the break!`,
    commentaryTa: `${actor} (${team}) ${val || 1} புள்ளி(கள்) சேர்த்தார்!`,
    isHighlightWorthy: val >= 2,
    highlightLabel: val >= 2 ? `${val}PT Basket` : undefined,
  };
}
