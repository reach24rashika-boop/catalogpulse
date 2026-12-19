import { z } from "zod";

const enrichmentOutputSchema = z.object({
  description: z.string().trim().min(15).max(500),
  tags: z.array(z.string().trim().min(2).max(32)).min(2).max(6),
});

export interface EnrichmentResult {
  description: string;
  tags: string[];
  source: "openai" | "gemini" | "fallback";
}

function buildDeterministicFallback(input: {
  name: string;
  category: string;
  price: string;
}): EnrichmentResult {
  const cleanCategory = input.category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const nameKeywords = input.name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4)
    .slice(0, 3);

  const tags = Array.from(new Set([cleanCategory, ...nameKeywords, "b2b-catalog"]))
    .filter(Boolean)
    .slice(0, 5);

  return {
    description: `Commercial-grade ${input.name} under ${input.category}, priced at $${input.price} per unit for B2B procurement and inventory fulfillment.`,
    tags,
    source: "fallback",
  };
}

/**
 * Generates a structured B2B product description and search tags via Gemini or OpenAI,
 * validating the JSON payload with Zod and falling back gracefully if keys are absent.
 */
export async function enrichProductMetadata(input: {
  sku: string;
  name: string;
  category: string;
  price: string;
}): Promise<EnrichmentResult> {
  const prompt = [
    "You are a B2B technical catalog copywriter.",
    "Return strictly valid JSON with keys `description` (1 concise sentence, 20-45 words) and `tags` (array of 3-5 lowercase kebab-case tags).",
    `Product: SKU=${input.sku}, Name=${input.name}, Category=${input.category}, UnitPrice=$${input.price}.`,
  ].join("\n");

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const rawContent = data.choices?.[0]?.message?.content;
        if (rawContent) {
          const validated = enrichmentOutputSchema.safeParse(JSON.parse(rawContent));
          if (validated.success) {
            return { ...validated.data, source: "openai" };
          }
        }
      }
    } catch {
      // Fall through to Gemini or deterministic fallback
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );

      if (response.ok) {
        const data = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const validated = enrichmentOutputSchema.safeParse(JSON.parse(rawText));
          if (validated.success) {
            return { ...validated.data, source: "gemini" };
          }
        }
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  return buildDeterministicFallback(input);
}
