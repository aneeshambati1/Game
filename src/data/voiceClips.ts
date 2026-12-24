export interface VoiceClipEntry {
  id: string;
  file: string;
  durationSec: number;
  isAI: boolean;
  difficulty: 1 | 2 | 3;
  transcript: string;
  /** Shown ONLY after the player answers. */
  credit: string;
  license: string;
  sourceUrl: string | null;
  tell: string | null;
}

/**
 * Balanced 50/50 pool of authentic pre-2020 Public Domain human voice recordings
 * and AI-generated speech clips, identically normalized (-16 LUFS, 24kHz mono 64kbps MP3).
 */
export const VOICE_CLIPS: readonly VoiceClipEntry[] = [
  // ---- HUMAN: Pre-2020 Public Domain LibriVox volunteer readers ----
  {
    id: 'voice-human-school',
    file: '/media/voice/voice-human-school.mp3',
    durationSec: 8.02,
    isAI: false,
    difficulty: 2,
    transcript:
      'In order to find out how much gold is contained in a given vein of quartz, it is not necessary to uncover all the ore and extract and weigh every particle.',
    credit: 'LibriVox volunteer reading "The Intelligence of School Children" (2017)',
    license: 'Public Domain (CC0 / PDM)',
    sourceUrl: 'https://archive.org/details/intelligenceschoolchildren_1702_librivox',
    tell: null,
  },
  {
    id: 'voice-human-braddon',
    file: '/media/voice/voice-human-braddon.mp3',
    durationSec: 7.37,
    isAI: false,
    difficulty: 2,
    transcript:
      'A winding road with a coppice on one side and a steep bank topped by a straggling hedge where the blackberry leaves are still...',
    credit: 'LibriVox volunteer reading "Just As I Am" (2019)',
    license: 'Public Domain (CC0 / PDM)',
    sourceUrl: 'https://archive.org/details/just_as_i_am_1905_librivox',
    tell: null,
  },
  {
    id: 'voice-human-lincoln',
    file: '/media/voice/voice-human-lincoln.mp3',
    durationSec: 6.17,
    isAI: false,
    difficulty: 1,
    transcript: 'Chapter one. Abraham Lincoln was born in Kentucky on the 12th...',
    credit: 'LibriVox volunteer reading Charles Godfrey Leland (2017)',
    license: 'Public Domain (CC0 / PDM)',
    sourceUrl: 'https://archive.org/details/abrahamlincolnandtheabolitionofslavery_1706_librivox',
    tell: null,
  },
  {
    id: 'voice-human-nursery',
    file: '/media/voice/voice-human-nursery.mp3',
    durationSec: 6.65,
    isAI: false,
    difficulty: 1,
    transcript:
      'There was an old woman tossed up in a basket, ninety times as high as the moon; and where...',
    credit: 'LibriVox volunteer reading "In the Nursery of My Bookhouse" (2012)',
    license: 'Public Domain (CC0 / PDM)',
    sourceUrl: 'https://archive.org/details/inthenursery_1210_librivox',
    tell: null,
  },
  {
    id: 'voice-human-invasion',
    file: '/media/voice/voice-human-invasion.mp3',
    durationSec: 6.86,
    isAI: false,
    difficulty: 3,
    transcript:
      '...despair of the country ever becoming alive to the danger of the unpreparedness of our present position until...',
    credit: 'LibriVox volunteer reading William Le Queux (2011)',
    license: 'Public Domain (CC0 / PDM)',
    sourceUrl: 'https://archive.org/details/invasion_1106_librivox',
    tell: null,
  },
  {
    id: 'voice-human-nasa-crew',
    file: '/media/voice/voice-human-nasa-crew.mp3',
    durationSec: 9.86,
    isAI: false,
    difficulty: 2,
    transcript:
      'The, uh, where we are now is moving out of the assembly phase and into the more extensive science phase because of the addition of STS-135.',
    credit: 'NASA Expedition 28 preflight crew news conference (2011)',
    license: 'Public Domain Mark 1.0',
    sourceUrl: 'https://archive.org/details/Exp28PreflightCrewNewsConference',
    tell: null,
  },
  {
    id: 'voice-human-sharla',
    file: '/media/voice/voice-human-sharla.mp3',
    durationSec: 8.66,
    isAI: false,
    difficulty: 1,
    transcript:
      "Twenty minutes? And do you guys live around here or... Okay, so it's not as bad as some people who came from all the way across the state. Yeah, uh, no.",
    credit: 'Street interview with Sharla by Ilya Haykinson (2007)',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:2007-07-15_-_Kwik-E-Mart_Interview_-_Sharla.ogg',
    tell: null,
  },
  {
    id: 'voice-human-william',
    file: '/media/voice/voice-human-william.mp3',
    durationSec: 9.86,
    isAI: false,
    difficulty: 1,
    transcript:
      'Why are you standing here in line today? Uh, just to see what all the hype is about. Have you heard about the fact that they transformed some of the 7-Elevens into Kwik-E-Marts? I heard about it from a friend, yes.',
    credit: 'Street interview with William by Ilya Haykinson (2007)',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:2007-07-15_-_Kwik-E-Mart_Interview_-_William.ogg',
    tell: null,
  },
  {
    id: 'voice-human-wsis',
    file: '/media/voice/voice-human-wsis.mp3',
    durationSec: 8.06,
    isAI: false,
    difficulty: 3,
    transcript:
      'Their requirements are completely different. They were established for different purposes and they have a different history.',
    credit: 'Markus Beckedahl interview with Richard Stallman at WSIS (2005)',
    license: 'CC BY 2.5',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:051122_Interview_with_Richard_Stallman_at_WSIS.ogg',
    tell: null,
  },
  {
    id: 'voice-human-kitchen',
    file: '/media/voice/voice-human-kitchen.mp3',
    durationSec: 9.26,
    isAI: false,
    difficulty: 3,
    transcript:
      'Beef, which has firmer and larger fibers than mutton, is harder to digest on that account, but it contains an excess of strengthening elements...',
    credit: 'LibriVox volunteer reading "Twenty-Five Cent Dinners" (2018)',
    license: 'Public Domain Mark 1.0',
    sourceUrl: 'https://archive.org/details/twenty-five_cent_dinners_1812_librivox',
    tell: null,
  },

  // ---- AI: Neural text-to-speech clips identically encoded ----
  {
    id: 'voice-ai-quartz',
    file: '/media/voice/voice-ai-quartz.mp3',
    durationSec: 10.94,
    isAI: true,
    difficulty: 2,
    transcript:
      'Before a glassmaker pours molten sand into an iron mould, the furnace floor has to sit evenly at twelve hundred degrees for several hours.',
    credit: 'Synthetic speech (Gemini 3.8 Flash Lite TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Uniform pitch floor and frictionless consonant transitions from neural synthesis.',
  },
  {
    id: 'voice-ai-hedgerow',
    file: '/media/voice/voice-ai-hedgerow.mp3',
    durationSec: 9.38,
    isAI: true,
    difficulty: 3,
    transcript:
      'A narrow gravel lane runs beside the orchard wall, where the wet clover still holds tiny drops of rain long after noon.',
    credit: 'Synthetic speech (Gemini 3.8 Flash TTS with scripted breath)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Scripted synthetic breath mid-sentence, yet zero microphone room tone between words.',
  },
  {
    id: 'voice-ai-ledger',
    file: '/media/voice/voice-ai-ledger.mp3',
    durationSec: 8.42,
    isAI: true,
    difficulty: 2,
    transcript:
      'Harbour pilots used to carry a small brass plumb line in their coat pocket to check tide drift whenever winter fog rolled past the breakwater.',
    credit: 'Synthetic speech (Gemini 3.8 Flash Lite TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Mechanically even cadence across clauses and zero natural plosive air bursts.',
  },
  {
    id: 'voice-ai-tea',
    file: '/media/voice/voice-ai-tea.mp3',
    durationSec: 5.26,
    isAI: true,
    difficulty: 3,
    transcript:
      'Honestly, I almost forgot the spare keys on the kitchen table before locking the front porch door behind us.',
    credit: 'Synthetic speech (Gemini 3.8 Flash TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Casual phrasing with an artificially placed breath and studio-flat silence floor.',
  },
  {
    id: 'voice-ai-clock',
    file: '/media/voice/voice-ai-clock.mp3',
    durationSec: 6.72,
    isAI: true,
    difficulty: 1,
    transcript:
      'Every mechanical tower clock slows down slightly during freezing nights unless the counterweight chain gets oiled ahead of December.',
    credit: 'Synthetic speech (Gemini 3.8 Flash Lite TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Overly crisp diction and consistent syllable rhythm across every stressed word.',
  },
  {
    id: 'voice-ai-briefing',
    file: '/media/voice/voice-ai-briefing.mp3',
    durationSec: 8.93,
    isAI: true,
    difficulty: 3,
    transcript:
      'Where we stand right now is finishing up the winter sensor calibration so the afternoon test window stays on schedule.',
    credit: 'Synthetic speech (Gemini 3.8 Flash TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Conversational phrasing paired with a clean digital noise floor and no room echo.',
  },
  {
    id: 'voice-ai-street',
    file: '/media/voice/voice-ai-street.mp3',
    durationSec: 6.94,
    isAI: true,
    difficulty: 2,
    transcript:
      'Yeah, honestly we just walked over from the corner bakery because everybody kept talking about how long the line got today.',
    credit: 'Synthetic speech (Gemini 3.8 Flash TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Relaxed street-interview script delivered without genuine ambient outdoor acoustics.',
  },
  {
    id: 'voice-ai-forum',
    file: '/media/voice/voice-ai-forum.mp3',
    durationSec: 8.78,
    isAI: true,
    difficulty: 2,
    transcript:
      'Their standards are completely separate from ours. They were drawn up for highway bridges rather than wooden footpaths along the canal.',
    credit: 'Synthetic speech (Gemini 3.8 Flash Lite TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Smooth panel-Q&A cadence with uniform formant stability across both sentences.',
  },
  {
    id: 'voice-ai-workshop',
    file: '/media/voice/voice-ai-workshop.mp3',
    durationSec: 9.0,
    isAI: true,
    difficulty: 1,
    transcript:
      'Seasoned maple resists warping far better than green pine when humidity shifts, even though it takes twice as long to plane by hand.',
    credit: 'Synthetic speech (Gemini 3.8 Flash Lite TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Polished narration pacing with zero micro-hesitations or mouth clicks between clauses.',
  },
  {
    id: 'voice-ai-observatory',
    file: '/media/voice/voice-ai-observatory.mp3',
    durationSec: 9.0,
    isAI: true,
    difficulty: 3,
    transcript:
      'Once the upper shutter slides open at dusk it takes roughly twenty minutes for the brass mirror frame to cool to outside air.',
    credit: 'Synthetic speech (Gemini 3.8 Flash TTS)',
    license: 'Generated for Beat the Forger',
    sourceUrl: null,
    tell: 'Generated breath pause mid-sentence contrasted against synthetic vowel resonance.',
  },
];
