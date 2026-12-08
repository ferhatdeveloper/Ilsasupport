/** En yeni dosya listesi ve «yeni» rozeti (tarih DESC). */
export const LATEST_FILES_LIMIT = 50;
/** Sadece listedeki ilk 3 dosyada «yeni» rozeti gösterilir. */
export const NEW_FILE_BADGE_COUNT = 3;

export function isNewFileByIndex(index: number): boolean {
  return index >= 0 && index < NEW_FILE_BADGE_COUNT;
}
