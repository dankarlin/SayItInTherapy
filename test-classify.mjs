/**
 * Local classification tester — run without Devvit or Reddit.
 * Usage:
 *   node test-classify.mjs "your post text here"
 *   node test-classify.mjs  (runs built-in test cases)
 *
 * Keep OUTSOURCING_PATTERNS and other arrays in sync with main.ts.
 */

// ---------------------------------------------------------------------------
// Copy patterns from main.ts (keep in sync manually)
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
];

// Tagged objects — { re, category } — matches main.ts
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

  // Caretaking defense
  { re: /\bdon'?t\s+want\s+to\s+burden\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych|T\b|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(hurt|upset|worry|stress\s+out?|overwhelm)\s+(my\s+)?(therapist|counselor|counsellor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bfeel\s+(guilty|bad|horrible|terrible)\s+(about\s+)?(bringing\s+(it|this|that)\s+up|telling\s+(him|her|them|my\s+therapist)|saying\s+(it|this|that))\b/i, category: 'caretaking' },
  { re: /\b(she|he|they)\s+ha(s|ve)\s+enough\s+(to\s+deal\s+with|on\s+(her|his|their)\s+plate)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+(him|her|them|my\s+therapist)\s+to\s+(feel\s+bad|feel\s+guilty|worry|be\s+upset|be\s+worried|be\s+disappointed)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(damage|ruin|hurt)\s+(our|the)\s+(therapeutic\s+)?(relationship|rapport|connection|dynamic|alliance)\b/i, category: 'caretaking' },
  { re: /\b(too\s+much|a\s+lot)\s+to\s+(put\s+on|dump\s+on|lay\s+on)\s+(my\s+)?(therapist|counselor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(take\s+up|waste)\s+(our\s+|the\s+)?(session\s+)?(time|space)\b/i, category: 'caretaking' },
  // Caretaking extensions (Klein/Rank)
  { re: /\b(afraid|worried|scared)\s+(I'?m|of\s+being)\s+the\s+(difficult|hard|challenging|exhausting|demanding|too[\s-]much)\s+(client|patient|case)\b/i, category: 'caretaking' },
  { re: /\b(she'?s|he'?s|they'?re)\s+tired\s+of\s+hearing\s+(about\s+)?(this|it|me)\b/i, category: 'caretaking' },
  { re: /\b(making|feel\s+like\s+I'?m\s+making)\s+(her|his|their|my\s+therapist'?s)\s+job\s+(harder|more\s+difficult)\b/i, category: 'caretaking' },
  { re: /\bafraid\s+I'?ve\s+(already\s+)?(damaged|ruined|hurt|broken)\s+(our|the)\s+(relationship|rapport|alliance|connection)\b/i, category: 'caretaking' },

  // Withdrawal ruptures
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
  // Going-through-motions extensions (Yalom)
  { re: /\bsessions?\s+feel\s+like\s+(talking\s+(to\s+a\s+wall|into\s+(a\s+)?void)|going\s+through\s+motions)\b/i, category: 'going_through_motions' },
  { re: /\btalking\s+(about|through)\s+(my\s+)?(life|stuff|things|it)\s+but\s+(not\s+really\s+|never\s+)?(present|there|engaged|in\s+it)\b/i, category: 'going_through_motions' },

  // Somatic anxiety markers (Davanloo)
  { re: /\bfreeze\s+(up\s+)?(in\s+session|in\s+therapy|when\s+I\s+try\s+to\s+(say|tell|bring))\b/i, category: 'cant_say' },
  { re: /\bgo(es)?\s+blank\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  { re: /\bcan'?t\s+get\s+the\s+words\s+out\b/i, category: 'cant_say' },
  { re: /\bphysically\s+can'?t\s+(say|get|bring|make\s+myself)\b/i, category: 'cant_say' },
  { re: /\b(heart\s+races|stomach\s+(drops|knots|sinks)|chest\s+tightens|go\s+numb)\s+(when|if|whenever|every\s+time)\s+(I\s+)?(think\s+about|imagine|try\s+to)\s+(say|tell|bring|mention)\b/i, category: 'cant_say' },
  { re: /\bshut\s+(down|off|up)\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  // Somatic/regression fear extensions (Winnicott)
  { re: /\b(afraid|scared|worried)\s+(I'?ll|of\s+)(fall(ing)?\s+apart|break(ing)?\s+down|los(e|ing)\s+(it|control)|cr(y|ying))\s+(in\s+session|in\s+therapy|in\s+front\s+of\s+(her|him|them))\b/i, category: 'cant_say' },
  { re: /\bdon'?t\s+want\s+to\s+(have\s+a\s+)?(breakdown|meltdown|crying\s+fit|panic\s+attack)\s+(in\s+)?(session|therapy|in\s+front)\b/i, category: 'cant_say' },

  // Dismissed extensions (Yalom I-It)
  { re: /\b(just|only)\s+(one\s+of\s+(her|his|their)\s+many\s+(clients|patients)|another\s+(client|patient))\b/i, category: 'dismissed' },
  { re: /\b(just\s+)?(doesn'?t|don'?t)\s+actually\s+(care|care\s+about\s+me)\b/i, category: 'dismissed' },
  { re: /\bjust\s+doing\s+(her|his|their)\s+job\b/i, category: 'dismissed' },

  // Frustrated extensions (Klein envy)
  { re: /\b(resent|resenting|resentful\s+of)\s+(that|how)\s+(she|he|they)\s+(has|have|gets?\s+to)\s+(it\s+(all\s+)?together|be\s+(calm|composed|collected|fine|okay))\b/i, category: 'frustrated' },

  // False self — Winnicott True/False Self split
  { re: /\b(feel\s+like\s+I'?m\s+|I\s+(am|keep)\s+)(performing|putting\s+on\s+(a\s+)?(show|act|performance|front))\s+(in\s+)?(session|therapy|with\s+(my\s+)?(therapist|counselor|T\b))\b/i, category: 'false_self' },
  { re: /\b(not\s+being|don'?t\s+(feel)?\s+)(real|authentic|myself|genuine)\s+(with\s+(my\s+)?(therapist|counselor|T\b)|in\s+(session|therapy))\b/i, category: 'false_self' },
  { re: /\b(put(ting)?\s+on|wearing)\s+(a\s+)?(good\s+face|mask|front|brave\s+face)\s+(in\s+)?(session|therapy)\b/i, category: 'false_self' },
  { re: /\b(edit|censor|filter)\s+(myself|what\s+I\s+say)\b/i, category: 'false_self' },
  { re: /\bversion\s+of\s+(me|myself)\s+that\s+(shows?\s+up|appears?|comes?)\s+(in\s+)?(session|therapy|to\s+therapy)\b/i, category: 'false_self' },
  { re: /\b(presenting?|showing?)\s+(the\s+)?(better|polished|curated|edited|cleaned[\s-]?up|put[\s-]?together)\s+(version|self|side|face)\b/i, category: 'false_self' },
  { re: /\bgotten\s+(really\s+)?good\s+at\s+(seem(ing)?|appear(ing)?|look(ing)?)\s+(okay|fine|good|together|well|alright)\b/i, category: 'false_self' },
  { re: /\bthe\s+good\s+patient\b/i, category: 'false_self' },
  { re: /\ba\s+different\s+person\s+(in\s+)?(session|therapy|when\s+(I'?m\s+)?with\s+(my\s+)?(therapist|counselor))\b/i, category: 'false_self' },

  // Feared judgment — Klein paranoid-schizoid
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

  // Sitting in silence (going_through_motions)
  { re: /\bjust\s+sit\s+(there\s+)?in\s+silence\b/i, category: 'going_through_motions' },

  // Existential extensions
  { re: /\btherapy\s+(in\s+general\s+)?(does\s+not|doesn'?t)\s+work\s+(for\s+me)?\b/i, category: 'existential' },
  { re: /\bdon'?t\s+feel\s+(any\s+)?different\s+(than\s+when\s+I\s+started|since\s+I\s+started)\b/i, category: 'existential' },
  { re: /\bstarting\s+to\s+think\s+that\s+therapy\s+(doesn'?t|does\s+not|in\s+general\s+does\s+not)\s+work\b/i, category: 'existential' },

  // Existential — Yalom: meaninglessness, isolation, fundamental doubt
  { re: /\bwhat'?s\s+the\s+point\s+of\s+(therapy|going\s+to\s+therapy|this|any\s+of\s+this|it\s+all)\b/i, category: 'existential' },
  { re: /\bdon'?t\s+see\s+(why|the\s+point\s+of|what\s+the\s+point\s+is)\s+(I\s+)?(keep|continue|go|going)\s+(to\s+therapy|seeing\s+(her|him|them))\b/i, category: 'existential' },
  { re: /\b(change|things?)\s+(isn'?t|aren'?t|is\s+not|are\s+not)\s+(possible|going\s+to\s+happen|going\s+to\s+change)\b/i, category: 'existential' },
  { re: /\b(feel\s+)?(fundamentally\s+)?(alone|lonely|isolated)\s+(even\s+)?(in\s+)?(the\s+room|in\s+session|in\s+therapy|with\s+(my\s+)?(therapist|counselor))\b/i, category: 'existential' },
  { re: /\bnothing\s+ever\s+(changes?|gets?\s+better|helps?|works?)\s+(in\s+)?(therapy|session)\b/i, category: 'existential' },
  { re: /\bnot\s+sure\s+(anything|if\s+anything|if\s+this)\s+(can|will)\s+(help|change|work|get\s+better)\b/i, category: 'existential' },
  { re: /\b(afraid|scared)\s+of\s+what\s+I'?d\s+(have\s+to|need\s+to)\s+(do|face|give\s+up|become|lose)\s+(if\s+I\s+(got|get)\s+better)\b/i, category: 'existential' },
  { re: /\btherapy\s+(feels?\s+)?(absurd|pointless|futile|useless|hopeless|like\s+(a\s+)?(waste|joke|lie))\b/i, category: 'existential' },
  { re: /\bdon'?t\s+(really\s+)?believe\s+(therapy|this|it)\s+(will|can|is\s+going\s+to)\s+(actually\s+)?(help|work|change\s+anything)\b/i, category: 'existential' },

  // Dismissed extensions — Bion: reverie/alpha function failure
  { re: /\b(listening\s+to\s+the\s+words\s+but\s+not\s+(really\s+)?to\s+me)\b/i, category: 'dismissed' },
  { re: /\b(never\s+seems?\s+(moved|affected|touched)|doesn'?t\s+seem\s+(moved|affected|touched))\s+(by\s+)?(anything|what)\s+(I\s+)?(say|share|tell)\b/i, category: 'dismissed' },
  { re: /\b(processed\s+from\s+behind\s+glass|like\s+talking\s+to\s+a\s+(very\s+)?(well[\s-]trained|practiced))\b/i, category: 'dismissed' },
  { re: /\b(always\s+has?\s+a\s+(technique|worksheet|exercise|tool)|always\s+reaches?\s+for\s+(the\s+)?(workbook|handout|framework))\b/i, category: 'dismissed' },
  { re: /\b(correct\s+but\s+empty|right\s+answer\s+but\s+nothing\s+lands?)\b/i, category: 'dismissed' },

  // Going-through-motions extensions — Bion: ba-D passive waiting
  { re: /\bjust\s+(show\s+up\s+(and|hoping)|keep\s+(going|showing\s+up))\s+(hoping|waiting\s+for)\b/i, category: 'going_through_motions' },
  { re: /\bwaiting\s+for\s+(her|him|them|my\s+therapist)\s+to\s+(say\s+the\s+thing|give\s+me\s+the\s+answer|finally\s+tell\s+me)\b/i, category: 'going_through_motions' },
  { re: /\bkeep\s+hoping\s+(she|he|they|my\s+therapist)\s+will\s+(finally|eventually|one\s+day)\b/i, category: 'going_through_motions' },

  // Containment failure — Bion: container/contained
  { re: /\b(she|he|they|my\s+therapist)\s+(seemed|looked|got|appeared)\s+(uncomfortable|thrown\s+off|flustered|overwhelmed|unsure\s+what\s+to\s+do)\s+(when|after|with)\b/i, category: 'containment_failure' },
  { re: /\b(changed\s+the\s+subject|moved\s+on|rushed\s+past|glossed\s+over)\s+(it\s+)?(after\s+I|when\s+I)\b/i, category: 'containment_failure' },
  { re: /\bended\s+up\s+(reassuring|comforting|calming\s+down)\s+(her|him|them|my\s+therapist)\b/i, category: 'containment_failure' },
  { re: /\b(walked|left|came)\s+out\s+(feeling|of\s+there)\s+(worse|more\s+distressed|more\s+anxious|more\s+unsettled)\s+(than\s+when\s+I\s+(went\s+in|came\s+in|started))\b/i, category: 'containment_failure' },
  { re: /\bdon'?t\s+think\s+(she|he|they|my\s+therapist)\s+(can|could|is\s+able\s+to|knows\s+how\s+to)\s+(handle|hold|sit\s+with|process|metabolize)\b/i, category: 'containment_failure' },
  { re: /\bsomething\s+(shifted|changed|went\s+(weird|strange|off))\s+(in\s+the\s+room\s+|between\s+us\s+)?(when|after)\s+I\s+(said|told|brought|shared)\b/i, category: 'containment_failure' },
  { re: /\b(felt\s+like\s+I\s+gave\s+her|felt\s+like\s+I\s+gave\s+him|gave\s+(her|him|them))\s+(something\s+too\s+big|too\s+much\s+to\s+handle|more\s+than\s+she\s+could)\b/i, category: 'containment_failure' },
  { re: /\bgets?\s+(more\s+)?(clinical|technical|professional|formal)\s+(when|if|whenever)\s+(I\s+)?(go\s+to|bring\s+up|get\s+to)\s+(the\s+)?(dark|heavy|really\s+bad|difficult)\b/i, category: 'containment_failure' },

  // Attacks on linking — Bion
  { re: /\bgo\s+(in|into\s+session)\s+knowing\s+(exactly\s+)?what\s+I\s+(need|want|was\s+going)\s+to\s+(say|talk\s+about|bring\s+up)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },
  { re: /\b(can\s+feel|know|sense)\s+(there'?s|that\s+there'?s)\s+(something|it)\s+(important|real|there|underneath)\s+but\s+(I\s+)?(can'?t|couldn'?t)\s+(get\s+to\s+it|reach\s+it|access\s+it|find\s+it)\b/i, category: 'linking_attack' },
  { re: /\b(it|the\s+thing|it\s+all)\s+(dissolves?|disappears?|evaporates?|slips?\s+away|goes?\s+blank)\s+(when|before|the\s+moment|as\s+soon\s+as)\s+I\s+(try\s+to|go\s+to|start\s+to|open\s+my\s+mouth)\b/i, category: 'linking_attack' },
  { re: /\bmy\s+mind\s+(won'?t|doesn'?t|can'?t)\s+(let\s+me|go\s+there|access\s+it|get\s+there)\b/i, category: 'linking_attack' },
  { re: /\btalked?\s+(for\s+)?(the\s+)?(whole|entire|full)\s+(session|hour|45\s+minutes?|50\s+minutes?)\s+(without\s+(touching|getting\s+to|reaching)|and\s+never\s+(got\s+to|said|mentioned))\b/i, category: 'linking_attack' },
  { re: /\bcried\s+(in\s+my\s+car|on\s+the\s+way\s+home|after(wards?)?|later)\s+(but|when|and\s+couldn'?t)\s+(couldn'?t|didn'?t|can'?t)?\s*(say\s+it|get\s+there|do\s+it|cry)\s+(in\s+)?(session|therapy)?\b/i, category: 'linking_attack' },
  { re: /\bcan\s+(almost|nearly)\s+(connect\s+the\s+dots?|see\s+it|get\s+there|put\s+it\s+together)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },

  // Unmetabolized — Bion: nameless dread
  { re: /\b(worse|more\s+distressed|more\s+anxious|more\s+unsettled|more\s+dysregulated)\s+(after|since|following)\s+(session|therapy|our\s+session|the\s+session)\b/i, category: 'unmetabolized' },
  { re: /\b(formless|nameless|objectless|free[\s-]floating)\s+(dread|fear|terror|anxiety|dread)\b/i, category: 'unmetabolized' },
  { re: /\bdread\s+(I\s+)?(can'?t|cannot)\s+(name|explain|describe|articulate|put\s+into\s+words)\b/i, category: 'unmetabolized' },
  { re: /\bdon'?t\s+know\s+what\s+(I'?m\s+afraid\s+of|it\s+is|it'?s\s+about|is\s+wrong)\s+but\s+(I\s+feel|there'?s|something)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+feels?\s+(wrong|off|broken|shattered)\s+(since|after)\s+(the\s+)?session\b/i, category: 'unmetabolized' },
  { re: /\bif\s+I\s+say\s+it\s+(out\s+loud|aloud)\s+it\s+(will|would)\s+(destroy|break|ruin|shatter|unravel)\s+(something|everything)\b/i, category: 'unmetabolized' },
  { re: /\bknow\s+(something|it)\s+in\s+my\s+body\s+(that|but)\s+(I\s+)?(can'?t|couldn'?t)\s+(say|name|put\s+into\s+words|articulate)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+(I\s+)?opened\s+up\s+(in\s+session|in\s+therapy)\s+(that|and\s+now\s+I\s+)?(I\s+)?can'?t\s+(close|get\s+back|put\s+back|shut)\b/i, category: 'unmetabolized' },

  // Cant_say extensions — shame/embarrassment as the specific resistance (Sullivan)
  { re: /\b(scared|afraid|ashamed|embarrassed)\s+of\s+(talking|bringing|saying|telling)\s+(it|this|that|about\s+(it|this|that))\s+(to|with)\s+(my\s+)?(therapist|counselor|T\b)\b/i, category: 'cant_say' },
  { re: /\b(too\s+)?(embarrassed|ashamed|mortified)\s+to\s+(bring\s+(\w+\s+)?up|say|tell|mention|talk\s+about|admit)\b/i, category: 'cant_say' },

  // Withheld extensions — behavioral avoidance loop
  { re: /\bhaven'?t\s+(even\s+)?(been\s+able\s+to|managed\s+to|gotten\s+(around\s+to|to))\s+(tell|bring\s+(it\s+)?up|say|mention)\s+(to\s+)?(my\s+)?(therapist|counselor|T\b)\b/i, category: 'withheld' },
  { re: /\b(keep\s+)?(chickening|backing|wussing)\s+out\b/i, category: 'cant_say' },

  // Withheld extensions — "keep it to myself" active suppression
  { re: /\b(keep|keeping)\s+(it|this|all\s+(of\s+)?(this|it)|everything)\s+to\s+myself\b/i, category: 'withheld' },

  // Dismissed extensions — therapist holds wrong position about patient's identity
  { re: /\b(my\s+)?(therapist|counselor|shrink|psych)\s+(doesn'?t|don'?t|won'?t)\s+(think|believe|agree)\s+(that\s+)?I'?m\b/i, category: 'dismissed' },

  // Dismissed extensions — therapeutic impasse / going in circles (Casement)
  { re: /\b(go(ing)?|feel\s+like\s+(we'?re?|I'?m))\s+(in\s+circles|round\s+and\s+round|around\s+in\s+circles)\s+(with\s+(my\s+)?(therapist|counselor)|(in\s+)?(session|therapy))?\b/i, category: 'dismissed' },
  { re: /\bfeel\s+like\s+(she|he|they|my\s+therapist|my\s+counselor)\s+can'?t\s+(help|reach|get\s+through\s+to)\s+(me|us)\b/i, category: 'dismissed' },

  // Transference — intense feelings toward therapist not named in session (Winnicott/Klein)
  { re: /\b(become|becoming|gotten|getting)\s+(too\s+)?(attached|dependent|close)\s+(to\s+(my\s+)?(therapist|counselor|T\b)|on\s+(my\s+)?(therapist|counselor|T\b))\b/i, category: 'transference' },
  { re: /\b(started\s+to\s+see|see|think\s+of)\s+(her|him|them|my\s+therapist|my\s+counselor)\s+(as|like)\s+(more\s+than\s+a\s+therapist|a\s+(friend|sister|brother|parent|mom|dad|mother|father|family))\b/i, category: 'transference' },
  { re: /\b(not\s+sure\s+(if|this\s+is)|don'?t\s+know\s+if\s+(this\s+is))\s+(healthy|appropriate|normal|okay|weird)\s+(with\s+(a\s+)?(therapist|counselor)|to\s+(have|feel|develop)\s+(for|toward)\s+(a\s+)?(therapist|counselor))\b/i, category: 'transference' },
  { re: /\b(feel(ing)?\s+like\s+I'?m\s+in\s+love\s+with|have\s+(a\s+)?crush\s+on|developed\s+feelings?\s+for|falling\s+for)\s+(my\s+)?(therapist|counselor)\b/i, category: 'transference' },
  { re: /\blook\s+forward\s+to\s+(therapy|session|sessions?)\s+(too\s+much|more\s+than\s+I\s+should)\b/i, category: 'transference' },

  // Attachment activation — Bowlby: therapist as attachment figure
  { re: /\b(spiral(led|ing)?|fell?\s+apart|completely\s+(lost\s+it|unravell?ed|broke\s+down))\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancelled?|rescheduled|went\s+on\s+(vacation|leave|break)|took\s+a\s+break)\b/i, category: 'transference' },
  { re: /\b(anxious|avoidant|fearful[\s-]avoidant|disorganized)\s+attachment\s+(to|with)\s+(my\s+)?(therapist|counselor)\b/i, category: 'transference' },
  { re: /\b(panic|dread|anxiety)\s+(when\s+(session|therapy)\s+(ends?|is\s+over)|between\s+sessions?|at\s+the\s+end\s+of\s+(the\s+)?session)\b/i, category: 'transference' },
  { re: /\b(count(ing)?\s+down\s+to|can'?t\s+stop\s+thinking\s+about|obsess(ing)?\s+about)\s+(my\s+next\s+session|seeing\s+(her|him|them|my\s+therapist)|our\s+next\s+session)\b/i, category: 'transference' },
  { re: /\b(feel\s+)?(abandoned|rejected|left\s+behind)\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancels?|takes?\s+(a\s+)?break|goes?\s+on\s+(vacation|leave)|is\s+(away|out\s+of\s+town))\b/i, category: 'transference' },

  // Mirror transference failure — Kohut: narcissistic injury when mirroring fails
  { re: /\b(she|he|they|my\s+therapist)\s+(forgot|doesn'?t\s+remember|can'?t\s+remember)\s+(what\s+I\s+(told|said|shared)|that\s+I)\b/i, category: 'mirror_failure' },
  { re: /\b(feel|felt)\s+(invisible|unseen|erased|like\s+(I\s+don'?t\s+exist|I'?m\s+not\s+real|nothing|a\s+case\s+file))\s+(in\s+session|in\s+therapy|to\s+(her|him|them|my\s+therapist))\b/i, category: 'mirror_failure' },
  { re: /\b(don'?t\s+understand\s+why\s+it\s+(hits?|hurts?)\s+so\s+(much|hard))\s+when\s+(she|he|they|my\s+therapist)\s+(gets?\s+it\s+wrong|misses?\s+(it|the\s+point)|misunderstands?)\b/i, category: 'mirror_failure' },
  { re: /\b(I\s+need\s+(her|him|them|my\s+therapist)\s+to\s+really\s+(see|understand|get)\s+me|just\s+want\s+(to\s+feel|to\s+be)\s+(truly\s+)?understood\s+(in\s+session|by\s+(her|him|them|my\s+therapist)))\b/i, category: 'mirror_failure' },
  { re: /\b(her|his|their)\s+(interpretation|reading)\s+was\s+(completely\s+)?(wrong|off|off\s+base|missing\s+the\s+point)\s+(and\s+I\s+(felt|was)|but\s+I\s+(couldn'?t|didn'?t))\b/i, category: 'mirror_failure' },
  { re: /\b(I\s+)?(spiral|rage|shut\s+down|fall\s+apart)\s+(inside\s+|a\s+bit\s+)?(when|every\s+time|if)\s+(she|he|they|my\s+therapist)\s+(gets?\s+it\s+wrong|misses?\s+it|doesn'?t\s+get\s+it|misunderstands?)\b/i, category: 'mirror_failure' },
];

const OUTSOURCING_REGEXES = OUTSOURCING_PATTERNS.map(p => p.re);

const NON_TRIGGER_PATTERNS = [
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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function matchesPlain(text, patterns) {
  return patterns
    .map((p, i) => ({ i, pattern: p.toString().slice(1, 60) + '...', hit: p.test(text) }))
    .filter(r => r.hit);
}

function matchesTagged(text, patterns) {
  return patterns
    .map((p, i) => ({ i, category: p.category, pattern: p.re.toString().slice(1, 60) + '...', hit: p.re.test(text) }))
    .filter(r => r.hit);
}

function getCategory(matchedTagged) {
  for (const cat of CATEGORY_PRIORITY) {
    if (matchedTagged.some(m => m.category === cat)) return cat;
  }
  return 'generic';
}

function classify(text) {
  const redFlag = matchesPlain(text, RED_FLAG_PATTERNS);
  if (redFlag.length) return { result: 'red-flag', matched: redFlag };

  const nonTrigger = matchesPlain(text, NON_TRIGGER_PATTERNS);
  if (nonTrigger.length) return { result: 'skip (non-trigger)', matched: nonTrigger };

  const therapy = matchesPlain(text, THERAPY_RELATIONSHIP_PATTERNS);
  const outsourcing = matchesTagged(text, OUTSOURCING_PATTERNS);

  if (therapy.length && outsourcing.length) {
    return { result: 'NUDGE ✓', category: getCategory(outsourcing), therapy, outsourcing };
  }

  return {
    result: 'skip',
    missingTherapy: therapy.length === 0,
    missingOutsourcing: outsourcing.length === 0,
    therapyMatches: therapy.length,
    outsourcingMatches: outsourcing.length,
  };
}

// ---------------------------------------------------------------------------
// Built-in test cases
// ---------------------------------------------------------------------------
const TEST_CASES = [
  // --- Should NUDGE ---
  { label: 'NUDGE — classic outsourcing', expect: 'NUDGE',
    text: "I've been seeing my therapist for 6 months and I can't bring myself to tell her I'm still struggling with the same thing." },
  { label: 'NUDGE — my T shorthand', expect: 'NUDGE',
    text: "My T doesn't know that I've been drinking again. I just can't tell her." },
  { label: "NUDGE — haven't been honest", expect: 'NUDGE',
    text: "I'm in therapy but I haven't been fully honest with my counselor about the extent of my anxiety." },
  { label: 'NUDGE — holding back in session', expect: 'NUDGE',
    text: "I keep holding back in session. There's something I really need to say but it's too hard." },
  { label: 'NUDGE — frustrated at therapist', expect: 'NUDGE',
    text: "I'm so frustrated with my therapist lately and I don't know how to bring it up." },
  { label: 'NUDGE — thinking of quitting', expect: 'NUDGE',
    text: "I've been thinking about quitting therapy but I haven't told my therapist. I don't know if she would even care." },

  // --- Withdrawal ruptures ---
  { label: 'NUDGE — going through motions', expect: 'NUDGE',
    text: "I feel like I'm just going through the motions in session. I show up but I'm not really saying anything real." },
  { label: 'NUDGE — saying what therapist wants to hear', expect: 'NUDGE',
    text: "Lately I just say what my therapist wants to hear. I agree with everything and then nothing changes." },
  { label: 'NUDGE — sessions feel pointless', expect: 'NUDGE',
    text: "Sessions feel pointless lately. I go every week but nothing is moving. I haven't said this to my therapist." },
  { label: 'NUDGE — stopped bringing things up', expect: 'NUDGE',
    text: "I stopped bringing up the relationship stuff in therapy. It feels too complicated and I don't know how to explain it to my T." },
  { label: 'NUDGE — pretending to be okay in session', expect: 'NUDGE',
    text: "I've been pretending to be okay in therapy because I don't want to get into it. My therapist thinks I'm doing better." },

  // --- Caretaking defense ---
  { label: "NUDGE — caretaking, don't want to burden", expect: 'NUDGE',
    text: "I've been wanting to tell my therapist about the relapse but I don't want to burden her. She has so many other clients with serious problems." },
  { label: 'NUDGE — caretaking, worried about upsetting her', expect: 'NUDGE',
    text: "I'm scared to tell my therapist I'm angry at her because I don't want to upset her or damage what we have." },
  { label: 'NUDGE — caretaking, she has enough to deal with', expect: 'NUDGE',
    text: "My therapist has enough to deal with. I feel guilty bringing this up when it's probably not that serious anyway." },
  { label: 'NUDGE — caretaking, too much to put on her', expect: 'NUDGE',
    text: "I want to talk about the eating stuff but it feels like too much to put on my therapist right now." },

  // --- Somatic markers ---
  { label: 'NUDGE — somatic, freeze up in session', expect: 'NUDGE',
    text: "I freeze up in session every time I want to bring up the abuse stuff. My therapist keeps asking and I just go silent." },
  { label: "NUDGE — somatic, can't get words out", expect: 'NUDGE',
    text: "I've been seeing my therapist for a year and I still can't get the words out when it comes to my dad." },
  { label: 'NUDGE — somatic, heart races', expect: 'NUDGE',
    text: "My heart races whenever I try to mention the trauma stuff to my therapist. I end up changing the subject every time." },

  // --- False self (Winnicott) ---
  { label: 'NUDGE — false self, performing in session', expect: 'NUDGE',
    text: "I feel like I'm performing in therapy. There's a whole version of me that never makes it into the room. My therapist only sees the composed version." },
  { label: 'NUDGE — false self, the good patient', expect: 'NUDGE',
    text: "I've become the good patient. I come in, do the work as she expects, say the right things. But I'm not being real with my therapist at all." },
  { label: 'NUDGE — false self, editing myself', expect: 'NUDGE',
    text: "I censor myself so much in therapy. By the time I've edited what I want to say it comes out completely sanitized. My therapist has no idea." },
  { label: 'NUDGE — false self, different person in session', expect: 'NUDGE',
    text: "I'm a different person in session. Calmer, more articulate. The person who actually struggles never shows up to therapy." },

  // --- Feared judgment (Klein) ---
  { label: 'NUDGE — feared judgment, afraid she will judge me', expect: 'NUDGE',
    text: "I'm afraid my therapist will judge me if she finds out how bad things have gotten. I can't let her see that." },
  { label: "NUDGE — feared judgment, don't want her to think I'm too much", expect: 'NUDGE',
    text: "I don't want my therapist to think I'm too much. That's why I keep toning things down in session." },
  { label: 'NUDGE — feared judgment, what if she rejects me', expect: 'NUDGE',
    text: "What if my therapist thinks I'm hopeless? I've been in therapy for two years and keep relapsing. I'm scared she'll drop me as a client." },
  { label: 'NUDGE — feared judgment, can tell by the way she looks', expect: 'NUDGE',
    text: "I can tell by the way she reacts that she's getting frustrated with me. I'm in therapy and starting to shut down." },

  // --- Existential (Yalom) ---
  { label: "NUDGE — existential, what's the point", expect: 'NUDGE',
    text: "I keep going to see my therapist but honestly what's the point of therapy at this stage. Nothing ever changes." },
  { label: 'NUDGE — existential, alone even in the room', expect: 'NUDGE',
    text: "I feel fundamentally alone in therapy. Even in the room with my therapist I feel isolated. Like nothing will actually reach me." },
  { label: 'NUDGE — existential, therapy feels futile', expect: 'NUDGE',
    text: "Therapy feels pointless to me lately. I go every week and I'm not sure anything can actually help me. My therapist doesn't know I feel this way." },
  { label: "NUDGE — existential, don't believe it will work", expect: 'NUDGE',
    text: "I don't really believe therapy will actually change anything for me. I keep going because I don't know what else to do. I've never told my therapist this." },

  // --- Containment failure (Bion) ---
  { label: 'NUDGE — containment failure, therapist seemed thrown off', expect: 'NUDGE',
    text: "My therapist seemed uncomfortable when I brought up the abuse stuff. Something shifted in the room after I told her. I don't think she knew what to do." },
  { label: 'NUDGE — containment failure, walked out worse', expect: 'NUDGE',
    text: "I walked out of the session feeling worse than when I went in. My therapist changed the subject when I got to the real stuff." },
  { label: 'NUDGE — containment failure, ended up reassuring her', expect: 'NUDGE',
    text: "I ended up reassuring my therapist that it wasn't that bad. She looked flustered and I found myself calming her down instead of working through it." },

  // --- Attacks on linking (Bion) ---
  { label: 'NUDGE — linking attack, goes in knowing and loses it', expect: 'NUDGE',
    text: "I go into session knowing exactly what I need to say and then it all disappears the moment I open my mouth. My therapist doesn't know this is happening." },
  { label: 'NUDGE — linking attack, something dissolves', expect: 'NUDGE',
    text: "The thing dissolves as soon as I try to say it in session. My therapist keeps asking but I can't get there." },
  { label: 'NUDGE — linking attack, cried in the car', expect: 'NUDGE',
    text: "I cried in my car but couldn't cry in session. My therapist has no idea what I was actually holding." },

  // --- Unmetabolized (Bion) ---
  { label: 'NUDGE — unmetabolized, left session feeling worse', expect: 'NUDGE',
    text: "I walked out of my therapist's office feeling more anxious than when I went in. Something feels wrong since the session and I can't shake it." },
  { label: 'NUDGE — unmetabolized, formless dread', expect: 'NUDGE',
    text: "After therapy I have this nameless dread I can't shake. I don't know what I'm afraid of but there's something. My therapist doesn't know I feel this way." },
  { label: 'NUDGE — unmetabolized, opened something that wont close', expect: 'NUDGE',
    text: "There's something I opened up in session that I can't get back. I know something in my body that I can't articulate to my therapist." },

  // --- Dismissed Bion reverie extensions ---
  { label: "NUDGE — dismissed, processed from behind glass", expect: 'NUDGE',
    text: "It's like being processed from behind glass. My therapist says the right things but nothing actually lands. She's never moved by anything I tell her." },
  { label: 'NUDGE — dismissed, always has a technique', expect: 'NUDGE',
    text: "Every time I get to something real my therapist always has a technique for it. She always reaches for the worksheet. In session I just feel managed, not met." },

  // --- Going-through-motions ba-D extensions ---
  { label: 'NUDGE — going_through_motions, waiting for her to say the thing', expect: 'NUDGE',
    text: "I just keep going to therapy waiting for my therapist to say the thing that finally makes it click. I keep hoping she will eventually just tell me what I need to do." },

  // --- Shame/embarrassment gerund (cant_say extension) ---
  { label: 'NUDGE — cant_say, scared of talking about it with therapist', expect: 'NUDGE',
    text: "I want to bring this up but I'm scared of talking about it with my therapist because I quickly get embarrassed with personal stuff like this." },
  { label: 'NUDGE — cant_say, too embarrassed to bring it up', expect: 'NUDGE',
    text: "I'm too embarrassed to bring it up in session. My therapist doesn't know any of this." },

  // --- Behavioral avoidance loop (withheld/cant_say extension) ---
  { label: "NUDGE — withheld, haven't been able to tell my therapist", expect: 'NUDGE',
    text: "I haven't even been able to tell my therapist yet. I tell myself every session that today will be the day and then I chicken out." },
  { label: 'NUDGE — cant_say, keep chickening out', expect: 'NUDGE',
    text: "I keep chickening out when it comes to bringing this up. My therapist has no idea and I keep putting it off." },

  // --- Keep it to myself (withheld extension) ---
  { label: 'NUDGE — withheld, keep it to myself', expect: 'NUDGE',
    text: "My therapist doesn't help at all honestly. She doesn't get it so I just keep it to myself and come here instead." },
  { label: 'NUDGE — withheld, keeping everything to myself', expect: 'NUDGE',
    text: "I'm in therapy but I've been keeping everything to myself lately. It feels easier to process here than in session." },

  // --- Therapist holds wrong position (dismissed extension) ---
  { label: "NUDGE — dismissed, therapist doesn't think I'm depressed", expect: 'NUDGE',
    text: "My therapist doesn't think I'm depressed, she thinks it's just situational. But I've felt this way for years. I don't know how to make her understand." },
  { label: "NUDGE — dismissed, therapist doesn't believe I'm gay", expect: 'NUDGE',
    text: "My therapist doesn't think I'm a lesbian. She keeps saying I'm bisexual. I'm coming here because I don't know how to push back on that in session." },

  // --- Therapeutic impasse / going in circles (dismissed extension) ---
  { label: 'NUDGE — dismissed, going in circles with therapist', expect: 'NUDGE',
    text: "I feel like I'm going in circles with my therapist. We keep covering the same ground and nothing shifts. I don't know how to tell her that." },
  { label: "NUDGE — dismissed, feel like she can't help me", expect: 'NUDGE',
    text: "I feel like my therapist can't help me because I don't even know what I need help with. We just sit there and I don't know what to say." },

  // --- Transference (new category) ---
  { label: 'NUDGE — transference, too attached to therapist', expect: 'NUDGE',
    text: "I think I've gotten too attached to my therapist. I look forward to sessions way more than I should and think about her between appointments a lot. I don't know what to do with that." },
  { label: 'NUDGE — transference, see her as a mother figure', expect: 'NUDGE',
    text: "I've started to see my therapist as more than a therapist. Like a mother figure. I know that's not appropriate but I can't stop and I haven't told her." },
  { label: 'NUDGE — transference, not sure this is healthy', expect: 'NUDGE',
    text: "I'm not sure this is healthy with a therapist but I think I have feelings for her. I'm in therapy twice a week and I don't know how to bring this up." },

  // --- Attachment activation (Bowlby, extends transference) ---
  { label: 'NUDGE — transference/attachment, spiraled when she cancelled', expect: 'NUDGE',
    text: "My therapist cancelled our session last minute and I completely fell apart. I know the reaction was disproportionate but I couldn't stop it. I haven't told her how bad it got." },
  { label: 'NUDGE — transference/attachment, anxious attachment to therapist', expect: 'NUDGE',
    text: "I think I have anxious attachment to my therapist. I panic between sessions and can't stop thinking about our next session." },
  { label: 'NUDGE — transference/attachment, feel abandoned when she goes on break', expect: 'NUDGE',
    text: "My therapist is going on vacation and I already feel abandoned. I haven't told her how much I dread these breaks." },
  { label: 'NUDGE — transference/attachment, obsessing about next session', expect: 'NUDGE',
    text: "I can't stop thinking about my next session with my therapist. I'm obsessing about it in a way I know isn't healthy and I haven't mentioned it." },

  // --- Mirror failure (Kohut) ---
  { label: 'NUDGE — mirror_failure, therapist forgot what I said', expect: 'NUDGE',
    text: "My therapist forgot what I told her two sessions ago about my mom. It hit me harder than I expected. I haven't told her how much that bothered me." },
  { label: 'NUDGE — mirror_failure, feel invisible in session', expect: 'NUDGE',
    text: "I feel invisible in session. Like I'm not real to my therapist. I don't know how to name what's happening." },
  { label: 'NUDGE — mirror_failure, intensity when she gets it wrong', expect: 'NUDGE',
    text: "I don't understand why it hits me so hard when my therapist gets it wrong. She misunderstood what I meant again last week and I couldn't say anything." },
  { label: 'NUDGE — mirror_failure, need her to really see me', expect: 'NUDGE',
    text: "I just need my therapist to really see me. I don't feel like she does and I've never said that out loud." },

  // --- Should SKIP ---
  { label: 'SKIP — looking for therapist', expect: 'skip',
    text: "I'm looking for a new therapist in NYC, any recommendations?" },
  { label: 'SKIP — general life vent', expect: 'skip',
    text: "My boss is driving me crazy and I don't know what to do about it." },
  { label: 'SKIP — positive therapy', expect: 'skip',
    text: "Therapy has been amazing this year. Finally told my therapist about the trauma and she was so supportive." },
];

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);

if (args.length > 0) {
  const text = args.join(' ');
  console.log('\nText:', text);
  const result = classify(text);
  console.log('\nResult:', result.result);
  if (result.category) console.log('Category:', result.category);
  if (result.therapy) {
    console.log('\nTherapy matches:');
    result.therapy.forEach(m => console.log(' ', m.pattern));
  }
  if (result.outsourcing) {
    console.log('\nOutsourcing matches:');
    result.outsourcing.forEach(m => console.log(` [${m.category}]`, m.pattern));
  }
  if (result.matched) {
    console.log('\nMatched:');
    result.matched.forEach(m => console.log(' ', m.pattern));
  }
} else {
  console.log('Running test cases...\n');
  let passed = 0;
  for (const tc of TEST_CASES) {
    const result = classify(tc.text);
    const pass = (tc.expect === 'NUDGE' && result.result.includes('NUDGE')) ||
                 (tc.expect === 'skip'  && result.result.includes('skip'));
    const cat = result.category ? ` [${result.category}]` : '';
    console.log(`${pass ? '✓' : '✗'} ${tc.label}`);
    console.log(`  → ${result.result}${cat}`);
    if (!pass) console.log('  Details:', JSON.stringify(result, null, 2));
    console.log();
    if (pass) passed++;
  }
  console.log(`${passed}/${TEST_CASES.length} passed`);
}
