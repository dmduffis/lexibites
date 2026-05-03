import { LandingChatPreview } from "@/components/landing/LandingChatPreview";
import { LandingDarkBand } from "@/components/landing/LandingDarkBand";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingHow } from "@/components/landing/LandingHow";
import { LandingNav } from "@/components/landing/LandingNav";

export default function Home() {
  return (
    <div className="lb-page-gradient flex min-h-full flex-1 flex-col">
      <LandingNav />
      <LandingHero />
      <LandingChatPreview />
      <LandingHow />
      <LandingDarkBand />
      <LandingFooter />
    </div>
  );
}
