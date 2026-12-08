import { Menu, X, Download, Sun, Moon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { SITE_LOGO_SRC } from '../constants/siteAssets';
import { MembershipBadge } from './MembershipBadge';
import { CONTACT_MESSENGER_URL, VIRUS_TOOL_DOWNLOAD_URL } from '../constants/contactLinks';
import { isAdminUser } from '../utils/membership';
import '../styles/modern-home.css';

const MESSENGER_ICON_URL = 'https://cdn-icons-png.flaticon.com/512/3621/3621443.png';
const SEARCH_HISTORY_KEY = 'ilsa-search-history';
const SEARCH_HISTORY_LIMIT = 8;
/** Yazma durduktan bu kadar ms sonra arama geçmişine eklenir */
const SEARCH_HISTORY_DEBOUNCE_MS = 600;

interface HeaderProps {
  user: any;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
  onShowPremium?: () => void;
  onShowAdmin?: () => void;
  onShowProfile?: () => void;
  onShowDownloadHistory?: () => void;
  onShowLatestFiles?: () => void;
  onShowInfoPages?: () => void;
  onShowPackagePricing?: () => void;
  onShowFavorites?: () => void;
  onShowFileRequest?: () => void;
  /** Ana sayfa görünümü (marka seçimi, alt sayfalar sıfırlanır) */
  onGoHome?: () => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  /** Enter ve ARA: dosya aramasını hemen uygula. Geçmiş seçiminde terim verilir. */
  onSearchSubmit?: (term?: string) => void;
  /** Arama sonuçları görünümünde üst arama kutusunu odakla */
  autoFocusSearch?: boolean;
}

export function Header({ 
  user, 
  onSignIn, 
  onSignUp, 
  onSignOut, 
  onShowAdmin,
  onShowProfile,
  onShowDownloadHistory,
  onShowLatestFiles,
  onShowInfoPages,
  onShowPackagePricing,
  onShowFavorites,
  onShowFileRequest,
  onGoHome,
  searchTerm,
  onSearchChange,
  onSearchSubmit,
  autoFocusSearch,
}: HeaderProps) {
  const fileSearchInputRef = useRef<HTMLInputElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showHistoryMenu, setShowHistoryMenu] = useState(false);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SEARCH_HISTORY_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return;
      const normalized = parsed
        .map((item) => String(item || '').trim())
        .filter(Boolean)
        .slice(0, SEARCH_HISTORY_LIMIT);
      setSearchHistory(normalized);
    } catch (error) {
      console.warn('Arama geçmişi okunamadı:', error);
    }
  }, []);

  const addSearchToHistory = useCallback((rawValue: string) => {
    const term = rawValue.trim();
    if (!term) return;
    setSearchHistory((prev) => {
      const updated = [term, ...prev.filter((item) => item.toLocaleLowerCase('tr-TR') !== term.toLocaleLowerCase('tr-TR'))]
        .slice(0, SEARCH_HISTORY_LIMIT);
      try {
        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated));
      } catch (error) {
        console.warn('Arama geçmişi kaydedilemedi:', error);
      }
      return updated;
    });
  }, []);

  const removeSearchHistoryItem = useCallback((termToRemove: string) => {
    setSearchHistory((prev) => {
      const updated = prev.filter(
        (item) => item.toLocaleLowerCase('tr-TR') !== termToRemove.toLocaleLowerCase('tr-TR'),
      );
      try {
        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated));
      } catch (error) {
        console.warn('Arama geçmişi güncellenemedi:', error);
      }
      return updated;
    });
  }, []);

  useEffect(() => {
    const term = searchTerm.trim();
    if (!term) return;
    const id = window.setTimeout(() => {
      addSearchToHistory(term);
    }, SEARCH_HISTORY_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [searchTerm, addSearchToHistory]);

  useEffect(() => {
    if (!autoFocusSearch) return;
    const id = window.requestAnimationFrame(() => {
      fileSearchInputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [autoFocusSearch]);

  const handleAnasayfa = () => {
    setMobileMenuOpen(false);
    onGoHome?.();
    if (!onGoHome) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleYeniler = () => {
    onSearchChange('');
    setShowHistoryMenu(false);
    setMobileMenuOpen(false);
    if (onShowLatestFiles) {
      onShowLatestFiles();
      return;
    }
    handleAnasayfa();
  };

  const handleDuyurular = () => {
    if (onShowInfoPages) {
      onShowInfoPages();
      return;
    }
    handleAnasayfa();
  };

  const handleFiyatlar = () => {
    setMobileMenuOpen(false);
    if (onShowPackagePricing) {
      onShowPackagePricing();
      return;
    }
    handleAnasayfa();
  };

  const handleFavoriler = () => {
    setMobileMenuOpen(false);
    if (onShowFavorites) {
      onShowFavorites();
      return;
    }
    handleAnasayfa();
  };

  const handleDosyaIste = () => {
    setMobileMenuOpen(false);
    if (onShowFileRequest) {
      onShowFileRequest();
      return;
    }
    handleAnasayfa();
  };

  const filteredHistory = searchHistory.filter((term) =>
    term.toLocaleLowerCase('tr-TR').includes(searchTerm.toLocaleLowerCase('tr-TR')),
  );

  const submitFileSearch = () => {
    addSearchToHistory(searchTerm);
    setShowHistoryMenu(false);
    onSearchSubmit?.();
  };

  const openExternal = (url: string) => {
    setMobileMenuOpen(false);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const mobileItemClass = 'w-full rounded-lg border border-gray-300 bg-white py-2 text-sm text-gray-900 dark:border-white/15 dark:bg-white/5 dark:text-white';

  return (
    <>
      <header className="ilsa-modern-navbar">
        <div className="ilsa-modern-navbar-row">
          <button type="button" className="ilsa-modern-logo ilsa-modern-logo-btn" onClick={handleAnasayfa} aria-label="Anasayfa">
            <img src={SITE_LOGO_SRC} alt="ILSA Support" className="ilsa-modern-logo-mark" width={360} height={72} decoding="async" />
          </button>

          <nav className="ilsa-modern-menu ilsa-desktop-nav">
            <button type="button" onClick={handleAnasayfa}>ANASAYFA</button>
            <button type="button" onClick={handleYeniler}>EN YENİLER</button>
            <button type="button" onClick={handleFiyatlar}>FİYATLAR</button>
            <button type="button" onClick={handleFavoriler}>FAVORİLERİM</button>
            <button type="button" onClick={handleDosyaIste}>DOSYA İSTE</button>
            <button type="button" onClick={() => openExternal(VIRUS_TOOL_DOWNLOAD_URL)}>VİRÜS TOOL</button>
            <button type="button" onClick={() => openExternal(CONTACT_MESSENGER_URL)}>İLETİŞİM</button>
          </nav>

          <div className="ilsa-modern-nav-actions">
            {/* Anasayfa çerçevesindeki düğme ölçüsü; hamburger bu kutunun dışında */}
            <div className="ilsa-modern-frame ilsa-nav-actions-flat">
            {user ? (
              <>
                {onShowDownloadHistory && (
                  <button type="button" className="ilsa-modern-icon-btn" onClick={onShowDownloadHistory} title="Geçmiş İndirmeler" aria-label="Geçmiş İndirmeler">
                    <Download size={16} />
                  </button>
                )}
                {onShowProfile && (
                  <>
                    <button type="button" className="ilsa-modern-icon-btn" onClick={onShowProfile} aria-label="Profil">
                      👤
                    </button>
                    <button type="button" className="ilsa-modern-profile-btn" onClick={onShowProfile}>
                      <span className="ilsa-profile-name-row">
                        <span>{user.name || user.username || 'Kullanici'}</span>
                        <MembershipBadge user={user} />
                      </span>
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <button type="button" className="ilsa-modern-profile-btn" onClick={onSignIn}>
                  GİRİŞ
                </button>
                <button type="button" className="ilsa-modern-admin-btn" onClick={onSignUp}>
                  KAYIT
                </button>
              </>
            )}
            <button
              type="button"
              className="ilsa-modern-icon-btn ilsa-modern-theme-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Acik moda gec' : 'Koyu moda gec'}
              aria-label={theme === 'dark' ? 'Acik moda gec' : 'Koyu moda gec'}
            >
              {theme === 'dark' ? <Sun size={18} strokeWidth={2.2} /> : <Moon size={18} strokeWidth={2.2} />}
            </button>
            {user && isAdminUser(user) && onShowAdmin && (
              <button type="button" className="ilsa-modern-admin-btn" onClick={onShowAdmin}>YÖNETİM PANELİ</button>
            )}
            {user && (
              <button type="button" className="ilsa-modern-logout-btn" onClick={onSignOut}>
                ÇIKIŞ YAP
              </button>
            )}
            </div>
            <button
              type="button"
              className="ilsa-modern-icon-btn ilsa-mobile-menu-toggle"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="ilsa-mobile-menu-panel mt-3 w-full rounded-xl border border-gray-300 bg-white dark:border-white/10 dark:bg-[#0f1b2f] p-3 space-y-2">
            <button type="button" className={mobileItemClass} onClick={handleAnasayfa}>ANASAYFA</button>
            <button type="button" className={mobileItemClass} onClick={handleYeniler}>EN YENİLER</button>
            <button type="button" className={mobileItemClass} onClick={handleFiyatlar}>FİYATLAR</button>
            <button type="button" className={mobileItemClass} onClick={handleFavoriler}>FAVORİLERİM</button>
            <button type="button" className={mobileItemClass} onClick={handleDosyaIste}>DOSYA İSTE</button>
            <button type="button" className={mobileItemClass} onClick={() => openExternal(VIRUS_TOOL_DOWNLOAD_URL)}>VİRÜS TOOL</button>
            <button type="button" className={mobileItemClass} onClick={() => openExternal(CONTACT_MESSENGER_URL)}>İLETİŞİM</button>
          </div>
        )}
      </header>

      <div className="ilsa-navbar-search-row">
        <div className="ilsa-navbar-search-anchor">
          <div className="ilsa-modern-header-search-wrap">
            <label className="ilsa-modern-header-search">
              <span>🔎</span>
              <input
                ref={fileSearchInputRef}
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => setShowHistoryMenu(true)}
                onBlur={() => {
                  window.setTimeout(() => setShowHistoryMenu(false), 120);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitFileSearch();
                }}
                placeholder="DOSYA ARA"
              />
            </label>
            <button type="button" className="ilsa-modern-header-search-btn" onClick={submitFileSearch}>
              ARA
            </button>
          </div>
          {showHistoryMenu && filteredHistory.length > 0 && (
            <div className="ilsa-search-history absolute mt-2 w-full rounded-none border border-gray-300 bg-white shadow-2xl">
              {filteredHistory.map((term) => (
                <div key={term} className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-200 last:border-b-0 hover:bg-gray-50">
                  <button
                    type="button"
                    className="flex-1 text-left text-sm text-gray-800 hover:text-gray-900"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSearchChange(term);
                      setShowHistoryMenu(false);
                      onSearchSubmit?.(term);
                    }}
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    className="text-gray-500 hover:text-red-500"
                    title="Geçmişten kaldır"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      removeSearchHistoryItem(term);
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}