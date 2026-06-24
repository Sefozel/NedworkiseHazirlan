/**
 * @deprecated Segment görsel yardımcıları `@/lib/segments` modülüne taşındı.
 * Bu dosya yalnızca eski yolla import eden kod kalmasın diye re-export yapar.
 * Yeni dosyalarda `import { ... } from "@/lib/segments"` kullanın.
 */
export {
  SEGMENT_LABEL,
  SEGMENT_DESCRIPTION,
  SEGMENT_COLOR,
  SEGMENT_TEXT,
  SEGMENT_RING,
  SEGMENT_ORDER,
} from "@/lib/segments";
