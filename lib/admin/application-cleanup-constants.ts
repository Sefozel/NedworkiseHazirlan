export type ArchiveReason =
  | "TEST_DATA"
  | "LEGACY_FORMAT"
  | "DUPLICATE"
  | "WRONG_APPLICATION"
  | "USER_REQUEST"
  | "CLEANUP"
  | "OTHER";

export const archiveReasonLabels: Record<ArchiveReason, string> = {
  TEST_DATA: "Test verisi",
  LEGACY_FORMAT: "Eski format / legacy başvuru",
  DUPLICATE: "Tekrarlı kayıt",
  WRONG_APPLICATION: "Yanlış başvuru",
  USER_REQUEST: "Kullanıcı talebi",
  CLEANUP: "Temizlik",
  OTHER: "Diğer",
};
