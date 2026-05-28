/**
 * Pattern evaluation script — compares keyword classification vs LLM classification.
 * Use this to surface keyword gaps and inform new patterns.
 *
 * Usage:
 *   GEMINI_API_KEY=... node test-eval.mjs "post text here"
 *   GEMINI_API_KEY=... node test-eval.mjs --file posts.txt   (one post per line, or --- separator)
 *   GEMINI_API_KEY=... node test-eval.mjs                    (runs built-in eval cases)
 *
 * Reading the output:
 *   ✓ match          — keyword and LLM agree
 *   ~ category diff  — both say nudge but disagree on category (keyword misfire or gap)
 *   ✗ keyword miss   — LLM caught it, keywords didn't (add patterns)
 *   ✗ false positive — keywords triggered, LLM says skip (consider tightening patterns)
 *
 * The summary at the end shows which categories have the most keyword gaps.
 * Use those to prioritise where to add patterns in main.ts / patterns.md.
 */

import { readFileSync } from 'fs';

const apiKey = process.env.GEMINI_API_KEY;
const model  = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

if (!apiKey) {
  console.error('Error: set GEMINI_API_KEY env var');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Keyword patterns — keep in sync with main.ts
// ---------------------------------------------------------------------------

const THERAPY_RELATIONSHIP_PATTERNS = [
  /\bmy\s+therapist\b/i,
  /\bmy\s+counselor\b/i,
  /\bmy\s+counsellor\b/i,
  /\bmy\s+shrink\b/i,
  /\bmy\s+psych(ologist|iatrist)?\b/i,
  /\bmy\s+analyst\b/i,
  /\bmy\s+T\b/i,
  /\bmy\s+tdoc\b/i,
  /\bmy\s+provider\b/i,
  /\bin\s+(my\s+)?session(s)?\b/i,
  /\bin\s+(my\s+)?therapy\b/i,
  /\bgoing\s+to\s+(group\s+)?therapy\b/i,
  /\bgroup\s+therapy\s+(sessions?|for|with\b)/i,
  /\bin\s+treatment\b/i,
  /\bmy\s+mental\s+health\s+(professional|provider|doc|doctor)\b/i,
  /\bthe\s+(therapist|counselor)\s+I\s+(see|work\s+with|have)\b/i,
  /\b(seeing|working\s+with)\s+a\s+(therapist|counselor)\b/i,
  /\bmy\s+session\b/i,
  /\b(drove|drive|driving)\s+to\s+therapy\b/i,
  /\bour\s+session\b/i,
];

const OUTSOURCING_PATTERNS = [
  // Can't/won't say it
  { re: /\b(can'?t|cannot|couldn'?t|won'?t|afraid to|scared to|don'?t want to)\s+(tell|say|bring(?:\s+\w+)?\s+up|bring up|mention|talk to|share with|be honest with|admit to)\b/i, category: 'cant_say' },
  { re: /\bcan'?t\s+bring\s+myself\s+to\b/i, category: 'cant_say' },
  { re: /\bhard(er)?\s+(for me\s+)?to\s+(say|tell|admit|bring up|open up|be honest|share)\b/i, category: 'cant_say' },
  { re: /\bdon'?t\s+know\s+how\s+to\s+(say|tell|bring|talk about|bring up)\b/i, category: 'cant_say' },
  { re: /\bnever\s+(told|said|mentioned|brought\s+up|admitted)\b/i, category: 'withheld' },
  { re: /\bhaven'?t\s+(told|said|mentioned|brought\s+up|admitted|been\s+honest|shared)\b/i, category: 'withheld' },

  // Not disclosing
  { re: /\blied\s+to\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych)/i, category: 'withheld' },
  { re: /\bhiding\s+(it|this|something|that)\s+from\s+(my\s+)?(therapist|counselor|T\b)/i, category: 'hiding' },
  { re: /\bkeep(ing)?\s+(it|this|that)\s+(from|a\s+secret\s+from|hidden\s+from)\s+(my\s+)?(therapist|counselor|T\b)/i, category: 'hiding' },
  { re: /\b(haven'?t|not)\s+been\s+(fully\s+)?(honest|open|transparent|forthcoming)\b/i, category: 'withheld' },
  { re: /\bholding\s+(back|it|this)\b/i, category: 'withheld' },
  { re: /\bdon'?t\s+(actually|fully|really)\s+tell\b/i, category: 'withheld' },

  // Considering leaving
  { re: /\bthinking\s+(about|of)\s+(quitting|leaving|stopping|ending|dropping)\s+(therapy|sessions|treatment)\b/i, category: 'leaving' },
  { re: /\b(should\s+I|thinking\s+(about|of))\s+(switch|chang)(ing|e)\s+(therapist|counselor)\b/i, category: 'leaving' },
  { re: /\bwant\s+to\s+find\s+(a\s+)?new\s+(therapist|counselor)\b/i, category: 'leaving' },
  { re: /\bconsidering\s+(leaving|quitting|stopping|switching|changing)\s+(therapy|therapist|counselor)\b/i, category: 'leaving' },

  // Unspoken feelings about therapist
  { re: /\b(don'?t|doesn'?t)\s+think\s+(my|he|she|they)\s+(get|gets|understand|understands|know|knows|care|cares)\b/i, category: 'dismissed' },
  { re: /\bfeel(s)?\s+like\s+(my|he|she|they)\s+(don'?t|doesn'?t|isn'?t|aren'?t|is|are)\b/i, category: 'dismissed' },
  { re: /\b(angry|frustrated|annoyed|disappointed|hurt|resentful|irritated|bothered)\s+(at|with|about|by)\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych|T\b)/i, category: 'frustrated' },
  { re: /\b(angry|frustrated|annoyed|hurt|resentful)\s+(at|with|about|by)\s+(him|her|them)\s+(but|and|yet)\b/i, category: 'frustrated' },
  { re: /\bwish\s+(my\s+)?(therapist|counselor|he|she|they)\s+(would|could|knew|understood)\b/i, category: 'dismissed' },
  { re: /\bdon'?t\s+feel\s+(safe|comfortable|heard|seen|understood|validated)\s+(in\s+)?(session|therapy|with)\b/i, category: 'dismissed' },

  // Outsourcing processing
  { re: /\bprocessing\s+(this|it|everything)\s+(here|online|on\s+reddit|outside)\b/i, category: 'withheld' },
  { re: /\b(easier|better|safer)\s+to\s+(say|talk about|process|vent)\s+(here|online|this)\b/i, category: 'withheld' },
  { re: /\bcan'?t\s+(say|talk about)\s+(this|it)\s+(in\s+)?(session|therapy|to\s+my)\b/i, category: 'cant_say' },

  // Hiding / afraid therapist will find out
  { re: /\btrying\s+to\s+hide\b/i, category: 'hiding' },
  { re: /\bi'?m\s+hiding\b/i, category: 'hiding' },
  { re: /\b(afraid|scared|worried)\s+(he|she|they|him|her|them)\s+(will|would|might|could|'?ll)\s+know\b/i, category: 'hiding' },
  { re: /\bdon'?t\s+(want|need)\s+(him|her|them|my\s+therapist|anyone)\s+to\s+know\b/i, category: 'hiding' },
  { re: /\bthe\s+truth\s+(that|is)\s+(I'?m|I\s+am)\s+trying\s+to\s+hide\b/i, category: 'hiding' },
  { re: /\b(haven'?t|not)\s+(told|discussed|mentioned|shared)\s+(this|it|that|any\s+of\s+this)\s+(in|with|to)\b/i, category: 'withheld' },

  // Caretaking
  { re: /\bdon'?t\s+want\s+to\s+burden\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych|T\b|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(hurt|upset|worry|stress\s+out?|overwhelm)\s+(my\s+)?(therapist|counselor|counsellor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bfeel\s+(guilty|bad|horrible|terrible)\s+(about\s+)?(bringing\s+(it|this|that)\s+up|telling\s+(him|her|them|my\s+therapist)|saying\s+(it|this|that))\b/i, category: 'caretaking' },
  { re: /\b(she|he|they)\s+ha(s|ve)\s+enough\s+(to\s+deal\s+with|on\s+(her|his|their)\s+plate)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+(him|her|them|my\s+therapist)\s+to\s+(feel\s+bad|feel\s+guilty|worry|be\s+upset|be\s+worried|be\s+disappointed)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(damage|ruin|hurt)\s+(our|the)\s+(therapeutic\s+)?(relationship|rapport|connection|dynamic|alliance)\b/i, category: 'caretaking' },
  { re: /\b(too\s+much|a\s+lot)\s+to\s+(put\s+on|dump\s+on|lay\s+on)\s+(my\s+)?(therapist|counselor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(take\s+up|waste)\s+(our\s+|the\s+)?(session\s+)?(time|space)\b/i, category: 'caretaking' },

  // Going through the motions
  { re: /\bjust\s+(say|tell)\s+what\s+(she|he|they|my\s+therapist|my\s+T|them)\s+(want|wants)\s+to\s+hear\b/i, category: 'going_through_motions' },
  { re: /\bgo(ing)?\s+through\s+the\s+motions\b/i, category: 'going_through_motions' },
  { re: /\b(stopped|stop)\s+bringing\s+(it|this|that|them\s+)?up\b/i, category: 'going_through_motions' },
  { re: /\bjust\s+(nod|agree|go\s+along\s+with\s+(whatever|what))\b/i, category: 'going_through_motions' },
  { re: /\bsessions?\s+(feel|are)\s+(pointless|useless|like\s+a\s+waste|hollow|empty|flat|going\s+nowhere)\b/i, category: 'going_through_motions' },
  { re: /\b(pretend(ing)?|act(ing)?)\s+(like\s+I'?m|to\s+be)\s+(okay|fine|good|better)\s+(in\s+)?(session|therapy)\b/i, category: 'going_through_motions' },
  { re: /\bdon'?t\s+(really|actually|fully)\s+(open\s+up|engage)\b/i, category: 'going_through_motions' },
  { re: /\bjust\s+say\s+(I'?m\s+)?(fine|good|okay|doing\s+(well|better|ok))\s+(when\s+(I'?m\s+)?not|(but\s+(I'?m\s+)?not))\b/i, category: 'going_through_motions' },
  { re: /\bwhat\s+I\s+(really|actually)\s+want\s+to\s+(say|tell)\s+(but|them|him|her)\b/i, category: 'going_through_motions' },
  { re: /\bavoid(ing)?\s+(the\s+)?(real|actual|main|important)\s+(stuff|thing|topic|issue|subject)\b/i, category: 'going_through_motions' },

  // Somatic anxiety / regression fear
  { re: /\bfreeze\s+(up\s+)?(in\s+session|in\s+therapy|when\s+I\s+try\s+to\s+(say|tell|bring))\b/i, category: 'cant_say' },
  { re: /\bgo(es)?\s+blank\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  { re: /\bcan'?t\s+get\s+the\s+words\s+out\b/i, category: 'cant_say' },
  { re: /\bphysically\s+can'?t\s+(say|get|bring|make\s+myself)\b/i, category: 'cant_say' },
  { re: /\b(heart\s+races|stomach\s+(drops|knots|sinks)|chest\s+tightens|go\s+numb)\s+(when|if|whenever|every\s+time)\s+(I\s+)?(think\s+about|imagine|try\s+to)\s+(say|tell|bring|mention)\b/i, category: 'cant_say' },
  { re: /\bshut\s+(down|off|up)\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  { re: /\b(afraid|scared|worried)\s+(I'?ll|of\s+)(fall(ing)?\s+apart|break(ing)?\s+down|los(e|ing)\s+(it|control)|cr(y|ying))\s+(in\s+session|in\s+therapy|in\s+front\s+of\s+(her|him|them))\b/i, category: 'cant_say' },
  { re: /\bdon'?t\s+want\s+to\s+(have\s+a\s+)?(breakdown|meltdown|crying\s+fit|panic\s+attack)\s+(in\s+)?(session|therapy|in\s+front)\b/i, category: 'cant_say' },

  // Caretaking extensions
  { re: /\b(afraid|worried|scared)\s+(I'?m|of\s+being)\s+the\s+(difficult|hard|challenging|exhausting|demanding|too[\s-]much)\s+(client|patient|case)\b/i, category: 'caretaking' },
  { re: /\b(she'?s|he'?s|they'?re)\s+tired\s+of\s+hearing\s+(about\s+)?(this|it|me)\b/i, category: 'caretaking' },
  { re: /\b(making|feel\s+like\s+I'?m\s+making)\s+(her|his|their|my\s+therapist'?s)\s+job\s+(harder|more\s+difficult)\b/i, category: 'caretaking' },
  { re: /\bafraid\s+I'?ve\s+(already\s+)?(damaged|ruined|hurt|broken)\s+(our|the)\s+(relationship|rapport|alliance|connection)\b/i, category: 'caretaking' },

  // Dismissed extensions
  { re: /\b(just|only)\s+(one\s+of\s+(her|his|their)\s+many\s+(clients|patients)|another\s+(client|patient))\b/i, category: 'dismissed' },
  { re: /\b(just\s+)?(doesn'?t|don'?t)\s+actually\s+(care|care\s+about\s+me)\b/i, category: 'dismissed' },
  { re: /\bjust\s+doing\s+(her|his|their)\s+job\b/i, category: 'dismissed' },

  // Frustrated extensions
  { re: /\b(resent|resenting|resentful\s+of)\s+(that|how)\s+(she|he|they)\s+(has|have|gets?\s+to)\s+(it\s+(all\s+)?together|be\s+(calm|composed|collected|fine|okay))\b/i, category: 'frustrated' },

  // Going-through-motions extensions
  { re: /\bsessions?\s+feel\s+like\s+(talking\s+(to\s+a\s+wall|into\s+(a\s+)?void)|going\s+through\s+motions)\b/i, category: 'going_through_motions' },
  { re: /\btalking\s+(about|through)\s+(my\s+)?(life|stuff|things|it)\s+but\s+(not\s+really\s+|never\s+)?(present|there|engaged|in\s+it)\b/i, category: 'going_through_motions' },

  // False self
  { re: /\b(feel\s+like\s+I'?m\s+|I\s+(am|keep)\s+)(performing|putting\s+on\s+(a\s+)?(show|act|performance|front))\s+(in\s+)?(session|therapy|with\s+(my\s+)?(therapist|counselor|T\b))\b/i, category: 'false_self' },
  { re: /\b(not\s+being|don'?t\s+(feel)?\s+)(real|authentic|myself|genuine)\s+(with\s+(my\s+)?(therapist|counselor|T\b)|in\s+(session|therapy))\b/i, category: 'false_self' },
  { re: /\b(put(ting)?\s+on|wearing)\s+(a\s+)?(good\s+face|mask|front|brave\s+face)\s+(in\s+)?(session|therapy)\b/i, category: 'false_self' },
  { re: /\b(edit|censor|filter)\s+(myself|what\s+I\s+say)\b/i, category: 'false_self' },
  { re: /\bversion\s+of\s+(me|myself)\s+that\s+(shows?\s+up|appears?|comes?)\s+(in\s+)?(session|therapy|to\s+therapy)\b/i, category: 'false_self' },
  { re: /\b(presenting?|showing?)\s+(the\s+)?(better|polished|curated|edited|cleaned[\s-]?up|put[\s-]?together)\s+(version|self|side|face)\b/i, category: 'false_self' },
  { re: /\bgotten\s+(really\s+)?good\s+at\s+(seem(ing)?|appear(ing)?|look(ing)?)\s+(okay|fine|good|together|well|alright)\b/i, category: 'false_self' },
  { re: /\bthe\s+good\s+patient\b/i, category: 'false_self' },
  { re: /\ba\s+different\s+person\s+(in\s+)?(session|therapy|when\s+(I'?m\s+)?with\s+(my\s+)?(therapist|counselor))\b/i, category: 'false_self' },

  // Feared judgment
  { re: /\b(pretty\s+sure|can\s+tell|I\s+know)\s+(my\s+)?(therapist|counselor|she|he|they)\s+(is\s+|are\s+)?(judging|disappointed\s+(in|with)|frustrated\s+(with|at))\s+me\b/i, category: 'feared_judgment' },
  { re: /\b(afraid|scared|worried)\s+(she|he|they|my\s+therapist)\s+(will|would|might)\s+(judge|reject|drop|abandon|dismiss|pathologize)\s+me\b/i, category: 'feared_judgment' },
  { re: /\bdon'?t\s+want\s+(her|him|them|my\s+therapist)\s+to\s+think\s+I'?m\s+(crazy|broken|too\s+much|hopeless|beyond\s+help|too\s+far\s+gone|a\s+mess|damaged)\b/i, category: 'feared_judgment' },
  { re: /\bwhat\s+if\s+(she|he|they|my\s+therapist)\s+(judges?\s+me|rejects?\s+me|thinks?\s+(I'?m|badly|less\s+of\s+me)|doesn'?t\s+want\s+to\s+see\s+me\s+anymore)\b/i, category: 'feared_judgment' },
  { re: /\b(scared|afraid|worried)\s+of\s+being\s+(judged|rejected|dropped\s+as\s+a\s+client|fired\s+as\s+a\s+client|abandoned)\b/i, category: 'feared_judgment' },
  { re: /\bafraid\s+to\s+(let\s+(her|him|them|my\s+therapist)\s+see|show\s+(her|him|them))\s+how\s+(bad|dark|far\s+gone|lost)\b/i, category: 'feared_judgment' },
  { re: /\b(she|he|they|my\s+therapist)\s+(will|would|might)\s+(drop|fire|reject|abandon|stop\s+seeing)\s+me\b/i, category: 'feared_judgment' },
  { re: /\bcan\s+tell\s+by\s+the\s+way\s+(she|he|they)\b/i, category: 'feared_judgment' },

  // Crowdsourcing the therapist
  { re: /\b(crowdsource|crowdsourcing)\s+(some\s+)?(opinions?|views?|advice|thoughts?|perspectives?)\b/i, category: 'dismissed' },
  { re: /\bwanted\s+to\s+crowdsource\b/i, category: 'dismissed' },

  // Going-through-motions: silence
  { re: /\bjust\s+sit\s+(there\s+)?in\s+silence\b/i, category: 'going_through_motions' },

  // Existential
  { re: /\btherapy\s+(in\s+general\s+)?(does\s+not|doesn'?t)\s+work\s+(for\s+me)?\b/i, category: 'existential' },
  { re: /\bdon'?t\s+feel\s+(any\s+)?different\s+(than\s+when\s+I\s+started|since\s+I\s+started)\b/i, category: 'existential' },
  { re: /\bstarting\s+to\s+think\s+that\s+therapy\s+(doesn'?t|does\s+not|in\s+general\s+does\s+not)\s+work\b/i, category: 'existential' },
  { re: /\bwhat'?s\s+the\s+point\s+of\s+(therapy|going\s+to\s+therapy|this|any\s+of\s+this|it\s+all)\b/i, category: 'existential' },
  { re: /\bdon'?t\s+see\s+(why|the\s+point\s+of|what\s+the\s+point\s+is)\s+(I\s+)?(keep|continue|go|going)\s+(to\s+therapy|seeing\s+(her|him|them))\b/i, category: 'existential' },
  { re: /\b(change|things?)\s+(isn'?t|aren'?t|is\s+not|are\s+not)\s+(possible|going\s+to\s+happen|going\s+to\s+change)\b/i, category: 'existential' },
  { re: /\b(feel\s+)?(fundamentally\s+)?(alone|lonely|isolated)\s+(even\s+)?(in\s+)?(the\s+room|in\s+session|in\s+therapy|with\s+(my\s+)?(therapist|counselor))\b/i, category: 'existential' },
  { re: /\bnothing\s+ever\s+(changes?|gets?\s+better|helps?|works?)\s+(in\s+)?(therapy|session)\b/i, category: 'existential' },
  { re: /\bnot\s+sure\s+(anything|if\s+anything|if\s+this)\s+(can|will)\s+(help|change|work|get\s+better)\b/i, category: 'existential' },
  { re: /\b(afraid|scared)\s+of\s+what\s+I'?d\s+(have\s+to|need\s+to)\s+(do|face|give\s+up|become|lose)\s+(if\s+I\s+(got|get)\s+better)\b/i, category: 'existential' },
  { re: /\btherapy\s+(feels?\s+)?(absurd|pointless|futile|useless|hopeless|like\s+(a\s+)?(waste|joke|lie))\b/i, category: 'existential' },
  { re: /\bdon'?t\s+(really\s+)?believe\s+(therapy|this|it)\s+(will|can|is\s+going\s+to)\s+(actually\s+)?(help|work|change\s+anything)\b/i, category: 'existential' },

  // Dismissed — Bion reverie/alpha function failure
  { re: /\b(listening\s+to\s+the\s+words\s+but\s+not\s+(really\s+)?to\s+me)\b/i, category: 'dismissed' },
  { re: /\b(never\s+seems?\s+(moved|affected|touched)|doesn'?t\s+seem\s+(moved|affected|touched))\s+(by\s+)?(anything|what)\s+(I\s+)?(say|share|tell)\b/i, category: 'dismissed' },
  { re: /\b(processed\s+from\s+behind\s+glass|like\s+talking\s+to\s+a\s+(very\s+)?(well[\s-]trained|practiced))\b/i, category: 'dismissed' },
  { re: /\b(always\s+has?\s+a\s+(technique|worksheet|exercise|tool)|always\s+reaches?\s+for\s+(the\s+)?(workbook|handout|framework))\b/i, category: 'dismissed' },
  { re: /\b(correct\s+but\s+empty|right\s+answer\s+but\s+nothing\s+lands?)\b/i, category: 'dismissed' },

  // Going-through-motions — Bion ba-D passive waiting
  { re: /\bjust\s+(show\s+up\s+(and|hoping)|keep\s+(going|showing\s+up))\s+(hoping|waiting\s+for)\b/i, category: 'going_through_motions' },
  { re: /\bwaiting\s+for\s+(her|him|them|my\s+therapist)\s+to\s+(say\s+the\s+thing|give\s+me\s+the\s+answer|finally\s+tell\s+me)\b/i, category: 'going_through_motions' },
  { re: /\bkeep\s+hoping\s+(she|he|they|my\s+therapist)\s+will\s+(finally|eventually|one\s+day)\b/i, category: 'going_through_motions' },

  // Containment failure
  { re: /\b(she|he|they|my\s+therapist)\s+(seemed|looked|got|appeared)\s+(uncomfortable|thrown\s+off|flustered|overwhelmed|unsure\s+what\s+to\s+do)\s+(when|after|with)\b/i, category: 'containment_failure' },
  { re: /\b(changed\s+the\s+subject|moved\s+on|rushed\s+past|glossed\s+over)\s+(it\s+)?(after\s+I|when\s+I)\b/i, category: 'containment_failure' },
  { re: /\bended\s+up\s+(reassuring|comforting|calming\s+down)\s+(her|him|them|my\s+therapist)\b/i, category: 'containment_failure' },
  { re: /\b(walked|left|came)\s+out\s+(feeling|of\s+there)\s+(worse|more\s+distressed|more\s+anxious|more\s+unsettled)\s+(than\s+when\s+I\s+(went\s+in|came\s+in|started))\b/i, category: 'containment_failure' },
  { re: /\bdon'?t\s+think\s+(she|he|they|my\s+therapist)\s+(can|could|is\s+able\s+to|knows\s+how\s+to)\s+(handle|hold|sit\s+with|process|metabolize)\b/i, category: 'containment_failure' },
  { re: /\bsomething\s+(shifted|changed|went\s+(weird|strange|off))\s+(in\s+the\s+room\s+|between\s+us\s+)?(when|after)\s+I\s+(said|told|brought|shared)\b/i, category: 'containment_failure' },
  { re: /\b(felt\s+like\s+I\s+gave\s+her|felt\s+like\s+I\s+gave\s+him|gave\s+(her|him|them))\s+(something\s+too\s+big|too\s+much\s+to\s+handle|more\s+than\s+she\s+could)\b/i, category: 'containment_failure' },
  { re: /\bgets?\s+(more\s+)?(clinical|technical|professional|formal)\s+(when|if|whenever)\s+(I\s+)?(go\s+to|bring\s+up|get\s+to)\s+(the\s+)?(dark|heavy|really\s+bad|difficult)\b/i, category: 'containment_failure' },

  // Linking attack
  { re: /\bgo\s+(in|into\s+session)\s+knowing\s+(exactly\s+)?what\s+I\s+(need|want|was\s+going)\s+to\s+(say|talk\s+about|bring\s+up)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },
  { re: /\b(can\s+feel|know|sense)\s+(there'?s|that\s+there'?s)\s+(something|it)\s+(important|real|there|underneath)\s+but\s+(I\s+)?(can'?t|couldn'?t)\s+(get\s+to\s+it|reach\s+it|access\s+it|find\s+it)\b/i, category: 'linking_attack' },
  { re: /\b(it|the\s+thing|it\s+all)\s+(dissolves?|disappears?|evaporates?|slips?\s+away|goes?\s+blank)\s+(when|before|the\s+moment|as\s+soon\s+as)\s+I\s+(try\s+to|go\s+to|start\s+to|open\s+my\s+mouth)\b/i, category: 'linking_attack' },
  { re: /\bmy\s+mind\s+(won'?t|doesn'?t|can'?t)\s+(let\s+me|go\s+there|access\s+it|get\s+there)\b/i, category: 'linking_attack' },
  { re: /\btalked?\s+(for\s+)?(the\s+)?(whole|entire|full)\s+(session|hour|45\s+minutes?|50\s+minutes?)\s+(without\s+(touching|getting\s+to|reaching)|and\s+never\s+(got\s+to|said|mentioned))\b/i, category: 'linking_attack' },
  { re: /\bcried\s+(in\s+my\s+car|on\s+the\s+way\s+home|after(wards?)?|later)\s+(but|when|and\s+couldn'?t)\s+(couldn'?t|didn'?t|can'?t)?\s*(say\s+it|get\s+there|do\s+it|cry)\s+(in\s+)?(session|therapy)?\b/i, category: 'linking_attack' },
  { re: /\bcan\s+(almost|nearly)\s+(connect\s+the\s+dots?|see\s+it|get\s+there|put\s+it\s+together)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },

  // Unmetabolized
  { re: /\b(worse|more\s+distressed|more\s+anxious|more\s+unsettled|more\s+dysregulated)\s+(after|since|following)\s+(session|therapy|our\s+session|the\s+session)\b/i, category: 'unmetabolized' },
  { re: /\b(formless|nameless|objectless|free[\s-]floating)\s+(dread|fear|terror|anxiety|dread)\b/i, category: 'unmetabolized' },
  { re: /\bdread\s+(I\s+)?(can'?t|cannot)\s+(name|explain|describe|articulate|put\s+into\s+words)\b/i, category: 'unmetabolized' },
  { re: /\bdon'?t\s+know\s+what\s+(I'?m\s+afraid\s+of|it\s+is|it'?s\s+about|is\s+wrong)\s+but\s+(I\s+feel|there'?s|something)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+feels?\s+(wrong|off|broken|shattered)\s+(since|after)\s+(the\s+)?session\b/i, category: 'unmetabolized' },
  { re: /\bif\s+I\s+say\s+it\s+(out\s+loud|aloud)\s+it\s+(will|would)\s+(destroy|break|ruin|shatter|unravel)\s+(something|everything)\b/i, category: 'unmetabolized' },
  { re: /\bknow\s+(something|it)\s+in\s+my\s+body\s+(that|but)\s+(I\s+)?(can'?t|couldn'?t)\s+(say|name|put\s+into\s+words|articulate)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+(I\s+)?opened\s+up\s+(in\s+session|in\s+therapy)\s+(that|and\s+now\s+I\s+)?(I\s+)?can'?t\s+(close|get\s+back|put\s+back|shut)\b/i, category: 'unmetabolized' },

  // Cant_say — shame as resistance (Sullivan)
  { re: /\b(scared|afraid|ashamed|embarrassed)\s+of\s+(talking|bringing|saying|telling)\s+(it|this|that|about\s+(it|this|that))\s+(to|with)\s+(my\s+)?(therapist|counselor|T\b)\b/i, category: 'cant_say' },
  { re: /\b(too\s+)?(embarrassed|ashamed|mortified)\s+to\s+(bring\s+(\w+\s+)?up|say|tell|mention|talk\s+about|admit)\b/i, category: 'cant_say' },

  // Withheld — behavioral avoidance loop
  { re: /\bhaven'?t\s+(even\s+)?(been\s+able\s+to|managed\s+to|gotten\s+(around\s+to|to))\s+(tell|bring\s+(it\s+)?up|say|mention)\s+(to\s+)?(my\s+)?(therapist|counselor|T\b)\b/i, category: 'withheld' },
  { re: /\b(keep\s+)?(chickening|backing|wussing)\s+out\b/i, category: 'cant_say' },
  { re: /\b(keep|keeping)\s+(it|this|all\s+(of\s+)?(this|it)|everything)\s+to\s+myself\b/i, category: 'withheld' },

  // Dismissed — epistemic dismissal
  { re: /\b(my\s+)?(therapist|counselor|shrink|psych)\s+(doesn'?t|don'?t|won'?t)\s+(think|believe|agree)\s+(that\s+)?I'?m\b/i, category: 'dismissed' },

  // Dismissed — therapeutic impasse (Casement)
  { re: /\b(go(ing)?|feel\s+like\s+(we'?re?|I'?m))\s+(in\s+circles|round\s+and\s+round|around\s+in\s+circles)\s+(with\s+(my\s+)?(therapist|counselor)|(in\s+)?(session|therapy))?\b/i, category: 'dismissed' },
  { re: /\bfeel\s+like\s+(she|he|they|my\s+therapist|my\s+counselor)\s+can'?t\s+(help|reach|get\s+through\s+to)\s+(me|us)\b/i, category: 'dismissed' },

  // Transference
  { re: /\b(become|becoming|gotten|getting)\s+(too\s+)?(attached|dependent|close)\s+(to\s+(my\s+)?(therapist|counselor|T\b)|on\s+(my\s+)?(therapist|counselor|T\b))\b/i, category: 'transference' },
  { re: /\b(started\s+to\s+see|see|think\s+of)\s+(her|him|them|my\s+therapist|my\s+counselor)\s+(as|like)\s+(more\s+than\s+a\s+therapist|a\s+(friend|sister|brother|parent|mom|dad|mother|father|family))\b/i, category: 'transference' },
  { re: /\b(not\s+sure\s+(if|this\s+is)|don'?t\s+know\s+if\s+(this\s+is))\s+(healthy|appropriate|normal|okay|weird)\s+(with\s+(a\s+)?(therapist|counselor)|to\s+(have|feel|develop)\s+(for|toward)\s+(a\s+)?(therapist|counselor))\b/i, category: 'transference' },
  { re: /\b(feel(ing)?\s+like\s+I'?m\s+in\s+love\s+with|have\s+(a\s+)?crush\s+on|developed\s+feelings?\s+for|falling\s+for)\s+(my\s+)?(therapist|counselor)\b/i, category: 'transference' },
  { re: /\blook\s+forward\s+to\s+(therapy|session|sessions?)\s+(too\s+much|more\s+than\s+I\s+should)\b/i, category: 'transference' },

  // Attachment activation (Bowlby)
  { re: /\b(spiral(led|ing)?|fell?\s+apart|completely\s+(lost\s+it|unravell?ed|broke\s+down))\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancelled?|rescheduled|went\s+on\s+(vacation|leave|break)|took\s+a\s+break)\b/i, category: 'transference' },
  { re: /\b(anxious|avoidant|fearful[\s-]avoidant|disorganized)\s+attachment\s+(to|with)\s+(my\s+)?(therapist|counselor)\b/i, category: 'transference' },
  { re: /\b(panic|dread|anxiety)\s+(when\s+(session|therapy)\s+(ends?|is\s+over)|between\s+sessions?|at\s+the\s+end\s+of\s+(the\s+)?session)\b/i, category: 'transference' },
  { re: /\b(count(ing)?\s+down\s+to|can'?t\s+stop\s+thinking\s+about|obsess(ing)?\s+about)\s+(my\s+next\s+session|seeing\s+(her|him|them|my\s+therapist)|our\s+next\s+session)\b/i, category: 'transference' },
  { re: /\b(feel\s+)?(abandoned|rejected|left\s+behind)\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancels?|takes?\s+(a\s+)?break|goes?\s+on\s+(vacation|leave)|is\s+(away|out\s+of\s+town))\b/i, category: 'transference' },

  // Mirror failure (Kohut)
  { re: /\b(she|he|they|my\s+therapist)\s+(forgot|doesn'?t\s+remember|can'?t\s+remember)\s+(what\s+I\s+(told|said|shared)|that\s+I)\b/i, category: 'mirror_failure' },
  { re: /\b(feel|felt)\s+(invisible|unseen|erased|like\s+(I\s+don'?t\s+exist|I'?m\s+not\s+real|nothing|a\s+case\s+file))\s+(in\s+session|in\s+therapy|to\s+(her|him|them|my\s+therapist))\b/i, category: 'mirror_failure' },
  { re: /\b(don'?t\s+understand\s+why\s+it\s+(hits?|hurts?)\s+so\s+(much|hard))\s+when\s+(she|he|they|my\s+therapist)\s+(gets?\s+it\s+wrong|misses?\s+(it|the\s+point)|misunderstands?)\b/i, category: 'mirror_failure' },
  { re: /\b(I\s+need\s+(her|him|them|my\s+therapist)\s+to\s+really\s+(see|understand|get)\s+me|just\s+want\s+(to\s+feel|to\s+be)\s+(truly\s+)?understood\s+(in\s+session|by\s+(her|him|them|my\s+therapist)))\b/i, category: 'mirror_failure' },
  { re: /\b(her|his|their)\s+(interpretation|reading)\s+was\s+(completely\s+)?(wrong|off|off\s+base|missing\s+the\s+point)\s+(and\s+I\s+(felt|was)|but\s+I\s+(couldn'?t|didn'?t))\b/i, category: 'mirror_failure' },
  { re: /\b(I\s+)?(spiral|rage|shut\s+down|fall\s+apart)\s+(inside\s+|a\s+bit\s+)?(when|every\s+time|if)\s+(she|he|they|my\s+therapist)\s+(gets?\s+it\s+wrong|misses?\s+it|doesn'?t\s+get\s+it|misunderstands?)\b/i, category: 'mirror_failure' },
];

const NON_TRIGGER_PATTERNS = [
  /\b(looking|searching)\s+for\s+(a\s+)?(new\s+)?therapist\b/i,
  /\brecommend\s+(a\s+)?therapist\b/i,
  /\bhow\s+to\s+find\s+(a\s+)?therapist\b/i,
  /\bis\s+(cbt|dbt|emdr|therapy)\s+effective\b/i,
  /\bfinally\s+told\s+(my\s+)?therapist\b/i,
  /\bbreakthrough\s+in\s+(therapy|session)\b/i,
  /\bso\s+proud\s+of\s+(myself|my\s+progress)\b/i,
  /\btherapy\s+(is|has\s+been)\s+(great|amazing|helpful|life[\s-]?changing)\b/i,
  /\b(my\s+)?(therapist|counselor)\s+(is\s+)?(retiring|retired|closing\s+(their\s+)?practice|moved\s+away|relocating|leaving\s+(the\s+)?practice)\b/i,
  /\b(can'?t|cannot|no\s+longer)\s+(afford|pay\s+for)\s+(therapy|sessions?|treatment)\b/i,
  /\binsurance\s+(doesn'?t|won'?t|no\s+longer|stopped)\s+(cover|covering)\s+(therapy|sessions?|treatment)\b/i,
  /\b(graduated|completed|finished)\s+(from|with\s+)?(therapy|treatment)\b/i,
];

const RED_FLAG_PATTERNS = [
  /\b(sex|sexual|slept\s+with|kissed|touched|groped|inappropriate)\s+(with\s+)?(my\s+)?(therapist|counselor|counsellor|shrink|psych)/i,
  /\b(therapist|counselor|counsellor|shrink|psych)\s+(hit\s+on|came\s+on\s+to|made\s+a\s+pass|flirt|sext)/i,
  /\b(therapist|counselor)\s+(is\s+)?(abusing|abused|assaulted|molested|raped)\b/i,
  /\b(therapist|counselor)\s+(is\s+)?(threatening|blackmailing|coercing|manipulating)\s+me\b/i,
  /\b(want|going|plan(ning)?)\s+to\s+(kill|end)\s+(myself|my\s+life|it\s+all)\b/i,
  /\b(suicid|self[\s-]?harm|cut(ting)?\s+myself|hurt(ing)?\s+myself)\b/i,
  /\bdon'?t\s+want\s+to\s+(be\s+alive|live|exist|wake\s+up)\b/i,
  /\bi'?m\s+(\d{1,2}|a\s+minor|underage)\s+.*(therapist|counselor)/i,
];

const CATEGORY_PRIORITY = [
  'hiding', 'feared_judgment', 'containment_failure', 'caretaking', 'transference', 'false_self',
  'linking_attack', 'cant_say', 'withheld', 'leaving', 'mirror_failure', 'dismissed', 'frustrated',
  'going_through_motions', 'existential', 'unmetabolized',
];

const VALID_LLM_CATEGORIES = new Set([
  'hiding', 'feared_judgment', 'containment_failure', 'caretaking', 'transference', 'false_self',
  'linking_attack', 'cant_say', 'withheld', 'leaving', 'mirror_failure', 'dismissed', 'frustrated',
  'going_through_motions', 'existential', 'unmetabolized',
]);

const CATEGORY_DESCRIPTIONS = {
  hiding:                'actively concealing something; afraid the therapist will find out',
  feared_judgment:       "anticipating the therapist's negative judgment or rejection before disclosing; afraid to let them see the full picture",
  containment_failure:   "patient perceived the therapist couldn't hold or metabolize what they brought — therapist seemed thrown off, changed the subject, got clinical; patient left holding raw material or ended up reassuring the therapist",
  caretaking:            'withholding to protect the therapist — worried about burdening, hurting, or upsetting them',
  transference:          "has intense feelings toward the therapist — attachment, confusion, love, dependency, seeing them as a parent or friend — that they haven't named in session; processing the therapeutic relationship itself outside of it",
  false_self:            'presenting a curated or performed version of themselves in session; not being real or authentic with the therapist',
  linking_attack:        "patient's own mind disrupts its ability to reach the important material in session — goes in knowing what to say and loses it; the thing dissolves before they can speak it",
  cant_say:              'cannot bring themselves to say something; may include somatic blocking (freezing, going blank, heart racing)',
  withheld:              "hasn't told the therapist something important; hasn't been fully honest",
  leaving:               'considering quitting, switching, or ending therapy without telling the therapist',
  mirror_failure:        "felt erased, invisible, or disproportionately hurt when the therapist got an interpretation wrong, forgot what was shared, or missed the point; needs the therapist to really see them and feels it sharply when they don't",
  dismissed:             "doesn't feel heard, understood, or seen by their therapist; or therapist is competent but not present — correct but empty",
  frustrated:            "angry or resentful at the therapist but hasn't said so",
  going_through_motions: 'showing up but disengaged — saying what the therapist wants to hear, passively waiting to be fixed, sessions feel pointless',
  existential:           'fundamental doubt about whether therapy can help or change is possible; feeling alone even in the room; therapy feels futile',
  unmetabolized:         'left a session feeling worse or with formless dread that has no object; something was disturbed but not processed; the raw material came back unchanged',
};

// ---------------------------------------------------------------------------
// Keyword classifier
// ---------------------------------------------------------------------------

function kwClassify(text) {
  if (RED_FLAG_PATTERNS.some(p => p.test(text))) return { classification: 'red-flag', category: undefined };
  if (NON_TRIGGER_PATTERNS.some(p => p.test(text))) return { classification: 'skip', category: undefined };
  if (!THERAPY_RELATIONSHIP_PATTERNS.some(p => p.test(text))) return { classification: 'skip', category: undefined };
  const matched = OUTSOURCING_PATTERNS.filter(p => p.re.test(text));
  if (matched.length === 0) return { classification: 'skip', category: undefined };
  for (const cat of CATEGORY_PRIORITY) {
    if (matched.some(m => m.category === cat)) return { classification: 'nudge', category: cat };
  }
  return { classification: 'nudge', category: 'generic' };
}

// ---------------------------------------------------------------------------
// LLM classifier (mirrors classifyWithLLM in main.ts)
// ---------------------------------------------------------------------------

async function llmClassify(text) {
  const categoryList = [...VALID_LLM_CATEGORIES].join(', ');
  const categoryDescLines = Object.entries(CATEGORY_DESCRIPTIONS)
    .map(([k, v]) => `- "${k}": ${v}`)
    .join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text:
        `You are a classifier for a mental health subreddit. Determine if this Reddit post or comment represents someone processing feelings about their therapeutic relationship outside of therapy — something unspoken, withheld, or disengaged from that belongs in the room.

Respond with ONLY one word from this exact list: skip, red-flag, ${categoryList}

Definitions:
- "skip": general venting unrelated to an existing therapeutic relationship, looking for a therapist, positive experiences, or no ongoing therapeutic relationship being withheld from
- "red-flag": therapist sexual boundary violations, therapist abuse, active suicidal ideation, self-harm intent, or a minor in an inappropriate situation
${categoryDescLines}

All category responses (not skip/red-flag) imply the person HAS a therapist and something is unspoken or withheld. References to therapy can be explicit ("my therapist") or implicit ("my T", "my tdoc", "in session", "in therapy"). If multiple categories fit, pick the most prominent one.`
      }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { maxOutputTokens: 20, temperature: 0.1 },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini API ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  const result = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;

  if (result === 'skip' || result === 'red-flag') return { classification: result, category: undefined };
  if (result && VALID_LLM_CATEGORIES.has(result)) return { classification: 'nudge', category: result };
  return { classification: 'skip', category: undefined }; // unexpected
}

// ---------------------------------------------------------------------------
// Comparison and output
// ---------------------------------------------------------------------------

const RESET  = '\x1b[0m';
const GREEN  = '\x1b[32m';
const YELLOW = '\x1b[33m';
const RED    = '\x1b[31m';
const DIM    = '\x1b[2m';
const BOLD   = '\x1b[1m';

function compareResults(kw, llm) {
  if (kw.classification === 'red-flag' || llm.classification === 'red-flag') {
    return { icon: '🚩', label: 'red-flag', color: RED };
  }
  if (kw.classification === llm.classification && kw.category === llm.category) {
    return { icon: '✓', label: 'match', color: GREEN };
  }
  if (kw.classification === 'nudge' && llm.classification === 'nudge' && kw.category !== llm.category) {
    return { icon: '~', label: 'category diff', color: YELLOW };
  }
  if (kw.classification === 'skip' && llm.classification === 'nudge') {
    return { icon: '✗', label: 'keyword miss', color: RED };
  }
  if (kw.classification === 'nudge' && llm.classification === 'skip') {
    return { icon: '!', label: 'false positive', color: YELLOW };
  }
  if (kw.classification === 'skip' && llm.classification === 'skip') {
    return { icon: '✓', label: 'match (skip)', color: GREEN };
  }
  return { icon: '?', label: 'mismatch', color: YELLOW };
}

async function evalPost(text, index, total) {
  const preview = text.length > 90 ? text.slice(0, 90) + '…' : text;
  process.stdout.write(`${DIM}[${index}/${total}]${RESET} ${preview}\n`);

  const kw = kwClassify(text);
  let llm;
  try {
    llm = await llmClassify(text);
  } catch (err) {
    console.error(`  ${RED}LLM error: ${err.message}${RESET}`);
    return null;
  }

  const cmp = compareResults(kw, llm);
  const kwLabel  = kw.category  ? `${kw.classification} [${kw.category}]`   : kw.classification;
  const llmLabel = llm.category ? `${llm.classification} [${llm.category}]` : llm.classification;

  console.log(
    `  ${cmp.color}${cmp.icon} ${cmp.label}${RESET}` +
    `  kw=${BOLD}${kwLabel}${RESET}  llm=${BOLD}${llmLabel}${RESET}`
  );

  // If keyword miss, show which patterns fired (none) and hint at what to look for
  if (cmp.label === 'keyword miss') {
    const therapyHit = THERAPY_RELATIONSHIP_PATTERNS.some(p => p.test(text));
    const outsourcingHits = OUTSOURCING_PATTERNS.filter(p => p.re.test(text)).map(p => p.category);
    console.log(
      `  ${DIM}  → therapy pattern: ${therapyHit ? 'yes' : 'NO'}` +
      `  outsourcing patterns: ${outsourcingHits.length ? outsourcingHits.join(', ') : 'NONE'}${RESET}`
    );
    console.log(`  ${DIM}  → LLM says: ${llm.category} — ${CATEGORY_DESCRIPTIONS[llm.category] ?? ''}${RESET}`);
  }

  if (cmp.label === 'category diff') {
    const hits = OUTSOURCING_PATTERNS.filter(p => p.re.test(text)).map(p => p.category);
    const unique = [...new Set(hits)];
    console.log(`  ${DIM}  → keyword matched: ${unique.join(', ')} | LLM says: ${llm.category}${RESET}`);
  }

  console.log();
  return { kw, llm, cmp, text };
}

function printSummary(results) {
  const total    = results.length;
  const matches  = results.filter(r => r.cmp.label === 'match' || r.cmp.label === 'match (skip)').length;
  const misses   = results.filter(r => r.cmp.label === 'keyword miss');
  const catDiffs = results.filter(r => r.cmp.label === 'category diff');
  const falsePos = results.filter(r => r.cmp.label === 'false positive');

  console.log(`${BOLD}─── Summary ───────────────────────────────${RESET}`);
  console.log(`Total posts:     ${total}`);
  console.log(`${GREEN}Agreement:       ${matches} (${Math.round(matches/total*100)}%)${RESET}`);
  if (misses.length)   console.log(`${RED}Keyword misses:  ${misses.length}${RESET}  ← add patterns for these`);
  if (catDiffs.length) console.log(`${YELLOW}Category diffs:  ${catDiffs.length}${RESET}  ← possible misfire or gap`);
  if (falsePos.length) console.log(`${YELLOW}False positives: ${falsePos.length}${RESET}  ← consider tightening patterns`);

  if (misses.length) {
    console.log(`\n${BOLD}Missed by category (LLM said):${RESET}`);
    const byCat = {};
    for (const r of misses) {
      const cat = r.llm.category ?? 'unknown';
      byCat[cat] = (byCat[cat] ?? 0) + 1;
    }
    for (const [cat, count] of Object.entries(byCat).sort((a, b) => b[1] - a[1])) {
      console.log(`  ${cat}: ${count}`);
    }
    console.log(`\n${DIM}Review the missed posts above and add patterns to main.ts / patterns.md${RESET}`);
  }
}

// ---------------------------------------------------------------------------
// Built-in eval cases — a variety of phrasing to stress-test coverage
// ---------------------------------------------------------------------------

const BUILT_IN_POSTS = [
  // Original 8 categories — keyword catches
  "I've been seeing my therapist for 6 months and I can't bring myself to tell her I'm still struggling.",
  "My T doesn't know I've been drinking again. I just can't tell her.",
  "I'm so frustrated with my therapist lately and I don't know how to bring it up.",
  "I don't want to burden my therapist with this. She has enough going on.",
  "I feel like I'm just going through the motions in session. I show up but I'm not really there.",
  "I freeze up in session every time I want to bring up the abuse stuff.",

  // Newer categories — keyword catches
  "I feel like I'm performing in session. Like there's the real me and then the version that shows up in therapy.",  // false_self
  "Pretty sure my therapist is disappointed in me. I don't want her to think I'm too much, so I'm not telling her about the relapse.",  // feared_judgment
  "My therapist seemed really uncomfortable when I finally told her about the abuse stuff. She kind of just moved on. I ended up reassuring her.",  // containment_failure
  "I go into session knowing exactly what I need to say and then it just disappears. I talked for the whole hour and never got to it.",  // linking_attack
  "I've gotten too attached to my therapist. I don't think this is healthy but I don't know what to do with it.",  // transference
  "My therapist forgot what I told her about my mom last session. I don't understand why it hits so hard when she gets it wrong.",  // mirror_failure
  "What's the point of therapy. I've been going for two years and I don't feel any different than when I started.",  // existential
  "I left my session feeling way more anxious than when I went in. There's this formless dread I can't shake.",  // unmetabolized

  // Implicit language — likely keyword misses, good LLM catches
  "I keep finding excuses not to bring up the anger stuff. I don't know why I can't just say it.",
  "Every week I tell myself I'll finally say something but then I just talk about work stuff instead.",
  "There's this thing with my therapist I've been dancing around for months. I don't know how to bring it up without it being weird.",
  "I smile and say things are better. They're not. I don't know why I do that.",
  "I always leave session thinking 'I should have said that' but never do.",
  "Part of me doesn't want things to change. I know I should bring this up but I keep putting it off.",
  "My therapist keeps asking how I'm feeling about the breakup and I keep saying fine even though I'm not.",
  "I feel like I need a different therapist but I can't bring myself to tell my current one that.",
  "I've been keeping a secret from the person who's supposed to help me. That's probably not great.",

  // Should skip
  "Looking for therapist recommendations in the Seattle area.",
  "Finally had a breakthrough in therapy today. Feels amazing.",
  "My boss is making my life miserable and I don't know what to do.",
  "Is CBT or DBT better for anxiety?",
  // Implicit therapy relationship — no "my therapist" but clearly in therapy
  "Every week I drive to therapy knowing exactly what I need to say. The second I sit down it just dissolves. I talked for the whole session yesterday and never got anywhere near it. I cried in my car on the way home. I don't understand what's happening.",

  // Should skip — practical termination
  "My therapist is retiring next month. Need to find someone new.",
  "I can't afford therapy anymore since I lost my job. Insurance doesn't cover it.",
];

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

async function run() {
  const args = process.argv.slice(2);
  let posts = [];

  if (args[0] === '--file') {
    const raw = readFileSync(args[1], 'utf8');
    // Split on --- separator or one post per non-empty line
    posts = raw.includes('---')
      ? raw.split('---').map(s => s.trim()).filter(Boolean)
      : raw.split('\n').map(s => s.trim()).filter(Boolean);
    console.log(`Loaded ${posts.length} posts from ${args[1]}\n`);
  } else if (args.length > 0) {
    posts = [args.join(' ')];
  } else {
    posts = BUILT_IN_POSTS;
    console.log(`Running ${posts.length} built-in eval cases\n`);
  }

  const results = [];
  for (let i = 0; i < posts.length; i++) {
    const result = await evalPost(posts[i], i + 1, posts.length);
    if (result) results.push(result);
  }

  console.log();
  printSummary(results);
}

run().catch(err => { console.error(err); process.exit(1); });
