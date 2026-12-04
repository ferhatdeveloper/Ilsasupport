import { useState, useEffect } from 'react';
import { Download, X, Trash2 } from 'lucide-react';
import { apiFunctionsBase } from '../utils/supabase/info';
import { applyAccessTokenRotation, authenticatedFetch, buildOptionalAuthHeaders, getBearerForApi } from '../utils/secureApi';
import { startDownloadFromPreparePayload } from '../utils/startPreparedDownload';
import '../styles/modern-pages.css';

interface DownloadHistoryProps {
  accessToken: string;
  onClose: () => void;
}

interface DownloadRecord {
  id: string;
  fileId: string;
  fileName: string;
  categoryName: string;
  subcategoryName: string;
  fileType?: string;
  size?: number | string | null;
  downloadedAt: string;
}

function formatDismissApiError(data: Record<string, unknown>): string {
  const parts = [data.error, data.detail, data.hint, data.code].map((x) => (x != null ? String(x) : '')).filter(Boolean);
  return parts.join(' — ') || 'Kayıt listeden kaldırılamadı';
}

export function DownloadHistory({ accessToken, onClose }: DownloadHistoryProps) {
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [redownloadingRecordId, setRedownloadingRecordId] = useState<string | null>(null);

  useEffect(() => {
    loadDownloads();
  }, []);

  const loadDownloads = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${apiFunctionsBase}/download-history`, {
        headers: buildOptionalAuthHeaders(getBearerForApi(accessToken)),
      });

      applyAccessTokenRotation(response);

      if (response.ok) {
        const data = await response.json();
        setDownloads(data.downloads || []);
      }
    } catch (error) {
      console.error('İndirme geçmişi yükleme hatası:', error);
    } finally {
      setLoading(false);
    }
  };

  const dismissDownloadRecord = async (recordId: string) => {
    setDismissingId(recordId);
    setBanner(null);
    try {
      const res = await fetch(`${apiFunctionsBase}/download-history/dismiss`, {
        method: 'POST',
        headers: {
          ...buildOptionalAuthHeaders(getBearerForApi(accessToken)),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ recordId }),
      });
      applyAccessTokenRotation(res);
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setBanner({ type: 'error', text: formatDismissApiError(data) });
        return;
      }
      setDownloads((prev) => prev.filter((d) => d.id !== recordId));
    } catch {
      setBanner({ type: 'error', text: 'Bir hata oluştu' });
    } finally {
      setDismissingId(null);
    }
  };

  const redownloadFile = async (recordId: string, fileId: string) => {
    if (!fileId) return;
    setRedownloadingRecordId(recordId);
    setBanner(null);
    try {
      const response = await authenticatedFetch(
        `${apiFunctionsBase}/request-download?fileId=${encodeURIComponent(fileId)}`,
        { method: 'POST' },
        accessToken,
      );
      const data = await response.json();
      if (!response.ok) {
        setBanner({ type: 'error', text: data.error || 'İndirme başlatılamadı' });
        return;
      }
      startDownloadFromPreparePayload(data);
    } catch {
      setBanner({ type: 'error', text: 'İndirme sırasında bir hata oluştu' });
    } finally {
      setRedownloadingRecordId(null);
    }
  };

  const formatFileSize = (bytes: number | string | undefined | null) => {
    if (bytes === null || bytes === undefined || bytes === '') return '—';
    const n = typeof bytes === 'string' ? parseFloat(String(bytes).replace(',', '.')) : Number(bytes);
    if (!Number.isFinite(n) || n < 0) return '—';
    if (n === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(n) / Math.log(k)));
    return `${Math.round((n / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('tr-TR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getFileTypeIcon = (fileType?: string) => {
    switch (fileType) {
      case 'firmware':
        return '📱';
      case 'tool':
        return '🔧';
      case 'driver':
        return '💿';
      default:
        return '📄';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="ilsa-surface rounded-2xl shadow-2xl max-w-lg w-full max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <h2 className="text-base ilsa-title flex items-center gap-2">
            <Download className="w-4 h-4 text-red-500" />
            İndirilenler
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-600 dark:text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="px-3 py-2 overflow-y-auto max-h-[calc(80vh-52px)]">
          {banner && (
            <div
              className={`mb-4 p-3 rounded-lg text-sm ${
                banner.type === 'error'
                  ? 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-900'
                  : 'bg-green-50 dark:bg-green-950/40 text-green-800 dark:text-green-200 border border-green-200 dark:border-green-900'
              }`}
            >
              {banner.text}
            </div>
          )}
          {loading ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600 dark:text-gray-400">Yükleniyor...</p>
            </div>
          ) : downloads.length === 0 ? (
            <div className="text-center py-12">
              <Download className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl text-gray-900 dark:text-white mb-2">
                Henüz İndirme Yok
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                İndirdiğiniz dosyalar burada görünecektir
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-200 dark:divide-gray-700">
              {downloads.map((download) => (
                <li key={download.id} className="flex items-center gap-2 py-1.5">
                  <span className="w-5 shrink-0 text-center text-sm" aria-hidden>
                    {getFileTypeIcon(download.fileType)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-gray-900 dark:text-white">{download.fileName}</div>
                    <div className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                      {[download.categoryName, download.subcategoryName, formatDateTime(download.downloadedAt), formatFileSize(download.size)]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!download.fileId || redownloadingRecordId === download.id}
                    onClick={() => redownloadFile(download.id, download.fileId)}
                    className="download-action-btn flex-shrink-0 flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 shadow-sm transition-all disabled:opacity-50"
                    title="İndir"
                    aria-label="İndir"
                  >
                    <Download className="h-4 w-4" />
                    <span className="hidden font-semibold sm:inline">İndir</span>
                  </button>
                  <button
                    type="button"
                    title="Listeden kaldır"
                    disabled={dismissingId === download.id}
                    onClick={() => dismissDownloadRecord(download.id)}
                    className="shrink-0 rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
