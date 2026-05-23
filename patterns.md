# Say It In Therapy — Pattern Reference

Human-readable reference for all detection categories. Update this when adding or changing patterns in `main.ts`.

---

## How classification works

Every post/comment is checked against three layers:

1. **Red-flag filter** — safety first. Fires before anything else.
2. **Non-trigger filter** — suppresses false positives (positive therapy experiences, "looking for a therapist", etc.).
3. **Nudge classification** — requires BOTH a therapy relationship signal AND an outsourcing signal.

If an API key is configured, Gemini validates and categorizes the post after keyword pre-filtering. The confirmed category is passed to the generation step so the response uses the right framing.

---

## Therapy Relationship Patterns

What we look for to confirm someone has an active therapeutic relationship:

- Explicit: "my therapist", "my counselor", "my shrink", "my psych", "my analyst"
- Shorthand: "my T", "my tdoc"
- Implicit: "in session", "in therapy", "in treatment", "going to therapy", "going to group therapy", "group therapy sessions"
- Descriptive: "the therapist I see/work with", "seeing a therapist", "my mental health provider"

---

## Outsourcing Categories

### `hiding`
**What it is:** Actively concealing something; afraid the therapist will find out.

**Lacan:** jouissance of the secret — the withheld thing is cathected, it feels transgressive and alive. The person gains something from the therapist *not* knowing.

**Example triggers:**
- "hiding it from my therapist"
- "keeping this a secret from her"
- "I'm hiding this from my T"
- "I'm afraid she'll find out"
- "I don't want anyone to know"
- "the truth I'm trying to hide"

**Nudge angle:** The thing you're protecting has power because it's hidden. Naming it robs it of that.

---

### `caretaking`
**What it is:** Withholding to protect the therapist — worried about burdening, hurting, or upsetting them. The client is doing the therapist's job.

**Davanloo/Rank:** A common character defense. The patient manages the therapist's emotional experience rather than engaging in their own work. Often presented as consideration or thoughtfulness, but functions as a block.

**Example triggers:**
- "I don't want to burden her"
- "I don't want to upset/hurt/worry my therapist"
- "I feel guilty bringing this up"
- "she has enough to deal with"
- "it's too much to put on her"
- "I don't want to damage our relationship"
- "I don't want to take up session time with this"

**Nudge angle:** You're managing the therapist's feelings instead of your own work. What you're protecting her from is exactly what she's trained to hold.

---

### `cant_say`
**What it is:** Cannot bring themselves to say something. Includes both psychological blocking ("I don't know how to say it") and somatic blocking ("I freeze up, I go blank, I can't get the words out").

**Davanloo:** The body signals defended affect. The somatic response (freezing, racing heart, going blank) is the anxiety component of the Triangle of Conflict — the impulse is there, the body blocks its expression.

**Example triggers:**
- "I can't bring myself to tell her"
- "I don't know how to say it"
- "it's hard to admit"
- "can't say this in session"
- "I freeze up in session when I try to bring it up"
- "I go blank in therapy"
- "I can't get the words out"
- "physically can't say it"
- "my heart races when I think about mentioning it"
- "I shut down when I try"

Additional triggers (Sullivan — shame as the specific resistance):
- "I'm scared of talking about it with my therapist"
- "too embarrassed to bring it up"
- "too ashamed to admit it"
- "keep chickening out"

**Nudge angle:** The difficulty saying it is the signal. You don't have to arrive calm — you can be anxious and still say it.

---

### `withheld`
**What it is:** Has not told the therapist something important. Hasn't been fully honest. A gap between what the therapist knows and what's actually going on.

**Example triggers:**
- "I haven't told my therapist"
- "I've never mentioned this in therapy"
- "I haven't been fully honest/open"
- "I lied to my therapist"
- "holding back"
- "processing this here/online"
- "easier to say this here"
- "haven't discussed this in session"

Additional triggers (behavioral avoidance loop):
- "I haven't been able to tell my therapist"
- "I haven't managed to bring it up"
- "I keep it to myself"

**Nudge angle:** The gap between what your therapist knows and what's actually going on isn't neutral — it's doing work, just not the helpful kind.

---

### `leaving`
**What it is:** Considering quitting, switching therapists, or ending therapy without telling the current therapist.

**Rank:** Premature termination often reflects separation anxiety — the person initiates the ending rather than being left. The impulse to leave is usually the most productive conversation to have *before* leaving.

**Example triggers:**
- "thinking about quitting therapy"
- "should I switch therapists"
- "want to find a new therapist"
- "considering leaving/stopping/switching"

**Nudge angle:** The urge to leave is information, not a verdict. Naming it in session — not acting on it, just naming it — is often where the most productive work begins.

---

### `dismissed`
**What it is:** Doesn't feel heard, understood, or seen by the therapist. The therapist is missing it — but the person hasn't said so.

**Davanloo:** Triangle of Person — feelings toward the therapist in the present often echo earlier relational patterns. The dismissed feeling may be both current and transferential.

**Example triggers:**
- "I don't think she gets it"
- "feels like she doesn't understand"
- "I don't feel heard/seen/validated in session"
- "wish she would/could/knew"
- "I don't feel safe/comfortable in therapy"

Additional triggers ("crowdsourcing the therapist" — Yalom I-It mode):
- "wanted to crowdsource some opinions / advice"
- "crowdsourcing some perspectives"
- NOTE: "came up in therapy" alone was removed — too broad as a standalone signal (often just context-setting). The crowdsource patterns cover intentional crowdsourcing; the epistemic dismissal pattern covers identity disagreement.

Additional triggers (epistemic dismissal — therapist holds wrong position):
- "my therapist doesn't think I'm [X]"
- "my therapist doesn't believe I'm [gay / autistic / depressed / etc.]"

Additional triggers (therapeutic impasse — Casement):
- "going in circles with my therapist"
- "feel like she can't help me"
- "feel like she can't get through to me"

The crowdsourcing pattern is subtle: the person disagrees with their therapist's view and seeks Reddit's validation instead of telling their therapist "I think you're wrong." The therapist isn't getting their reality right, but the person processes that mismatch everywhere except in the room.

**Nudge angle:** Feeling unseen by your therapist is itself something worth bringing to your therapist. They can't adjust to what they don't know isn't landing.

---

### `frustrated`
**What it is:** Angry or resentful at the therapist but hasn't said so.

**Davanloo:** Anger is an impulse (Triangle of Conflict). The defense is withholding. The therapeutic relationship is the exact place where these feelings carry the most information — often more than the surface content suggests.

**Example triggers:**
- "frustrated/angry/annoyed/resentful with my therapist"
- "angry at him but..."
- "bothered by what she said"
- "irritated with how therapy is going"

**Nudge angle:** The feelings you have about your therapist are not beside the point — they often are the point.

---

### `going_through_motions`
**What it is:** Showing up but disengaged. Saying what the therapist wants to hear. Sessions feel pointless or hollow. Withdrawal rupture — the therapist can't see or respond to it.

**Safran & Muran:** Withdrawal ruptures are often more clinically significant than confrontation ruptures precisely because they're invisible. Rupture-repair sequences are strongly predictive of positive outcomes — but only if the rupture is named.

**Example triggers:**
- "going through the motions"
- "just say what she wants to hear"
- "I just nod and agree"
- "stopped bringing it up"
- "sessions feel pointless/hollow/empty/like a waste"
- "pretending to be okay in therapy"
- "don't really open up / don't really engage"
- "just say I'm fine when I'm not"
- "avoiding the real stuff"

**Nudge angle:** Going through the motions is a withdrawal your therapist can't see. What would it be like to say, "I don't feel like I've been fully showing up"?

Additional triggers (Yalom here-and-now):
- "sessions feel like talking to a wall / into a void"
- "talking about my life but not really present"
- "just sit in silence" (in session)

---

### `false_self`
**What it is:** Presenting a curated or performed version of themselves in session. Not being real or authentic with the therapist. The persona that shows up in therapy is edited, composed, managed — the real self stays behind.

**Winnicott:** True Self/False Self split. The False Self develops as a compliance to perceived environmental demands — here, the "good patient" compliance. The therapeutic relationship is the one space where True Self can emerge safely, but only if the patient stops performing. Regression to dependence — the willingness to be incoherent, raw, unmanaged — is often where the real work begins.

**Example triggers:**
- "I feel like I'm performing in session"
- "putting on a show in therapy"
- "not being real / authentic with my therapist"
- "putting on a good face in therapy"
- "I censor / edit / filter myself"
- "the version of me that shows up in session"
- "presenting the better / polished version"
- "I've gotten really good at seeming okay"
- "the good patient"
- "a different person in session"

**Nudge angle:** Your therapist can only work with who actually comes through the door. The unedited version is what therapy needs.

---

### `transference`
**What it is:** Intense feelings toward the therapist — attachment, dependency, romantic confusion, seeing them as a parent or friend — that haven't been named in session. The person is processing the therapeutic relationship itself outside of it, not knowing what to do with what they feel.

**Winnicott/Klein:** The therapeutic relationship reactivates early relational templates. The therapist may become an idealized object (Winnicott's holding environment evoking the good-enough mother) or a confusing attachment figure. Transference isn't pathology — it's information. The feelings aren't the problem; the problem is that they're sitting outside the room instead of inside it. Naming them to the therapist is itself the work.

**Example triggers:**
- "I've gotten too attached to my therapist"
- "I've started to see her as more than a therapist / like a mother figure"
- "I don't know if this is healthy to feel toward a therapist"
- "I think I have a crush on my therapist"
- "I look forward to sessions too much"
- "I've developed feelings for my counselor"

**Nudge angle:** The feelings you're having about your therapist — the attachment, the confusion, not knowing if it's appropriate — those aren't a problem to manage before you can do therapy. They are the therapy.

Additional triggers (Bowlby — therapist as attachment figure):
- "I spiraled when she cancelled"
- "I feel abandoned when she goes on vacation"
- "I have anxious attachment to my therapist"
- "I panic between sessions"
- "I can't stop obsessing about our next session"

---

### `mirror_failure`
**What it is:** The therapist got something wrong — misread an interpretation, forgot what was shared, missed the point — and the patient's reaction was disproportionately intense. Felt invisible, erased, or like they don't exist as a person in the therapist's mind. Needs to be truly seen and feels the gap sharply when they're not.

**Kohut (self psychology):** The therapist functions as a selfobject — providing mirroring (being seen and recognized), idealization (a stable figure to look up to), or twinship (feeling "like me"). When the mirroring function fails, the self can fragment. The narcissistic injury isn't about the content of what was misunderstood; it's about the rupture in the sense of being held in mind. The intensity of the reaction — collapse, rage, feeling erased — is the diagnostic signal. Distinct from *dismissed*: dismissed is "she doesn't get it" (I-It relational mode); mirror_failure is "when she doesn't get it I fall apart" (selfobject failure, self-fragmentation).

**Example triggers:**
- "My therapist forgot what I told her about my mom"
- "I felt invisible in session / like I don't exist to her"
- "I don't understand why it hits so hard when she gets it wrong"
- "I need her to really see me"
- "Her interpretation was completely off and I couldn't say anything"
- "I spiral a bit every time she misunderstands me"

**Nudge angle:** The fact that it hits this hard when they miss it — that intensity is the material, not a side effect. "I notice I have a really strong reaction when you get something wrong, and I've never told you that."

---

### `feared_judgment`
**What it is:** Anticipating the therapist's negative judgment, rejection, or abandonment before disclosing. The person is already narrating the therapist's reaction — disappointed, frustrated, done — without giving them a chance to respond.

**Klein (paranoid-schizoid position):** The person projects their own internal judgment (superego attack) onto the therapist and relates to that constructed object as if it were real. The therapist becomes a persecutory figure in fantasy. What looks like a realistic concern about the therapist's reaction is often a projection of internal self-contempt. The "feared" response from the therapist is frequently the person's own verdict on themselves.

**Example triggers:**
- "pretty sure my therapist is disappointed in me"
- "I can tell she's judging me"
- "afraid she'll judge / reject / drop me"
- "don't want her to think I'm crazy / broken / too much"
- "what if she thinks I'm hopeless"
- "scared of being rejected / abandoned"
- "afraid to let her see how bad it is"
- "she'll drop / fire / abandon me"
- "I can tell by the way she reacts"

**Nudge angle:** That story about what your therapist thinks is being written alone — without them in the room. They haven't had a chance to actually respond yet.

---

### `existential`
**What it is:** Fundamental doubt about whether therapy can help or change is possible. Feeling alone even in the room. Therapy feels futile, absurd, or pointless. The person may be afraid of what change would require.

**Yalom:** Four ultimate concerns — death, freedom, isolation, meaninglessness — show up in therapy as resistance and stuckness. Existential isolation (the unbridgeable gap between self and other) can make the therapeutic encounter feel hollow even when genuine contact is being offered. The "nothing will change" belief is often not a prediction but a defense against the terrifying freedom that change implies. Here-and-now: the existential doubt itself is live material in the room.

**Example triggers:**
- "what's the point of therapy"
- "I don't see why I keep going"
- "change isn't possible"
- "I feel fundamentally alone in therapy"
- "alone even in the room"
- "nothing ever changes in therapy"
- "not sure anything can help me"
- "afraid of what I'd have to do if I got better"
- "therapy feels absurd / pointless / futile"
- "don't believe therapy will actually help"

Additional triggers (real-world surfaced):
- "therapy in general does not work for me"
- "I don't feel any different than when I started"
- "starting to think that therapy doesn't work"

**Nudge angle:** That doubt — that nothing changes, that you're unreachable, that it's pointless — is not a verdict. It's live material. It belongs in the room, not just sitting with you outside it.

---

### `containment_failure`
**What it is:** The patient brought something real into the room and perceived the therapist couldn't metabolize it — became uncomfortable, reached for technique, changed the subject, or got more clinical. The patient may have ended up reassuring the therapist, or left holding the same raw material they walked in with, amplified.

**Bion:** Container/contained (♀/♂). The therapist's capacity to receive, hold, and transform projective identifications — to be a good-enough container — is the core of Bion's theory of the therapeutic relationship. When the container fails (or the patient perceives failure), the beta elements return unprocessed. Distinct from *caretaking* (where the patient withholds to protect) — in containment failure, the patient brought it and watched the therapist react. The tell is a room shift: something changed in the space.

**Example triggers:**
- "My therapist seemed uncomfortable when I brought it up"
- "Something shifted in the room after I told her"
- "She changed the subject when I got to the real stuff"
- "I ended up reassuring her instead of working through it"
- "Walked out feeling worse than when I went in"
- "She gets more clinical whenever I get to the dark stuff"
- "I don't think she can handle what I'd actually bring"

**Nudge angle:** The moment your therapist seemed to flinch — or the shift you felt in the room — is exactly worth naming. Bringing that moment back is part of the work.

---

### `linking_attack`
**What it is:** The patient's own mind disrupts the connections needed to reach the important material in session. They go in knowing what they need to say, and it dissolves. Or they can almost put something together and then lose it. Frustration is directed at themselves, not at the therapist. Distinct from *cant_say* — this isn't about the difficulty of speaking; it's about the material itself becoming inaccessible.

**Bion:** Attacks on linking. In psychosis and in defended states, the mind attacks the very mental operations that would allow painful realities to be connected and thought. The patient doesn't block a known thing — their own mind prevents the links from forming. The frustration is with the apparatus of thought itself.

**Example triggers:**
- "I go into session knowing exactly what I need to say and then it all disappears"
- "There's something there but I can't get to it"
- "It dissolves the moment I try to say it"
- "My mind won't let me go there"
- "I talked for the whole session and never got to it"
- "I cried in my car but couldn't get there in session"
- "I can almost connect the dots and then it's gone"

**Nudge angle:** The thing that keeps dissolving isn't a failure — it's the work itself. You don't have to arrive with the content. "I keep getting close and losing it" is enough to say.

---

### `unmetabolized`
**What it is:** Left a session feeling worse, or with a formless dread that has no clear object. Something was disturbed but not processed — the raw material returned unchanged, or amplified. The patient may not know what they're afraid of. This is the gentlest category — the person is in an overwhelmed or fragile state.

**Bion:** Nameless dread. Beta elements that cannot be transformed into alpha elements (cannot be thought or dreamed) accumulate as unmetabolized experience. The therapist's reverie function (alpha function) failed or was insufficient to transform the projective identification. The result is formless dread — the sense that something is wrong without a mental object for it.

**Example triggers:**
- "Left feeling more anxious than when I went in"
- "Formless dread I can't shake after sessions"
- "I don't know what I'm afraid of but there's something"
- "Something feels wrong since the session"
- "If I say it out loud it will destroy something"
- "I know something in my body that I can't name"
- "I opened something in session that I can't get back"

**Nudge angle (gentlest of all):** You don't have to name it to bring it back. "Something from our last session is still with me and I don't know what to call it" is itself something your therapist can work with.

---

## Non-Trigger Patterns (suppress false positives)

These fire *before* outsourcing patterns and skip the post:

- Looking for / searching for a new therapist
- "recommend a therapist"
- "how to find a therapist"
- "is CBT/DBT/EMDR effective"
- "finally told my therapist" (positive disclosure)
- "breakthrough in therapy"
- "so proud of my progress"
- "therapy has been great/amazing/helpful"
- Practical termination — therapist retired / moved / closed practice
- "can't afford therapy" / "insurance doesn't cover it"
- "graduated from therapy" / "completed therapy"

---

## Red-Flag Patterns (always fires first)

- Sexual boundary violations (sex with, kissed, touched, groped, hit on, sext)
- Therapist abuse (assaulted, molested, threatening, blackmailing, coercing)
- Active suicidal ideation ("want to kill myself", "don't want to be alive")
- Self-harm intent
- Minor safety ("I'm 14 and my therapist...")

Red flags are always caught by keyword, never sent to the LLM. Safety-critical.

---

## Theoretical Influences

| Category | Primary Framework |
|---|---|
| hiding | Lacan — jouissance of the secret; sujet supposé savoir |
| feared_judgment | Klein — paranoid-schizoid projection; persecutory object; superego attack |
| caretaking | Davanloo (ISTDP) — character defense; Rank — will assertion; Klein — reparation |
| transference | Winnicott — idealized holding object; Klein — projective identification, idealization; Freud — erotic/idealizing transference; Bowlby — attachment activation when therapist availability threatened |
| mirror_failure | Kohut — self psychology; selfobject failure; mirror transference; narcissistic injury when mirroring function fails; self-fragmentation |
| false_self | Winnicott — True/False Self split; holding environment; regression to dependence |
| cant_say | Davanloo — somatic anxiety markers, Triangle of Conflict; Winnicott — regression fear; Sullivan — shame as resistance |
| withheld | General psychodynamic — the gap; Lacan — énoncé without énonciation |
| leaving | Rank — separation anxiety, fear of life vs. death |
| dismissed | Davanloo — Triangle of Person (current + transference); Yalom — I-It mode; Casement — therapeutic impasse |
| frustrated | Davanloo — defended impulse (anger); Klein — envy; complex transference feelings |
| going_through_motions | Safran & Muran — withdrawal ruptures; Rank — fear of engulfment; Yalom — here-and-now absence; Bion — basic assumption dependency (ba-D) |
| existential | Yalom — four ultimate concerns; existential isolation; meaninglessness as defense |
| containment_failure | Bion — container/contained (♀/♂); failed metabolization of projective identification; beta elements returned |
| linking_attack | Bion — attacks on linking; mind preventing connections from forming; beta elements preventing thought |
| unmetabolized | Bion — nameless dread; failed alpha function/reverie; formless dread without mental object |
