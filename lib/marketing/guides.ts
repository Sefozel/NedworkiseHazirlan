/**
 * İşveren rehberi içeriği.
 *
 * ⚠ HEDEF KİTLE FİRMA — aday değil. NEDA firma tarafında duran bir üründür;
 * "CV nasıl yazılır", "mülakatta nasıl davranmalı" türü aday içeriği buraya
 * GİRMEZ, o Nedwork'ün işi. Buradaki her yazı bir işe alım ekibinin ertesi gün
 * uygulayabileceği bir karar veya kontrol listesi bırakmalı.
 *
 * İçerik kod içinde tutuluyor çünkü bir CMS yok ve rehber sayısı iki haneli
 * kalacak. Sayı büyürse (>20) MDX'e taşınmalı; o eşiğe kadar tek dosya hem
 * tipli hem aranabilir.
 */
export type GuideSection = {
  heading: string;
  body: string[];
  list?: string[];
};

export type Guide = {
  slug: string;
  title: string;
  category:
    | "Değerlendirme tasarımı"
    | "Mülakat"
    | "Veri ve uyum"
    | "Aday deneyimi"
    | "İlan yazımı";
  excerpt: string;
  readingMinutes: number;
  /** ISO tarih — sayfada Türkçe biçimlenir. */
  updated: string;
  intro: string;
  sections: GuideSection[];
  /** Sayfanın sonundaki uygulanabilir çıktı. */
  takeaways: string[];
};

export const GUIDES: Guide[] = [
  {
    slug: "is-ornegi-nasil-yazilir",
    title: "İş örneği nasıl yazılır: bir oturumda gerçek sinyal",
    category: "Değerlendirme tasarımı",
    excerpt:
      "İyi bir iş örneği adayın bilgisini değil, işi nasıl yaptığını gösterir. Kapsam, süre ve değerlendirme ölçütünü baştan bağlamanın yolu.",
    readingMinutes: 6,
    updated: "2026-07-31",
    intro:
      "Çoğu teknik değerlendirme adaya gerçek işten kopuk bir bulmaca sorar; sonuç, işi yapabilen adayın elenmesi olur. İş örneği (work sample) bunun tersini yapar: rolün ilk ayında gerçekten karşılaşacağı bir problemin küçültülmüş hâlini verir. Aşağıdaki dört karar, bir iş örneğinin işe yarayıp yaramayacağını belirler.",
    sections: [
      {
        heading: "1. Problemi işten seçin, müfredattan değil",
        body: [
          "Bir soruyu iş örneği yapan şey zorluğu değil, temsil gücüdür. “Bu rolde geçen ay kimin masasına ne düştü?” sorusunun cevabı iyi bir başlangıçtır: bozuk bir sayfalama, yanlış hesaplanan bir rapor kolonu, müşteriden gelen belirsiz bir talep.",
          "Ezberlenebilir tanım soruları (“REST nedir?”) rol performansını öngörmez; internette cevabı hazır duran her soru, adayın hazırlık disiplinini ölçer, işini değil.",
        ],
      },
      {
        heading: "2. Kapsamı süreye göre kesin",
        body: [
          "Tek oturum kuralı basit ama sonuçları büyük: aday görevi 45–60 dakikada bitirebilmeli. Uzayan ödevler en çok, zamanı en kısıtlı adayları — çalışanları ve bakım yükümlülüğü olanları — eler.",
          "Kapsamı kesmenin en temiz yolu ortamı hazır vermektir: veri seti, iskelet proje veya örnek çıktı sizden gelsin. Aday kurulumla değil problemle uğraşsın.",
        ],
      },
      {
        heading: "3. Gerekçeyi de isteyin",
        body: [
          "Çıktının kendisi kadar, adayın neden o yolu seçtiği de sinyaldir. “Neyi denedin, neden vazgeçtin, neyi bilerek yapmadın?” sorusu üç satırlık bir cevapla bile kıdemi ayırır.",
          "Bu ayrıca yapay zekâ desteğiyle üretilmiş çıktıyı okunur kılar: kodu bir araç yazmış olabilir, ama seçimini savunamayan aday o kodu sahiplenmemiştir.",
        ],
      },
      {
        heading: "4. Ölçütü senaryodan önce yazın",
        body: [
          "Değerlendirme ölçütü cevapları gördükten sonra yazılırsa, ölçüt ilk beğenilen adaya göre şekillenir. Senaryoyu yazarken “tam puan neye benziyor, geçer ne, kırmızı bayrak ne?” üçlüsünü not edin.",
        ],
        list: [
          "Beklenen çıktı: gözle görülür, ikili olarak kontrol edilebilir olmalı",
          "Kısmi başarı: hangi eksik kabul edilebilir, hangisi edilemez",
          "Kırmızı bayrak: veri kaybı, güvenlik açığı, gereksiz karmaşıklık",
        ],
      },
    ],
    takeaways: [
      "Problemi son bir aydaki gerçek işlerden seçin.",
      "45–60 dakikayı aşan görev, en meşgul adayları eler.",
      "Çıktının yanında kısa bir gerekçe isteyin.",
      "Puanlama ölçütünü ilk cevabı görmeden yazın.",
    ],
  },
  {
    slug: "yapay-zeka-degerlendirmede-kvkk",
    title: "Yapay zekâ destekli aday değerlendirmede KVKK",
    category: "Veri ve uyum",
    excerpt:
      "Aydınlatma, açık rıza, otomatik karar ve saklama süresi. Değerlendirmeye yapay zekâ girdiğinde işe alım ekibinin cevaplaması gereken sorular.",
    readingMinutes: 7,
    updated: "2026-07-31",
    intro:
      "Yapay zekâ destekli değerlendirme, kişisel veri işlemenin yeni bir türü değil; ama şeffaflık yükünü artırır. Aşağıdaki başlıklar hukuk görüşünün yerini tutmaz — işe alım ekibinin hukuk ekibine hangi soruları götüreceğini netleştirir.",
    sections: [
      {
        heading: "Aydınlatma: adaya ne söylediğinizi yazıya dökün",
        body: [
          "Aday, verisinin hangi amaçla işlendiğini, kimlerle paylaşıldığını ve ne kadar saklandığını başvuru anında görmeli. Değerlendirmede yapay zekâ kullanılıyorsa bu da aydınlatma metninin içinde olmalı — dipnotta değil, akışın içinde.",
          "Pratik ölçüt şu: aday süreç bittikten sonra “bunu bilseydim başvurmazdım” diyebileceği bir şey öğreniyorsa, aydınlatma eksik demektir.",
        ],
      },
      {
        heading: "Otomatik karar: insanın nerede durduğu belli olmalı",
        body: [
          "Bir adayın yalnızca otomatik bir işlemenin sonucuna dayanarak elenmesi, ayrı bir hassasiyet alanıdır. Bunun en temiz cevabı ürünü değil süreci düzenlemektir: sistem sıralasa bile ret kararını bir insan versin ve bu, süreç dokümanında yazılı olsun.",
          "NEDA bu nedenle otomatik ret üretmez; rapor “ne kanıtlandı, ne kanıtlanmadı” der, kararı ekip verir.",
        ],
      },
      {
        heading: "Veri minimizasyonu: değerlendirme için gerekmeyen alanı sormayın",
        body: [
          "Doğum tarihi, medeni hâl, fotoğraf gibi alanlar çoğu rolde değerlendirmeye katkı sağlamaz ama önyargı riskini artırır ve saklama yükü doğurur. Başvuru formundaki her alan için “bu olmadan karar veremez miyim?” sorusunu geçin.",
        ],
      },
      {
        heading: "Saklama ve silme: süreyi baştan belirleyin",
        body: [
          "Süre belirlenmeden toplanan veri, fiilen süresiz saklanır. İşe alım verisi için pozisyon kapandıktan sonraki saklama süresini ve havuzda tutulacak adaylar için ayrı bir süreyi baştan yazın.",
        ],
        list: [
          "Pozisyona özel veri: pozisyon kapandıktan sonra X ay",
          "Aday havuzu: adayın ayrıca onayıyla ve daha kısa süreyle",
          "Silme talebi: tek bir kanal ve tanımlı cevap süresi",
        ],
      },
    ],
    takeaways: [
      "Yapay zekâ kullanımını aydınlatma metninde açıkça yazın.",
      "Ret kararını her zaman bir insan versin ve bunu belgeleyin.",
      "Değerlendirmeye katkısı olmayan alanı hiç sormayın.",
      "Saklama süresini veri toplanmadan önce belirleyin.",
    ],
  },
  {
    slug: "rapordan-mulakat-sorusu-cikarmak",
    title: "Rapordan mülakat sorusu çıkarmak",
    category: "Mülakat",
    excerpt:
      "Değerlendirme raporu bir not defteri değil, mülakat gündemidir. Açık kalan noktaları doğrulanabilir sorulara çevirmenin yolu.",
    readingMinutes: 5,
    updated: "2026-07-31",
    intro:
      "İyi bir değerlendirme raporu mülakatı kısaltır: neyin zaten kanıtlandığını bir daha sormazsınız, neyin açık kaldığını hedefe alırsınız. Kötü kullanıldığında ise rapor, mülakatı adayın puanını tartışmaya çeviren bir belgeye dönüşür.",
    sections: [
      {
        heading: "Kanıtlananı bir daha sormayın",
        body: [
          "Aday senaryoda hata ayıklamayı yazılı olarak gösterdiyse, mülakatta “bir hatayı nasıl ayıklarsın?” sorusu boşa harcanmış on dakikadır. Rapordaki kanıtlanmış maddeler mülakat planından çıkarılır, tersi değil.",
        ],
      },
      {
        heading: "Açık kalanı davranış sorusuna çevirin",
        body: [
          "“Ölçeklenebilirlik tarafı açık kaldı” bir mülakat sorusu değil, bir başlıktır. Onu doğrulanabilir hâle getirin: “Bu çözümü aynı ekranda on kat veriyle çalıştırman istense ilk neyi değiştirirdin, neden?”",
          "Kural basit: soru, adayın geçmişte yaptığı ya da şu an düşünerek gösterebileceği bir şeye bağlanmalı. Varsayımsal kişilik sorusuna değil.",
        ],
      },
      {
        heading: "Çelişkiyi nazikçe açın",
        body: [
          "Rapor bir yerde güçlü, başka bir yerde zayıf sinyal veriyorsa bu bir yakalama fırsatı değil, bir anlama fırsatıdır. Adaya bağlamı verin: “Şu kısmı çok net çözmüşsün, şurada farklı bir yol seçmişsin — orada seni ne yönlendirdi?”",
        ],
      },
      {
        heading: "Aynı gündemi tüm adaylara uygulayın",
        body: [
          "Rapor kişiye özel, gündem yapısı ortak olmalı: her adayda aynı üç eksen (kanıtlanan, açık kalan, çelişen) konuşulur. Karşılaştırılabilirlik buradan gelir; herkese farklı derinlikte soru sorulan mülakat, sonunda ilk izlenimi ölçer.",
        ],
      },
    ],
    takeaways: [
      "Kanıtlanmış maddeleri mülakat planından çıkarın.",
      "Açık maddeyi “ne yapardın, neden” sorusuna çevirin.",
      "Çelişkiyi suçlama değil bağlam sorusuyla açın.",
      "Gündem yapısını tüm adaylarda sabit tutun.",
    ],
  },
  {
    slug: "ilan-metni-degerlendirmeyi-belirler",
    title: "İlan metni değerlendirmenin kalitesini belirler",
    category: "İlan yazımı",
    excerpt:
      "Belirsiz ilan, belirsiz senaryo üretir. İlan metninde hangi dört bilginin bulunması değerlendirmeyi keskinleştirir?",
    readingMinutes: 5,
    updated: "2026-07-31",
    intro:
      "NEDA senaryoyu ilan metninden çıkarır. Bu, ilan yazımını bir pazarlama işi olmaktan çıkarıp değerlendirmenin ilk adımı hâline getirir: metin ne kadar somutsa, üretilen iş örneği o kadar role yakın olur.",
    sections: [
      {
        heading: "Görev listesi değil, ilk üç ayın işi",
        body: [
          "“Web uygulamaları geliştirmek” bir görev tanımı değil, bir kategori. Bunun yerine adayın ilk üç ayda gerçekten yapacağı işi yazın: hangi ekranı, hangi servisi, hangi raporu.",
        ],
      },
      {
        heading: "Teknoloji yığınını gerçekten kullandığınız hâliyle yazın",
        body: [
          "Uzun teknoloji listeleri iki zarar verir: adayı korkutur ve değerlendirmeyi dağıtır. Günlük işte fiilen dokunulan üç-dört kalem, “tercih sebebi” diye eklenen on kalemden daha bilgilendiricidir.",
        ],
      },
      {
        heading: "Seviyeyi beklentiyle tanımlayın, yılla değil",
        body: [
          "“5+ yıl deneyim” bir yetkinlik ölçüsü değil. Karşılığını yazın: bağımsız çalışabilme, başkasının kodunu devralabilme, bir kararı ekibe savunabilme. Senaryonun zorluğu bu cümlelerden ayarlanır.",
        ],
      },
      {
        heading: "Ekip bağlamını ekleyin",
        body: [
          "Kaç kişilik ekip, kime rapor veriliyor, kod incelemesi var mı, ürün kararına kim katılıyor? Bu bilgiler hem adayın kendini doğru yerde konumlandırmasını sağlar hem de senaryonun “tek başına mı, ekiple mi” kurgulanacağını belirler.",
        ],
      },
    ],
    takeaways: [
      "İlk üç ayın somut işini yazın.",
      "Yalnız fiilen kullandığınız teknolojileri listeleyin.",
      "Seviyeyi yıl yerine beklenen davranışla tanımlayın.",
      "Ekip yapısını ve karar akışını belirtin.",
    ],
  },
  {
    slug: "teknik-olmayan-roller-icin-is-ornegi",
    title: "Teknik olmayan roller için iş örneği",
    category: "Değerlendirme tasarımı",
    excerpt:
      "Satış, destek, operasyon ve ürün rollerinde iş örneği nasıl kurulur? Kod olmayan yerde de gözlemlenebilir çıktı vardır.",
    readingMinutes: 5,
    updated: "2026-07-31",
    intro:
      "İş örneği yaklaşımı yazılım rollerine özgü değil. Kod olmayan rollerde de çıktı gözlemlenebilir: bir e-posta, bir teklif taslağı, bir önceliklendirme kararı, bir müşteri şikâyetine verilen ilk cevap.",
    sections: [
      {
        heading: "Çıktıyı bir belgeye bağlayın",
        body: [
          "Satış için: gerçek bir itiraza karşı yazılacak dört cümlelik cevap. Destek için: eksik bilgi içeren bir müşteri kaydından hangi üç sorunun sorulacağı. Ürün için: üç talep arasından hangisinin ertelendiği ve gerekçesi.",
        ],
      },
      {
        heading: "Belirsizliği bilerek bırakın",
        body: [
          "Teknik olmayan rollerin gerçek zorluğu eksik bilgiyle ilerlemektir. Senaryoda kasıtlı bir boşluk bırakın; iyi aday o boşluğu fark edip sorar, zayıf aday varsayıp devam eder. İkisi arasındaki fark en güçlü sinyaldir.",
        ],
      },
      {
        heading: "Ton ve netliği ayrı puanlayın",
        body: [
          "Müşteriye dönük rollerde metnin doğruluğu kadar tonu da işin parçasıdır. Bunları tek puana karıştırmayın: doğru ama sert bir cevap ile nazik ama yanlış bir cevap aynı şey değildir ve farklı geri bildirim gerektirir.",
        ],
      },
    ],
    takeaways: [
      "Rolün gerçek çıktısını (e-posta, teklif, karar notu) isteyin.",
      "Senaryoya kasıtlı bir bilgi boşluğu koyun.",
      "İçerik doğruluğu ile iletişim tonunu ayrı ölçün.",
    ],
  },
  {
    slug: "aday-deneyimi-degerlendirme-terk-orani",
    title: "Aday değerlendirmeyi neden yarıda bırakır?",
    category: "Aday deneyimi",
    excerpt:
      "Terk oranı yüksek bir değerlendirme, havuzunuzu en iyi adaylardan başlayarak daraltır. En sık dört sebep ve karşılıkları.",
    readingMinutes: 4,
    updated: "2026-07-31",
    intro:
      "Değerlendirme adımı eklemenin görünmeyen maliyeti terk oranıdır. Üstelik bu maliyet rastgele dağılmaz: alternatifi en çok olan aday, yani aradığınız aday, ilk vazgeçendir.",
    sections: [
      {
        heading: "Süre baştan söylenmemiş",
        body: [
          "Aday ne kadar süreceğini bilmeden başlamak istemez. Davet metninde tahmini süreyi ve tek oturumda bitip bitmediğini yazın; bu tek cümle terk oranının en ucuz iyileştirmesidir.",
        ],
      },
      {
        heading: "Görev işle ilgisiz görünüyor",
        body: [
          "Aday, sorunun rolle ilgisini kuramazsa emeği boşa harcadığını düşünür. Senaryonun başına bir cümlelik bağlam koyun: “Bu, ekibin geçen ay çözdüğü bir problemin sadeleştirilmiş hâli.”",
        ],
      },
      {
        heading: "Karşılığında hiçbir şey dönmüyor",
        body: [
          "Emek harcayan adaya sonuç dönmemesi, hem etik bir sorun hem de marka maliyetidir. Elenen adaya bile iki satırlık somut geri bildirim, sonraki ilanınızın başvuru sayısını korur.",
        ],
      },
      {
        heading: "Süreç fazla adımdan oluşuyor",
        body: [
          "Değerlendirme mevcut adımların üzerine eklenirse süreç uzar. Doğru kurgu, iş örneğinin bir teknik ön görüşmenin yerine geçmesidir — yanına değil.",
        ],
      },
    ],
    takeaways: [
      "Davette süreyi ve oturum sayısını yazın.",
      "Senaryonun rolle ilgisini bir cümleyle kurun.",
      "Elenen adaya da kısa ve somut geri bildirim verin.",
      "İş örneğini mevcut bir adımın yerine koyun, üstüne değil.",
    ],
  },
];

export function guideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}

export const GUIDE_CATEGORIES = Array.from(
  new Set(GUIDES.map((guide) => guide.category))
);
