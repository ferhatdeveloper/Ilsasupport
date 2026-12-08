import { useEffect, useState } from 'react';
import { Star, ArrowLeft, Download, Lock, Trash2 } from 'lucide-react';
import { apiFunctionsBase } from '../utils/supabase/info';
import { authenticatedFetch, getBearerForApi } from '../utils/secureApi';
import { canDownloadFiles, openPremiumUpsell } from '../utils/membership';
import { useFavorites } from '../hooks/useFavorites';
import { FavoriteStarButton } from './FavoriteStarButton';
import { Header } from './Header';
import { Footer } from './Footer';
import { openGoogleDriveImageInNewTab } from '../utils/startPreparedDownload';
import { shouldOpenAsGoogleDriveImage } from '../utils/bilgiImageFlag';
import { usePreparedDownloadModal } from '../hooks/usePreparedDownloadModal';
import '../styles/modern-pages.css';

type FavoriteRow = {
  fileId: string;
  fileName: string | null;
  meta?: { brandName?: string; categoryName?: string };
  driveFileId?: string | null;
  googleDriveLink?: string;
  driveWebViewUrl?: string;
  notification?: string | null;
  createdAt: string;
};

interface FavoritesPageProps {
  user: any;
  accessToken: string;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  onSearchSubmit?: (term?: string) => void;
  onBack: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
  onShowPremium: () => void;
  onShowProfile?: () => void;
  onShowDownloadHistory?: () => void;
  onShowLatestFiles?: () => void;
  onShowInfoPages?: () => void;
  onShowPackagePricing?: () => void;
  onShowFavorites?: () => void;
  onShowFileRequest?: () => void;
  onGoHome?: () => void;
  onShowAdmin?: () => void;
}

const TXT_EMPTY =
  'Henüz favori dosyanız yok. Dosyaların yanındaki yıldıza tıklayın.';
const TXT_REMOVE = 'Kaldır';
const TXT_DOWNLOAD = 'İndir';
const TXT_DOWNLOAD_LOCKED = 'İNDİRME';

export function FavoritesPage({
  user,
  accessToken,
  searchTerm,
  onSearchChange,
  onSearchSubmit,
  onBack,
  onSignIn,
  onSignUp,
  onSignOut,
  onShowPremium,
  onShowProfile,
  onShowDownloadHistory,
  onShowLatestFiles,
  onShowInfoPages,
  onShowPackagePricing,
  onShowFavorites,
  onShowFileRequest,
  onGoHome,
  onShowAdmin,
}: FavoritesPageProps) {
  const [items, setItems] = useState<FavoriteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const premium = canDownloadFiles(user, accessToken);
  const { toggleFavorite, load: reloadFavoriteIds } = useFavorites(accessToken);
  const { downloadModalFile, openDownloadModal, closeDownloadModal, downloadModal } = usePreparedDownloadModal({
    accessToken,
    onLoginRequired: onSignIn,
    onPremiumRequired: () => openPremiumUpsell(onShowPremium),
  });

  const loadFavorites = async () => {
    if (!getBearerForApi(accessToken)) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authenticatedFetch(`${apiFunctionsBase}/favorites`, {}, accessToken);
      if (res.ok) {
        const data = await res.json();
        setItems(data.favorites || []);
      } else {
        setItems([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFavorites();
  }, [accessToken]);

  const removeFavorite = async (item: FavoriteRow) => {
    if (removingId) return;
    setRemovingId(item.fileId);
    try {
      const r = await toggleFavorite(item.fileId, item.fileName || undefined, item.meta);
      if (r.needAuth) {
        onSignIn();
        return;
      }
      if (r.ok && !r.favorited) {
        setItems((prev) => prev.filter((x) => x.fileId !== item.fileId));
        if (downloadModalFile?.id === item.fileId) {
          closeDownloadModal();
        }
        void reloadFavoriteIds();
      } else if (!r.ok) {
        alert(r.error || 'Favorilerden çıkarılamadı.');
      }
    } finally {
      setRemovingId(null);
    }
  };

  const hasDriveSource = (item: FavoriteRow) =>
    !!(item.driveFileId || item.driveWebViewUrl || item.googleDriveLink);

  const handleOpenDownload = async (item: FavoriteRow) => {
    if (!premium) {
      openPremiumUpsell(onShowPremium);
      return;
    }
    if (!hasDriveSource(item)) {
      alert('Bu dosya için indirme bağlantısı bulunamadı.');
      return;
    }

    const fileName = item.fileName || `Dosya #${item.fileId}`;
    if (shouldOpenAsGoogleDriveImage(fileName, item.notification)) {
      const opened = await openGoogleDriveImageInNewTab({
        fileName,
        notification: item.notification,
        driveFileId: item.driveFileId ?? null,
        driveUrl: item.driveWebViewUrl || item.googleDriveLink || '',
      });
      if (opened.ok) {
        void authenticatedFetch(
          `${apiFunctionsBase}/request-download?fileId=${item.fileId}`,
          { method: 'POST' },
          accessToken,
        ).catch(() => undefined);
        return;
      }
    }

    openDownloadModal({
      id: String(item.fileId),
      name: fileName,
      notification: item.notification,
      driveFileId: item.driveFileId ?? null,
      driveUrl: item.driveWebViewUrl || item.googleDriveLink || '',
    });
  };

  return (
    <div className="ilsa-modern-page">
      <div className="ilsa-modern-shell">
      <Header
        user={user}
        onSignIn={onSignIn}
        onSignUp={onSignUp}
        onSignOut={onSignOut}
        onShowPremium={onShowPremium}
        onShowProfile={onShowProfile}
        onShowDownloadHistory={onShowDownloadHistory}
        onShowLatestFiles={onShowLatestFiles}
        onShowInfoPages={onShowInfoPages}
        onShowPackagePricing={onShowPackagePricing}
        onShowFavorites={onShowFavorites}
        onShowFileRequest={onShowFileRequest}
        onShowAdmin={onShowAdmin}
        onGoHome={onGoHome}
        searchTerm={searchTerm}
        onSearchChange={onSearchChange}
        onSearchSubmit={onSearchSubmit}
      />

      <main className="ilsa-subpage-body">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Geri
        </button>

        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-8">
          <Star className="w-7 h-7 fill-yellow-400 stroke-yellow-500 text-yellow-400" />
          Favorilerim
        </h1>

        {loading ? (
          <p className="text-gray-500">Yükleniyor…</p>
        ) : items.length === 0 ? (
          <div className="ilsa-surface p-8 text-center text-gray-500">
            {TXT_EMPTY}
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.fileId}
                className="ilsa-surface p-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-yellow-400 bg-gradient-to-r from-yellow-50/80 to-transparent dark:from-yellow-900/25 dark:to-transparent"
              >
                <button
                  type="button"
                  onClick={() => handleOpenDownload(item)}
                  className="flex items-start gap-3 min-w-0 flex-1 text-left rounded-lg hover:opacity-90 transition-opacity"
                  title={premium ? 'Dosyayı aç / indir' : 'Premium gerekir'}
                >
                  <Star className="w-6 h-6 shrink-0 fill-yellow-400 stroke-yellow-500 text-yellow-400 mt-0.5" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-gray-900 dark:text-white truncate">
                        {item.fileName || `Dosya #${item.fileId}`}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-yellow-400/25 px-2 py-0.5 text-xs font-semibold text-yellow-800 dark:text-yellow-200 ring-1 ring-yellow-400/50">
                        Favori
                      </span>
                    </div>
                    {item.meta?.brandName && (
                      <p className="text-sm text-gray-500 mt-1">
                        {String(item.meta.brandName)}
                        {item.meta.categoryName ? ` · ${item.meta.categoryName}` : ''}
                      </p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(item.createdAt).toLocaleString('tr-TR')}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <FavoriteStarButton
                    active
                    size="sm"
                    disabled={removingId === item.fileId}
                    onToggle={() => void removeFavorite(item)}
                  />
                  <button
                    type="button"
                    title="Favorilerden çıkar"
                    disabled={removingId === item.fileId}
                    onClick={() => void removeFavorite(item)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {TXT_REMOVE}
                  </button>
                  <button
                    type="button"
                    title={premium ? 'Dosyayı indir' : 'Premium üyelik gerekir'}
                    disabled={!hasDriveSource(item)}
                    onClick={() => handleOpenDownload(item)}
                    className={`min-w-[110px] px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                      premium && hasDriveSource(item)
                        ? 'download-action-btn'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 disabled:opacity-60'
                    }`}
                  >
                    {premium ? (
                      <>
                        <Download className="w-4 h-4" />
                        {TXT_DOWNLOAD}
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        {TXT_DOWNLOAD_LOCKED}
                      </>
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      </div>
      <Footer />

      {downloadModal}
    </div>
  );
}
