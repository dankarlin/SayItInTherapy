/**
 * mine-patterns.mjs
 *
 * Fetches posts from community subreddits (non-therapy-dedicated) via Arctic Shift,
 * runs them through the keyword classifier, and surfaces near-misses for human review.
 *
 * Near-miss types:
 *   A) Has therapy relationship signal but no outsourcing signal → gaps in outsourcing patterns
 *   B) Has outsourcing signal but no therapy relationship signal → gaps in relationship patterns
 *
 * Usage:
 *   node mine-patterns.mjs gaybros
 *   node mine-patterns.mjs gaybros actuallesbians nycgaybros --limit 300
 *   node mine-patterns.mjs gaybros --gemini          (requires GEMINI_API_KEY env var)
 *   node mine-patterns.mjs gaybros --comments        (also search comments, not just posts)
 *
 * Suggested community subreddits (not therapy-dedicated):
 *   LGBTQ+:  gaybros, actuallesbians, asktransgender, bisexual, latebloomerlesbians
 *   City:    nycgaybros, chicagogaybros, gaybrosgonemild
 *   General: offmychest, relationship_advice, dating_advice, CasualConversation
 */

// ---------------------------------------------------------------------------
// Patterns — keep in sync with main.ts / test-classify.mjs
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
  { re: /\bcame\s+up\s+in\s+(therapy|session)\b/i, category: 'dismissed' },
  { re: /\b(crowdsource|crowdsourcing)\s+(some\s+)?(opinions?|views?|advice|thoughts?|perspectives?)\b/i, category: 'dismissed' },
  { re: /\bwanted\s+to\s+crowdsource\b/i, category: 'dismissed' },
  { re: /\bjust\s+sit\s+(there\s+)?in\s+silence\b/i, category: 'going_through_motions' },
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
  { re: /\b(listening\s+to\s+the\s+words\s+but\s+not\s+(really\s+)?to\s+me)\b/i, category: 'dismissed' },
  { re: /\b(never\s+seems?\s+(moved|affected|touched)|doesn'?t\s+seem\s+(moved|affected|touched))\s+(by\s+)?(anything|what)\s+(I\s+)?(say|share|tell)\b/i, category: 'dismissed' },
  { re: /\b(processed\s+from\s+behind\s+glass|like\s+talking\s+to\s+a\s+(very\s+)?(well[\s-]trained|practiced))\b/i, category: 'dismissed' },
  { re: /\b(always\s+has?\s+a\s+(technique|worksheet|exercise|tool)|always\s+reaches?\s+for\s+(the\s+)?(workbook|handout|framework))\b/i, category: 'dismissed' },
  { re: /\b(correct\s+but\s+empty|right\s+answer\s+but\s+nothing\s+lands?)\b/i, category: 'dismissed' },
  { re: /\bjust\s+(show\s+up\s+(and|hoping)|keep\s+(going|showing\s+up))\s+(hoping|waiting\s+for)\b/i, category: 'going_through_motions' },
  { re: /\bwaiting\s+for\s+(her|him|them|my\s+therapist)\s+to\s+(say\s+the\s+thing|give\s+me\s+the\s+answer|finally\s+tell\s+me)\b/i, category: 'going_through_motions' },
  { re: /\bkeep\s+hoping\s+(she|he|they|my\s+therapist)\s+will\s+(finally|eventually|one\s+day)\b/i, category: 'going_through_motions' },
  { re: /\b(she|he|they|my\s+therapist)\s+(seemed|looked|got|appeared)\s+(uncomfortable|thrown\s+off|flustered|overwhelmed|unsure\s+what\s+to\s+do)\s+(when|after|with)\b/i, category: 'containment_failure' },
  { re: /\b(changed\s+the\s+subject|moved\s+on|rushed\s+past|glossed\s+over)\s+(it\s+)?(after\s+I|when\s+I)\b/i, category: 'containment_failure' },
  { re: /\bended\s+up\s+(reassuring|comforting|calming\s+down)\s+(her|him|them|my\s+therapist)\b/i, category: 'containment_failure' },
  { re: /\b(walked|left|came)\s+out\s+(feeling|of\s+there)\s+(worse|more\s+distressed|more\s+anxious|more\s+unsettled)\s+(than\s+when\s+I\s+(went\s+in|came\s+in|started))\b/i, category: 'containment_failure' },
  { re: /\bdon'?t\s+think\s+(she|he|they|my\s+therapist)\s+(can|could|is\s+able\s+to|knows\s+how\s+to)\s+(handle|hold|sit\s+with|process|metabolize)\b/i, category: 'containment_failure' },
  { re: /\bsomething\s+(shifted|changed|went\s+(weird|strange|off))\s+(in\s+the\s+room\s+|between\s+us\s+)?(when|after)\s+I\s+(said|told|brought|shared)\b/i, category: 'containment_failure' },
  { re: /\b(felt\s+like\s+I\s+gave\s+her|felt\s+like\s+I\s+gave\s+him|gave\s+(her|him|them))\s+(something\s+too\s+big|too\s+much\s+to\s+handle|more\s+than\s+she\s+could)\b/i, category: 'containment_failure' },
  { re: /\bgets?\s+(more\s+)?(clinical|technical|professional|formal)\s+(when|if|whenever)\s+(I\s+)?(go\s+to|bring\s+up|get\s+to)\s+(the\s+)?(dark|heavy|really\s+bad|difficult)\b/i, category: 'containment_failure' },
  { re: /\bgo\s+(in|into\s+session)\s+knowing\s+(exactly\s+)?what\s+I\s+(need|want|was\s+going)\s+to\s+(say|talk\s+about|bring\s+up)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },
  { re: /\b(can\s+feel|know|sense)\s+(there'?s|that\s+there'?s)\s+(something|it)\s+(important|real|there|underneath)\s+but\s+(I\s+)?(can'?t|couldn'?t)\s+(get\s+to\s+it|reach\s+it|access\s+it|find\s+it)\b/i, category: 'linking_attack' },
  { re: /\b(it|the\s+thing|it\s+all)\s+(dissolves?|disappears?|evaporates?|slips?\s+away|goes?\s+blank)\s+(when|before|the\s+moment|as\s+soon\s+as)\s+I\s+(try\s+to|go\s+to|start\s+to|open\s+my\s+mouth)\b/i, category: 'linking_attack' },
  { re: /\bmy\s+mind\s+(won'?t|doesn'?t|can'?t)\s+(let\s+me|go\s+there|access\s+it|get\s+there)\b/i, category: 'linking_attack' },
  { re: /\btalked?\s+(for\s+)?(the\s+)?(whole|entire|full)\s+(session|hour|45\s+minutes?|50\s+minutes?)\s+(without\s+(touching|getting\s+to|reaching)|and\s+never\s+(got\s+to|said|mentioned))\b/i, category: 'linking_attack' },
  { re: /\bcried\s+(in\s+my\s+car|on\s+the\s+way\s+home|after(wards?)?|later)\s+(but|when|and\s+couldn'?t)\s+(couldn'?t|didn'?t|can'?t)?\s*(say\s+it|get\s+there|do\s+it|cry)\s+(in\s+)?(session|therapy)?\b/i, category: 'linking_attack' },
  { re: /\bcan\s+(almost|nearly)\s+(connect\s+the\s+dots?|see\s+it|get\s+there|put\s+it\s+together)\s+(and\s+then|but\s+then|but)\b/i, category: 'linking_attack' },
  { re: /\b(worse|more\s+distressed|more\s+anxious|more\s+unsettled|more\s+dysregulated)\s+(after|since|following)\s+(session|therapy|our\s+session|the\s+session)\b/i, category: 'unmetabolized' },
  { re: /\b(formless|nameless|objectless|free[\s-]floating)\s+(dread|fear|terror|anxiety|dread)\b/i, category: 'unmetabolized' },
  { re: /\bdread\s+(I\s+)?(can'?t|cannot)\s+(name|explain|describe|articulate|put\s+into\s+words)\b/i, category: 'unmetabolized' },
  { re: /\bdon'?t\s+know\s+what\s+(I'?m\s+afraid\s+of|it\s+is|it'?s\s+about|is\s+wrong)\s+but\s+(I\s+feel|there'?s|something)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+feels?\s+(wrong|off|broken|shattered)\s+(since|after)\s+(the\s+)?session\b/i, category: 'unmetabolized' },
  { re: /\bif\s+I\s+say\s+it\s+(out\s+loud|aloud)\s+it\s+(will|would)\s+(destroy|break|ruin|shatter|unravel)\s+(something|everything)\b/i, category: 'unmetabolized' },
  { re: /\bknow\s+(something|it)\s+in\s+my\s+body\s+(that|but)\s+(I\s+)?(can'?t|couldn'?t)\s+(say|name|put\s+into\s+words|articulate)\b/i, category: 'unmetabolized' },
  { re: /\bsomething\s+(I\s+)?opened\s+up\s+(in\s+session|in\s+therapy)\s+(that|and\s+now\s+I\s+)?(I\s+)?can'?t\s+(close|get\s+back|put\s+back|shut)\b/i, category: 'unmetabolized' },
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

// Pre-filter: only fetch posts that contain at least one of these terms.
// Reduces API calls dramatically in non-therapy subreddits.
const FETCH_KEYWORDS = ['therapist', 'therapy', 'counselor', 'counselling', 'counseling', 'in session', 'my T ', 'my tdoc'];

// ---------------------------------------------------------------------------
// Classification helpers
// ---------------------------------------------------------------------------

function matchesAny(text, patterns) {
  return patterns.some(p => (p.re ?? p).test(text));
}

function classify(text) {
  if (matchesAny(text, RED_FLAG_PATTERNS))    return { result: 'red-flag' };
  if (matchesAny(text, NON_TRIGGER_PATTERNS)) return { result: 'skip-nontrigger' };

  const therapyMatches  = THERAPY_RELATIONSHIP_PATTERNS.filter(p => p.test(text));
  const outsourceMatches = OUTSOURCING_PATTERNS.filter(p => p.re.test(text));

  if (therapyMatches.length && outsourceMatches.length)
    return { result: 'nudge', categories: [...new Set(outsourceMatches.map(p => p.category))] };

  if (therapyMatches.length && !outsourceMatches.length)
    return { result: 'near-miss-A', therapyMatches: therapyMatches.map(p => p.toString().slice(0, 50)) };

  if (!therapyMatches.length && outsourceMatches.length)
    return { result: 'near-miss-B', outsourceCategories: [...new Set(outsourceMatches.map(p => p.category))] };

  return { result: 'skip' };
}

// ---------------------------------------------------------------------------
// Arctic Shift fetch
// API doesn't support full-text search — fetch by subreddit, filter locally.
// ---------------------------------------------------------------------------

// Quick pre-filter before running full regex classification.
// Avoids sending every post through 150+ patterns.
function containsTherapyKeyword(text) {
  const t = text.toLowerCase();
  return FETCH_KEYWORDS.some(kw => t.includes(kw.toLowerCase().trim()));
}

async function fetchPage(endpoint, subreddit, before) {
  const params = new URLSearchParams({
    subreddit,
    limit: '100',
    ...(before ? { before: String(before) } : {}),
  });
  const url = `https://arctic-shift.photon-reddit.com/api/${endpoint}?${params}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Arctic Shift ${res.status} — ${url}`);
  const data = await res.json();
  return data.data ?? [];
}

// Fetch posts (and optionally comments) from a subreddit, pre-filtering by
// FETCH_KEYWORDS. Paginates until targetLimit therapy-adjacent items found
// or maxPages exhausted.
async function fetchAll(subreddit, targetLimit, includeComments, maxPages = 20) {
  const seen = new Set();
  const items = [];

  async function paginate(endpoint, toItem) {
    let before = null;
    for (let page = 0; page < maxPages && items.length < targetLimit; page++) {
      let batch;
      try {
        batch = await fetchPage(endpoint, subreddit, before);
      } catch (e) {
        console.error(`  Fetch error (${endpoint}, page ${page}): ${e.message}`);
        break;
      }
      if (!batch.length) break;

      for (const raw of batch) {
        const item = toItem(raw);
        if (item && !seen.has(item.id) && containsTherapyKeyword(item.text)) {
          seen.add(item.id);
          items.push(item);
        }
      }

      const lastCreated = batch[batch.length - 1]?.created_utc ?? batch[batch.length - 1]?.created;
      if (!lastCreated) break;
      before = lastCreated;
    }
  }

  await paginate('posts/search', raw => raw.selftext !== '[removed]' ? {
    type: 'post',
    id: raw.id,
    text: [raw.title, raw.selftext].filter(Boolean).join('\n'),
    created: raw.created_utc ?? raw.created,
    permalink: raw.permalink,
  } : null);

  if (includeComments && items.length < targetLimit) {
    await paginate('comments/search', raw => raw.body && raw.body !== '[removed]' ? {
      type: 'comment',
      id: raw.id,
      text: raw.body,
      created: raw.created_utc ?? raw.created,
      permalink: raw.permalink,
    } : null);
  }

  return items;
}

// ---------------------------------------------------------------------------
// Optional Gemini annotation for near-misses
// ---------------------------------------------------------------------------

async function annotateWithGemini(text, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const prompt = `Does this Reddit post/comment suggest that the person has unexpressed feelings, withheld information, or unspoken tensions about their therapist or therapy that they have not brought into session? Look for signs of withholding, avoidance, performing for the therapist, processing outside the room what should be inside it, or feeling unseen/unheard without saying so.

Answer YES or NO, then one sentence explaining why.

Post/comment:
"""
${text.slice(0, 1200)}
"""`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 80, temperature: 0.2, thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Output formatting
// ---------------------------------------------------------------------------

function truncate(text, n = 300) {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > n ? flat.slice(0, n) + '…' : flat;
}

function printItem(item, classification, annotation) {
  const date = new Date(item.created * 1000).toISOString().slice(0, 10);
  const link = item.permalink ? `https://reddit.com${item.permalink}` : '';
  console.log(`[${item.type.toUpperCase()}] ${date}  ${link}`);
  console.log(`  "${truncate(item.text)}"`);
  if (classification.therapyMatches)
    console.log(`  → Therapy signal: ${classification.therapyMatches[0]}`);
  if (classification.outsourceCategories)
    console.log(`  → Outsource categories: ${classification.outsourceCategories.join(', ')}`);
  if (annotation)
    console.log(`  → Gemini: ${annotation}`);
  console.log();
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const subreddits = args.filter(a => !a.startsWith('--'));
const useGemini  = args.includes('--gemini');
const includeComments = args.includes('--comments');
const limitArg   = args.find(a => a.startsWith('--limit='))?.split('=')[1];
const limit      = parseInt(limitArg ?? '200', 10);

if (subreddits.length === 0) {
  console.log(`Usage: node mine-patterns.mjs <subreddit> [subreddit2...] [--limit=N] [--gemini] [--comments]`);
  console.log(`\nSuggested community subreddits (non-therapy-dedicated):`);
  console.log(`  LGBTQ+:  gaybros actuallesbians asktransgender bisexual latebloomerlesbians`);
  console.log(`  City:    nycgaybros chicagogaybros`);
  console.log(`  General: offmychest relationship_advice dating_advice CasualConversation`);
  process.exit(0);
}

const geminiKey = useGemini ? process.env.GEMINI_API_KEY : null;
if (useGemini && !geminiKey) {
  console.error('--gemini requires GEMINI_API_KEY env var');
  process.exit(1);
}

for (const sub of subreddits) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Mining r/${sub}  (limit ~${limit}${includeComments ? ', posts+comments' : ', posts only'})`);
  console.log('='.repeat(60));

  let items;
  try {
    items = await fetchAll(sub, limit, includeComments);
  } catch (e) {
    console.error(`Failed to fetch r/${sub}: ${e.message}`);
    continue;
  }

  const results = { nudge: [], nearMissA: [], nearMissB: [], redFlag: [], skip: 0 };

  for (const item of items) {
    const c = classify(item.text);
    if (c.result === 'nudge')          results.nudge.push({ item, c });
    else if (c.result === 'near-miss-A') results.nearMissA.push({ item, c });
    else if (c.result === 'near-miss-B') results.nearMissB.push({ item, c });
    else if (c.result === 'red-flag')  results.redFlag.push({ item, c });
    else                               results.skip++;
  }

  console.log(`\nFetched: ${items.length} items`);
  console.log(`  Would nudge:                        ${results.nudge.length}`);
  console.log(`  Near-miss A (therapy → no outsource): ${results.nearMissA.length}  ← main interest`);
  console.log(`  Near-miss B (outsource → no therapy): ${results.nearMissB.length}`);
  console.log(`  Red flags:                          ${results.redFlag.length}`);
  console.log(`  Clean skip:                         ${results.skip}`);

  if (results.nearMissA.length > 0) {
    console.log(`\n--- NEAR MISSES A: has therapy relationship, no outsourcing patterns matched ---\n`);
    for (const { item, c } of results.nearMissA) {
      let annotation = null;
      if (geminiKey) annotation = await annotateWithGemini(item.text, geminiKey);
      printItem(item, c, annotation);
    }
  }

  if (results.nearMissB.length > 0) {
    console.log(`\n--- NEAR MISSES B: outsourcing signal, no therapy relationship matched ---\n`);
    for (const { item, c } of results.nearMissB) {
      printItem(item, c, null);
    }
  }

  if (results.nudge.length > 0) {
    console.log(`\n--- WOULD NUDGE (bot would fire on these) ---\n`);
    for (const { item, c } of results.nudge) {
      console.log(`[${item.type.toUpperCase()}] categories: ${c.categories.join(', ')}`);
      console.log(`  "${truncate(item.text, 200)}"`);
      console.log();
    }
  }
}
