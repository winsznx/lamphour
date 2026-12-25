import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ResponseInputContent } from "openai/resources/responses/responses";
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
import { LABEL_MODEL, MODELS, QUOTE_MODEL, UNSURE_MODEL, type ModelId } from "./models";
import { classifyApiError, type ReadError } from "./read-errors";
import type { LabelResult, QuoteResult } from "./schemas";


let client: OpenAI | null = null;
function openai(): OpenAI {
  client ??= new OpenAI({ maxRetries: 2, timeout: 60_000 });
  return client;
}

export class ReadFailure extends Error {
  constructor(readonly reason: ReadError) {
    super(reason);
  }
}

function classify(error: unknown): ReadFailure {
  if (error instanceof ReadFailure) return error;
  if (error instanceof OpenAI.APIConnectionError) return new ReadFailure("model-unavailable");
  if (error instanceof OpenAI.APIError) {
    return new ReadFailure(classifyApiError({ status: error.status, code: error.code, message: error.message }));
  }
  if (error instanceof OpenAI.OpenAIError) return new ReadFailure("not-configured");
  if (error instanceof Error && error.name === "ZodError") return new ReadFailure("bad-answer");
  return new ReadFailure("model-unavailable");
}

async function parse<T extends z.ZodType>(model: ModelId, system: string, content: ResponseInputContent[], schema: T, name: string): Promise<z.output<T>> {
  const response = await openai().responses.parse({
    model,
    instructions: system,
    input: [{ role: "user", content }],
    text: { format: zodTextFormat(schema, name) },
    reasoning: { effort: "medium" },
    max_output_tokens: 16_000,
    store: false,
  });
  if (response.status === "incomplete") {
    throw new ReadFailure(response.incomplete_details?.reason === "content_filter" ? "refused" : "incomplete");
  }
  const refused = response.output.some((item) => item.type === "message" && item.content.some((part) => part.type === "refusal"));
  if (refused) throw new ReadFailure("refused");
  if (response.status !== "completed" || response.output_parsed === null) throw new ReadFailure("bad-answer");
  const checked = schema.safeParse(response.output_parsed);
  if (!checked.success) throw new ReadFailure("bad-answer");
  return checked.data;
}

function imageBlock(mediaType: "image/jpeg" | "image/png" | "image/webp", data: string): ResponseInputContent {
  return { type: "input_image", image_url: `data:${mediaType};base64,${data}`, detail: "high" };
}

function textBlock(text: string): ResponseInputContent {
  return { type: "input_text", text };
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
  const content = [imageBlock(image.mediaType, image.data), textBlock(`This photo is ${image.width} x ${image.height} pixels. Read the rating label.`)];
  try {
    let model: ModelId = models.model;
    let output = await parse(model, LABEL_SYSTEM_PROMPT, content, labelModelSchema, "label");
    const unsure = [output.watts, output.volts, output.amps, output.hertz, output.powerFactor, output.isInverterCompressor].some(
      (f) => f?.confidence === "unsure",
    );
    if (unsure && models.unsureModel !== null && model !== models.unsureModel) {
      model = models.unsureModel;
      output = await parse(model, LABEL_SYSTEM_PROMPT, content, labelModelSchema, "label");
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
  let content: ResponseInputContent[];
  if (quote.kind === "image") {
    input = { kind: "image", photoId: quote.photoId, width: quote.width, height: quote.height };
    content = [imageBlock(quote.mediaType, quote.data), textBlock(`This image is ${quote.width} x ${quote.height} pixels. Read the quote.`)];
  } else if (quote.kind === "pdf") {
    input = { kind: "pdf" };
    content = [
      { type: "input_file", filename: "quote.pdf", file_data: `data:application/pdf;base64,${quote.data}` },
      textBlock("Read the quote in this PDF. Give the page number for every field."),
    ];
  } else {
    input = { kind: "text", text: quote.text };
    content = [textBlock(`Read the quote in this pasted message. Copy printed characters exactly from it.\n\n<message>\n${quote.text}\n</message>`)];
  }

  try {
    const output = await parse(model, QUOTE_SYSTEM_PROMPT, content, quoteModelSchema, "quote");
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
    const response = await openai().responses.create({
      model,
      input: "Reply with the single word: ready",
      reasoning: { effort: "low" },
      max_output_tokens: 2_000,
      store: false,
    });
    return { ok: true, text: response.output_text };
  } catch (error) {
    return { ok: false, error: error instanceof OpenAI.APIError ? `${error.status ?? ""} ${error.message}` : error instanceof Error ? error.message : String(error) };
  }
}

export const ALL_MODELS: readonly ModelId[] = Object.values(MODELS);
