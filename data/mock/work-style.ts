export type WorkStyleScale = 1 | 2 | 3 | 4 | 5;

export const WORK_STYLE_QUESTIONS = [
  {
    id: "ws_1",
    question: "Belirsiz bir gereksinimle karşılaştığında nasıl ilerlersin?",
    leftLabel: "Küçük bir deneme/prototip ile belirsizliği hızlıca görünür hale getiririm.",
    rightLabel: "Önce ürün/ekip beklentisini netleştirip sonra uygulamaya geçerim.",
  },
  {
    id: "ws_2",
    question: "Bir hatayı debug ederken ilk refleksin hangisine daha yakın?",
    leftLabel: "Hızlı hipotezlerle küçük kontroller yapıp iz sürerim.",
    rightLabel: "Önce tekrar üretme adımlarını ve kanıt sırasını netleştiririm.",
  },
  {
    id: "ws_3",
    question: "Code review'da ilk hangi boyuta daha çok odaklanırsın?",
    leftLabel: "Çözümün çalışması, kullanıcı etkisi ve regresyon riski.",
    rightLabel: "Okunabilirlik, sürdürülebilirlik ve ekip standardı.",
  },
  {
    id: "ws_4",
    question: "Yeni bir kütüphane veya pattern öğrenirken nasıl yaklaşırsın?",
    leftLabel: "Küçük bir PoC ile deneyip sonuç üzerinden öğrenirim.",
    rightLabel: "Önce dokümantasyon ve ekip standardını netleştiririm.",
  },
  {
    id: "ws_5",
    question: "Deadline yaklaşırken kalite ve hız arasında nasıl karar verirsin?",
    leftLabel: "Dar kapsamlı çalışan çözümü teslim eder, sonra iyileştirme planlarım.",
    rightLabel: "Kapsamı pazarlık ederek daha temiz çözümü korumaya çalışırım.",
  },
  {
    id: "ws_6",
    question: "Teknik kararda ekipten ayrıştığında nasıl ilerlersin?",
    leftLabel: "Kendi önerimi küçük kanıtlarla gösterip tartışmayı somutlaştırırım.",
    rightLabel: "Önce ortak kriterleri netleştirip kararın ekip standardına oturmasını sağlarım.",
  },
] as const;

export type WorkStyleAnswer = {
  questionId: (typeof WORK_STYLE_QUESTIONS)[number]["id"];
  value: WorkStyleScale;
};
