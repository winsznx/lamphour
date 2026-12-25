export const MODELS = {
  full: "gpt-5.5",
  mini: "gpt-5.4-mini",
} as const;
export type ModelId = (typeof MODELS)[keyof typeof MODELS];

/**
 * Labels go to the fastest model that passes the ten-label gate. Until that gate runs on real photos,
 * the label reader uses the full model, the same model that reads quotes.
 */
export const LABEL_MODEL: ModelId = MODELS.full;
export const QUOTE_MODEL: ModelId = MODELS.full;
/** Anything the label model marks unsure is read again by this model. */
export const UNSURE_MODEL: ModelId = MODELS.full;
/** Reads each value's crop on its own, to confirm the value is really printed there. */
export const CROP_MODEL: ModelId = MODELS.mini;
