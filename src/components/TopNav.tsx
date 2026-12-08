import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppSection } from '../types/heritage';

interface TopNavProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onStartLearning: () => void;
}

const NAV_ITEMS: { id: AppSection; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'library', label: 'مكتبة الحرف' },
  { id: 'workshops-3d', label: 'الورش 3D' },
  { id: 'ai-tutor', label: 'معلّم جذور' },
  { id: 'live-workshop', label: 'الورشة المباشرة' },
  { id: 'business-opportunities', label: 'فرص تجارية' },
];

export function TopNav({ activeSection, onNavigate, onStartLearning }: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (section: AppSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  const isNavItemActive = (id: AppSection) => {
    if (id === 'library' && activeSection === 'craft-detail') return true;
    return activeSection === id;
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FCFBF8]/95 border-b border-[#DDD4C2]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark only */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-heritage text-2xl font-bold text-[#0F2E22] tracking-normal whitespace-nowrap shrink-0 cursor-pointer hover:text-[#966D28] transition-colors py-1"
          aria-label="جُذور — العودة إلى الرئيسية"
        >
          جُذور
        </button>

        {/* Zone 2: 6 concise single-line text nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-[#35443C]"
        >
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#0F2E22] font-semibold after:absolute after:bottom-0 after:right-0 after:left-0 after:h-[2px] after:bg-[#B88A3B]'
                    : 'hover:text-[#0F2E22]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA + mobile menu trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onStartLearning();
            }}
            className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-5 py-2 text-sm font-semibold text-[#FCFBF8] bg-[#0F2E22] hover:bg-[#184231] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ابدأ التعلم
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح قائمة التنقل'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#0F2E22] border border-[#DDD4C2] rounded-md hover:bg-[#EFE9DD] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="قائمة الجوال"
          className="md:hidden border-t border-[#DDD4C2] bg-[#FCFBF8] px-5 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full text-right px-4 py-3 rounded-md text-sm font-medium transition-colors cursor-pointer block ${
                  active
                    ? 'bg-[#0F2E22] text-[#FCFBF8]'
                    : 'text-[#17221D] hover:bg-[#EFE9DD]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#EFE9DD]">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onStartLearning();
              }}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#FCFBF8] bg-[#B88A3B] hover:bg-[#966D28] rounded-md transition-colors cursor-pointer"
            >
              ابدأ التعلم الآن
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
