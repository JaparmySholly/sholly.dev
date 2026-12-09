import Hero from '../components/Hero';
import AboutSection from '../components/AboutSection';
import EngineeringHighlights from '../components/EngineeringHighlights';
import ProjectsSection from '../components/ProjectsSection';
import ServicesSection from '../components/ServicesSection';
import TestimonialsSection from '../components/TestimonialsSection';
import BlogSection from '../components/BlogSection';
import ContactSection from '../components/ContactSection';

export default function HomePage() {
  return (
    <main>
      <Hero />
      <AboutSection />
      <EngineeringHighlights />
      <ProjectsSection />
      <ServicesSection />
      <TestimonialsSection />
      <BlogSection />
      <ContactSection />
    </main>
  );
}
