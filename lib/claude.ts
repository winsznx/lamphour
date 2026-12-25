import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import {
  checkLabel,
  checkQuote,
  LABEL_SYSTEM_PROMPT,
  labelModelSchema,
  looksLikeQuote,
  QUOTE_SYSTEM_PROMPT,
  quoteModelSchema,
  type InputKind,
} from "./extraction";
import { LABEL_MODEL, MODELS, QUOTE_MODEL, supportsServerFallback, UNSURE_MODEL, type ModelId } from "./models";
import type { LabelResult, QuoteResult } from "./schemas";

type ReadError = Extract<LabelResult, { kind: "error" }>["error"];
type ContentBlock = Anthropic.Beta.BetaContentBlockParam;

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  client ??= new Anthropic({ maxRetries: 2, timeout: 60_000 });
  return client;
}

export class ReadFailure extends Error {
  constructor(readonly reason: ReadError) {
    super(reason);
  }
}

function classify(error: unknown): ReadFailure {
  if (error instanceof ReadFailure) return error;
  if (error instanceof Anthropic.RateLimitError) return new ReadFailure("rate-limited");
  if (error instanceof Anthropic.BadRequestError) return new ReadFailure("unsupported");
  if (error instanceof Anthropic.APIError) return new ReadFailure("model-unavailable");
  if (error instanceof Anthropic.APIConnectionError) return new ReadFailure("model-unavailable");
  return new ReadFailure("model-unavailable");
}

async function parse<T extends z.ZodType>(model: ModelId, system: string, content: ContentBlock[], schema: T): Promise<z.infer<T>> {
  const fallback = supportsServerFallback(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {};
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await anthropic().beta.messages.parse({
      model,
      max_tokens: 16_000,
      ...fallback,
      output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
    });
    if (response.stop_reason === "schema_enforcement_failed") continue;
    if (response.stop_reason !== "end_turn" || response.parsed_output === null) throw new ReadFailure("model-unavailable");
    return response.parsed_output;
  }
  throw new ReadFailure("model-unavailable");
}

function imageBlock(mediaType: "image/jpeg" | "image/png" | "image/webp", data: string): ContentBlock {
  return {
    type: "image",
    source: { type: "base64", media_type: mediaType, data },
    transformations: { oversized_image: "error" },
  };
}

export interface ImageInput {
  photoId: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  data: string;
  width: number;
  height: number;
}

export interface LabelModels {
  model: ModelId;
  /** Read again with this model when any field comes back unsure. null reads once. */
  unsureModel: ModelId | null;
}

const DEFAULT_LABEL_MODELS: LabelModels = { model: LABEL_MODEL, unsureModel: UNSURE_MODEL };

export async function readLabel(image: ImageInput, models: LabelModels = DEFAULT_LABEL_MODELS): Promise<LabelResult> {
  const input: InputKind = { kind: "image", photoId: image.photoId, width: image.width, height: image.height };
  const content: ContentBlock[] = [
    imageBlock(image.mediaType, image.data),
    { type: "text", text: `This photo is ${image.width} x ${image.height} pixels. Read the rating label.` },
  ];
  try {
    let model: ModelId = models.model;
    let output = await parse(model, LABEL_SYSTEM_PROMPT, content, labelModelSchema);
    const unsure = [output.watts, output.volts, output.amps, output.hertz, output.powerFactor, output.isInverterCompressor].some(
      (f) => f?.confidence === "unsure",
    );
    if (unsure && models.unsureModel !== null && model !== models.unsureModel) {
      model = models.unsureModel;
      output = await parse(model, LABEL_SYSTEM_PROMPT, content, labelModelSchema);
    }
    if (!output.isRatingLabel) return { kind: "no-label" };
    const checked = checkLabel(output, input);
    return { kind: "label", label: checked.read, model, dropped: checked.dropped };
  } catch (error) {
    return { kind: "error", error: classify(error).reason };
  }
}

export type QuoteInput =
  | ({ kind: "image" } & ImageInput)
  | { kind: "pdf"; data: string }
  | { kind: "text"; text: string };

export async function readQuote(quote: QuoteInput, model: ModelId = QUOTE_MODEL): Promise<QuoteResult> {
  let input: InputKind;
  let content: ContentBlock[];
  if (quote.kind === "image") {
    input = { kind: "image", photoId: quote.photoId, width: quote.width, height: quote.height };
    content = [
      imageBlock(quote.mediaType, quote.data),
      { type: "text", text: `This image is ${quote.width} x ${quote.height} pixels. Read the quote.` },
    ];
  } else if (quote.kind === "pdf") {
    input = { kind: "pdf" };
    content = [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: quote.data } },
      { type: "text", text: "Read the quote in this PDF. Give the page number for every field." },
    ];
  } else {
    input = { kind: "text", text: quote.text };
    content = [{ type: "text", text: `Read the quote in this pasted message. Copy printed characters exactly from it.\n\n<message>\n${quote.text}\n</message>` }];
  }

  try {
    const output = await parse(model, QUOTE_SYSTEM_PROMPT, content, quoteModelSchema);
    if (!output.isQuote) return { kind: "not-a-quote" };
    const checked = checkQuote(output, input);
    if (!looksLikeQuote(checked.read)) return { kind: "not-a-quote" };
    return { kind: "quote", quote: checked.read, model, dropped: checked.dropped };
  } catch (error) {
    return { kind: "error", error: classify(error).reason };
  }
}

/** Gate two: one short text message to a model, to prove the key and the model ID work. */
export async function ping(model: ModelId): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const response = await anthropic().messages.create({
      model,
      max_tokens: 64,
      messages: [{ role: "user", content: "Reply with the single word: ready" }],
    });
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return { ok: true, text };
  } catch (error) {
    return { ok: false, error: error instanceof Anthropic.APIError ? `${error.status ?? ""} ${error.message}` : error instanceof Error ? error.message : String(error) };
  }
}

export const ALL_MODELS: readonly ModelId[] = Object.values(MODELS);
