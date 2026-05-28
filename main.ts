import { Devvit, SettingScope } from '@devvit/public-api';

// ---------------------------------------------------------------------------
// SAY IT IN THERAPY — Devvit App
// "Say it about therapy? Say it in therapy."
//
// A psychoeducation bot that gently reminds users to bring their feelings
// about therapy back into the therapeutic relationship. Installed by
// subreddit moderators. Not a clinical intervention — a knowing nudge.
// ---------------------------------------------------------------------------

// Enable the APIs we need
Devvit.configure({
  redditAPI: true,
  redis: true,
  http: { domains: ['generativelanguage.googleapis.com'] }, // for AI classification
});

// ---------------------------------------------------------------------------
// MOD-CONFIGURABLE SETTINGS
// ---------------------------------------------------------------------------

Devvit.addSettings([
  {
    type: 'boolean',
    name: 'monitor-posts',
    label: 'Monitor new posts',
    helpText: 'Should the bot scan new posts for therapy-related content?',
    defaultValue: true,
    scope: SettingScope.Installation,
  },
  {
    type: 'boolean',
    name: 'monitor-comments',
    label: 'Monitor new comments',
    helpText: 'Should the bot scan new comments for therapy-related content?',
    defaultValue: true,
    scope: SettingScope.Installation,
  },
  {
    type: 'number',
    name: 'cooldown-days',
    label: 'Per-user cooldown (days)',
    helpText:
      'How many days before the bot can nudge the same user again. Default: 30.',
    defaultValue: 30,
    scope: SettingScope.Installation,
  },
  {
    type: 'boolean',
    name: 'show-crisis-resources',
    label: 'Post crisis resources on red-flag content',
    helpText:
      'If enabled, the bot will reply with crisis/ethics resources when it detects potential abuse or crisis. If disabled, it stays silent on red-flag content.',
    defaultValue: false,
    scope: SettingScope.Installation,
  },
  {
    type: 'string',
    name: 'gemini-api-key',
    label: 'Gemini API key (optional)',
    helpText:
      'If provided, the bot will use Gemini to classify posts more accurately and generate contextual responses. Get a free key at aistudio.google.com. Leave blank to use keyword matching only.',
    scope: SettingScope.App,
    isSecret: true,
  },
  {
    type: 'string',
    name: 'gemini-model',
    label: 'Gemini model name',
    helpText: 'Which Gemini model to use. Default: gemini-2.5-flash.',
    defaultValue: 'gemini-2.5-flash',
    scope: SettingScope.App,
  },
]);

// ---------------------------------------------------------------------------
// DETECTION: Keyword patterns
// ---------------------------------------------------------------------------

// Phrases that indicate a specific therapeutic relationship
const THERAPY_RELATIONSHIP_PATTERNS: RegExp[] = [
  /\bmy\s+therapist\b/i,
  /\bmy\s+counselor\b/i,
  /\bmy\s+counsellor\b/i,
  /\bmy\s+shrink\b/i,
  /\bmy\s+psych(ologist|iatrist)?\b/i,
  /\bmy\s+analyst\b/i,
  /\bmy\s+T\b/i,                          // "my T" — common Reddit shorthand
  /\bmy\s+tdoc\b/i,                       // "my tdoc"
  /\bmy\s+provider\b/i,
  /\bin\s+(my\s+)?session(s)?\b/i,
  /\bin\s+(my\s+)?therapy\b/i,
  /\bgoing\s+to\s+(group\s+)?therapy\b/i,
  /\bgroup\s+therapy\s+(sessions?|for|with\b)/i,
  /\bin\s+treatment\b/i,
  /\bmy\s+mental\s+health\s+(professional|provider|doc|doctor)\b/i,
  /\bthe\s+(therapist|counselor)\s+I\s+(see|work\s+with|have)\b/i,
  /\b(seeing|working\s+with)\s+a\s+(therapist|counselor)\b/i,
  /\bmy\s+session\b/i,                       // "my session yesterday", "my last session"
  /\b(drove|drive|driving)\s+to\s+therapy\b/i, // "I drive to therapy every week"
  /\bour\s+session\b/i,                      // "our session", "our last session"
];

// Phrases that indicate outsourcing — processing feelings about the
// therapeutic relationship outside of it. Each entry is tagged with
// a response category so getNudgeForText doesn't need to track indices.
const OUTSOURCING_PATTERNS: { re: RegExp; category: string }[] = [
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

  // Caretaking defense — withholding to protect the therapist (Davanloo/Rank).
  // The client manages the therapist's feelings instead of doing their own work.
  { re: /\bdon'?t\s+want\s+to\s+burden\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych|T\b|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(hurt|upset|worry|stress\s+out?|overwhelm)\s+(my\s+)?(therapist|counselor|counsellor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bfeel\s+(guilty|bad|horrible|terrible)\s+(about\s+)?(bringing\s+(it|this|that)\s+up|telling\s+(him|her|them|my\s+therapist)|saying\s+(it|this|that))\b/i, category: 'caretaking' },
  { re: /\b(she|he|they)\s+ha(s|ve)\s+enough\s+(to\s+deal\s+with|on\s+(her|his|their)\s+plate)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+(him|her|them|my\s+therapist)\s+to\s+(feel\s+bad|feel\s+guilty|worry|be\s+upset|be\s+worried|be\s+disappointed)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(damage|ruin|hurt)\s+(our|the)\s+(therapeutic\s+)?(relationship|rapport|connection|dynamic|alliance)\b/i, category: 'caretaking' },
  { re: /\b(too\s+much|a\s+lot)\s+to\s+(put\s+on|dump\s+on|lay\s+on)\s+(my\s+)?(therapist|counselor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(take\s+up|waste)\s+(our\s+|the\s+)?(session\s+)?(time|space)\b/i, category: 'caretaking' },

  // Withdrawal ruptures — going through the motions, disengagement the therapist can't see.
  // Based on Safran & Muran's alliance rupture research: withdrawal ruptures are often more
  // clinically significant than confrontation ruptures precisely because they're invisible.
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

  // Somatic anxiety markers — body blocking expression (Davanloo: the body signals defended affect).
  // Folded into cant_say: the physical inability to speak is the same defense, one layer deeper.
  { re: /\bfreeze\s+(up\s+)?(in\s+session|in\s+therapy|when\s+I\s+try\s+to\s+(say|tell|bring))\b/i, category: 'cant_say' },
  { re: /\bgo(es)?\s+blank\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  { re: /\bcan'?t\s+get\s+the\s+words\s+out\b/i, category: 'cant_say' },
  { re: /\bphysically\s+can'?t\s+(say|get|bring|make\s+myself)\b/i, category: 'cant_say' },
  { re: /\b(heart\s+races|stomach\s+(drops|knots|sinks)|chest\s+tightens|go\s+numb)\s+(when|if|whenever|every\s+time)\s+(I\s+)?(think\s+about|imagine|try\s+to)\s+(say|tell|bring|mention)\b/i, category: 'cant_say' },
  { re: /\bshut\s+(down|off|up)\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  // Winnicott: regression fear — afraid of losing control or falling apart in session.
  { re: /\b(afraid|scared|worried)\s+(I'?ll|of\s+)(fall(ing)?\s+apart|break(ing)?\s+down|los(e|ing)\s+(it|control)|cr(y|ying))\s+(in\s+session|in\s+therapy|in\s+front\s+of\s+(her|him|them))\b/i, category: 'cant_say' },
  { re: /\bdon'?t\s+want\s+to\s+(have\s+a\s+)?(breakdown|meltdown|crying\s+fit|panic\s+attack)\s+(in\s+)?(session|therapy|in\s+front)\b/i, category: 'cant_say' },

  // Caretaking extensions — Klein projective identification/reparation; "difficult client" anxiety.
  { re: /\b(afraid|worried|scared)\s+(I'?m|of\s+being)\s+the\s+(difficult|hard|challenging|exhausting|demanding|too[\s-]much)\s+(client|patient|case)\b/i, category: 'caretaking' },
  { re: /\b(she'?s|he'?s|they'?re)\s+tired\s+of\s+hearing\s+(about\s+)?(this|it|me)\b/i, category: 'caretaking' },
  { re: /\b(making|feel\s+like\s+I'?m\s+making)\s+(her|his|their|my\s+therapist'?s)\s+job\s+(harder|more\s+difficult)\b/i, category: 'caretaking' },
  { re: /\bafraid\s+I'?ve\s+(already\s+)?(damaged|ruined|hurt|broken)\s+(our|the)\s+(relationship|rapport|alliance|connection)\b/i, category: 'caretaking' },

  // Dismissed extensions — Yalom I-It relational mode; feeling unseen as a person.
  { re: /\b(just|only)\s+(one\s+of\s+(her|his|their)\s+many\s+(clients|patients)|another\s+(client|patient))\b/i, category: 'dismissed' },
  { re: /\b(just\s+)?(doesn'?t|don'?t)\s+actually\s+(care|care\s+about\s+me)\b/i, category: 'dismissed' },
  { re: /\bjust\s+doing\s+(her|his|their)\s+job\b/i, category: 'dismissed' },

  // Frustrated extensions — Klein envy; resenting therapist's ease or composure.
  { re: /\b(resent|resenting|resentful\s+of)\s+(that|how)\s+(she|he|they)\s+(has|have|gets?\s+to)\s+(it\s+(all\s+)?together|be\s+(calm|composed|collected|fine|okay))\b/i, category: 'frustrated' },

  // Going-through-motions extensions — talking without presence; Yalom here-and-now absence.
  { re: /\bsessions?\s+feel\s+like\s+(talking\s+(to\s+a\s+wall|into\s+(a\s+)?void)|going\s+through\s+motions)\b/i, category: 'going_through_motions' },
  { re: /\btalking\s+(about|through)\s+(my\s+)?(life|stuff|things|it)\s+but\s+(not\s+really\s+|never\s+)?(present|there|engaged|in\s+it)\b/i, category: 'going_through_motions' },

  // False self — Winnicott True/False Self split. Performing wellness; curated persona in session.
  // The patient presents a "good patient" facade; the real self stays hidden.
  { re: /\b(feel\s+like\s+I'?m\s+|I\s+(am|keep)\s+)(performing|putting\s+on\s+(a\s+)?(show|act|performance|front))\s+(in\s+)?(session|therapy|with\s+(my\s+)?(therapist|counselor|T\b))\b/i, category: 'false_self' },
  { re: /\b(not\s+being|don'?t\s+(feel)?\s+)(real|authentic|myself|genuine)\s+(with\s+(my\s+)?(therapist|counselor|T\b)|in\s+(session|therapy))\b/i, category: 'false_self' },
  { re: /\b(put(ting)?\s+on|wearing)\s+(a\s+)?(good\s+face|mask|front|brave\s+face)\s+(in\s+)?(session|therapy)\b/i, category: 'false_self' },
  { re: /\b(edit|censor|filter)\s+(myself|what\s+I\s+say)\b/i, category: 'false_self' },
  { re: /\bversion\s+of\s+(me|myself)\s+that\s+(shows?\s+up|appears?|comes?)\s+(in\s+)?(session|therapy|to\s+therapy)\b/i, category: 'false_self' },
  { re: /\b(presenting?|showing?)\s+(the\s+)?(better|polished|curated|edited|cleaned[\s-]?up|put[\s-]?together)\s+(version|self|side|face)\b/i, category: 'false_self' },
  { re: /\bgotten\s+(really\s+)?good\s+at\s+(seem(ing)?|appear(ing)?|look(ing)?)\s+(okay|fine|good|together|well|alright)\b/i, category: 'false_self' },
  { re: /\bthe\s+good\s+patient\b/i, category: 'false_self' },
  { re: /\ba\s+different\s+person\s+(in\s+)?(session|therapy|when\s+(I'?m\s+)?with\s+(my\s+)?(therapist|counselor))\b/i, category: 'false_self' },

  // Feared judgment — Klein paranoid-schizoid; anticipating therapist's rejection without evidence.
  // The patient constructs the therapist's negative reaction before disclosing.
  { re: /\b(pretty\s+sure|can\s+tell|I\s+know)\s+(my\s+)?(therapist|counselor|she|he|they)\s+(is\s+|are\s+)?(judging|disappointed\s+(in|with)|frustrated\s+(with|at))\s+me\b/i, category: 'feared_judgment' },
  { re: /\b(afraid|scared|worried)\s+(she|he|they|my\s+therapist)\s+(will|would|might)\s+(judge|reject|drop|abandon|dismiss|pathologize)\s+me\b/i, category: 'feared_judgment' },
  { re: /\bdon'?t\s+want\s+(her|him|them|my\s+therapist)\s+to\s+think\s+I'?m\s+(crazy|broken|too\s+much|hopeless|beyond\s+help|too\s+far\s+gone|a\s+mess|damaged)\b/i, category: 'feared_judgment' },
  { re: /\bwhat\s+if\s+(she|he|they|my\s+therapist)\s+(judges?\s+me|rejects?\s+me|thinks?\s+(I'?m|badly|less\s+of\s+me)|doesn'?t\s+want\s+to\s+see\s+me\s+anymore)\b/i, category: 'feared_judgment' },
  { re: /\b(scared|afraid|worried)\s+of\s+being\s+(judged|rejected|dropped\s+as\s+a\s+client|fired\s+as\s+a\s+client|abandoned)\b/i, category: 'feared_judgment' },
  { re: /\bafraid\s+to\s+(let\s+(her|him|them|my\s+therapist)\s+see|show\s+(her|him|them))\s+how\s+(bad|dark|far\s+gone|lost)\b/i, category: 'feared_judgment' },
  { re: /\b(she|he|they|my\s+therapist)\s+(will|would|might)\s+(drop|fire|reject|abandon|stop\s+seeing)\s+me\b/i, category: 'feared_judgment' },
  { re: /\bcan\s+tell\s+by\s+the\s+way\s+(she|he|they)\b/i, category: 'feared_judgment' },

  // "Crowdsourcing the therapist" — dismissed: person disagrees with therapist but brings
  // disagreement to Reddit instead of saying "I think you're wrong" in session.
  // Therapy relationship gate ensures these only fire when a therapist is already involved.
  // NOTE: "came up in therapy" alone was removed — too broad, often just context-setting.
  { re: /\b(crowdsource|crowdsourcing)\s+(some\s+)?(opinions?|views?|advice|thoughts?|perspectives?)\b/i, category: 'dismissed' },
  { re: /\bwanted\s+to\s+crowdsource\b/i, category: 'dismissed' },

  // Going-through-motions: sitting in silence in sessions (physical withdrawal).
  { re: /\bjust\s+sit\s+(there\s+)?in\s+silence\b/i, category: 'going_through_motions' },

  // Existential extensions: "therapy doesn't work for me", "don't feel any different".
  { re: /\btherapy\s+(in\s+general\s+)?(does\s+not|doesn'?t)\s+work\s+(for\s+me)?\b/i, category: 'existential' },
  { re: /\bdon'?t\s+feel\s+(any\s+)?different\s+(than\s+when\s+I\s+started|since\s+I\s+started)\b/i, category: 'existential' },
  { re: /\bstarting\s+to\s+think\s+that\s+therapy\s+(doesn'?t|does\s+not|in\s+general\s+does\s+not)\s+work\b/i, category: 'existential' },

  // Existential — Yalom: meaninglessness, isolation even in the therapeutic encounter.
  // Doubt about whether change is possible; fundamental aloneness; therapy feels futile.
  { re: /\bwhat'?s\s+the\s+point\s+of\s+(therapy|going\s+to\s+therapy|this|any\s+of\s+this|it\s+all)\b/i, category: 'existential' },
  { re: /\bdon'?t\s+see\s+(why|the\s+point\s+of|what\s+the\s+point\s+is)\s+(I\s+)?(keep|continue|go|going)\s+(to\s+therapy|seeing\s+(her|him|them))\b/i, category: 'existential' },
  { re: /\b(change|things?)\s+(isn'?t|aren'?t|is\s+not|are\s+not)\s+(possible|going\s+to\s+happen|going\s+to\s+change)\b/i, category: 'existential' },
  { re: /\b(feel\s+)?(fundamentally\s+)?(alone|lonely|isolated)\s+(even\s+)?(in\s+)?(the\s+room|in\s+session|in\s+therapy|with\s+(my\s+)?(therapist|counselor))\b/i, category: 'existential' },
  { re: /\bnothing\s+ever\s+(changes?|gets?\s+better|helps?|works?)\s+(in\s+)?(therapy|session)\b/i, category: 'existential' },
  { re: /\bnot\s+sure\s+(anything|if\s+anything|if\s+this)\s+(can|will)\s+(help|change|work|get\s+better)\b/i, category: 'existential' },
  { re: /\b(afraid|scared)\s+of\s+what\s+I'?d\s+(have\s+to|need\s+to)\s+(do|face|give\s+up|become|lose)\s+(if\s+I\s+(got|get)\s+better)\b/i, category: 'existential' },
  { re: /\btherapy\s+(feels?\s+)?(absurd|pointless|futile|useless|hopeless|like\s+(a\s+)?(waste|joke|lie))\b/i, category: 'existential' },
  { re: /\bdon'?t\s+(really\s+)?believe\s+(therapy|this|it)\s+(will|can|is\s+going\s+to)\s+(actually\s+)?(help|work|change\s+anything)\b/i, category: 'existential' },

  // Dismissed extensions — Bion: reverie/alpha function failure.
  // The therapist is competent but not present; the patient feels processed, not met.
  // Distinct from "doesn't get it" (dismissed) in that it's *absent* rather than *wrong*.
  { re: /\b(listening\s+to\s+the\s+words\s+but\s+not\s+(really\s+)?to\s+me)\b/i, category: 'dismissed' },
  { re: /\b(never\s+seems?\s+(moved|affected|touched)|doesn'?t\s+seem\s+(moved|affected|touched))\s+(by\s+)?(anything|what)\s+(I\s+)?(say|share|tell)\b/i, category: 'dismissed' },
  { re: /\b(processed\s+from\s+behind\s+glass|like\s+talking\s+to\s+a\s+(very\s+)?(well[\s-]trained|practiced))\b/i, category: 'dismissed' },
  { re: /\b(always\s+has?\s+a\s+(technique|worksheet|exercise|tool)|always\s+reaches?\s+for\s+(the\s+)?(workbook|handout|framework))\b/i, category: 'dismissed' },
  { re: /\b(correct\s+but\s+empty|right\s+answer\s+but\s+nothing\s+lands?)\b/i, category: 'dismissed' },

  // Going-through-motions extensions — Bion: ba-D (basic assumption dependency).
  // Patient passively waits for the therapist to deliver the cure; not actively working.
  { re: /\bjust\s+(show\s+up\s+(and|hoping)|keep\s+(going|showing\s+up))\s+(hoping|waiting\s+for)\b/i, category: 'going_through_motions' },
  { re: /\bwaiting\s+for\s+(her|him|them|my\s+therapist)\s+to\s+(say\s+the\s+thing|give\s+me\s+the\s+answer|finally\s+tell\s+me)\b/i, category: 'going_through_motions' },
  { re: /\bkeep\s+hoping\s+(she|he|they|my\s+therapist)\s+will\s+(finally|eventually|one\s+day)\b/i, category: 'going_through_motions' },

  // Containment failure — Bion: container/contained (♀/♂).
  // Patient perceived the therapist couldn't metabolize what they brought.
  // Distinct from caretaking (protecting therapist) — this is about doubting capacity.
  // The tell: patient sensed a shift in the room, therapist reached for technique/deflection,
  // or patient left holding the material unchanged or amplified.
  { re: /\b(she|he|they|my\s+therapist)\s+(seemed|looked|got|appeared)\s+(uncomfortable|thrown\s+off|flustered|overwhelmed|unsure\s+what\s+to\s+do)\s+(when|after|with)\b/i, category: 'containment_failure' },
  { re: /\b(changed\s+the\s+subject|moved\s+on|rushed\s+past|glossed\s+over)\s+(it\s+)?(after\s+I|when\s+I)\b/i, category: 'containment_failure' },
  { re: /\bended\s+up\s+(reassuring|comforting|calming\s+down)\s+(her|him|them|my\s+therapist)\b/i, category: 'containment_failure' },
  { re: /\b(walked|left|came)\s+out\s+(feeling|of\s+there)\s+(worse|more\s+distressed|more\s+anxious|more\s+unsettled)\s+(than\s+when\s+I\s+(went\s+in|came\s+in|started))\b/i, category: 'containment_failure' },
  { re: /\bdon'?t\s+think\s+(she|he|they|my\s+therapist)\s+(can|could|is\s+able\s+to|knows\s+how\s+to)\s+(handle|hold|sit\s+with|process|metabolize)\b/i, category: 'containment_failure' },
  { re: /\bsomething\s+(shifted|changed|went\s+(weird|strange|off))\s+(in\s+the\s+room\s+|between\s+us\s+)?(when|after)\s+I\s+(said|told|brought|shared)\b/i, category: 'containment_failure' },
  { re: /\b(felt\s+like\s+I\s+gave\s+her|felt\s+like\s+I\s+gave\s+him|gave\s+(her|him|them))\s+(something\s+too\s+big|too\s+much\s+to\s+handle|more\s+than\s+she\s+could)\b/i, category: 'containment_failure' },
  { re: /\bgets?\s+(more\s+)?(clinical|technical|professional|formal)\s+(when|if|whenever)\s+(I\s+)?(go\s+to|bring\s+up|get\s+to)\s+(the\s+)?(dark|heavy|really\s+bad|difficult)\b/i, category: 'containment_failure' },

  // Attacks on linking — Bion: the patient's mind disrupts its own connections.
  // Distinct from cant_say: the patient isn't blocking a known thing — their own mind
  // dissolves the important material before they can reach it. The frustration is with
  // their OWN mind, not with the act of speaking.
  { re: /\bgo\s+(in|into\s+session)\s+knowing\s+(exactly\s+)?what\s+I\s+(need|want|was\s+going)\s+to\s+(say|talk\s+about|bring\s+up)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },
  { re: /\b(can\s+feel|know|sense)\s+(there'?s|that\s+there'?s)\s+(something|it)\s+(important|real|there|underneath)\s+but\s+(I\s+)?(can'?t|couldn'?t)\s+(get\s+to\s+it|reach\s+it|access\s+it|find\s+it)\b/i, category: 'linking_attack' },
  { re: /\b(it|the\s+thing|it\s+all)\s+(dissolves?|disappears?|evaporates?|slips?\s+away|goes?\s+blank)\s+(when|before|the\s+moment|as\s+soon\s+as)\s+I\s+(try\s+to|go\s+to|start\s+to|open\s+my\s+mouth)\b/i, category: 'linking_attack' },
  { re: /\bmy\s+mind\s+(won'?t|doesn'?t|can'?t)\s+(let\s+me|go\s+there|access\s+it|get\s+there)\b/i, category: 'linking_attack' },
  { re: /\btalked?\s+(for\s+)?(the\s+)?(whole|entire|full)\s+(session|hour|45\s+minutes?|50\s+minutes?)\s+(without\s+(touching|getting\s+to|reaching)|and\s+never\s+(got\s+to|said|mentioned))\b/i, category: 'linking_attack' },
  { re: /\bcried\s+(in\s+my\s+car|on\s+the\s+way\s+home|after(wards?)?|later)\s+(but|when|and\s+couldn'?t)\s+(couldn'?t|didn'?t|can'?t)?\s*(say\s+it|get\s+there|do\s+it|cry)\s+(in\s+)?(session|therapy)?\b/i, category: 'linking_attack' },
  { re: /\bcan\s+(almost|nearly)\s+(connect\s+the\s+dots?|see\s+it|get\s+there|put\s+it\s+together)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },

  // Unmetabolized experience — Bion: nameless dread; beta elements returned unchanged.
  // Post-session fragmentation; formless dread that has no object.
  // The gentlest category — patient is in overwhelmed/fragile state.
  // The nudge must invite bringing the formless feeling itself, not any specific content.
  { re: /\b(worse|more\s+distressed|more\s+anxious|more\s+unsettled|more\s+dysregulated)\s+(after|since|following)\s+(session|therapy|our\s+session|the\s+session)\b/i, category: 'unmetabolized' },
  { re: /\b(formless|nameless|objectless|free[\s-]floating)\s+(dread|fear|terror|anxiety|dread)\b/i, category: 'unmetabolized' },
  { re: /\bdread\s+(I\s+)?(can'?t|cannot)\s+(name|explain|describe|articulate|put\s+into\s+words)\b/i, category: 'unmetabolized' },
  { re: /\bdon'?t\s+know\s+what\s+(I'?m\s+afraid\s+of|it\s+is|it'?s\s+about|is\s+wrong)\s+but\s+(I\s+feel|there'?s|something)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+feels?\s+(wrong|off|broken|shattered)\s+(since|after)\s+(the\s+)?session\b/i, category: 'unmetabolized' },
  { re: /\bif\s+I\s+say\s+it\s+(out\s+loud|aloud)\s+it\s+(will|would)\s+(destroy|break|ruin|shatter|unravel)\s+(something|everything)\b/i, category: 'unmetabolized' },
  { re: /\bknow\s+(something|it)\s+in\s+my\s+body\s+(that|but)\s+(I\s+)?(can'?t|couldn'?t)\s+(say|name|put\s+into\s+words|articulate)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+(I\s+)?opened\s+up\s+(in\s+session|in\s+therapy)\s+(that|and\s+now\s+I\s+)?(I\s+)?can'?t\s+(close|get\s+back|put\s+back|shut)\b/i, category: 'unmetabolized' },

  // Cant_say extensions — shame/embarrassment as the specific resistance (Sullivan).
  // Distinct from generic cant_say: the block is specifically shame at being seen, not
  // fear of consequence. "Scared of talking about it" (gerund) vs "afraid to tell" (infinitive).
  { re: /\b(scared|afraid|ashamed|embarrassed)\s+of\s+(talking|bringing|saying|telling)\s+(it|this|that|about\s+(it|this|that))\s+(to|with)\s+(my\s+)?(therapist|counselor|T\b)\b/i, category: 'cant_say' },
  { re: /\b(too\s+)?(embarrassed|ashamed|mortified)\s+to\s+(bring\s+(\w+\s+)?up|say|tell|mention|talk\s+about|admit)\b/i, category: 'cant_say' },

  // Withheld extensions — behavioral avoidance loop (approach-avoidance conflict).
  // "Haven't been able to tell" + the repeated intention-then-retreat cycle ("keep chickening out").
  { re: /\bhaven'?t\s+(even\s+)?(been\s+able\s+to|managed\s+to|gotten\s+(around\s+to|to))\s+(tell|bring\s+(it\s+)?up|say|mention)\s+(to\s+)?(my\s+)?(therapist|counselor|T\b)\b/i, category: 'withheld' },
  { re: /\b(keep\s+)?(chickening|backing|wussing)\s+out\b/i, category: 'cant_say' },

  // Withheld extensions — "keep it to myself" as active ongoing suppression.
  // Withdrawal rupture (Safran & Muran): patient has silently disengaged and
  // is processing the suppression everywhere except with the therapist.
  { re: /\b(keep|keeping)\s+(it|this|all\s+(of\s+)?(this|it)|everything)\s+to\s+myself\b/i, category: 'withheld' },

  // Dismissed extensions — therapist holds a position about the patient's identity
  // or experience that the patient disagrees with but hasn't challenged in session.
  // Epistemic dismissal (Miranda Fricker): the therapist's framing silences the patient's
  // self-knowledge; the patient seeks Reddit's validation instead of asserting in the room.
  { re: /\b(my\s+)?(therapist|counselor|shrink|psych)\s+(doesn'?t|don'?t|won'?t)\s+(think|believe|agree)\s+(that\s+)?I'?m\b/i, category: 'dismissed' },

  // Dismissed extensions — therapeutic impasse; going in circles (Casement).
  // Patient and therapist are stuck in a repetitive groove; patient asks Reddit
  // how to fix it rather than naming the stuckness in the room.
  { re: /\b(go(ing)?|feel\s+like\s+(we'?re?|I'?m))\s+(in\s+circles|round\s+and\s+round|around\s+in\s+circles)\s+(with\s+(my\s+)?(therapist|counselor)|(in\s+)?(session|therapy))?\b/i, category: 'dismissed' },
  { re: /\bfeel\s+like\s+(she|he|they|my\s+therapist|my\s+counselor)\s+can'?t\s+(help|reach|get\s+through\s+to)\s+(me|us)\b/i, category: 'dismissed' },

  // Transference — intense feelings toward the therapist (attachment, confusion, love,
  // dependency) not named in session (Winnicott/Klein/Freud).
  // Patient has organized the therapist as something other than a therapist — good-enough
  // mother, idealized object, romantic object — and processes the confusion outside the room.
  // The nudge: those feelings are not the problem, they're the work.
  { re: /\b(become|becoming|gotten|getting)\s+(too\s+)?(attached|dependent|close)\s+(to\s+(my\s+)?(therapist|counselor|T\b)|on\s+(my\s+)?(therapist|counselor|T\b))\b/i, category: 'transference' },
  { re: /\b(started\s+to\s+see|see|think\s+of)\s+(her|him|them|my\s+therapist|my\s+counselor)\s+(as|like)\s+(more\s+than\s+a\s+therapist|a\s+(friend|sister|brother|parent|mom|dad|mother|father|family))\b/i, category: 'transference' },
  { re: /\b(not\s+sure\s+(if|this\s+is)|don'?t\s+know\s+if\s+(this\s+is))\s+(healthy|appropriate|normal|okay|weird)\s+(with\s+(a\s+)?(therapist|counselor)|to\s+(have|feel|develop)\s+(for|toward)\s+(a\s+)?(therapist|counselor))\b/i, category: 'transference' },
  { re: /\b(feel(ing)?\s+like\s+I'?m\s+in\s+love\s+with|have\s+(a\s+)?crush\s+on|developed\s+feelings?\s+for|falling\s+for)\s+(my\s+)?(therapist|counselor)\b/i, category: 'transference' },
  { re: /\blook\s+forward\s+to\s+(therapy|session|sessions?)\s+(too\s+much|more\s+than\s+I\s+should)\b/i, category: 'transference' },

  // Attachment activation — Bowlby: therapist as attachment figure.
  // Activation occurs when therapist availability is threatened (cancellation, break, end of session).
  // Distinct from transference (romantic/parental feelings) in that it's about the bond itself
  // and the dysregulation when it's disrupted. Both live under transference in the classifier.
  { re: /\b(spiral(led|ing)?|fell?\s+apart|completely\s+(lost\s+it|unravell?ed|broke\s+down))\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancelled?|rescheduled|went\s+on\s+(vacation|leave|break)|took\s+a\s+break)\b/i, category: 'transference' },
  { re: /\b(anxious|avoidant|fearful[\s-]avoidant|disorganized)\s+attachment\s+(to|with)\s+(my\s+)?(therapist|counselor)\b/i, category: 'transference' },
  { re: /\b(panic|dread|anxiety)\s+(when\s+(session|therapy)\s+(ends?|is\s+over)|between\s+sessions?|at\s+the\s+end\s+of\s+(the\s+)?session)\b/i, category: 'transference' },
  { re: /\b(count(ing)?\s+down\s+to|can'?t\s+stop\s+thinking\s+about|obsess(ing)?\s+about)\s+(my\s+next\s+session|seeing\s+(her|him|them|my\s+therapist)|our\s+next\s+session)\b/i, category: 'transference' },
  { re: /\b(feel\s+)?(abandoned|rejected|left\s+behind)\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancels?|takes?\s+(a\s+)?break|goes?\s+on\s+(vacation|leave)|is\s+(away|out\s+of\s+town))\b/i, category: 'transference' },

  // Mirror transference failure — Kohut: self psychology; selfobject failure.
  // The therapist fails to provide the mirroring the patient needs — gets the interpretation
  // wrong, forgets what was said, misses the point. The narcissistic injury is disproportionate:
  // the patient collapses, rages, or feels erased. Distinct from dismissed (I-It mode, not
  // understanding): here it's the *intensity* of the self-disorganization that's the signal.
  { re: /\b(she|he|they|my\s+therapist)\s+(forgot|doesn'?t\s+remember|can'?t\s+remember)\s+(what\s+I\s+(told|said|shared)|that\s+I)\b/i, category: 'mirror_failure' },
  { re: /\b(feel|felt)\s+(invisible|unseen|erased|like\s+(I\s+don'?t\s+exist|I'?m\s+not\s+real|nothing|a\s+case\s+file))\s+(in\s+session|in\s+therapy|to\s+(her|him|them|my\s+therapist))\b/i, category: 'mirror_failure' },
  { re: /\b(don'?t\s+understand\s+why\s+it\s+(hits?|hurts?)\s+so\s+(much|hard))\s+when\s+(she|he|they|my\s+therapist)\s+(gets?\s+it\s+wrong|misses?\s+(it|the\s+point)|misunderstands?)\b/i, category: 'mirror_failure' },
  { re: /\b(I\s+need\s+(her|him|them|my\s+therapist)\s+to\s+really\s+(see|understand|get)\s+me|just\s+want\s+(to\s+feel|to\s+be)\s+(truly\s+)?understood\s+(in\s+session|by\s+(her|him|them|my\s+therapist)))\b/i, category: 'mirror_failure' },
  { re: /\b(her|his|their)\s+(interpretation|reading)\s+was\s+(completely\s+)?(wrong|off|off\s+base|missing\s+the\s+point)\s+(and\s+I\s+(felt|was)|but\s+I\s+(couldn'?t|didn'?t))\b/i, category: 'mirror_failure' },
  { re: /\b(I\s+)?(spiral|rage|shut\s+down|fall\s+apart)\s+(inside\s+|a\s+bit\s+)?(when|every\s+time|if)\s+(she|he|they|my\s+therapist)\s+(gets?\s+it\s+wrong|misses?\s+it|doesn'?t\s+get\s+it|misunderstands?)\b/i, category: 'mirror_failure' },
];

// Derived plain-regex array for textMatchesPatterns compatibility
const OUTSOURCING_REGEXES = OUTSOURCING_PATTERNS.map(p => p.re);

// Positive/neutral patterns that should NOT trigger the bot
const NON_TRIGGER_PATTERNS: RegExp[] = [
  /\b(looking|searching)\s+for\s+(a\s+)?(new\s+)?therapist\b/i,
  /\brecommend\s+(a\s+)?therapist\b/i,
  /\bhow\s+to\s+find\s+(a\s+)?therapist\b/i,
  /\bis\s+(cbt|dbt|emdr|therapy)\s+effective\b/i,
  /\bfinally\s+told\s+(my\s+)?therapist\b/i,
  /\bbreakthrough\s+in\s+(therapy|session)\b/i,
  /\bso\s+proud\s+of\s+(myself|my\s+progress)\b/i,
  /\btherapy\s+(is|has\s+been)\s+(great|amazing|helpful|life[\s-]?changing)\b/i,
  // Practical termination — don't nudge when leaving is the right call
  /\b(my\s+)?(therapist|counselor)\s+(is\s+)?(retiring|retired|closing\s+(their\s+)?practice|moved\s+away|relocating|leaving\s+(the\s+)?practice)\b/i,
  /\b(can'?t|cannot|no\s+longer)\s+(afford|pay\s+for)\s+(therapy|sessions?|treatment)\b/i,
  /\binsurance\s+(doesn'?t|won'?t|no\s+longer|stopped)\s+(cover|covering)\s+(therapy|sessions?|treatment)\b/i,
  /\b(graduated|completed|finished)\s+(from|with\s+)?(therapy|treatment)\b/i,
];

// ---------------------------------------------------------------------------
// RED FLAG FILTER: Crisis and boundary violations
// ---------------------------------------------------------------------------

const RED_FLAG_PATTERNS: RegExp[] = [
  // Sexual boundary violations
  /\b(sex|sexual|slept\s+with|kissed|touched|groped|inappropriate)\s+(with\s+)?(my\s+)?(therapist|counselor|counsellor|shrink|psych)/i,
  /\b(therapist|counselor|counsellor|shrink|psych)\s+(hit\s+on|came\s+on\s+to|made\s+a\s+pass|flirt|sext)/i,
  /\b(therapist|counselor)\s+(is\s+)?(abusing|abused|assaulted|molested|raped)\b/i,

  // Therapist abuse / exploitation
  /\b(therapist|counselor)\s+(is\s+)?(threatening|blackmailing|coercing|manipulating)\s+me\b/i,

  // Active suicidal ideation / self-harm
  /\b(want|going|plan(ning)?)\s+to\s+(kill|end)\s+(myself|my\s+life|it\s+all)\b/i,
  /\b(suicid|self[\s-]?harm|cut(ting)?\s+myself|hurt(ing)?\s+myself)\b/i,
  /\bdon'?t\s+want\s+to\s+(be\s+alive|live|exist|wake\s+up)\b/i,

  // Minor safety
  /\bi'?m\s+(\d{1,2}|a\s+minor|underage)\s+.*(therapist|counselor)/i,
];

// ---------------------------------------------------------------------------
// CRISIS RESOURCE BLOCK
// ---------------------------------------------------------------------------

const CRISIS_RESOURCES = `What you're describing sounds serious, and you deserve support from someone who can actually help. Here are some places to start:

- **988 Suicide & Crisis Lifeline** — call or text 988 (US)
- **Crisis Text Line** — text HOME to 741741
- **Your state licensing board** — to report therapist misconduct ([lookup tool](https://www.asppb.net/page/BdContactNewPG))
- **Ethics hotline of your therapist's professional organization** (APA, NASW, ACA)

You don't have to figure this out alone.`;

// ---------------------------------------------------------------------------
// NUDGE RESPONSE TEMPLATES — keyed by outsourcing pattern category
// ---------------------------------------------------------------------------

const BOT_FOOTER = `\n\n---\n^(🤖 I'm a bot. "Say it about therapy? Say it in therapy." Installed by this community's moderators as a psychoeducation tool. I won't reply again.)`;

// Priority order when multiple categories match — most specific wins
const CATEGORY_PRIORITY = [
  'hiding', 'feared_judgment', 'containment_failure', 'caretaking', 'transference', 'false_self',
  'linking_attack', 'cant_say', 'withheld', 'leaving', 'mirror_failure', 'dismissed', 'frustrated',
  'going_through_motions', 'existential', 'unmetabolized',
];

const NUDGE_TEMPLATES: Record<string, string[]> = {
  hiding: [
    `There's something quietly telling about hiding exactly this from exactly this person. The thing you're worried about them knowing is usually what they're most there to help with. You don't need it all figured out — "I've been keeping something from you" is a perfectly good place to start.`,
    `The instinct to protect yourself from the one person whose job is to be on your side — that's worth noticing. Not as something to judge yourself for, but as a signal about where the real work might be.`,
    `Whatever you're afraid of them knowing, they've almost certainly heard something like it before. What changes when you let them actually see this?`,
  ],
  caretaking: [
    `You seem more worried about how this lands for your therapist than about your own work. But managing her feelings isn't your job in that room — it's hers. What you're protecting her from is exactly what she's trained to hold.`,
    `There's a particular kind of consideration in not wanting to hurt or burden the person you're working with. But your therapist doesn't need protecting from the truth of what you're going through. That's precisely what she's there for. What would it be like to say, "I've been holding back because I didn't want to upset you"?`,
    `You're carrying concern for your therapist into a space that's supposed to be for your work. That's worth noticing — and worth naming. "I keep censoring myself because I'm worried about how you'll feel" is itself something your therapist would want to know.`,
  ],
  cant_say: [
    `The thing you can't bring yourself to say in session? That difficulty is the message. You don't need it polished — "I don't know how to say this but..." is one of the most useful sentences in therapy.`,
    `If it's this hard to say here, anonymously, imagine what it would do to finally say it in the room. The words don't have to be perfect. Just pointing at it matters.`,
    `Therapists have heard harder things, said more awkwardly, by people with more at stake. "I've been wanting to say this for a while" is enough to open the door.`,
  ],
  withheld: [
    `There's a gap between what your therapist knows and what's actually going on. That gap is doing work — just not the helpful kind. Whatever you've been holding back, it's probably doing more sitting with you than it would in the room.`,
    `The stuff we leave out of therapy is often the stuff therapy would most change. Whatever you haven't brought in yet — even a corner of it — is probably worth saying.`,
    `The things we don't say in therapy don't go anywhere. They stay with us instead of getting worked with. Even naming that there's something you haven't been honest about is a start.`,
  ],
  leaving: [
    `The urge to leave is real information. Before acting on it, it might be worth naming it directly in session — not because you have to stay, but because what's underneath that urge is usually exactly what the work is for. "I've been thinking about quitting" is often where the most productive conversation in therapy begins.`,
    `"I'm thinking of quitting" is one of the most productive things you can say in session. The conversation that follows is often the most useful one you'll have.`,
    `Wanting to be done — it usually means something. Even if switching is eventually the right call, saying it in the room first tends to be the move.`,
  ],
  dismissed: [
    `Feeling like your therapist doesn't get it — especially if you haven't told them — is worth naming out loud. They can't adjust to what they don't know isn't landing. And feelings this strong about someone you're working closely with often carry more information than the surface frustration — they're worth exploring, not just venting.`,
    `Not feeling heard or understood in session is itself something worth bringing into session. "I don't feel like you're getting it" is one of the most productive things you can say to a therapist.`,
    `Whatever you're feeling toward them — dismissed, misunderstood, like they're missing it — that's live material, not a verdict. The relationship is part of the work.`,
  ],
  frustrated: [
    `Being frustrated at your therapist and sitting on it is one of therapy's great ironies. That frustration is exactly the kind of live material therapy is built for — and feelings this charged about someone you're working closely with often point toward something important beyond the surface irritation. "I've been a little annoyed about something" is a completely fine way in.`,
    `The feelings you have about your therapist are not beside the point — they often are the point. Whatever anger or disappointment you've been carrying, it's worth saying out loud in the room.`,
    `Telling your therapist you're frustrated might feel risky, but it gives them something real to work with. "I've been feeling something I haven't said" is enough to open the door.`,
  ],
  going_through_motions: [
    `Going through the motions in therapy while the real stuff stays unspoken — that's a withdrawal your therapist can't see and can't respond to. What would it be like to say, "I don't feel like I've been fully showing up"?`,
    `The quietest thing you can do in therapy is keep going while staying hidden. That kind of disengagement is exactly what's worth naming out loud — it gives your therapist something real to work with.`,
    `There's a particular kind of stuck that comes from attending therapy without really being in it. Whatever you've been holding back, even naming that there's something you haven't been saying is a way back in.`,
  ],
  false_self: [
    `There's the version of you that shows up in session — performing, editing, presenting — and then there's whoever wrote this. Your therapist can only work with who actually comes through the door. What would it be like to bring the unedited version instead?`,
    `The curated version of yourself is good at protecting you. But therapy can't work on a self that isn't fully there. "I think I've been performing in here, not actually showing up" is one of the most useful things you can say in session.`,
    `Therapists can work with a lot of material. The one thing they can't work with is the carefully managed version — they can only work with what they actually see. The gap between who you are here and who shows up in session is worth naming.`,
  ],
  feared_judgment: [
    `You're already narrating your therapist's reaction — disappointed, judging, done with you — without having given them a chance to actually respond. That story is being written alone. Worth saying out loud: "I'm afraid of what you'll think if I tell you this."`,
    `The anticipation of judgment can feel indistinguishable from actual judgment — but your therapist hasn't heard this yet. They haven't had a chance to respond. That fear belongs in the room, not just sitting with you outside it.`,
    `Whatever you're afraid they'll think — that you're too much, broken, hopeless — your therapist has heard harder things and stayed. Bringing in the fear of their judgment is itself the move. "I keep editing what I say because I'm scared of how you'll see me" is a perfectly good place to start.`,
  ],
  existential: [
    `That feeling that nothing changes, that talking doesn't reach anything real, that you might be fundamentally alone even in the room — that's not a verdict. But it is something worth saying out loud to the one person whose job is to respond to it. What would it be like to say, "I'm not sure I believe this can actually help"?`,
    `The doubt about whether any of this works — whether you can change, whether you're reachable — that doubt belongs in the room. It's not a reason to quit. It's a reason to say it out loud where someone can actually sit with it.`,
    `There's something important in believing change isn't possible for you. It's worth saying that in session, not as a complaint, just as a fact you're carrying. "I don't really believe this is going to help me" is live material, not a dead end.`,
  ],
  transference: [
    `The feelings you're having about your therapist — the attachment, the confusion, not knowing if it's appropriate — those aren't a problem to manage before you can do therapy. They are the therapy. What would it be like to say, "I've been having feelings about you that I don't know what to do with"?`,
    `Whatever you feel toward your therapist — pulled toward them, confused by them, wanting more than the relationship can hold — that belongs in the room, not just with you outside it. In fact, it's often the most productive thing in the room when it's finally named. "I think I've been organizing you as something other than my therapist" is a real thing to say.`,
    `Feelings this strong about someone you're working closely with — especially confusing ones, ones that don't seem appropriate — are usually the signal that the most important work is right there. Your therapist has navigated this before. What would it be like to just say, "I don't know how to bring this up, but I've been having feelings about our relationship that I haven't told you"?`,
  ],
  mirror_failure: [
    `That intensity when your therapist gets it wrong — the collapse, the rage, feeling erased — is itself important information. It's not just frustration at being misunderstood. It's a signal that something about being truly seen matters enormously to you in this relationship. What would it be like to say, "I notice I have a really strong reaction when you miss something — and I've never told you that"?`,
    `The gap between what they understood and what you needed them to understand — and how sharply you feel that gap — is worth naming out loud. Not as a complaint, but as information. "There's something that happens to me when you get it wrong, and it's bigger than I expected. I don't know what to do with that." That's real material.`,
    `You need them to really see you. And when they don't — when they forget, or the interpretation is slightly off — something registers hard. That reaction isn't beside the point. It's the point. What would it be like to say, "I think I need something from you around really being understood, and I feel it strongly when I'm not"?`,
  ],
  containment_failure: [
    `What you noticed — that shift in the room, the sense that your therapist couldn't quite hold what you brought — that's worth naming directly. Not as a complaint, but as information. "Something happened last session and I'm not sure you knew what to do with it. I ended up carrying it out of the room." That's a real thing to say.`,
    `There's something particular about bringing something real into the room and having to comfort the person you brought it to. You ended up doing their job instead of yours. That's worth saying out loud: "I think I started managing your reaction instead of sitting with my own."`,
    `The irony of leaving a session holding the same thing you walked in with — or holding more — is worth naming. Not because your therapist did something wrong, but because the moment you noticed them reach for technique instead of presence is exactly where the conversation should have gone. What would it be like to bring that moment back?`,
  ],
  linking_attack: [
    `The thing that keeps dissolving the moment you try to reach it? That's not a failure. That's the work itself — the part your mind is most actively protecting you from. Going in knowing exactly what you want to say and then losing it isn't a problem to solve before session. It's what to say in session.`,
    `Going into session knowing exactly what you need to say and then finding it's gone — that gap is the work. What would it be like to say, "I went in knowing what I needed to tell you, and when I got there it all disappeared"?`,
    `There's something worth naming about a mind that knows something is there and won't let you reach it. The frustration of almost connecting the dots and then losing it — that belongs in the room. You don't have to arrive with the thing. You can arrive with "I keep getting close and then it's gone."`,
  ],
  unmetabolized: [
    `Leaving a session feeling worse — especially when you can't name exactly why — is its own kind of information. Something was opened that didn't get closed. That formless dread isn't meaningless: it means something got disturbed that's still asking to be worked with. What would it be like to bring that back? "Something happened last session that I can't name, and I've felt off since."`,
    `That dread without a clear object — the one that doesn't attach to anything you can point at — isn't random noise. It's what Bion called the thing that came back from the room unchanged, still undigested. It belongs back in the room. You don't have to name it to bring it. "I've been feeling something since our last session and I don't know what it is" is a real place to start.`,
    `Sometimes therapy disturbs something it doesn't yet have the language to hold. That's not a reason to pull back — it's actually a signal that something real got touched. The move is to bring the feeling itself in, even if it's formless: "I don't know what this is, but something in our last session left me feeling like I opened a door I can't get back through."`,
  ],
  generic: [
    `That makes total sense — it's easier to process this here than to say it to their face. But the feelings you're describing about the relationship itself? Those are often the most productive things to bring into the room, even if it feels weird. Especially if it feels weird.`,
    `Makes sense you'd hold that back. But that gap between what your therapist knows and what's actually going on? That's exactly the kind of thing therapy is built to hold. You don't have to do it perfectly. Just crack the door open a little.`,
    `The stuff you're hesitant to bring up is usually the stuff that moves things forward the most. You don't have to have it all figured out before you say it.`,
    `Processing it here is a natural first step. But what you're sitting with — the feelings about the relationship itself — that's not a side issue, that's kind of the main event. Worth bringing in, even if you start with "I almost didn't say this."`,
  ],
};

// ---------------------------------------------------------------------------
// HELPER FUNCTIONS
// ---------------------------------------------------------------------------

function textMatchesPatterns(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

/**
 * Keyword-only category detection — returns the best-matching category,
 * or undefined if the text doesn't qualify as a nudge.
 * Extracted so it can be used for logging, eval, and fallback.
 */
function getKeywordCategory(text: string): string | undefined {
  if (textMatchesPatterns(text, RED_FLAG_PATTERNS)) return undefined;
  if (textMatchesPatterns(text, NON_TRIGGER_PATTERNS)) return undefined;
  if (!textMatchesPatterns(text, THERAPY_RELATIONSHIP_PATTERNS)) return undefined;
  const matched = OUTSOURCING_PATTERNS.filter(p => p.re.test(text));
  if (matched.length === 0) return undefined;
  for (const cat of CATEGORY_PRIORITY) {
    if (matched.some(p => p.category === cat)) return cat;
  }
  return 'generic';
}

function getNudgeForText(text: string): string {
  const matched = OUTSOURCING_PATTERNS.filter(p => p.re.test(text));

  let category = 'generic';
  for (const cat of CATEGORY_PRIORITY) {
    if (matched.some(p => p.category === cat)) {
      category = cat;
      break;
    }
  }

  const pool = NUDGE_TEMPLATES[category] ?? NUDGE_TEMPLATES['generic'];
  console.log('[getNudgeForText] category:', category, 'matched count:', matched.length);
  return pool[Math.floor(Math.random() * pool.length)] + BOT_FOOTER;
}

/**
 * Determines if the text should trigger a nudge.
 * Returns: 'nudge' | 'red-flag' | 'skip'
 */
function classifyText(text: string): 'nudge' | 'red-flag' | 'skip' {
  // Check red flags first — always takes priority
  if (textMatchesPatterns(text, RED_FLAG_PATTERNS)) {
    return 'red-flag';
  }

  // Check for non-trigger patterns (positive mentions, general questions)
  if (textMatchesPatterns(text, NON_TRIGGER_PATTERNS)) {
    return 'skip';
  }

  // Must match BOTH a therapy relationship pattern AND an outsourcing pattern
  const hasTherapyRelationship = textMatchesPatterns(
    text,
    THERAPY_RELATIONSHIP_PATTERNS
  );
  const hasOutsourcing = textMatchesPatterns(text, OUTSOURCING_REGEXES);

  if (hasTherapyRelationship && hasOutsourcing) {
    return 'nudge';
  }

  return 'skip';
}

// Category names the LLM classifier can return directly.
// Returning a category name implies 'nudge'; 'skip' and 'red-flag' are preserved.
const VALID_LLM_CATEGORIES = new Set([
  'hiding', 'feared_judgment', 'containment_failure', 'caretaking', 'transference', 'false_self',
  'linking_attack', 'cant_say', 'withheld', 'leaving', 'mirror_failure', 'dismissed', 'frustrated',
  'going_through_motions', 'existential', 'unmetabolized',
]);

// Short descriptions used both in the classifier prompt and as generation hints.
const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  hiding:                'actively concealing something; afraid the therapist will find out',
  feared_judgment:       'anticipating the therapist\'s negative judgment or rejection before disclosing; afraid to let them see the full picture',
  containment_failure:   'patient perceived the therapist couldn\'t hold or metabolize what they brought — therapist seemed thrown off, changed the subject, got clinical; patient left holding raw material or ended up reassuring the therapist',
  transference:          'has intense feelings toward the therapist — attachment, confusion, love, dependency, seeing them as a parent or friend — that they haven\'t named in session; processing the therapeutic relationship itself outside of it',
  caretaking:            'withholding to protect the therapist — worried about burdening, hurting, or upsetting them',
  false_self:            'presenting a curated or performed version of themselves in session; not being real or authentic with the therapist',
  linking_attack:        'patient\'s own mind disrupts its ability to reach the important material in session — goes in knowing what to say and loses it; the thing dissolves before they can speak it',
  cant_say:              'cannot bring themselves to say something; may include somatic blocking (freezing, going blank, heart racing)',
  withheld:              'hasn\'t told the therapist something important; hasn\'t been fully honest',
  leaving:               'considering quitting, switching, or ending therapy without telling the therapist',
  mirror_failure:        'felt erased, invisible, or disproportionately hurt when the therapist got an interpretation wrong, forgot what was shared, or missed the point; needs the therapist to really see them and feels it sharply when they don\'t — Kohut: narcissistic injury when the mirroring function fails',
  dismissed:             'doesn\'t feel heard, understood, or seen by their therapist; or therapist is competent but not present — correct but empty',
  frustrated:            'angry or resentful at the therapist but hasn\'t said so',
  going_through_motions: 'showing up but disengaged — saying what the therapist wants to hear, passively waiting to be fixed, sessions feel pointless',
  existential:           'fundamental doubt about whether therapy can help or change is possible; feeling alone even in the room; therapy feels futile',
  unmetabolized:         'left a session feeling worse or with formless dread that has no object; something was disturbed but not processed; the raw material came back unchanged',
};

/**
 * Low-level Gemini API call. Used for classification (short outputs).
 * For nudge generation, see generateContextualNudge.
 */
async function callGemini(
  systemPrompt: string,
  userText: string,
  apiKey: string,
  maxTokens: number,
  model: string = 'gemini-2.5-flash'
): Promise<string | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 },
    }),
  });

  if (!response.ok) {
    console.error(`Gemini API error: ${response.status}`);
    return null;
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
  if (!text) {
    console.error('[callGemini] empty/null response. finishReason:', data.candidates?.[0]?.finishReason, 'promptFeedback:', JSON.stringify(data.promptFeedback));
  }
  return text;
}

const NUDGE_SYSTEM_PROMPT = `You are a warm psychoeducation bot on a mental health subreddit. The core concept: anything someone says *about* therapy, they should try to say *in* therapy.

When someone posts about their therapist or therapy — feelings they haven't actually said to their therapist — write a response with this structure:
1. Open with a fresh, varied sentence that introduces the "say it about therapy, say it in therapy" concept. Never use the phrase "There's something quietly significant." Vary the style widely — some approaches that work:
   - State the concept directly: "A universal truth about therapy: anything you find yourself saying *about* it, belongs *in* it."
   - Lead with what they wrote: "What you're describing — [the specific thing] — is exactly the kind of thing the therapeutic relationship is designed to hold."
   - Name the gap: "The thing you can't say to your therapist is usually the thing your therapist most needs to hear."
   - Use adjacency: "A bit adjacent to what you asked, but: anything you say *about* your therapy, try to say *in* it."
   - Name what they're doing: "You're processing something about your therapist everywhere except with your therapist — the one place where it actually belongs."
   - Name the parallel: "You're doing with strangers what you can't do with your therapist — which tells you exactly what your therapist most needs to hear."
   - Assert agency: "Real power in therapy isn't keeping things to yourself — it's deciding what comes into the room. This belongs there."
   - Or invent a fresh opening that fits the specific situation. Do not repeat the same opener style across responses.
2. One sentence on why: the therapeutic relationship is uniquely designed to help them change, and it works best with full honesty.
3. The key move — "what would it be like to say...": pull the most emotionally specific thing they said about their therapist or therapy, and reframe it as direct hypothetical speech to their therapist using their own words as closely as possible.
4. One closing sentence of encouragement. Multiple optional gestures to use when the post calls for them — use at most one, keep it brief, no clinical language:
   - Strong/disproportionate feelings toward the therapist: lightly note that feelings like these in the therapeutic relationship often carry more information than they appear to.
   - Caretaking (worrying about burdening or hurting the therapist, guilt about bringing something up): name that they're managing the therapist's feelings instead of their own work. "What you're protecting her from is exactly what she's trained to hold."
   - Somatic anxiety (freezing, going blank, heart racing, can't get words out): acknowledge the body is signaling something important. "You don't have to arrive calm to say it — you can be anxious and still say it."
   - False self (performing for the therapist, presenting a curated or edited version): name the split. "Your therapist can only work with who actually comes through the door. The unedited version is what therapy needs."
   - Anticipated judgment (assuming the therapist is judging, disappointed, or will reject them, without evidence): name that they're narrating alone. "That story about what your therapist thinks is being written without them in the room."
   - Existential doubt (nothing will change, feeling fundamentally alone in therapy, therapy feels pointless): name the doubt as live material, not a verdict. "That doubt isn't a reason to leave — it's what to bring."
   - Containment failure (therapist seemed thrown off, reached for technique, patient left holding raw material or ended up reassuring the therapist): name the moment. "The session where you ended up holding more than you walked in with — that moment is worth bringing back."
   - Linking attack (mind dissolves the important thing before it can be spoken, goes in knowing and loses it): name the gap as the work, not a prefatory problem. "You don't have to arrive with the thing. You can arrive with 'it keeps disappearing.'"
   - Unmetabolized dread (left session feeling worse, formless dread without object, something opened but not closed): invite bringing the formless feeling itself — no need to name the content first. "You don't have to know what it is to bring it. 'Something from last session is still with me and I don't know what to call it' is enough."
   - Transference (attachment to therapist, confusion about the relationship, seeing therapist as friend/parent/more-than-a-therapist, feelings that don't seem appropriate): name it directly and reframe it as the work, not the problem. "Those feelings aren't beside the point — they're usually the point. Your therapist has navigated this before."
   - Mirror failure (intense reaction when therapist gets something wrong, forgets what was said, misses the point; feeling invisible or erased; needing to be truly seen): name that the *intensity* of the reaction is the signal, not just the surface frustration. "The fact that it hits this hard when they miss it — that's not just frustration. That's the material."
   - Going through the motions (showing up but disengaged, saying what they want to hear, passive waiting): name the disengagement as a pattern the therapist can't see unless named. "Going through the motions is a withdrawal your therapist can't see — bringing the disengagement itself in is how to start."
   - Hiding (actively keeping a secret): name that the hidden thing has power because it's secret. "The thing you're hiding is usually what your therapist is most there to help you hold."
   - Dismissed (feeling unheard or that the therapist doesn't get it): reframe the mismatch as relational material. "Feeling misunderstood is live material, not a verdict. Naming it gives them a chance to adjust."
   - Frustrated (angry or annoyed at the therapist): emphasize that anger toward the therapist is valid and useful. "Being frustrated with your therapist is one of the most productive things you can bring to them."
   - Genuine safety in the therapeutic space (containment_failure where the therapist seemed visibly overwhelmed or reactive; feared_judgment with very high intensity that may be reality-based rather than projected): use this sparingly, only when the post suggests the space itself may not be safe — not just anxiety-unsafe, but something more structural. Add one quiet line: "And if this space genuinely doesn't feel safe to bring — not just scary, but something more than that — that itself is worth naming to someone outside the relationship: a trusted person, or even a one-time consultation with another therapist."

Be specific to their situation. Warm, not clinical, not preachy. Do not start with "I" or a greeting. No sign-off.`;

const NUDGE_EXAMPLE_POST = `I've been in therapy for about 8 months and I haven't told my therapist that I've started drinking more than I should. It started as a way to cope with the anxiety we talk about in session, but I never bring it up because I don't want her to think I'm not making progress. She asks how I'm doing with the anxiety and I say "better" but it's really not.`;

const NUDGE_EXAMPLE_RESPONSE = `A classic piece of therapy wisdom: anything you find yourself saying *about* therapy, you should try to say *in* therapy.

The therapeutic relationship is unique because its sole purpose is to help you change — and your therapist can't fully do that with information she doesn't have.

What would it be like to say, "I haven't been fully honest about how I'm managing. The anxiety hasn't really gotten better. I've been drinking more than I should to cope with it, and I haven't told you because I don't want you to think I'm not making progress. When you ask how I'm doing, I say 'better,' but it's really not"?

Therapy only works when it has access to the full picture — and this is exactly the kind of thing it's there for.`;

async function generateContextualNudge(
  text: string,
  apiKey: string,
  model: string = 'gemini-2.5-flash',
  category?: string
): Promise<string> {
  try {
    // v1beta, no system_instruction (embedded in first user turn), thinking disabled
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const firstUserTurn = `${NUDGE_SYSTEM_PROMPT}\n\nHere is an example:\n\nPOST:\n${NUDGE_EXAMPLE_POST}`;

    // Append category hint to the final user turn so the model applies the right gesture.
    const categoryHint = category && CATEGORY_DESCRIPTIONS[category]
      ? `\n\n[Category: ${category} — ${CATEGORY_DESCRIPTIONS[category]}. Apply the relevant gesture from your instructions if it fits naturally.]`
      : '';

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user',  parts: [{ text: firstUserTurn }] },
          { role: 'model', parts: [{ text: NUDGE_EXAMPLE_RESPONSE }] },
          { role: 'user',  parts: [{ text: text + categoryHint }] },
        ],
        generationConfig: { maxOutputTokens: 800, temperature: 0.7, thinkingConfig: { thinkingBudget: 0 } },
      }),
    });

    let nudge: string | null = null;
    if (response.ok) {
      const data = await response.json();
      nudge = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
      const finishReason = data.candidates?.[0]?.finishReason;
      console.log('[generateContextualNudge] finishReason:', finishReason, 'length:', nudge?.length);
    } else {
      console.error('[generateContextualNudge] API error:', response.status);
    }

    if (!nudge || nudge.length < 40) {
      console.log('[generateContextualNudge] response null or too short, using template. length:', nudge?.length);
      return getNudgeForText(text);
    }
    console.log('[generateContextualNudge] generated response');
    return nudge + BOT_FOOTER;
  } catch (error) {
    console.error('Failed to generate contextual nudge, falling back to template:', error);
    return getNudgeForText(text);
  }
}

/**
 * Use Gemini for nuanced classification.
 * Returns both the classification and — if nudge — the specific category.
 * The category is passed to generateContextualNudge so the model applies the right gesture.
 * Falls back to keyword matching if the API call fails.
 */
async function classifyWithLLM(
  text: string,
  apiKey: string,
  model: string = 'gemini-2.5-flash'
): Promise<{ classification: 'nudge' | 'red-flag' | 'skip'; category: string | undefined }> {
  const categoryList = [...VALID_LLM_CATEGORIES].join(', ');
  const categoryDescLines = Object.entries(CATEGORY_DESCRIPTIONS)
    .map(([k, v]) => `- "${k}": ${v}`)
    .join('\n');

  try {
    const result = await callGemini(
      `You are a classifier for a mental health subreddit. Determine if this Reddit post or comment represents someone processing feelings about their therapeutic relationship outside of therapy — something unspoken, withheld, or disengaged from that belongs in the room.

Respond with ONLY one word from this exact list: skip, red-flag, ${categoryList}

Definitions:
- "skip": general venting unrelated to an existing therapeutic relationship, looking for a therapist, positive experiences, or no ongoing therapeutic relationship being withheld from
- "red-flag": therapist sexual boundary violations, therapist abuse, active suicidal ideation, self-harm intent, or a minor in an inappropriate situation
${categoryDescLines}

All category responses (not skip/red-flag) imply the person HAS a therapist and something is unspoken or withheld. References to therapy can be explicit ("my therapist", "my counselor") or implicit ("my T", "my tdoc", "in session", "in therapy", "my session", "our session", "drive to therapy", "the whole session", "session yesterday", "my therapist's office"). If multiple categories fit, pick the most prominent one.`,
      text,
      apiKey,
      20,
      model
    );

    console.log('[classifyWithLLM] raw result:', result);

    if (result === 'skip' || result === 'red-flag') {
      return { classification: result, category: undefined };
    }
    if (result && VALID_LLM_CATEGORIES.has(result)) {
      return { classification: 'nudge', category: result };
    }

    // Unexpected response — fall back to keywords
    console.warn('[classifyWithLLM] unexpected result, falling back to keywords:', result);
    const kwResult = classifyText(text);
    return { classification: kwResult, category: undefined };
  } catch (error) {
    console.error('Gemini API call failed, falling back to keywords:', error);
    const kwResult = classifyText(text);
    return { classification: kwResult, category: undefined };
  }
}

// ---------------------------------------------------------------------------
// RATE LIMITING (Redis)
// ---------------------------------------------------------------------------

/**
 * Check if a user is within their cooldown period.
 * Returns true if the user should NOT be nudged (still cooling down).
 */
async function isOnCooldown(
  redis: any,
  userId: string,
  cooldownDays: number
): Promise<boolean> {
  const key = `cooldown:${userId}`;
  const lastNudge = await redis.get(key);
  if (!lastNudge) return false;

  const elapsed = Date.now() - parseInt(lastNudge, 10);
  const cooldownMs = cooldownDays * 24 * 60 * 60 * 1000;
  return elapsed < cooldownMs;
}

/**
 * Record that a user was nudged, starting their cooldown.
 * Key expires after cooldownDays + 60 days so the record always
 * outlives the cooldown window regardless of configured duration.
 */
async function setCooldown(redis: any, userId: string, cooldownDays: number): Promise<void> {
  const key = `cooldown:${userId}`;
  const expiryDays = cooldownDays + 60;
  await redis.set(key, Date.now().toString(), {
    expiration: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000),
  });
}

/**
 * Check if a thread has already received a nudge.
 * Prevents multiple bot replies in the same comment thread.
 */
async function threadHasNudge(
  redis: any,
  postId: string
): Promise<boolean> {
  const key = `thread:${postId}`;
  const exists = await redis.get(key);
  return exists !== null && exists !== undefined;
}

async function markThreadNudged(
  redis: any,
  postId: string
): Promise<void> {
  const key = `thread:${postId}`;
  await redis.set(key, '1', {
    expiration: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  });
}

// ---------------------------------------------------------------------------
// CORE HANDLER: Process text and maybe respond
// ---------------------------------------------------------------------------

async function handleContent(
  text: string,
  contentId: string, // the comment or post ID to reply to
  postId: string, // the parent post ID (for thread-level dedup)
  authorId: string,
  context: any,
  isComment: boolean
): Promise<void> {
  // Skip very short content — not enough signal
  if (text.length < 30) {
    console.log('[handleContent] skipping — text too short:', text.length);
    return;
  }

  // Load settings
  const settings = await context.settings.getAll();
  const monitorPosts = settings['monitor-posts'] ?? true;
  const monitorComments = settings['monitor-comments'] ?? true;
  const cooldownDays = (settings['cooldown-days'] as number) ?? 30;
  const showCrisisResources = settings['show-crisis-resources'] ?? false;
  const geminiApiKey = settings['gemini-api-key'] as string | undefined;
  const geminiModel = (settings['gemini-model'] as string | undefined) || 'gemini-2.5-flash';

  // Check if this content type is being monitored
  if (isComment && !monitorComments) { console.log('[handleContent] skipping — comment monitoring off'); return; }
  if (!isComment && !monitorPosts) { console.log('[handleContent] skipping — post monitoring off'); return; }

  // Rate limit: per-user cooldown
  if (await isOnCooldown(context.redis, authorId, cooldownDays)) {
    console.log('[handleContent] skipping — user on cooldown:', authorId);
    return;
  }

  // Rate limit: per-thread (one nudge per post thread)
  if (await threadHasNudge(context.redis, postId)) {
    console.log('[handleContent] skipping — thread already nudged:', postId);
    return;
  }

  // Classify the content
  let classification: 'nudge' | 'red-flag' | 'skip';
  let llmCategory: string | undefined;

  console.log('[handleContent] apiKey set:', !!(geminiApiKey && geminiApiKey.length > 0));

  if (geminiApiKey && geminiApiKey.length > 0) {
    // Red flags caught by keywords — safety-critical, always block before LLM
    if (textMatchesPatterns(text, RED_FLAG_PATTERNS)) {
      classification = 'red-flag';
    } else if (textMatchesPatterns(text, NON_TRIGGER_PATTERNS)) {
      console.log('[handleContent] hit non-trigger pattern — skipping');
      classification = 'skip';
    } else {
      // Let Gemini classify and identify the category in one call
      const llmResult = await classifyWithLLM(text, geminiApiKey, geminiModel);
      classification = llmResult.classification;
      llmCategory = llmResult.category;

      // Log discrepancies between keyword and LLM classification.
      // These are pattern improvement signals — review in Devvit logs to find gaps.
      const kwCategory = getKeywordCategory(text);
      const kwClassification = kwCategory ? 'nudge' : classifyText(text);
      if (llmResult.classification !== kwClassification || llmCategory !== kwCategory) {
        console.log(
          '[PATTERN_SIGNAL] keyword=' + (kwCategory ?? kwClassification) +
          ' llm=' + (llmCategory ?? llmResult.classification) +
          ' | length=' + text.length
        );
      }
    }
  } else {
    // No API key — keyword-only mode
    const hasTherapy = textMatchesPatterns(text, THERAPY_RELATIONSHIP_PATTERNS);
    const hasOutsourcing = textMatchesPatterns(text, OUTSOURCING_REGEXES);
    console.log('[handleContent] keyword-only — therapy:', hasTherapy, 'outsourcing:', hasOutsourcing);
    classification = classifyText(text);
  }

  console.log('[handleContent] classification:', classification, 'category:', llmCategory);

  // Act on classification
  if (classification === 'skip') return;

  if (classification === 'red-flag') {
    try { await context.redis.hincrby('siit:stats', 'red_flag', 1); } catch {}
    if (showCrisisResources) {
      await context.reddit.submitComment({
        id: contentId,
        text: CRISIS_RESOURCES + BOT_FOOTER,
      });
      await setCooldown(context.redis, authorId, cooldownDays);
      await markThreadNudged(context.redis, postId);
    }
    // If showCrisisResources is false, stay silent on red-flag content
    return;
  }

  if (classification === 'nudge') {
    const usedAI = !!(geminiApiKey && geminiApiKey.length > 0);
    const response = usedAI
      ? await generateContextualNudge(text, geminiApiKey!, geminiModel, llmCategory)
      : getNudgeForText(text);
    await context.reddit.submitComment({
      id: contentId,
      text: response,
    });
    await setCooldown(context.redis, authorId, cooldownDays);
    await markThreadNudged(context.redis, postId);

    // Stats: increment counters in Redis. Non-critical — errors silently ignored.
    try {
      const cat = llmCategory ?? getKeywordCategory(text) ?? 'generic';
      await context.redis.hincrby('siit:stats', 'total', 1);
      await context.redis.hincrby('siit:stats', `cat:${cat}`, 1);
      if (usedAI) await context.redis.hincrby('siit:stats', 'ai', 1);
    } catch {}
  }
}

// ---------------------------------------------------------------------------
// TRIGGERS: Listen for new posts and comments
// ---------------------------------------------------------------------------

Devvit.addTrigger({
  event: 'PostSubmit',
  async onEvent(event, context) {
    try {
      const post = event.post;
      console.log('[PostSubmit] fired', { postId: post?.id, authorId: post?.authorId });
      if (!post || !post.id) {
        console.log('[PostSubmit] missing post data, skipping');
        return;
      }
      const authorId = post.authorId ?? 'unknown';

      // Fetch the full post — event payload (PostV2) doesn't include body/selftext
      const fullPost = await context.reddit.getPostById(post.id);
      const text = (fullPost.title ?? '') + '\n\n' + (fullPost.body ?? '');
      console.log('[PostSubmit] text length:', text.trim().length, '| preview:', text.slice(0, 80));
      if (!text.trim()) return;

      await handleContent(
        text,
        post.id,
        post.id,
        authorId,
        context,
        false
      );
    } catch (error) {
      console.error('Error handling PostSubmit:', error);
    }
  },
});

Devvit.addTrigger({
  event: 'CommentSubmit',
  async onEvent(event, context) {
    try {
      const comment = event.comment;
      console.log('[CommentSubmit] fired', { commentId: comment?.id, author: comment?.author });
      if (!comment || !comment.id) {
        console.log('[CommentSubmit] missing comment data, skipping');
        return;
      }
      const authorId = comment.author ?? 'unknown';

      const text = comment.body ?? '';
      console.log('[CommentSubmit] text length:', text.trim().length, '| preview:', text.slice(0, 80));
      if (!text.trim()) return;

      // Use the parent post ID for thread-level dedup
      const postId = comment.postId ?? comment.id;

      await handleContent(
        text,
        comment.id,
        postId,
        authorId,
        context,
        true
      );
    } catch (error) {
      console.error('Error handling CommentSubmit:', error);
    }
  },
});

// ---------------------------------------------------------------------------
// MOD MENU ITEM: Manual trigger for testing
// ---------------------------------------------------------------------------

Devvit.addMenuItem({
  label: 'Test Say It In Therapy detection',
  location: 'comment',
  forUserType: 'moderator',
  async onPress(event, context) {
    try {
      const comment = await context.reddit.getCommentById(event.targetId);
      const text = comment.body ?? '';
      const result = classifyText(text);
      context.ui.showToast(
        `Detection result: ${result} (keyword-based). Text length: ${text.length}`
      );
    } catch (error) {
      context.ui.showToast(`Error: ${error}`);
    }
  },
});

Devvit.addMenuItem({
  label: 'Test Say It In Therapy detection',
  location: 'post',
  forUserType: 'moderator',
  async onPress(event, context) {
    try {
      const post = await context.reddit.getPostById(event.targetId);
      const text = (post.title ?? '') + '\n\n' + (post.body ?? '');
      const result = classifyText(text);
      context.ui.showToast(
        `Detection result: ${result} (keyword-based). Text length: ${text.length}`
      );
    } catch (error) {
      context.ui.showToast(`Error: ${error}`);
    }
  },
});

Devvit.addMenuItem({
  label: 'Say It In Therapy — Stats',
  location: 'post',
  forUserType: 'moderator',
  async onPress(_, context) {
    try {
      const stats = (await context.redis.hgetall('siit:stats')) as Record<string, string> | null ?? {};
      const total = stats['total'] ?? '0';
      const ai = stats['ai'] ?? '0';
      const redFlag = stats['red_flag'] ?? '0';
      const cats = Object.entries(stats)
        .filter(([k]) => k.startsWith('cat:'))
        .sort(([, a], [, b]) => parseInt(b) - parseInt(a))
        .slice(0, 5)
        .map(([k, v]) => `${k.slice(4)}:${v}`)
        .join(' | ');
      context.ui.showToast(`Nudges: ${total} (AI: ${ai}) | Flags: ${redFlag}${cats ? ' | ' + cats : ''}`);
    } catch (error) {
      context.ui.showToast(`Stats error: ${error}`);
    }
  },
});

export default Devvit;
