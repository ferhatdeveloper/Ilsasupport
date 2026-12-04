/** En yeni dosya listesi ve «YENİ» rozeti (tarih DESC). */
export const LATEST_FILES_LIMIT = 50;
export const NEW_FILE_BADGE_COUNT = 50;

export function isNewFileByIndex(index: number): boolean {
  return index >= 0 && index < NEW_FILE_BADGE_COUNT;
}
