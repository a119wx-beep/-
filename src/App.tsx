/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AiTutorView } from './components/AiTutorView';
import { CraftDetailView } from './components/CraftDetailView';
import { CraftLibraryView } from './components/CraftLibraryView';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { LiveCraftWorkshopView } from './components/LiveCraftWorkshopView';
import { PersistentTeacherCompanion } from './components/PersistentTeacherCompanion';
import { TopNav } from './components/TopNav';
import { WorkshopsHubView } from './components/WorkshopsHubView';
import { BusinessOpportunitiesView } from './components/business/BusinessOpportunitiesView';
import { CRAFTS_CATALOG, getCraftById } from './data/crafts';
import { JuthoorLiveSessionProvider } from './live/useJuthoorLiveSession';
import { activeAuthProvider } from './services/authContract';
import {
  defaultProgressRepository,
  markWorkshop3DCompleted,
  recordCraftChapterVisit,
  recordLiveWorkshopSessionSave,
  toggleCraftStepCompletion,
} from './services/storageService';
import type {
  AppSection,
  CraftCategory,
  LearningProgressState,
  Workshop3DId,
} from './types/heritage';

const VALID_WORKSHOPS: Workshop3DId[] = [
  'palm-weaving',
  'bisht-embroidery',
  'pottery-wheel',
  'woodworking',
];

function parseInitialLocation(): {
  section: AppSection;
  craftId: string;
  workshopId: Workshop3DId | null;
} {
  if (typeof window === 'undefined') {
    return { section: 'home', craftId: CRAFTS_CATALOG[0].id, workshopId: null };
  }
  const params = new URLSearchParams(window.location.search);
  const craftParam = params.get('craft');
  if (craftParam && getCraftById(craftParam)) {
    return { section: 'craft-detail', craftId: craftParam, workshopId: null };
  }
  const workshopParam = params.get('workshop') as Workshop3DId | null;
  const validWorkshop =
    workshopParam && VALID_WORKSHOPS.includes(workshopParam) ? workshopParam : null;

  const rawSection = params.get('section');
  // Support legacy v1 section query parameters transparently
  const normalizedSection =
    rawSection === 'workshop-3d'
      ? 'workshops-3d'
      : rawSection === 'camera-workshop'
        ? 'live-workshop'
        : rawSection;

  const validSections: AppSection[] = [
    'home',
    'library',
    'craft-detail',
    'workshops-3d',
    'ai-tutor',
    'live-workshop',
    'business-opportunities',
  ];
  if (normalizedSection && validSections.includes(normalizedSection as AppSection)) {
    return {
      section: normalizedSection as AppSection,
      craftId: CRAFTS_CATALOG[0].id,
      workshopId: normalizedSection === 'workshops-3d' ? validWorkshop : null,
    };
  }
  if (validWorkshop) {
    return { section: 'workshops-3d', craftId: CRAFTS_CATALOG[0].id, workshopId: validWorkshop };
  }
  return { section: 'home', craftId: CRAFTS_CATALOG[0].id, workshopId: null };
}

export default function App() {
  const initialLoc = parseInitialLocation();
  const [activeSection, setActiveSection] = useState<AppSection>(initialLoc.section);
  const [activeCraftId, setActiveCraftId] = useState<string>(initialLoc.craftId);
  const [libraryCategory, setLibraryCategory] = useState<CraftCategory | 'all'>('all');
  const [selectedWorkshop3D, setSelectedWorkshop3D] = useState<Workshop3DId | null>(
    initialLoc.workshopId,
  );
  const [tutorCraftContext, setTutorCraftContext] = useState<string>('saf-al-khous');
  const [liveWorkshopCraftId, setLiveWorkshopCraftId] = useState<string>('saf-al-khous');
  const [progress, setProgress] = useState<LearningProgressState>(() =>
    defaultProgressRepository.load(),
  );

  const session = activeAuthProvider.getCurrentSession();

  useEffect(() => {
    defaultProgressRepository.save(progress);
  }, [progress]);

  // Sync URL query parameters softly so reloads preserve active view/craft/workshop
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (activeSection === 'home') {
      url.searchParams.delete('section');
      url.searchParams.delete('craft');
      url.searchParams.delete('workshop');
    } else if (activeSection === 'craft-detail') {
      url.searchParams.set('craft', activeCraftId);
      url.searchParams.delete('section');
      url.searchParams.delete('workshop');
    } else if (activeSection === 'workshops-3d') {
      url.searchParams.set('section', 'workshops-3d');
      url.searchParams.delete('craft');
      if (selectedWorkshop3D) {
        url.searchParams.set('workshop', selectedWorkshop3D);
      } else {
        url.searchParams.delete('workshop');
      }
    } else {
      url.searchParams.set('section', activeSection);
      url.searchParams.delete('craft');
      url.searchParams.delete('workshop');
    }
    window.history.replaceState({}, '', url.toString());
  }, [activeSection, activeCraftId, selectedWorkshop3D]);

  const navigateTo = useCallback((section: AppSection) => {
    if (section === 'workshops-3d') {
      setSelectedWorkshop3D(null);
    }
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCraftDetail = useCallback((craftId: string) => {
    const found = getCraftById(craftId);
    if (!found) return;
    setActiveCraftId(found.id);
    setActiveSection('craft-detail');
    setProgress((prev) => ({ ...prev, lastVisitedCraftId: found.id }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const open3DWorkshop = useCallback((workshopId: Workshop3DId) => {
    setSelectedWorkshop3D(workshopId);
    setActiveSection('workshops-3d');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openLiveWorkshopForCraft = useCallback((craftId: string) => {
    setLiveWorkshopCraftId(craftId);
    setActiveSection('live-workshop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const browseCategoryInLibrary = useCallback((category: CraftCategory) => {
    setLibraryCategory(category);
    setActiveSection('library');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartLearning = useCallback(() => {
    const resumeId =
      progress.lastVisitedCraftId && getCraftById(progress.lastVisitedCraftId)
        ? progress.lastVisitedCraftId
        : 'saf-al-khous';
    openCraftDetail(resumeId);
  }, [progress.lastVisitedCraftId, openCraftDetail]);

  const handleToggleStep = useCallback((craftId: string, stepId: string) => {
    setProgress((prev) => toggleCraftStepCompletion(prev, craftId, stepId));
  }, []);

  const handleChapterVisit = useCallback((craftId: string, chapterId: string) => {
    setProgress((prev) => recordCraftChapterVisit(prev, craftId, chapterId));
  }, []);

  const handleResetCraftProgress = useCallback((craftId: string) => {
    setProgress((prev) => {
      const nextCrafts = { ...prev.crafts };
      delete nextCrafts[craftId];
      return {
        ...prev,
        crafts: nextCrafts,
      };
    });
  }, []);

  const handleComplete3DWorkshop = useCallback((workshopId: Workshop3DId, attempts?: number) => {
    setProgress((prev) => markWorkshop3DCompleted(prev, workshopId, attempts));
  }, []);

  const handleSaveLiveSession = useCallback((craftId: string) => {
    setProgress((prev) => recordLiveWorkshopSessionSave(prev, craftId));
  }, []);

  const handleAskTutorAboutCraft = useCallback((craftId: string) => {
    setTutorCraftContext(craftId);
    setActiveSection('ai-tutor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const activeCraft = getCraftById(activeCraftId) ?? CRAFTS_CATALOG[0];
  const showPersistentDesktopRail =
    activeSection === 'home' ||
    activeSection === 'library' ||
    activeSection === 'business-opportunities' ||
    (activeSection === 'workshops-3d' && selectedWorkshop3D === null);

  return (
    <JuthoorLiveSessionProvider>
      <div className="min-h-screen flex flex-col bg-[#F9F6F0] text-[#17221D]">
        <TopNav
          activeSection={activeSection}
          onNavigate={navigateTo}
          onStartLearning={handleStartLearning}
        />

        <div className="flex-1 flex flex-col lg:flex-row items-stretch">
          <div
            className={
              showPersistentDesktopRail
                ? 'lg:shrink-0 lg:py-5 lg:px-4 xl:px-5 lg:bg-[#F4EFE4] lg:border-l lg:border-[#DDD4C2]'
                : ''
            }
          >
            <PersistentTeacherCompanion
              activeSection={activeSection}
              activeCraftId={activeCraftId}
              is3DWorkshopActive={activeSection === 'workshops-3d' && selectedWorkshop3D !== null}
              onOpenTutorView={() => navigateTo('ai-tutor')}
            />
          </div>

          <main className="flex-1 min-w-0">
            {activeSection === 'home' && (
              <HomeView
                progress={progress}
                session={session}
                onNavigate={navigateTo}
                onOpenCraft={openCraftDetail}
                onBrowseCategory={browseCategoryInLibrary}
                onOpen3DWorkshop={open3DWorkshop}
              />
            )}

            {activeSection === 'library' && (
              <CraftLibraryView
                progress={progress}
                initialCategory={libraryCategory}
                onOpenCraft={openCraftDetail}
                onOpen3DWorkshop={open3DWorkshop}
                onOpenLiveWorkshop={openLiveWorkshopForCraft}
              />
            )}

            {activeSection === 'craft-detail' && (
              <CraftDetailView
                craft={activeCraft}
                progress={progress}
                onBackToLibrary={() => navigateTo('library')}
                onOpenCraft={openCraftDetail}
                onToggleStep={handleToggleStep}
                onChapterVisit={handleChapterVisit}
                onResetCraftProgress={handleResetCraftProgress}
                onOpen3DWorkshop={open3DWorkshop}
                onAskTutorAboutCraft={handleAskTutorAboutCraft}
                onOpenLiveWorkshop={openLiveWorkshopForCraft}
              />
            )}

            {activeSection === 'workshops-3d' && (
              <WorkshopsHubView
                selectedWorkshop={selectedWorkshop3D}
                progress={progress}
                onSelectWorkshop={setSelectedWorkshop3D}
                onCompleteWorkshop={handleComplete3DWorkshop}
                onOpenCraftDetail={openCraftDetail}
              />
            )}

            {activeSection === 'ai-tutor' && (
              <AiTutorView
                initialCraftContext={tutorCraftContext}
                onOpenLiveWorkshop={openLiveWorkshopForCraft}
                onOpen3DWorkshop={open3DWorkshop}
              />
            )}

            {activeSection === 'live-workshop' && (
              <LiveCraftWorkshopView
                initialCraftId={liveWorkshopCraftId}
                progress={progress}
                onSaveSessionProgress={handleSaveLiveSession}
                onOpen3DWorkshop={open3DWorkshop}
              />
            )}

            {activeSection === 'business-opportunities' && (
              <BusinessOpportunitiesView
                progress={progress}
                onOpenCraft={openCraftDetail}
                onAskTutorBusinessHelp={() => handleAskTutorAboutCraft('business-opportunities')}
              />
            )}
          </main>
        </div>

        <Footer onNavigate={navigateTo} />
      </div>
    </JuthoorLiveSessionProvider>
  );
}
