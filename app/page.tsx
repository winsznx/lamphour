import { ScreenPlaceholder } from "@/components/screen-placeholder";
import { copy } from "@/content/copy";

export default function Home() {
  return <ScreenPlaceholder label={copy.landing.hero.label} title={copy.landing.hero.claim} />;
}
