import type { Audit } from "./audit";

/** "Chest freezer" reads "chest freezer" mid-sentence, while "TV" and "LED bulbs" keep their capitals. */
export function inSentence(name: string): string {
  return /^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

export function applianceNames(audit: Audit): (id: string) => string {
  const names = new Map(audit.appliances.map((a) => [a.id, inSentence(a.name)]));
  return (id) => names.get(id) ?? id;
}
