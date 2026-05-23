/**
 * Real-post evaluation script — r/chicagogaybros + r/nycgaybros
 * Tests classification on actual posts, notes hits and misses.
 * Usage: node test-real-posts.mjs
 */

// ---------------------------------------------------------------------------
// Paste patterns from test-classify.mjs (keep in sync)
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

const OUTSOURCING_PATTERNS = [
  { re: /\b(can'?t|cannot|couldn'?t|won'?t|afraid to|scared to|don'?t want to)\s+(tell|say|bring(?:\s+\w+)?\s+up|bring up|mention|talk to|share with|be honest with|admit to)\b/i, category: 'cant_say' },
  { re: /\bcan'?t\s+bring\s+myself\s+to\b/i, category: 'cant_say' },
  { re: /\bhard(er)?\s+(for me\s+)?to\s+(say|tell|admit|bring up|open up|be honest|share)\b/i, category: 'cant_say' },
  { re: /\bdon'?t\s+know\s+how\s+to\s+(say|tell|bring|talk about|bring up)\b/i, category: 'cant_say' },
  { re: /\bnever\s+(told|said|mentioned|brought\s+up|admitted)\b/i, category: 'withheld' },
  { re: /\bhaven'?t\s+(told|said|mentioned|brought\s+up|admitted|been\s+honest|shared)\b/i, category: 'withheld' },
  { re: /\blied\s+to\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych)/i, category: 'withheld' },
  { re: /\bhiding\s+(it|this|something|that)\s+from\s+(my\s+)?(therapist|counselor|T\b)/i, category: 'hiding' },
  { re: /\bkeep(ing)?\s+(it|this|that)\s+(from|a\s+secret\s+from|hidden\s+from)\s+(my\s+)?(therapist|counselor|T\b)/i, category: 'hiding' },
  { re: /\b(haven'?t|not)\s+been\s+(fully\s+)?(honest|open|transparent|forthcoming)\b/i, category: 'withheld' },
  { re: /\bholding\s+(back|it|this)\b/i, category: 'withheld' },
  { re: /\bdon'?t\s+(actually|fully|really)\s+tell\b/i, category: 'withheld' },
  { re: /\bthinking\s+(about|of)\s+(quitting|leaving|stopping|ending|dropping)\s+(therapy|sessions|treatment)\b/i, category: 'leaving' },
  { re: /\b(should\s+I|thinking\s+(about|of))\s+(switch|chang)(ing|e)\s+(therapist|counselor)\b/i, category: 'leaving' },
  { re: /\bwant\s+to\s+find\s+(a\s+)?new\s+(therapist|counselor)\b/i, category: 'leaving' },
  { re: /\bconsidering\s+(leaving|quitting|stopping|switching|changing)\s+(therapy|therapist|counselor)\b/i, category: 'leaving' },
  { re: /\b(don'?t|doesn'?t)\s+think\s+(my|he|she|they)\s+(get|gets|understand|understands|know|knows|care|cares)\b/i, category: 'dismissed' },
  { re: /\bfeel(s)?\s+like\s+(my|he|she|they)\s+(don'?t|doesn'?t|isn'?t|aren'?t|is|are)\b/i, category: 'dismissed' },
  { re: /\b(angry|frustrated|annoyed|disappointed|hurt|resentful|irritated|bothered)\s+(at|with|about|by)\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych|T\b)/i, category: 'frustrated' },
  { re: /\b(angry|frustrated|annoyed|hurt|resentful)\s+(at|with|about|by)\s+(him|her|them)\s+(but|and|yet)\b/i, category: 'frustrated' },
  { re: /\bwish\s+(my\s+)?(therapist|counselor|he|she|they)\s+(would|could|knew|understood)\b/i, category: 'dismissed' },
  { re: /\bdon'?t\s+feel\s+(safe|comfortable|heard|seen|understood|validated)\s+(in\s+)?(session|therapy|with)\b/i, category: 'dismissed' },
  { re: /\bprocessing\s+(this|it|everything)\s+(here|online|on\s+reddit|outside)\b/i, category: 'withheld' },
  { re: /\b(easier|better|safer)\s+to\s+(say|talk about|process|vent)\s+(here|online|this)\b/i, category: 'withheld' },
  { re: /\bcan'?t\s+(say|talk about)\s+(this|it)\s+(in\s+)?(session|therapy|to\s+my)\b/i, category: 'cant_say' },
  { re: /\btrying\s+to\s+hide\b/i, category: 'hiding' },
  { re: /\bi'?m\s+hiding\b/i, category: 'hiding' },
  { re: /\b(afraid|scared|worried)\s+(he|she|they|him|her|them)\s+(will|would|might|could|'?ll)\s+know\b/i, category: 'hiding' },
  { re: /\bdon'?t\s+(want|need)\s+(him|her|them|my\s+therapist|anyone)\s+to\s+know\b/i, category: 'hiding' },
  { re: /\bthe\s+truth\s+(that|is)\s+(I'?m|I\s+am)\s+trying\s+to\s+hide\b/i, category: 'hiding' },
  { re: /\b(haven'?t|not)\s+(told|discussed|mentioned|shared)\s+(this|it|that|any\s+of\s+this)\s+(in|with|to)\b/i, category: 'withheld' },
  { re: /\bdon'?t\s+want\s+to\s+burden\s+(my\s+)?(therapist|counselor|counsellor|shrink|psych|T\b|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(hurt|upset|worry|stress\s+out?|overwhelm)\s+(my\s+)?(therapist|counselor|counsellor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bfeel\s+(guilty|bad|horrible|terrible)\s+(about\s+)?(bringing\s+(it|this|that)\s+up|telling\s+(him|her|them|my\s+therapist)|saying\s+(it|this|that))\b/i, category: 'caretaking' },
  { re: /\b(she|he|they)\s+ha(s|ve)\s+enough\s+(to\s+deal\s+with|on\s+(her|his|their)\s+plate)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+(him|her|them|my\s+therapist)\s+to\s+(feel\s+bad|feel\s+guilty|worry|be\s+upset|be\s+worried|be\s+disappointed)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(damage|ruin|hurt)\s+(our|the)\s+(therapeutic\s+)?(relationship|rapport|connection|dynamic|alliance)\b/i, category: 'caretaking' },
  { re: /\b(too\s+much|a\s+lot)\s+to\s+(put\s+on|dump\s+on|lay\s+on)\s+(my\s+)?(therapist|counselor|her|him|them)\b/i, category: 'caretaking' },
  { re: /\bdon'?t\s+want\s+to\s+(take\s+up|waste)\s+(our\s+|the\s+)?(session\s+)?(time|space)\b/i, category: 'caretaking' },
  { re: /\b(afraid|worried|scared)\s+(I'?m|of\s+being)\s+the\s+(difficult|hard|challenging|exhausting|demanding|too[\s-]much)\s+(client|patient|case)\b/i, category: 'caretaking' },
  { re: /\b(she'?s|he'?s|they'?re)\s+tired\s+of\s+hearing\s+(about\s+)?(this|it|me)\b/i, category: 'caretaking' },
  { re: /\b(making|feel\s+like\s+I'?m\s+making)\s+(her|his|their|my\s+therapist'?s)\s+job\s+(harder|more\s+difficult)\b/i, category: 'caretaking' },
  { re: /\bafraid\s+I'?ve\s+(already\s+)?(damaged|ruined|hurt|broken)\s+(our|the)\s+(relationship|rapport|alliance|connection)\b/i, category: 'caretaking' },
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
  { re: /\bsessions?\s+feel\s+like\s+(talking\s+(to\s+a\s+wall|into\s+(a\s+)?void)|going\s+through\s+motions)\b/i, category: 'going_through_motions' },
  { re: /\btalking\s+(about|through)\s+(my\s+)?(life|stuff|things|it)\s+but\s+(not\s+really\s+|never\s+)?(present|there|engaged|in\s+it)\b/i, category: 'going_through_motions' },
  { re: /\bfreeze\s+(up\s+)?(in\s+session|in\s+therapy|when\s+I\s+try\s+to\s+(say|tell|bring))\b/i, category: 'cant_say' },
  { re: /\bgo(es)?\s+blank\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  { re: /\bcan'?t\s+get\s+the\s+words\s+out\b/i, category: 'cant_say' },
  { re: /\bphysically\s+can'?t\s+(say|get|bring|make\s+myself)\b/i, category: 'cant_say' },
  { re: /\b(heart\s+races|stomach\s+(drops|knots|sinks)|chest\s+tightens|go\s+numb)\s+(when|if|whenever|every\s+time)\s+(I\s+)?(think\s+about|imagine|try\s+to)\s+(say|tell|bring|mention)\b/i, category: 'cant_say' },
  { re: /\bshut\s+(down|off|up)\s+(in\s+session|in\s+therapy|when\s+I\s+try)\b/i, category: 'cant_say' },
  { re: /\b(afraid|scared|worried)\s+(I'?ll|of\s+)(fall(ing)?\s+apart|break(ing)?\s+down|los(e|ing)\s+(it|control)|cr(y|ying))\s+(in\s+session|in\s+therapy|in\s+front\s+of\s+(her|him|them))\b/i, category: 'cant_say' },
  { re: /\bdon'?t\s+want\s+to\s+(have\s+a\s+)?(breakdown|meltdown|crying\s+fit|panic\s+attack)\s+(in\s+)?(session|therapy|in\s+front)\b/i, category: 'cant_say' },
  { re: /\b(just|only)\s+(one\s+of\s+(her|his|their)\s+many\s+(clients|patients)|another\s+(client|patient))\b/i, category: 'dismissed' },
  { re: /\b(just\s+)?(doesn'?t|don'?t)\s+actually\s+(care|care\s+about\s+me)\b/i, category: 'dismissed' },
  { re: /\bjust\s+doing\s+(her|his|their)\s+job\b/i, category: 'dismissed' },
  { re: /\b(resent|resenting|resentful\s+of)\s+(that|how)\s+(she|he|they)\s+(has|have|gets?\s+to)\s+(it\s+(all\s+)?together|be\s+(calm|composed|collected|fine|okay))\b/i, category: 'frustrated' },
  { re: /\b(feel\s+like\s+I'?m\s+|I\s+(am|keep)\s+)(performing|putting\s+on\s+(a\s+)?(show|act|performance|front))\s+(in\s+)?(session|therapy|with\s+(my\s+)?(therapist|counselor|T\b))\b/i, category: 'false_self' },
  { re: /\b(not\s+being|don'?t\s+(feel)?\s+)(real|authentic|myself|genuine)\s+(with\s+(my\s+)?(therapist|counselor|T\b)|in\s+(session|therapy))\b/i, category: 'false_self' },
  { re: /\b(put(ting)?\s+on|wearing)\s+(a\s+)?(good\s+face|mask|front|brave\s+face)\s+(in\s+)?(session|therapy)\b/i, category: 'false_self' },
  { re: /\b(edit|censor|filter)\s+(myself|what\s+I\s+say)\b/i, category: 'false_self' },
  { re: /\bversion\s+of\s+(me|myself)\s+that\s+(shows?\s+up|appears?|comes?)\s+(in\s+)?(session|therapy|to\s+therapy)\b/i, category: 'false_self' },
  { re: /\b(presenting?|showing?)\s+(the\s+)?(better|polished|curated|edited|cleaned[\s-]?up|put[\s-]?together)\s+(version|self|side|face)\b/i, category: 'false_self' },
  { re: /\bgotten\s+(really\s+)?good\s+at\s+(seem(ing)?|appear(ing)?|look(ing)?)\s+(okay|fine|good|together|well|alright)\b/i, category: 'false_self' },
  { re: /\bthe\s+good\s+patient\b/i, category: 'false_self' },
  { re: /\ba\s+different\s+person\s+(in\s+)?(session|therapy|when\s+(I'?m\s+)?with\s+(my\s+)?(therapist|counselor))\b/i, category: 'false_self' },
  { re: /\b(pretty\s+sure|can\s+tell|I\s+know)\s+(my\s+)?(therapist|counselor|she|he|they)\s+(is\s+|are\s+)?(judging|disappointed\s+(in|with)|frustrated\s+(with|at))\s+me\b/i, category: 'feared_judgment' },
  { re: /\b(afraid|scared|worried)\s+(she|he|they|my\s+therapist)\s+(will|would|might)\s+(judge|reject|drop|abandon|dismiss|pathologize)\s+me\b/i, category: 'feared_judgment' },
  { re: /\bdon'?t\s+want\s+(her|him|them|my\s+therapist)\s+to\s+think\s+I'?m\s+(crazy|broken|too\s+much|hopeless|beyond\s+help|too\s+far\s+gone|a\s+mess|damaged)\b/i, category: 'feared_judgment' },
  { re: /\bwhat\s+if\s+(she|he|they|my\s+therapist)\s+(judges?\s+me|rejects?\s+me|thinks?\s+(I'?m|badly|less\s+of\s+me)|doesn'?t\s+want\s+to\s+see\s+me\s+anymore)\b/i, category: 'feared_judgment' },
  { re: /\b(scared|afraid|worried)\s+of\s+being\s+(judged|rejected|dropped\s+as\s+a\s+client|fired\s+as\s+a\s+client|abandoned)\b/i, category: 'feared_judgment' },
  { re: /\bafraid\s+to\s+(let\s+(her|him|them|my\s+therapist)\s+see|show\s+(her|him|them))\s+how\s+(bad|dark|far\s+gone|lost)\b/i, category: 'feared_judgment' },
  { re: /\b(she|he|they|my\s+therapist)\s+(will|would|might)\s+(drop|fire|reject|abandon|stop\s+seeing)\s+me\b/i, category: 'feared_judgment' },
  { re: /\bcan\s+tell\s+by\s+the\s+way\s+(she|he|they)\b/i, category: 'feared_judgment' },
  { re: /\bwhat'?s\s+the\s+point\s+of\s+(therapy|going\s+to\s+therapy|this|any\s+of\s+this|it\s+all)\b/i, category: 'existential' },
  { re: /\bdon'?t\s+see\s+(why|the\s+point\s+of|what\s+the\s+point\s+is)\s+(I\s+)?(keep|continue|go|going)\s+(to\s+therapy|seeing\s+(her|him|them))\b/i, category: 'existential' },
  { re: /\b(change|things?)\s+(isn'?t|aren'?t|is\s+not|are\s+not)\s+(possible|going\s+to\s+happen|going\s+to\s+change)\b/i, category: 'existential' },
  { re: /\b(feel\s+)?(fundamentally\s+)?(alone|lonely|isolated)\s+(even\s+)?(in\s+)?(the\s+room|in\s+session|in\s+therapy|with\s+(my\s+)?(therapist|counselor))\b/i, category: 'existential' },
  { re: /\bnothing\s+ever\s+(changes?|gets?\s+better|helps?|works?)\s+(in\s+)?(therapy|session)\b/i, category: 'existential' },
  { re: /\bnot\s+sure\s+(anything|if\s+anything|if\s+this)\s+(can|will)\s+(help|change|work|get\s+better)\b/i, category: 'existential' },
  { re: /\b(afraid|scared)\s+of\s+what\s+I'?d\s+(have\s+to|need\s+to)\s+(do|face|give\s+up|become|lose)\s+(if\s+I\s+(got|get)\s+better)\b/i, category: 'existential' },
  { re: /\btherapy\s+(feels?\s+)?(absurd|pointless|futile|useless|hopeless|like\s+(a\s+)?(waste|joke|lie))\b/i, category: 'existential' },
  { re: /\bdon'?t\s+(really\s+)?believe\s+(therapy|this|it)\s+(will|can|is\s+going\s+to)\s+(actually\s+)?(help|work|change\s+anything)\b/i, category: 'existential' },
  // Crowdsourcing the therapist
  { re: /\b(crowdsource|crowdsourcing)\s+(some\s+)?(opinions?|views?|advice|thoughts?|perspectives?)\b/i, category: 'dismissed' },
  { re: /\bwanted\s+to\s+crowdsource\b/i, category: 'dismissed' },

  // Sitting in silence (going_through_motions)
  { re: /\bjust\s+sit\s+(there\s+)?in\s+silence\b/i, category: 'going_through_motions' },
  // Existential extensions
  { re: /\btherapy\s+(in\s+general\s+)?(does\s+not|doesn'?t)\s+work\s+(for\s+me)?\b/i, category: 'existential' },
  { re: /\bdon'?t\s+feel\s+(any\s+)?different\s+(than\s+when\s+I\s+started|since\s+I\s+started)\b/i, category: 'existential' },
  { re: /\bstarting\s+to\s+think\s+that\s+therapy\s+(doesn'?t|does\s+not|in\s+general\s+does\s+not)\s+work\b/i, category: 'existential' },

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

  // Attachment activation — Bowlby
  { re: /\b(spiral(led|ing)?|fell?\s+apart|completely\s+(lost\s+it|unravell?ed|broke\s+down))\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancelled?|rescheduled|went\s+on\s+(vacation|leave|break)|took\s+a\s+break)\b/i, category: 'transference' },
  { re: /\b(anxious|avoidant|fearful[\s-]avoidant|disorganized)\s+attachment\s+(to|with)\s+(my\s+)?(therapist|counselor)\b/i, category: 'transference' },
  { re: /\b(panic|dread|anxiety)\s+(when\s+(session|therapy)\s+(ends?|is\s+over)|between\s+sessions?|at\s+the\s+end\s+of\s+(the\s+)?session)\b/i, category: 'transference' },
  { re: /\b(count(ing)?\s+down\s+to|can'?t\s+stop\s+thinking\s+about|obsess(ing)?\s+about)\s+(my\s+next\s+session|seeing\s+(her|him|them|my\s+therapist)|our\s+next\s+session)\b/i, category: 'transference' },
  { re: /\b(feel\s+)?(abandoned|rejected|left\s+behind)\s+(when|after)\s+(she|he|they|my\s+therapist)\s+(cancels?|takes?\s+(a\s+)?break|goes?\s+on\s+(vacation|leave)|is\s+(away|out\s+of\s+town))\b/i, category: 'transference' },

  // Mirror transference failure — Kohut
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

function matchesPlain(text, patterns) {
  return patterns.filter(p => p.test(text))
    .map(p => p.toString().slice(0, 80));
}

function matchesTagged(text, patterns) {
  return patterns.filter(p => p.re.test(text))
    .map(p => ({ cat: p.category, re: p.re.toString().slice(0, 80) }));
}

function getCategory(matched) {
  for (const cat of CATEGORY_PRIORITY) {
    if (matched.some(m => m.cat === cat)) return cat;
  }
  return 'generic';
}

function classify(text) {
  if (matchesPlain(text, RED_FLAG_PATTERNS).length) return { result: 'RED-FLAG' };
  const nonTrigger = matchesPlain(text, NON_TRIGGER_PATTERNS);
  if (nonTrigger.length) return { result: 'skip (non-trigger)', why: nonTrigger[0] };

  const therapy = matchesPlain(text, THERAPY_RELATIONSHIP_PATTERNS);
  const outsourcing = matchesTagged(text, OUTSOURCING_PATTERNS);

  if (therapy.length && outsourcing.length) {
    return {
      result: 'NUDGE',
      category: getCategory(outsourcing),
      therapySignal: therapy[0],
      outsourcingSignals: outsourcing.map(m => `[${m.cat}]`).join(', '),
    };
  }

  return {
    result: 'skip',
    missingTherapy: therapy.length === 0,
    missingOutsourcing: outsourcing.length === 0,
    therapySignals: therapy.length,
    outsourcingSignals: outsourcing.length,
  };
}

// ---------------------------------------------------------------------------
// Real posts — r/chicagogaybros + r/nycgaybros
// ---------------------------------------------------------------------------

const POSTS = [
  {
    id: 'CGB-1', sub: 'r/chicagogaybros',
    title: 'Looking For Advice from Gay Vets',
    expect: 'NUDGE',
    note: 'Has therapist (gay man in Chicago), jealous of his life, "truth I\'m trying to hide from everyone", protective transference, never says any of this to therapist',
    text: `My therapist is a gay man here in Chicago & we've talked about queer community, & I'm so jealous of him & his life. Part of me can tell that he wants to help at least a little but I feel like the therapeutic protection & boundaries keeps him distanced in a way that feels respectful but heartbreaking. He brought up Jackhammer once and I've been too scared to walk in because I'm afraid I'll see him, and he'll know the truth that I'm trying to hide from everyone—I have no idea what I'm doing or who I am.`,
  },
  {
    id: 'CGB-2', sub: 'r/chicagogaybros',
    title: 'Immaturity in the community',
    expect: 'skip',
    note: 'In therapy (mentioned positively at start) but venting about gay community, not processing feelings about therapist',
    text: `Yes, I am in therapy. Yes, I have read Velvet Rage. Yes, I am actively putting myself in places where like minded gay and queer men congregate. None of the following is meant to be judgement. As I have settled into Chicago over the past 7 years, I have noticed how many gay men in Chicago are plagued by FOMO and trying to fit in. I am having a hard time finding empathy. I am having a hard time accepting that I am in a minority by craving nuance.`,
  },
  {
    id: 'CGB-3', sub: 'r/chicagogaybros',
    title: 'This is random butttt (graduated therapy)',
    expect: 'skip',
    note: 'Positive graduation from therapy, looking for new activities — non-trigger',
    text: `So I hit a point where in therapy that I wouldn't exactly say I "graduated" but I can guess I say I've gotten what I needed for now. It was a weird thing where as I was talking one session it felt like "wow I don't think I exactly need this anymore." My therapist began to hint the same. I'm looking to see if there's any vetted queer or whatever groups/meet-ups to look into.`,
  },
  {
    id: 'CGB-4', sub: 'r/chicagogaybros',
    title: 'Bi Bottom Just Came Out',
    expect: 'skip',
    note: 'Therapy mentioned positively as part of self-discovery process',
    text: `I am almost 40 and, after therapy and soul searching, realized that I am bi.`,
  },
  {
    id: 'CGB-5', sub: 'r/chicagogaybros',
    title: 'Therapist specializing in LGBTQ individuals?',
    expect: 'skip',
    note: 'Looking for a therapist — non-trigger',
    text: `Alright gay bros. It's time I finally start going to therapy. It was my New Year's resolution and now's it's December. Any recommendations for a therapist in the city? They don't necessarily need to be gay themselves but I do think it might help.`,
  },
  {
    id: 'NYC-1', sub: 'r/nycgaybros',
    title: 'How much of this is true (therapy)?',
    expect: 'NUDGE',
    note: 'Classic crowdsourcing-therapist pattern: "working with a therapist, came up, different viewpoints, wanted to crowdsource" — disagreeing with therapist outside the room instead of inside it',
    text: `I'm working with a therapist and a few things have come up that I am pretty torn/confused about, so wanted to crowdsource some opinions to see if my experience is indeed outlier-ish or not.

He thinks: "you should have been pulled into friendship groups / invited to things." He thinks this is "normal" in NY, except, it's never really happened to me so I remain pretty isolated.

He thinks: "you should have had a repeat casual encounter by now at least once." This also doesn't seem to happen to me.

He thinks: "dating is hard for everyone." I've been here almost 4 years and have not been on a single first date and trust me, I'm not being picky.

He thinks: "NY is diverse and I know people like you who have found someone." I'm brown-skinned, I'm very aware I'm at the lower end of this gay hierarchy, but again, there is a difference between "less" and "none."`,
  },
  {
    id: 'NYC-2', sub: 'r/nycgaybros',
    title: 'Group therapy not working am I broken',
    expect: 'NUDGE',
    note: 'In group therapy, disengaged (just sits in silence), thinking therapy doesn\'t work for them, hasn\'t said any of this to the facilitator',
    text: `I've been going to group therapy sessions for many months now and I just feel it isn't doing anything for me. I barely relate to the other group members and most times I just sit in silence while the other group members discuss topics I usually care little about. I joined to see if I could work on relating to gay men. The facilitator doesn't steer the conversation really. I think it comes down to a mismatch between the person I am and the group. I am starting to think that therapy in general does not work for me — I don't feel any different than when I started therapy. Does that mean I'm broken? Should I keep going and hope it gets better? Do I talk to the facilitator and workshop it with him? Or since I gave it a few months already should I cut my losses and move on?`,
  },
  {
    id: 'NYC-3', sub: 'r/nycgaybros',
    title: "Getting 'pulled into groups' really happens?",
    expect: 'NUDGE',
    note: 'Another crowdsourcing-therapist: "came up in therapy, we seemed to have different viewpoints and I wanted to crowdsource actual realities" — same pattern as NYC-1',
    text: `I'm asking/posting because this came up in therapy, we seemed to have different viewpoints and I wanted to crowdsource actual realities. Generally, when I go to circuit parties, sex parties, bars/clubs etc, I go by myself because I don't have people to go with. The therapist said most people get "looped" into an existing friend group who then invites you to house parties, dinners etc. My reaction was I've not been "looped" into any existing group, therefore have not received such invites.`,
  },
  {
    id: 'NYC-4', sub: 'r/nycgaybros',
    title: 'Integration Issue Advice / Finding Your People',
    expect: 'skip',
    note: 'Discusses therapy extensively but is engaged with it, seeking city/social advice not processing unexpressed feelings about therapist',
    text: `I've discussed this lack of integration issue in therapy extensively. While there is definitely things I can do better/work on, I have countless examples of expressing a need or trying to integrate, but it just doesn't seem to be happening. Without "integration" it's really hard to put anything I learn into practice. I'm kinda running low on energy to keep going on like this. I am wondering if I have left any stone unturned, or if it's simply time to start planning my exit.`,
  },
  {
    id: 'NYC-5', sub: 'r/nycgaybros',
    title: 'Where to find repeat good sex?',
    expect: 'skip',
    note: 'Mentions therapist but is actively working WITH therapist on goals, not outsourcing unexpressed feelings',
    text: `I've given up on finding anything more than a hookup in this city, so have set a goal with my therapist to at least get a repeat hookup to see how I feel after. I told my therapist — I am completely okay being single for life and never having a partner — but I am really not okay not having any satisfying sex. And it's eating away at me because if I can't even get laid — despite all this effort — what is the point quite frankly of even being a fit gay living in NY?`,
  },
  {
    id: 'NYC-6', sub: 'r/nycgaybros',
    title: 'Change my mind: psychotherapy is a scam',
    expect: 'skip',
    note: 'General philosophical rant about therapy — no personal therapeutic relationship signaled',
    text: `There are quite a number of gays working as psychotherapists in the city and in my opinion, they are essentially scam artists. Although they have mastered the polished, therapeutic language, I seldom find much substance in what they say. Psychotherapy's central premise that a person can "improve" or "grow" through talk-based intervention assumes that fundamental aspects of human nature are malleable. That assumption is highly questionable.`,
  },
  {
    id: 'NYC-7', sub: 'r/nycgaybros',
    title: 'Anyone Else Suffer From Hypersexuality?',
    expect: 'skip',
    note: 'Actively engaging with therapist (shrink), mentions therapy as positive avenue — no outsourcing pattern',
    text: `According to all the shrinks I've seen I have hypersexuality due to my upbringing. My current shrink sees me as an anomaly since my condition isn't constant sexual promiscuity, but constant sexual focus for a single partner. I've seen shrinks, been on meds, and even tried some group therapy. I didn't get help about this until I was in my 30s so if you feel the same way you should see a shrink. But talking to someone who has to live this way would be of great help to me.`,
  },
  {
    id: 'NYC-8', sub: 'r/nycgaybros',
    title: 'How did you overcome social anxiety?',
    expect: 'skip',
    note: 'In therapy and on meds, general mental health post, not outsourcing feelings about the therapist specifically',
    text: `I take anxiety/depression meds and see a therapist. Sometimes I self medicate with weed. I just wonder if one day all my friends or the guys I date will realize I am boring/dumb/unkind/uninteresting and drop me. For clarity, I don't think I am those things, but because of anxiety I think that's how I come across. Wondering if there's any other gay dudes who can relate? How did you overcome the mental burden and start living your life more fully?`,
  },
  {
    id: 'NYC-9', sub: 'r/nycgaybros',
    title: "Beauty, Race, and Mental Health",
    expect: 'skip',
    note: 'Accesses mental health services but no specific therapeutic relationship outsourcing',
    text: `I'm fortunate enough to be able to access mental health services but I can't help but think of all the black men who are experiencing this madness on their own. My mental health has taken a downward trend since I moved to NYC. I can easily strike up conversations at bars and make acquaintances, but these interactions rarely evolve into meaningful relationships. I feel terrible, especially when I'm out with friends who are approached or making out at parties, while I struggle to find a romantic interest.`,
  },
  {
    id: 'NYC-10', sub: 'r/nycgaybros',
    title: 'Depression help in the city',
    expect: 'skip',
    note: 'Looking for therapist recommendation + "going through the motions" as a general life phrase not about therapy',
    text: `Since moving here, my depression has gotten a lot worse. I've always dealt with it, but lately it's been harder to manage. Getting out of bed in the mornings feels impossible, and it's like I'm just going through the motions. I've tried almost every antidepressant, but nothing seems to help. If you have any recommendations for therapists or doctors here in NYC, I'd really appreciate that too.`,
  },
  {
    id: 'NYC-11', sub: 'r/nycgaybros',
    title: 'Struggling with the NYC Gay scene',
    expect: 'skip',
    note: 'Explicitly says they are NOT in therapy, not trying to replace it with Reddit',
    text: `I'm not trying to replace therapy with reddit, but I also don't feel like wasting my money on a therapist just to discuss one stupid issue. Basically for the last year or so I've been really struggling with the gay scene here. I work a good job but I don't spend my money that way and I hate that it feels like there's a monetary bar you have to pass just to be "part of the community."`,
  },
  {
    id: 'NYC-12', sub: 'r/nycgaybros',
    title: 'Can I still be a hot city gay with HSV-2?',
    expect: 'skip',
    note: 'Back in therapy and appears engaged, panic-scrolling Reddit but not about withheld feelings toward therapist',
    text: `I am back in therapy thankfully, it's costing me a lot but the $160 is well worth my mental health. I have gotten to a point where HSV has become a bit of an obsession of mine. I spend a lot of time panic scrolling on Reddit and reading through disclosure anecdotes, cure and vaccine timelines, etc. I also don't have as much capacity for hanging out with other people or being in queer spaces.`,
  },
];

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

console.log('=== Real Post Evaluation — r/chicagogaybros + r/nycgaybros ===\n');

let correct = 0, wrong = 0, gaps = [], falsePositives = [];

for (const p of POSTS) {
  const r = classify(p.text);
  const hitNudge = r.result === 'NUDGE';
  const expectedNudge = p.expect === 'NUDGE';
  const pass = hitNudge === expectedNudge;

  const icon = pass ? '✓' : '✗';
  const catStr = r.category ? ` [${r.category}]` : '';
  console.log(`${icon} ${p.id} — ${p.title}`);
  console.log(`   expect: ${p.expect}  got: ${r.result}${catStr}`);
  if (!pass) {
    if (expectedNudge) {
      console.log(`   ⚠ MISS: ${p.note}`);
      if (r.missingTherapy) console.log(`     → No therapy relationship signal`);
      if (r.missingOutsourcing) console.log(`     → No outsourcing pattern match`);
      gaps.push(p);
    } else {
      console.log(`   ⚠ FALSE POSITIVE: ${p.note}`);
      falsePositives.push(p);
    }
  } else if (hitNudge) {
    console.log(`   therapySignal: ${r.therapySignal?.slice(0,70)}`);
    console.log(`   outsourcingSignals: ${r.outsourcingSignals}`);
  }
  console.log(`   note: ${p.note}`);
  console.log();
  if (pass) correct++; else wrong++;
}

console.log(`\n${'='.repeat(60)}`);
console.log(`Results: ${correct}/${POSTS.length} correct`);
if (gaps.length) {
  console.log(`\nMISSED (valid nudges we didn't catch):`);
  gaps.forEach(p => console.log(`  • ${p.id} — ${p.title}`));
}
if (falsePositives.length) {
  console.log(`\nFALSE POSITIVES (shouldn't have nudged):`);
  falsePositives.forEach(p => console.log(`  • ${p.id} — ${p.title}`));
}
