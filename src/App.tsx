import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ByTheNumbersSection } from './components/ByTheNumbersSection';
import { SelectedWorkSection } from './components/SelectedWorkSection';
import { FeaturedProjectSection } from './components/FeaturedProjectSection';
import { SkillsSection } from './components/SkillsSection';
import { CoursesSection } from './components/CoursesSection';
import { GitHubSection } from './components/GitHubSection';
import { AchievementsSection } from './components/AchievementsSection';
import { ExperienceSection } from './components/ExperienceSection';
import { TestimonialSection } from './components/TestimonialSection';
import { YouTubeSection } from './components/YouTubeSection';
import { LinkedInSection } from './components/LinkedInSection';
import { InsightsSection } from './components/InsightsSection';
import { ContactSection } from './components/ContactSection';
import { FooterSection } from './components/FooterSection';
import { HireMeModal } from './components/HireMeModal';
import { ProjectModal } from './components/ProjectModal';
import { AiAssistantModal } from './components/AiAssistantModal';
import { CustomCursor } from './components/CustomCursor';
import { SEO } from './components/SEO';
import { ScrollReveal } from './components/ScrollReveal';
import { CinematicIntro, IntroMode } from './components/CinematicIntro';
import { RecapIntro } from './components/RecapIntro';
import { Play, Sparkles } from 'lucide-react';
import { ProjectItem } from './types';
import { soundEffects } from './utils/audio';

export default function App() {
  const [activeSection, setActiveSection] = useState('hero');
  const [hireModalOpen, setHireModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [isVictorModal, setIsVictorModal] = useState(false);
  const [initialVictorMockupIdx, setInitialVictorMockupIdx] = useState(0);
  const [scanlinesEnabled, setScanlinesEnabled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [isLightMode, setIsLightMode] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [introMode, setIntroMode] = useState<IntroMode>('intro');
  const [recapOpen, setRecapOpen] = useState(() => {
    try {
      return sessionStorage.getItem('recap_played') !== 'true';
    } catch {
      return true;
    }
  });

  // Active section scroll observer
  useEffect(() => {
    const sectionIds = ['hero', 'numbers', 'work', 'featured', 'skills', 'courses', 'github', 'achievements', 'experience', 'testimonial', 'youtube', 'linkedin', 'insights', 'contact'];
    
    const handleScroll = () => {
      const scrollPos = window.scrollY + 200;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleToggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    if (nextState) {
      soundEffects.startBGM();
      soundEffects.playBeep();
    } else {
      soundEffects.stopBGM();
    }
  };

  const handleOpenVictorPrototype = (mockupIdx = 0) => {
    setSelectedProject(null);
    setInitialVictorMockupIdx(mockupIdx);
    setIsVictorModal(true);
  };

  return (
    <div className={`min-h-screen bg-[#0F1419] text-[#F5F3EE] relative selection:bg-[#C9A961] selection:text-[#0F1419] ${scanlinesEnabled ? 'scanlines-overlay' : ''} ${isLightMode ? 'light-mode' : ''}`}>
      {/* 14-Second 2026 Portfolio Recap Intro (auto-plays once per session) */}
      <RecapIntro
        isOpen={recapOpen}
        onComplete={() => setRecapOpen(false)}
      />

      {/* 5-Second Cinematic Iron Man Mark → Black Panther Vibranium Intro */}
      <CinematicIntro
        isOpen={introOpen}
        initialMode={introMode}
        onComplete={() => setIntroOpen(false)}
      />

      {/* Dynamic SEO & Open Graph Meta Tags */}
      <SEO />

      {/* Custom Cursor Follower */}
      <CustomCursor />

      {/* Sticky Header Navigation */}
      <Navbar
        activeSection={activeSection}
        onOpenHireModal={() => setHireModalOpen(true)}
        onOpenAiModal={() => setAiModalOpen(true)}
        scanlinesEnabled={scanlinesEnabled}
        onToggleScanlines={() => setScanlinesEnabled(!scanlinesEnabled)}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        isLightMode={isLightMode}
        onToggleTheme={() => setIsLightMode(!isLightMode)}
      />

      {/* Main Sections Stack with .section-divider rhythms */}
      <main className="relative">
        <HeroSection
          onExploreWork={() => {
            const el = document.getElementById('work');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          onOpenHireModal={() => setHireModalOpen(true)}
          onOpenAiModal={() => setAiModalOpen(true)}
        />

        <div className="section-divider" />
        <ScrollReveal>
          <ByTheNumbersSection />
        </ScrollReveal>

        <div className="section-divider" />
        <SelectedWorkSection
          onSelectProject={(proj) => {
            setIsVictorModal(false);
            setSelectedProject(proj);
          }}
          onOpenHireModal={() => setHireModalOpen(true)}
        />

        <div className="section-divider" />
        <ScrollReveal>
          <FeaturedProjectSection
            onOpenPrototypeModal={handleOpenVictorPrototype}
          />
        </ScrollReveal>

        <div className="section-divider" />
        <ScrollReveal>
          <SkillsSection />
        </ScrollReveal>

        <div className="section-divider" />
        <ScrollReveal>
          <CoursesSection />
        </ScrollReveal>

        <div className="section-divider" />
        <ScrollReveal>
          <GitHubSection />
        </ScrollReveal>

        <div className="section-divider" />
        <ScrollReveal>
          <AchievementsSection />
        </ScrollReveal>

        <div className="section-divider" />
        <ScrollReveal>
          <ExperienceSection />
        </ScrollReveal>

        <div className="section-divider" />
        <TestimonialSection />

        <div className="section-divider" />
        <ScrollReveal>
          <YouTubeSection />
        </ScrollReveal>

        <div className="section-divider" />
        <LinkedInSection />

        <div className="section-divider" />
        <ScrollReveal>
          <InsightsSection />
        </ScrollReveal>

        <div className="section-divider" />
        <ScrollReveal>
          <ContactSection />
        </ScrollReveal>
      </main>

      {/* Footer */}
      <FooterSection />

      {/* Modals & Dialogs */}
      <HireMeModal
        isOpen={hireModalOpen}
        onClose={() => setHireModalOpen(false)}
      />

      <ProjectModal
        project={selectedProject}
        isVictorPrototype={isVictorModal}
        initialMockupIndex={initialVictorMockupIdx}
        onClose={() => {
          setSelectedProject(null);
          setIsVictorModal(false);
        }}
      />

      <AiAssistantModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
      />

      {/* Floating Quick Triggers at bottom-left */}
      <div className="fixed bottom-5 left-5 z-40 flex items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => {
            soundEffects.playBeep();
            setAiModalOpen(true);
          }}
          className="hidden sm:flex items-center gap-2 h-9 px-3.5 rounded-full bg-[#1A1F26]/95 border border-[#2A3038] text-[#C9A961] shadow-xl backdrop-blur-md hover:border-[#C9A961] transition-colors text-xs font-sans font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-base">smart_toy</span>
          <span>Ask AI Twin</span>
        </button>

        <button
          type="button"
          id="replay_recap_intro_btn"
          onClick={() => {
            soundEffects.playClick();
            setIntroOpen(false);
            setRecapOpen(true);
          }}
          aria-label="Play 2026 portfolio recap intro"
          className="flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#0E1117]/95 border border-[#C9A961]/55 text-[#F5F3EE] shadow-xl backdrop-blur-md hover:border-[#C9A961] hover:bg-[#C9A961]/15 transition-colors text-xs font-sans font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#C9A961]" />
          <span>2026 Recap</span>
        </button>

        <button
          type="button"
          id="replay_motion_intro_btn"
          onClick={() => {
            soundEffects.playClick();
            setRecapOpen(false);
            setIntroMode('loop');
            setIntroOpen(true);
          }}
          aria-label="Play 5s Iron Man to Black Panther intro loop"
          className="flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#0A0912]/95 border border-[#8B5CF6]/50 text-[#EDE9FE] shadow-xl backdrop-blur-md hover:border-[#8B5CF6] hover:bg-[#8B5CF6]/15 transition-colors text-xs font-sans font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5 text-[#8B5CF6] fill-[#8B5CF6]" />
          <span>5s Intro</span>
        </button>
      </div>
    </div>
  );
}
