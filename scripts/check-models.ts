import { ALL_MODELS, ping } from "../lib/reader";

for (const model of ALL_MODELS) {
  const started = Date.now();
  const result = await ping(model);
  const ms = Date.now() - started;
  console.log(result.ok ? `${model}: ok in ${ms} ms, replied "${result.text.trim()}"` : `${model}: failed, ${result.error}`);
}
