import type { AppSection } from '../types/heritage';

interface FooterProps {
  onNavigate: (section: AppSection) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#0F2E22] text-[#DDD4C2] border-t border-[#184231]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-10 pb-24 lg:pb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="font-heritage text-2xl font-bold text-[#FCFBF8]">
            جُذور <span className="text-[#D8B467] text-lg font-sans font-normal">| JUTHOOR AI</span>
          </p>
          <p className="text-xs sm:text-sm text-[#DDD4C2] mt-1">
            «صنعة أهلنا.. نعلّمها للجيل الجاي» · مبادرة تعليمية لحفظ حرف واحة الأحساء، المملكة العربية السعودية.
          </p>
        </div>

        <nav aria-label="روابط التذييل" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="hover:text-[#D8B467] transition-colors cursor-pointer"
          >
            الرئيسية
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="hover:text-[#D8B467] transition-colors cursor-pointer"
          >
            مكتبة الحرف
          </button>
          <button
            type="button"
            onClick={() => onNavigate('workshops-3d')}
            className="hover:text-[#D8B467] transition-colors cursor-pointer"
          >
            الورش 3D
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ai-tutor')}
            className="hover:text-[#D8B467] transition-colors cursor-pointer"
          >
            معلّم جذور
          </button>
          <button
            type="button"
            onClick={() => onNavigate('live-workshop')}
            className="hover:text-[#D8B467] transition-colors cursor-pointer"
          >
            الورشة المباشرة
          </button>
          <button
            type="button"
            onClick={() => onNavigate('business-opportunities')}
            className="hover:text-[#D8B467] transition-colors cursor-pointer"
          >
            فرص تجارية
          </button>
        </nav>
      </div>
    </footer>
  );
}
