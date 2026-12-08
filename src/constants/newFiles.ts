/** En yeni dosya listesi ve «yeni» rozeti (tarih DESC). */
export const LATEST_FILES_LIMIT = 50;
/** Listedeki ilk 50 dosyada «yeni» rozeti gösterilir. */
export const NEW_FILE_BADGE_COUNT = 50;

export function isNewFileByIndex(index: number): boolean {
  return index >= 0 && index < NEW_FILE_BADGE_COUNT;
}
