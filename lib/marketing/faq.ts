/**
 * Firma yüzü SSS içeriği. Ana sayfa ilk beşini gösterir, `/sss` tamamını.
 *
 * Cevaplar ÜRÜNÜN GERÇEĞİNİ söyler: NEDA pilot aşamada, karar vermez, aday
 * eleme otomasyonu değildir. Pazarlama dili burada abartıya kaçarsa ilk demoda
 * güven kaybı olarak geri döner.
 */
export type FaqItem = {
  question: string;
  answer: string;
  group: "Ürün" | "Değerlendirme" | "Veri ve uyum" | "Kurulum";
};

export const FAQ: FaqItem[] = [
  {
    group: "Ürün",
    question: "NEDA test bankası mı, yoksa başka bir şey mi?",
    answer:
      "Hazır soru bankası değil. NEDA sizin ilan metninizden yola çıkıp o role özgü bir iş örneği üretir. Aynı pozisyon için iki farklı firmada iki farklı senaryo çıkabilir; çünkü bağlam, teknoloji yığını ve beklenen seviye farklıdır.",
  },
  {
    group: "Değerlendirme",
    question: "Adayı NEDA mı eliyor?",
    answer:
      "Hayır. NEDA kimseyi elemez ve otomatik ret üretmez. Adayın ne kanıtladığını, neyi kanıtlamadığını ve görüşmede neyin doğrulanması gerektiğini yazar. Kararı işe alım ekibi verir.",
  },
  {
    group: "Değerlendirme",
    question: "Puanların arkasında ne var?",
    answer:
      "Her yetkinlik alanı için ayrı bir puan ve o puanı gerekçelendiren yazılı bir açıklama üretilir. Tek bir “%87 uyumlu” rakamı vermiyoruz; o rakam bir karar taşıyamaz ve itiraz edilemez.",
  },
  {
    group: "Değerlendirme",
    question: "Aday senaryoyu çözmek için ne kadar zaman harcıyor?",
    answer:
      "Senaryolar tek oturumda bitecek şekilde tasarlanır. Amaç adayın haftasını almak değil, rolün gerçek işine benzeyen kısa bir problem üzerinden düşünme biçimini görmek.",
  },
  {
    group: "Veri ve uyum",
    question: "Aday verileri nerede ve ne kadar süre tutuluyor?",
    answer:
      "Başvuru verileri değerlendirme sürecinin yürütülmesi amacıyla işlenir; aday aydınlatma metnini başvuru sırasında görür. Saklama süresi ve silme talepleri kurulum sırasında firmayla birlikte belirlenir.",
  },
  {
    group: "Veri ve uyum",
    question: "Yapay zekâ kullandığınızı adaya söylüyor musunuz?",
    answer:
      "Evet. Senaryonun yapay zekâ ile üretildiği ve çıktının yapay zekâ desteğiyle değerlendirildiği adaya açıkça bildirilir. Değerlendirmenin sonucunda insan kararı olduğu da belirtilir.",
  },
  {
    group: "Kurulum",
    question: "Mevcut işe alım sürecimizi değiştirmemiz gerekir mi?",
    answer:
      "Hayır. NEDA süreci baştan kurmaz; ön eleme ile teknik mülakat arasına girer. İlanı tanımlar, adayı davet eder, raporu size verir. Sonrası sizin akışınızdır.",
  },
  {
    group: "Kurulum",
    question: "Ürün hangi aşamada?",
    answer:
      "NEDA pilot aşamada ve seçili firmalarla birlikte geliştiriliyor. Bu yüzden kurulum sırasında rol kütüphanesini ve değerlendirme ölçütlerini sizinle beraber kalibre ediyoruz.",
  },
];

/** Ana sayfada gösterilen kısa set. */
export const HOME_FAQ = FAQ.slice(0, 5);

export const FAQ_GROUPS = ["Ürün", "Değerlendirme", "Veri ve uyum", "Kurulum"] as const;
