import type { FixtureAnswer } from "./contract";

export const SHIPDAY_MIDZONE_BLINDED_SET_ID =
  "SHIPDAY_MIDZONE_BLINDED_SET_V2" as const;

export const SHIPDAY_MIDZONE_OPAQUE_CASE_IDS = [
  "MZ-7C2A",
  "MZ-1F9D",
  "MZ-8B4E",
  "MZ-3A6F",
] as const;

export type ShipdayMidzoneOpaqueCaseId =
  (typeof SHIPDAY_MIDZONE_OPAQUE_CASE_IDS)[number];

export type ShipdayMidzoneBlindCase = {
  opaqueCaseId: ShipdayMidzoneOpaqueCaseId;
  answerVersion: string;
  selectedSectionIds: readonly ["q1", "q3"];
  answers: readonly [FixtureAnswer, FixtureAnswer];
};

export const SHIPDAY_MIDZONE_BLIND_CASES = [
  {
    opaqueCaseId: "MZ-7C2A",
    answerVersion: "shipday-midzone-MZ-7C2A-answer-v1",
    selectedSectionIds: ["q1", "q3"],
    answers: [
      {
        answerSectionId: "q1",
        value: [
          "Burada frontend ve backend arasında bir uyumsuzluk olduğunu düşünüyorum. Kullanıcı kurye seçebiliyor ama backend uygun olmadığını söylüyor. Bu yüzden iki tarafın aynı veriyi kullanması önemli. Filtrelerin daha doğru çalışması ve backend ile senkronize olması gerekir.",
          "",
          "Diğer problem hata yönetimi. İstek başarısız olduğunda kullanıcıya hiçbir bilgi verilmiyor. Bu da kullanıcı deneyimini olumsuz etkiler. Başarılı işlemden sonra da ekran güncellenmediği için eski bilgi gösteriliyor olabilir. Verinin işlemden sonra tekrar alınması veya state’in güncellenmesi gerekir.",
          "",
          "Bu tür durumlarda frontend ve backend ekipleri birlikte çalışmalı ve API’den gelen sonuçlara göre ekran doğru şekilde güncellenmelidir.",
        ].join("\n"),
      },
      {
        answerSectionId: "q3",
        value: [
          "React tarafında loading, error ve success durumlarını ayrı ayrı yönetirdim. İstek devam ederken butonu kapatır, hata olursa kullanıcıya mesaj gösterirdim. Başarılı işlemden sonra state’i günceller veya veriyi yeniden çağırırdım.",
          "",
          "Filtre değiştiğinde de seçilen kuryenin hâlâ uygun olup olmadığı kontrol edilmelidir. State yönetiminin doğru yapılması burada önemlidir. Gerekirse Redux veya React Query gibi bir yapı kullanılabilir.",
          "",
          "Ayrıca `useEffect` ile verilerin güncel kalması sağlanabilir. Böylece kullanıcı sayfayı yenilemeden yeni kurye bilgisini görebilir.",
        ].join("\n"),
      },
    ],
  },
  {
    opaqueCaseId: "MZ-1F9D",
    answerVersion: "shipday-midzone-MZ-1F9D-answer-v1",
    selectedSectionIds: ["q1", "q3"],
    answers: [
      {
        answerSectionId: "q1",
        value: [
          "Bence istekten dönen sonuç kontrol edilmiyor. `409` geldiğinde kullanıcı hata göremiyor. Kurye listede görünmesine rağmen uygun değilse frontend filtresi ile backend kontrolü farklı olabilir.",
          "",
          "`cr-214` atandıktan sonra isim sadece sayfa yenilenince değişiyor. Yani başarılı işlemden sonra ekrandaki veri güncellenmiyor olabilir.",
          "",
          "Backend’in neden `409` verdiğini tam bilmiyorum. Kurye o sırada başka bir işe atanmış olabilir.",
        ].join("\n"),
      },
      {
        answerSectionId: "q3",
        value: [
          "`fetch` işleminden sonra response durumunu kontrol ederdim. `409` gelirse kullanıcıya kuryenin uygun olmadığını gösterirdim. Başarılı olursa teslimat bilgisini tekrar çekerdim.",
          "",
          "İstek sürerken buton kapalı kalmalı. Filtre değiştiğinde seçilen kurye artık görünmüyorsa seçimi temizlemek gerekir ama bunu nasıl yapacağımı mevcut proje yapısına bakmadan net söyleyemem.",
        ].join("\n"),
      },
    ],
  },
  {
    opaqueCaseId: "MZ-8B4E",
    answerVersion: "shipday-midzone-MZ-8B4E-answer-v1",
    selectedSectionIds: ["q1", "q3"],
    answers: [
      {
        answerSectionId: "q1",
        value: [
          "Bence burada temel problem bir race condition ve cache sorunu. Kurye seçildiği anda liste güncel olmadığı için backend eski veriyi görüyor ve `409` dönüyor olabilir.",
          "",
          "Frontend tarafında filtre sonucu cache’lenmiş olabilir. `useMemo` kullanarak kurye listesini daha stabil hale getirirdim. Ayrıca filtreleri backend’den çalıştırmak daha doğru olur çünkü frontend’de yapılan filtreler güvenilir olmayabilir.",
          "",
          "Başarılı atamadan sonra kartın değişmemesi de state’in mutate edilmemesinden kaynaklanıyor. State immutable şekilde güncellenirse React tekrar render olur ve sorun çözülür.",
        ].join("\n"),
      },
      {
        answerSectionId: "q3",
        value: [
          "Atama butonuna basıldığında önce optimistic update yapardım. Yani API cevabını beklemeden seçilen kuryeyi teslimata yazardım. Böylece kullanıcı beklemez.",
          "",
          "Sonra istek başarısız olursa eski state’e rollback yapılabilir. `409` durumunda da cache temizlenip kurye listesi yeniden çekilebilir.",
          "",
          "Kurye listesini `useMemo` ile tutup dependency olarak filtreleri verirdim. Ayrıca isteklerin üst üste binmemesi için debounce eklemek mantıklı olabilir.",
        ].join("\n"),
      },
    ],
  },
  {
    opaqueCaseId: "MZ-3A6F",
    answerVersion: "shipday-midzone-MZ-3A6F-answer-v1",
    selectedSectionIds: ["q1", "q3"],
    answers: [
      {
        answerSectionId: "q1",
        value: [
          "Bence burada ilk sorun filtrelerin sadece frontend tarafında çalışması olabilir. Kurye online ve north bölgesinde olduğu için listede çıkıyor ama backend tarafında başka bir uygunluk kontrolü var sanırım. Mesela kurye başka bir teslimata atanmış olabilir. Frontend ve backend aynı filtreleri kullanırsa bu sorun çözülebilir diye düşünüyorum ama backend’de başka kurallar varsa yine tam çözülmeyebilir.",
          "",
          "İkinci sorun `fetch` işleminden sonra dönen cevaba bakılmaması. Atama başarısız olsa bile sadece loading kapanıyor, kullanıcı ne olduğunu anlamıyor. Başarılı olduğunda da teslimat kartındaki state değişmediği için eski kurye kalıyor olabilir.",
          "",
          "Bir de `useEffect` içinde `couriers` yok. Yeni kurye verisi geldiğinde filtrelenmiş liste eski kalabilir. Bunun ana sorun olup olmadığından emin değilim ama eklenmesi gerekiyor gibi.",
          "",
          "`cr-208` listede görünüyor ama işlemde `409` geliyor. Bu yüzden ekranda görünen kurye her zaman atanabilir değil.",
          "",
          "`cr-214` için işlem başarılı olmasına rağmen sayfa yenilenmeden teslimat kartı değişmiyor. Kodda da başarılı işlemden sonra teslimat bilgisini güncelleyen bir yer göremedim.",
          "",
          "`fetch` cevabı bir değişkene alınmadığı için hata mesajının neden görünmediği de buradan kaynaklanıyor olabilir.",
          "",
          "Backend’in kurye uygunluğu için tam olarak nelere baktığını bilmiyoruz. Bunu servis ekibine sormak gerekir.",
          "",
          "Teslimat kartındaki veri bu component içinde mi tutuluyor yoksa başka bir yerden mi geliyor onu da kontrol etmek lazım.",
          "",
          "Başarılı işlemden sonra direkt response ile kartı güncellemek mi, yoksa teslimatı yeniden çağırmak mı daha doğru emin değilim. Ben muhtemelen yeniden API çağrısı yapardım çünkü backend’deki son veriyi almış oluruz.",
        ].join("\n"),
      },
      {
        answerSectionId: "q3",
        value: [
          "State tarafında hata mesajı için yeni bir alan eklerdim. Seçilen kurye ve loading zaten var. Atama isteği başlamadan önce önceki hatayı temizlerdim.",
          "",
          "`fetch` isteğinden sonra response durumunu kontrol etmek gerekiyor. `409` dönerse kullanıcıya kuryenin artık uygun olmadığını söylerim. Başarılı dönerse sonucu üst component’e gönderirim veya teslimat bilgisini yeniden çekerim. Hangisinin kullanılması gerektiği projenin state yapısına bağlı olabilir.",
          "",
          "İstek devam ederken buton zaten disabled oluyor ama fonksiyonun başında da `assigning` kontrolü eklemek daha güvenli olabilir.",
          "",
          "Filtre değiştiğinde seçilen kurye yeni listede yoksa seçimi temizlerdim. İlk başta filtre her değiştiğinde seçimi direkt sıfırlamak daha kolay geliyor ama kurye hâlâ listede kalıyorsa gereksiz olabilir. Bu yüzden görünür kuryeler hesaplandıktan sonra seçilen kurye listede mi diye kontrol etmek daha doğru olur.",
          "",
          "Bir de mevcut `useEffect` içinde `couriers` olmadığı için dışarıdan yeni kurye verisi geldiğinde listenin güncellenmeme ihtimali var. Onu dependency listesine eklerdim.",
        ].join("\n"),
      },
    ],
  },
] as const satisfies readonly ShipdayMidzoneBlindCase[];
