import { useCallback, useEffect, useState } from 'react';
import { DownloadModal } from '../components/DownloadModal';
import { apiFunctionsBase } from '../utils/supabase/info';
import { authenticatedFetch, getBearerForApi, isElectronShell } from '../utils/secureApi';
import {
  getDownloadIframeFrameProps,
  openPreparedDownloadExternally,
  openRasterImageDirectView,
  resolvePreparedModalFrameUrl,
} from '../utils/startPreparedDownload';
import { shouldOpenAsGoogleDriveImage } from '../utils/bilgiImageFlag';
import { openUrlInSystemBrowser } from '../utils/electronBrowser';
import {
  buildGoogleDriveDirectDownloadUrl,
  buildGoogleDriveViewUrl,
  extractGoogleDriveFileId,
} from '../utils/googleDrive';

/** Dosya listesi / en yeniler modalının açtığı kayıt. */
export type PreparedDownloadTarget = {
  id: string;
  name: string;
  notification?: string | null;
  driveFileId?: string | null;
  driveUrl?: string;
};

type UsePreparedDownloadModalOptions = {
  accessToken: string | null;
  onLoginRequired?: () => void;
  onPremiumRequired?: () => void;
  /** alert() yerine sayfa içi hata. Verilmezse dosya listesindeki gibi alert kullanılır. */
  onError?: (message: string) => void;
};

/**
 * En yeniler ve dosya listesindeki «İndirmeye hazır» modalı.
 * about:blank açan startDownloadFromPreparePayload bu akışta yok.
 */
export function usePreparedDownloadModal({
  accessToken,
  onLoginRequired,
  onPremiumRequired,
  onError,
}: UsePreparedDownloadModalOptions) {
  const [downloadModalFile, setDownloadModalFile] = useState<PreparedDownloadTarget | null>(null);
  const [preparingDownload, setPreparingDownload] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [downloadFrameUrl, setDownloadFrameUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!preparingDownload) return;
    setCountdown(30);
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [preparingDownload]);

  const report = useCallback(
    (message: string) => {
      if (onError) onError(message);
      else alert(message);
    },
    [onError],
  );

  const closeDownloadModal = useCallback(() => {
    setDownloadModalFile(null);
    setDownloadFrameUrl(null);
    setDownloadStatus('');
    setPreparingDownload(false);
  }, []);

  const resolveDriveDirectDownloadUrl = (file: PreparedDownloadTarget): string | null => {
    const idFromUrl = file.driveUrl ? extractGoogleDriveFileId(file.driveUrl) : null;
    const driveId = file.driveFileId || idFromUrl;
    if (!driveId) return null;
    return buildGoogleDriveDirectDownloadUrl(driveId);
  };

  const applyDriveFallbackUrl = (file: PreparedDownloadTarget) => {
    const driveDownloadUrl = resolveDriveDirectDownloadUrl(file);
    if (!driveDownloadUrl) return false;
    setDownloadFrameUrl(driveDownloadUrl);
    return true;
  };

  const prepareDownload = useCallback(
    async (modalFile: PreparedDownloadTarget) => {
      if (!modalFile?.id || !getBearerForApi(accessToken)) return;
      setPreparingDownload(true);
      try {
        const response = await authenticatedFetch(
          `${apiFunctionsBase}/request-download?fileId=${encodeURIComponent(modalFile.id)}`,
          { method: 'POST' },
          accessToken,
        );
        const data = await response.json();
        if (!response.ok) {
          if (data?.errorCode === 'LOGIN_REQUIRED') {
            setDownloadStatus(
              data?.error ||
                'Oturum geçersiz. Masaüstünden «Tarayıcıdan devam et» ile yeniden giriş yapın, sonra İndir’e basın.',
            );
            onLoginRequired?.();
            return;
          }
          if (data?.errorCode === 'PREMIUM_REQUIRED' || String(data?.error || '').includes('Premium')) {
            if (onPremiumRequired) onPremiumRequired();
            else report(data?.error || 'İndirme için Premium üyelik gerekir.');
            return;
          }
          if (data?.errorCode === 'DAILY_LIMIT_EXCEEDED') {
            report(data?.error || 'Günlük indirme limitiniz doldu.');
            return;
          }
          if (applyDriveFallbackUrl(modalFile)) {
            setDownloadStatus('İndirme fallback ile başlatıldı. Lütfen tarayıcı indirmelerini kontrol edin.');
            return;
          }
          report(data?.error || 'İndirme hazırlığı başarısız.');
          return;
        }
        if (data.isImageEntry || shouldOpenAsGoogleDriveImage(modalFile.name, modalFile.notification)) {
          const opened = await openRasterImageDirectView(modalFile.name, data, {
            driveFileId: modalFile.driveFileId,
            driveUrl: modalFile.driveUrl,
            notification: modalFile.notification,
          });
          if (opened.ok) {
            setDownloadModalFile(null);
            setDownloadFrameUrl(null);
            return;
          }
          const driveId = modalFile.driveFileId || extractGoogleDriveFileId(modalFile.driveUrl || '');
          const viewUrl = driveId ? buildGoogleDriveViewUrl(driveId) : null;
          if (viewUrl) {
            window.open(viewUrl, '_blank', 'noopener,noreferrer');
            setDownloadModalFile(null);
            setDownloadFrameUrl(null);
            return;
          }
          report(opened.error || 'Resim Google Drive bağlantısı açılamadı.');
          return;
        }

        if (isElectronShell()) {
          const ext = await openPreparedDownloadExternally(data);
          if (ext.ok) {
            setDownloadStatus(ext.message || 'İndirme tarayıcıda başlatıldı.');
            return;
          }
          const driveUrl = resolveDriveDirectDownloadUrl(modalFile);
          if (driveUrl) {
            const opened = await openUrlInSystemBrowser(driveUrl);
            if (opened.success) {
              setDownloadStatus('İndirme varsayılan tarayıcınızda başlatıldı.');
              return;
            }
          }
          report(ext.error || 'İndirme tarayıcıda açılamadı.');
          return;
        }

        const preparedUrl = resolvePreparedModalFrameUrl(data);
        if (preparedUrl) {
          setDownloadFrameUrl(preparedUrl);
          setDownloadStatus('İndirme ekranı modal içinde açıldı.');
          return;
        }

        if (applyDriveFallbackUrl(modalFile)) {
          setDownloadStatus('İndirme fallback ile modal içinde başlatıldı.');
          return;
        }
        report('İndirme başlatılamadı. Lütfen tekrar deneyin.');
      } catch (error) {
        console.error('İndirme hazırlığı hatası:', error);
        report('İndirme sırasında bir hata oluştu.');
      } finally {
        setPreparingDownload(false);
      }
    },
    [accessToken, onLoginRequired, onPremiumRequired, report],
  );

  const openDownloadModal = useCallback((file: PreparedDownloadTarget) => {
    setDownloadModalFile(file);
    setDownloadStatus('');
    setDownloadFrameUrl(null);
    setCountdown(30);
    setPreparingDownload(false);
  }, []);

  /** Satırdaki İndir: modalı açar ve dosya listesindeki hazırlama işlevini hemen çağırır. */
  const openAndPrepare = useCallback(
    (file: PreparedDownloadTarget) => {
      if (!file.id) return;
      openDownloadModal(file);
      void prepareDownload(file);
    },
    [openDownloadModal, prepareDownload],
  );

  const handleModalDownloadClick = useCallback(() => {
    if (!downloadModalFile) return;
    void prepareDownload(downloadModalFile);
  }, [downloadModalFile, prepareDownload]);

  const downloadModal = (
    <DownloadModal
      isOpen={!!downloadModalFile}
      preparingDownload={preparingDownload}
      countdown={countdown}
      downloadStatus={downloadStatus}
      downloadFrameUrl={downloadFrameUrl}
      onClose={closeDownloadModal}
      frameFileName={downloadModalFile?.name ?? null}
      externalBrowserHint={isElectronShell()}
      onStartDownload={handleModalDownloadClick}
      getFrameProps={getDownloadIframeFrameProps}
    />
  );

  return {
    downloadModalFile,
    preparingDownload,
    openDownloadModal,
    openAndPrepare,
    closeDownloadModal,
    downloadModal,
  };
}
