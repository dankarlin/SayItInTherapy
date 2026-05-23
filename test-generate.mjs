/**
 * Local AI nudge generation tester — run without Devvit or Reddit.
 * Usage:
 *   GEMINI_API_KEY=your_key node test-generate.mjs "post text here"
 *   GEMINI_API_KEY=your_key node test-generate.mjs   (runs built-in test case)
 *
 * Model can be overridden:
 *   GEMINI_MODEL=gemini-2.5-flash GEMINI_API_KEY=... node test-generate.mjs
 */

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

if (!apiKey) {
  console.error('Error: set GEMINI_API_KEY env var');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Keep in sync with main.ts callGemini + generateContextualNudge
// ---------------------------------------------------------------------------

// Multi-turn few-shot format: example post → example response → actual post
async function callGeminiNudge(systemPrompt, examplePost, exampleResponse, userText, maxTokens) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        { role: 'user',  parts: [{ text: `${systemPrompt}\n\nHere is an example:\n\nPOST:\n${examplePost}` }] },
        { role: 'model', parts: [{ text: exampleResponse }] },
        { role: 'user',  parts: [{ text: userText }] },
      ],
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7, thinkingConfig: { thinkingBudget: 0 } },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`Gemini API error ${response.status}:`, body);
    return null;
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
  if (!text) {
    console.error('Empty/null response. finishReason:', data.candidates?.[0]?.finishReason);
    console.error('promptFeedback:', JSON.stringify(data.promptFeedback));
    console.error('Full response:', JSON.stringify(data, null, 2));
  }
  return text;
}

const SYSTEM_PROMPT = `You are a warm psychoeducation bot on a mental health subreddit. The core concept: anything someone says *about* therapy, they should try to say *in* therapy.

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
4. One closing sentence of encouragement. Three optional gestures to use when the post calls for them — use at most one, keep it brief, no clinical language:
   - Strong/disproportionate feelings toward the therapist: lightly note that feelings like these in the therapeutic relationship often carry more information than they appear to.
   - Caretaking (worrying about burdening or hurting the therapist, guilt about bringing something up): name that they're managing the therapist's feelings instead of their own work. "What you're protecting her from is exactly what she's trained to hold."
   - Somatic anxiety (freezing, going blank, heart racing, can't get words out): acknowledge the body is signaling something important. "You don't have to arrive calm to say it — you can be anxious and still say it."

Be specific to their situation. Warm, not clinical, not preachy. Do not start with "I" or a greeting. No sign-off.`;

const EXAMPLE_POST = `I've been in therapy for about 8 months and I haven't told my therapist that I've started drinking more than I should. It started as a way to cope with the anxiety we talk about in session, but I never bring it up because I don't want her to think I'm not making progress. She asks how I'm doing with the anxiety and I say "better" but it's really not.`;

const EXAMPLE_RESPONSE = `A classic piece of therapy wisdom: anything you find yourself saying *about* therapy, you should try to say *in* therapy.

The therapeutic relationship is unique because its sole purpose is to help you change — and your therapist can't fully do that with information she doesn't have.

What would it be like to say, "I haven't been fully honest about how I'm managing. The anxiety hasn't really gotten better. I've been drinking more than I should to cope with it, and I haven't told you because I don't want you to think I'm not making progress. When you ask how I'm doing, I say 'better,' but it's really not"?

Therapy only works when it has access to the full picture — and this is exactly the kind of thing it's there for.`;

const DEFAULT_TEST = `I've been seeing my therapist for two years and I still haven't told her about the eating stuff. I bring it up like it's in the past but honestly it's still happening. I don't know why I can't just say it. She asks sometimes and I just kind of deflect and she doesn't push. I think part of me is scared she'll be disappointed in me, or that she'll think less of me as a patient. It feels safer just to talk about the other stuff.`;

async function run(text) {
  console.log('\nPost text:\n', text);
  console.log('\nModel:', model);
  console.log('\nCalling Gemini...\n');
  const result = await callGeminiNudge(SYSTEM_PROMPT, EXAMPLE_POST, EXAMPLE_RESPONSE, text, 800);
  if (result) {
    console.log('--- RESPONSE ---');
    console.log(result);
    console.log('--- END ---');
    console.log(`\nLength: ${result.length} chars`);
  } else {
    console.log('No response generated.');
  }
}

const args = process.argv.slice(2);
run(args.length > 0 ? args.join(' ') : DEFAULT_TEST);
