import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex items-center justify-center w-10 h-10 md:w-9 md:h-9 rounded-full border transition-all duration-200 ${
        isDark
          ? 'bg-white/5 border-white/15 text-amber-300 hover:bg-white/10 hover:border-white/25'
          : 'bg-white border-[#E9E4EF] text-[#19151F] hover:bg-[#F5F3F8] hover:border-[#873EFF]/40 shadow-sm'
      } ${className}`}
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}
