import PublicLayout from "../layouts/PublicLayout";

import HeroSection from "../components/landing/HeroSection";
import WorkflowSection from "../components/landing/WorkflowSection";
import FeaturesSection from "../components/landing/FeaturesSection";
import PrivacySection from "../components/landing/PrivacySection";
import Footer from "../components/landing/Footer";

export default function LandingPage() {
  return (
    <PublicLayout>
      <main>
        <HeroSection />
        <WorkflowSection />
        <FeaturesSection />
        <PrivacySection />
      </main>
      <Footer />
    </PublicLayout>
  );
}
