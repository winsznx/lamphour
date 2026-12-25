export const MODELS = {
  opus: "claude-opus-5-6",
  sonnet: "claude-sonnet-5-6",
  haiku: "claude-haiku-5-5",
} as const;
export type ModelId = (typeof MODELS)[keyof typeof MODELS];

/**
 * Labels go to the fastest model that passes the ten-label gate. Until that gate runs on real photos,
 * the label reader uses Opus, the same model that reads quotes.
 */
export const LABEL_MODEL: ModelId = MODELS.opus;
export const QUOTE_MODEL: ModelId = MODELS.opus;
/** Anything the label model marks unsure is read again by this model. */
export const UNSURE_MODEL: ModelId = MODELS.opus;

/** Server-side refusal fallback is offered on Opus and Sonnet, not on Haiku. */
export function supportsServerFallback(model: ModelId): boolean {
  return model !== MODELS.haiku;
}
