import { Settings, Globe, Moon, Sun, Monitor } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';

export default function SettingsPage() {
  const { t, locale, toggleLocale } = useLanguage();
  const { theme, setTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[800px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="flex items-end justify-between mb-10 pb-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container border-primary text-primary flex items-center justify-center border border-primary">
              <Settings size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">{t('nav.settings') || 'Settings'}</h2>
              <p className="text-sm font-semibold text-outline tracking-wider mt-1">
                {t('common.preferences') || 'Manage your app preferences'}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Language Setting */}
          <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-10 h-10 rounded-lg bg-secondary-container text-on-secondary-container text-secondary flex items-center justify-center">
                <Globe size={20} />
              </div>
              <div>
                <h3 className="font-sora text-lg font-bold text-on-surface">{t('common.language') || 'Language'}</h3>
                <p className="text-sm text-on-surface-variant">
                  {t('settings.languageDesc') || 'Choose your preferred language'}
                </p>
              </div>
            </div>
            <div className="pl-14">
              <select
                value={locale}
                onChange={(e) => {
                  if (e.target.value !== locale) toggleLocale();
                }}
                className="w-full sm:w-1/2 p-3 bg-surface-container border border-outline-variant rounded-xl text-on-surface focus:outline-none focus:border-primary transition-colors"
              >
                <option value="en">English (EN)</option>
                <option value="vi">Tiếng Việt (VI)</option>
              </select>
            </div>
          </div>

          {/* Theme Setting */}
          <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-10 h-10 rounded-lg bg-tertiary-container text-on-tertiary-container text-tertiary flex items-center justify-center">
                <Sun size={20} />
              </div>
              <div>
                <h3 className="font-sora text-lg font-bold text-on-surface">{t('settings.theme') || 'Theme'}</h3>
                <p className="text-sm text-on-surface-variant">
                  {t('settings.themeDesc') || 'Customize your interface appearance'}
                </p>
              </div>
            </div>
            <div className="pl-14 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                onClick={() => setTheme('light')}
                className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                  theme === 'light' ? 'border-primary bg-primary-container text-on-primary-container border-primary' : 'border-outline-variant bg-surface-container hover:border-outline'
                }`}
              >
                <Sun size={24} className={theme === 'light' ? 'text-primary' : 'text-on-surface-variant'} />
                <span className={`mt-2 font-semibold ${theme === 'light' ? 'text-primary' : 'text-on-surface'}`}>
                  {t('settings.light') || 'Light'}
                </span>
              </button>

              <button
                onClick={() => setTheme('dark')}
                className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                  theme === 'dark' ? 'border-primary bg-primary-container text-on-primary-container border-primary' : 'border-outline-variant bg-surface-container hover:border-outline'
                }`}
              >
                <Moon size={24} className={theme === 'dark' ? 'text-primary' : 'text-on-surface-variant'} />
                <span className={`mt-2 font-semibold ${theme === 'dark' ? 'text-primary' : 'text-on-surface'}`}>
                  {t('settings.dark') || 'Dark'}
                </span>
              </button>

              <button
                onClick={() => setTheme('system')}
                className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                  theme === 'system' ? 'border-primary bg-primary-container text-on-primary-container border-primary' : 'border-outline-variant bg-surface-container hover:border-outline'
                }`}
              >
                <Monitor size={24} className={theme === 'system' ? 'text-primary' : 'text-on-surface-variant'} />
                <span className={`mt-2 font-semibold ${theme === 'system' ? 'text-primary' : 'text-on-surface'}`}>
                  {t('settings.system') || 'System Default'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
