import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { doubtId, question, subject, reviewAnswerText } = await req.json();

    const subjectContext: Record<string, string> = {
      mathematics: 'Show formulas clearly, mention assumptions, and solve step by step.',
      physics: 'Start from principles, include units, and explain each transformation.',
      chemistry: 'Balance equations where relevant and explain reaction logic.',
      biology: 'Use concise definitions and connect terms to real biological processes.',
      computer: 'Explain time-space complexity and provide a short example.',
    };

    const normalizedSubject = String(subject || '').toLowerCase();
    const guidance = subjectContext[normalizedSubject] || 'Break down the concept into simple steps and include one worked example.';

    if (!reviewAnswerText && (!doubtId || !question)) {
      return new Response(JSON.stringify({ error: "Missing doubtId or question" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const isReviewMode = typeof reviewAnswerText === "string" && reviewAnswerText.trim().length > 0;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: isReviewMode
          ? [
              {
                role: "system",
                content: `You are an academic writing coach for ${subject || "general"}. Review the provided answer and return a JSON object with this exact schema: {"suggestions":["...","...","..."]}. Suggestions must be specific, actionable, and max 3 items.`
              },
              { role: "user", content: String(reviewAnswerText) },
            ]
          : [
              {
                role: "system",
                content: `You are an expert academic tutor. A student has asked a question about ${subject || 'a subject'}.
Produce a complete, high-quality educational response that is easy to read and actionable.

Rules:
- Be accurate and pedagogical.
- ${guidance}
- Keep total response concise and under 500 words.
- Include at least 3 clear steps.
- Include 2-4 key concepts.
- Include 1-3 common mistakes to avoid.
- If uncertainty exists, explicitly mention uncertainty and verification path.

Return STRICT JSON with this exact schema:
{
  "summary": "1-2 sentence overview",
  "steps": ["step 1", "step 2", "step 3"],
  "keyConcepts": ["concept 1", "concept 2"],
  "mistakesToAvoid": ["mistake 1"],
  "confidence": "high|medium|low",
  "sources": ["source hint 1", "source hint 2"]
}`,
              },
              { role: "user", content: question },
            ],
        stream: false,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const aiText = data.choices?.[0]?.message?.content || "Unable to generate suggestion.";

    if (isReviewMode) {
      try {
        const parsed = JSON.parse(aiText) as { suggestions?: string[] };
        const suggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 3) : [];
        return new Response(JSON.stringify({ success: true, suggestions }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch {
        return new Response(JSON.stringify({ success: true, suggestions: [aiText] }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    let finalAnswer = aiText;
    let confidence = "medium";
    let sources: string[] = [];
    let summary = "";
    let steps: string[] = [];
    let keyConcepts: string[] = [];
    let mistakesToAvoid: string[] = [];

    try {
      const parsed = JSON.parse(aiText) as {
        answer?: string;
        summary?: string;
        steps?: string[];
        keyConcepts?: string[];
        mistakesToAvoid?: string[];
        confidence?: string;
        sources?: string[];
      };

      if (parsed.answer) finalAnswer = parsed.answer;
      if (parsed.summary) summary = parsed.summary;
      if (Array.isArray(parsed.steps)) steps = parsed.steps.filter(Boolean).slice(0, 6);
      if (Array.isArray(parsed.keyConcepts)) keyConcepts = parsed.keyConcepts.filter(Boolean).slice(0, 6);
      if (Array.isArray(parsed.mistakesToAvoid)) mistakesToAvoid = parsed.mistakesToAvoid.filter(Boolean).slice(0, 5);
      if (parsed.confidence) confidence = parsed.confidence;
      if (Array.isArray(parsed.sources)) sources = parsed.sources;
    } catch {
      // Non-JSON response fallback.
    }

    const fallbackSummary = finalAnswer;
    const normalizedSteps = steps.length > 0 ? steps : ['Review the question and identify known values and unknowns.', 'Apply the right concept or formula carefully.', 'Check the result for correctness and units.'];
    const normalizedConcepts = keyConcepts.length > 0 ? keyConcepts : ['Core concept', 'Method selection'];
    const normalizedMistakes = mistakesToAvoid.length > 0 ? mistakesToAvoid : ['Skipping assumptions or units.'];

    const formattedAnswer = [
      '### Summary',
      summary || fallbackSummary,
      '',
      '### Step-by-Step Solution',
      ...normalizedSteps.map((step, index) => `${index + 1}. ${step}`),
      '',
      '### Key Concepts',
      ...normalizedConcepts.map((item) => `- ${item}`),
      '',
      '### Common Mistakes to Avoid',
      ...normalizedMistakes.map((item) => `- ${item}`),
      '',
      '### Confidence',
      confidence,
      '',
      '### Source Hints',
      ...(sources.length > 0 ? sources.map((item) => `- ${item}`) : ['- n/a']),
    ].join('\n');

    // Save to database
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    await supabase.from("doubts").update({ ai_suggestion: formattedAnswer }).eq("id", doubtId);

    return new Response(JSON.stringify({ success: true, suggestion: formattedAnswer, confidence, sources }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-suggest error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
