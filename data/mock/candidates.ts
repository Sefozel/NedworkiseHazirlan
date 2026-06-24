/**
 * Pilot mock veri — gerçek backend bağlanana kadar tek aday kaynağı.
 *
 * Bu dosya yalnızca _veriyi_ tutar:
 *  - Tipler   → @/types
 *  - Sunum    → bileşenler (components/) ve sayfa kompozisyonu (app/)
 *  - Hesaplar → @/lib/report (segmentDistribution, averageOverallFit, ...)
 */

import type { CandidateApplication } from "@/types";

export const MOCK_CANDIDATES = [
  {
    id: "c_001",
    fullName: "Selin Yılmaz",
    email: "selin.yilmaz@example.com",
    linkedinUrl: "https://linkedin.com/in/selinyilmaz",
    githubUrl: "https://github.com/selinyilmaz",
    experienceLevel: "Mid",
    appliedAt: "2026-05-12T09:21:00Z",
    selectedSkills: ["React", "TypeScript", "REST API", "Error handling"],
    scenario: {
      problemAnalysis:
        "Kategori filtresi state'i ile listenin fetch tetikleyicisi senkron değil. useEffect bağımlılıkları eksik tutulmuş, eski response son state'in üzerine yazıyor (race condition). Loading state filter değişiminde reset edilmediği için tutarsız.",
      debuggingApproach:
        "Önce React DevTools ile state akışını izlerim. Network sekmesinden filter değişiminde kaç istek gittiğini ve hangi sırada döndüğünü doğrularım. AbortController kullanılmadığı için eski istek geç dönüp state'i bozuyor mu kontrol ederim. useEffect bağımlılıklarını ve cleanup fonksiyonunu gözden geçiririm.",
      proposedSolution:
        "Filter değişiminde önceki request'i iptal eden AbortController ekler, response'a request id veya filter snapshot ekleyip sadece güncel olanı state'e yazarım. Loading state'i 'idle | loading | success | error' şeklinde discriminated union ile modellerim. React Query kullanılırsa key olarak filter'ı geçer, otomatik cache invalidation yaparım.",
      codeSnippet:
        "useEffect(() => {\n  const controller = new AbortController();\n  setStatus('loading');\n  fetch(`/api/products?category=${category}`, { signal: controller.signal })\n    .then(r => r.json())\n    .then(data => setProducts(data))\n    .catch(err => { if (err.name !== 'AbortError') setStatus('error'); });\n  return () => controller.abort();\n}, [category]);",
    },
    githubProject: {
      repoUrl: "https://github.com/selinyilmaz/saas-product-panel",
      note: "Filtreleme, pagination ve infinite scroll içeren ürün listeleme paneli. React Query ile cache, MSW ile test mock'ları kullandım.",
    },
    motivation:
      "Son 2 yıldır SaaS ürünlerde tablo ve liste ekranlarıyla çalışıyorum. Filtre, sıralama ve sayfalama gibi standart problemleri kalıcı şekilde çözmeyi seviyorum. Daha önce 3 farklı projede aynı listeleme bug'larıyla karşılaştığım için bu senaryo bana çok tanıdık geldi.",
    workStyleAnswers: { ws_1: 4, ws_2: 5, ws_3: 5, ws_4: 4, ws_5: 4, ws_6: 5 },
    status: "evaluated",
    evaluation: {
      segment: "A",
      overallFit: 88,
      evidenceConfidence: "HIGH",
      summary:
        "React + TypeScript + API + debugging dörtgeninde net kanıt veren bir aday. Senaryoda race condition'ı tespit etmesi, AbortController ve state modeli önerisi seviye göstergesi.",
      strengths: [
        "Race condition'ı tanılayıp somut çözüm önerisi getiriyor",
        "Loading state'i discriminated union ile modelliyor",
        "GitHub projesinde benzer problemi gerçekten çözmüş",
      ],
      risks: [
        "Testing araçları seçilen yetenekler arasında değil, test farkındalığı sözel kalmış",
      ],
      interviewQuestions: [
        "AbortController yerine React Query ile aynı problemi çözseydin neyi farklı kurardın?",
        "Filter state'ini URL'e bağlamanın avantaj ve dezavantajları neler?",
        "Bu listede sayfalama eklenseydi cache stratejin ne olurdu?",
      ],
      skillAreaScores: {
        ui_component: 78,
        state_interaction: 90,
        api_data_flow: 92,
        error_debugging: 94,
        typescript_safety: 84,
        code_quality: 82,
        testing: 60,
        communication: 86,
      },
    },
  },
  {
    id: "c_002",
    fullName: "Mert Aydın",
    email: "mert.aydin@example.com",
    linkedinUrl: "https://linkedin.com/in/mertaydin",
    githubUrl: "https://github.com/mertaydin",
    experienceLevel: "Mid",
    appliedAt: "2026-05-11T16:04:00Z",
    selectedSkills: ["React", "CSS", "Component", "Responsive design"],
    scenario: {
      problemAnalysis:
        "Filter state ile liste arasındaki bağ doğru kurulmamış olabilir. Component'ler doğru re-render olmuyor olabilir. Tasarım ve component yapısı açısından da loading skeleton tek tip değil.",
      debuggingApproach:
        "Önce console.log ile filter değişimini izlerim. Sonra DevTools'tan render'ları görmek için Profiler açarım. Skeleton ve empty state'leri ayrıştırırım.",
      proposedSolution:
        "Filter değiştiğinde liste state'ini önce boşaltıp loading'i true yaparım, sonra fetch ederim. Component'i tek bir <ProductList /> altında topluyorum, prop drilling olmasın diye context kullanıyorum. Skeleton component'i de ayrı tutuyorum.",
    },
    githubProject: {
      repoUrl: "https://github.com/mertaydin/ui-kit-react",
      note: "Reusable component library çalışmam. Button, Input, Modal, Drawer içeriyor. Storybook ile dokümante ettim.",
    },
    motivation:
      "Component sistemleri ve tasarım sistemleri ilgi alanım. Ürün ekranlarında tutarlı UI ve responsive davranış kurmayı seviyorum. Storybook ile çalıştığım projelerde tasarım ile geliştirme arasındaki köprüde rol aldım.",
    workStyleAnswers: { ws_1: 3, ws_2: 3, ws_3: 5, ws_4: 5, ws_5: 3, ws_6: 3 },
    status: "evaluated",
    evaluation: {
      segment: "B",
      overallFit: 74,
      evidenceConfidence: "MEDIUM",
      summary:
        "Güçlü UI/component sezgisi, tasarım sistemleri tecrübesi var. Ancak senaryoda race condition gibi gerçek frontend sorunlarına derinleşmedi. Test farkındalığı sözel.",
      strengths: [
        "Component'leri ayrıştırma ve reusability konusunda net düşünüyor",
        "Skeleton ve empty state'i ayrıştırarak ürün kullanılabilirliğine odaklanıyor",
        "GitHub'da gerçek bir UI kit var",
      ],
      risks: [
        "Senaryo cevabında debugging derinliği sınırlı",
        "API ve state akışı tarafında kanıt zayıf",
        "Testing araçları seçilmemiş",
      ],
      interviewQuestions: [
        "UI kit'inde bir component'in kontrolllü/uncontrolled olmasına nasıl karar veriyorsun?",
        "Bu listeleme problemini sadece UI ile değil, veri akışı tarafında nasıl çözerdin?",
        "Storybook ile yazdığın testler hangi kategoride? Visual mı, interaction mı?",
      ],
      skillAreaScores: {
        ui_component: 90,
        state_interaction: 68,
        api_data_flow: 60,
        error_debugging: 62,
        typescript_safety: 64,
        code_quality: 78,
        testing: 52,
        communication: 80,
      },
    },
  },
  {
    id: "c_003",
    fullName: "Burak Demir",
    email: "burak.demir@example.com",
    linkedinUrl: "https://linkedin.com/in/burakdemir",
    githubUrl: "https://github.com/burakdemir",
    experienceLevel: "Mid",
    appliedAt: "2026-05-11T11:48:00Z",
    selectedSkills: ["React", "TypeScript", "Next.js", "Git"],
    scenario: {
      problemAnalysis:
        "Filtreyi değiştirince liste yenilenmiyor. State güncellenmiyor olabilir.",
      debuggingApproach: "console.log eklerim, hangi noktada hata olduğunu bulurum.",
      proposedSolution:
        "useEffect içine filter'ı dependency olarak eklemek gerekir. State'i setState ile güncellemek gerekir.",
    },
    githubProject: {
      repoUrl: "https://github.com/burakdemir/nextjs-blog",
      note: "Next.js ile yazılmış bir blog. App router, MDX desteği ve dark mode içeriyor. SEO ve performance odaklı.",
    },
    motivation: "Next.js ile çalışmayı seviyorum, ürün geliştirmek istiyorum.",
    workStyleAnswers: { ws_1: 4, ws_2: 3, ws_3: 4, ws_4: 4, ws_5: 4, ws_6: 3 },
    status: "evaluated",
    evaluation: {
      segment: "B",
      overallFit: 66,
      evidenceConfidence: "MEDIUM",
      summary:
        "GitHub'daki Next.js blog projesi temiz ve modern, ancak senaryo cevabı çok yüzeysel. Frontend bug'ı sistematik analiz etmediği için seviye belirsiz.",
      strengths: [
        "Next.js App Router ile somut proje kanıtı",
        "Temiz repo yapısı ve README",
      ],
      risks: [
        "Senaryo cevabı tek cümleyle geçmiş",
        "Race condition ve loading state akışı analiz edilmemiş",
        "Motivasyon kısa, ürün bağlantısı zayıf",
      ],
      interviewQuestions: [
        "Aynı senaryoyu adım adım nasıl analiz ederdin?",
        "Blog projende async data fetching'i nasıl modelledin?",
        "Component'leri reusable yapmak için son projende hangi prensipleri kullandın?",
      ],
      skillAreaScores: {
        ui_component: 72,
        state_interaction: 60,
        api_data_flow: 58,
        error_debugging: 50,
        typescript_safety: 72,
        code_quality: 76,
        testing: 48,
        communication: 56,
      },
    },
  },
  {
    id: "c_004",
    fullName: "Ayşe Korkmaz",
    email: "ayse.korkmaz@example.com",
    linkedinUrl: "https://linkedin.com/in/aysekorkmaz",
    githubUrl: "https://github.com/aysek-portfolio",
    experienceLevel: "Junior",
    appliedAt: "2026-05-10T08:30:00Z",
    selectedSkills: ["React", "JavaScript", "HTML", "CSS"],
    scenario: {
      problemAnalysis:
        "Filter değişince ekranda hatalı veri görünüyor, yani state güncellenmemiş olabilir.",
      debuggingApproach:
        "Önce ekrana bakar, sonra koddan filter ile ilgili kısmı incelerim.",
      proposedSolution:
        "filter değişince setProducts'ı tekrar çağıracak şekilde useEffect yazılır.",
    },
    githubProject: {
      repoUrl: "https://github.com/aysek-portfolio/portfolio",
      note: "Kişisel portfolio sitem. HTML, CSS ve biraz JavaScript ile yapıldı.",
    },
    motivation:
      "Yazılıma çok hevesliyim, ürün takımlarında çalışmayı istiyorum. Daha önce bir ürün ekranında React ile basit bir todo app yaptım. Bu rol için kendimi geliştirmeye hazırım, hızlı öğreniyorum ve ekiple uyumluyum. Disiplinli çalışmayı seviyorum.",
    workStyleAnswers: { ws_1: 3, ws_2: 2, ws_3: 4, ws_4: 4, ws_5: 4, ws_6: 2 },
    status: "evaluated",
    evaluation: {
      segment: "C",
      overallFit: 48,
      evidenceConfidence: "LOW",
      summary:
        "Motivasyon ve iletişim açısından temiz, ancak frontend kanıtı zayıf. Senaryo analizi yüzeysel, GitHub projesinde React/TypeScript kanıtı yok.",
      strengths: [
        "Net ve doğal yazılmış motivasyon",
        "Öğrenme isteği belirgin",
      ],
      risks: [
        "React ve TypeScript için somut proje kanıtı yok",
        "Senaryo cevabı yüzeysel",
        "API/state akışı için bir cümle dahi yok",
      ],
      interviewQuestions: [
        "Daha önce yaptığın React projelerinde state'i nasıl yönettin?",
        "Bir API'den veri çekip ekranda göstermek isteseydin nereden başlardın?",
        "Junior seviyede beklenenler hakkında geri bildirim almaya nasıl yaklaşıyorsun?",
      ],
      skillAreaScores: {
        ui_component: 52,
        state_interaction: 42,
        api_data_flow: 38,
        error_debugging: 40,
        typescript_safety: 30,
        code_quality: 48,
        testing: 30,
        communication: 70,
      },
    },
  },
  {
    id: "c_005",
    fullName: "Deniz Şahin",
    email: "deniz.sahin@example.com",
    linkedinUrl: "https://linkedin.com/in/denizsahin",
    githubUrl: "https://github.com/denizsahin",
    experienceLevel: "Mid",
    appliedAt: "2026-05-09T13:12:00Z",
    selectedSkills: ["CSS", "HTML", "Responsive design", "Component"],
    scenario: {
      problemAnalysis:
        "Kullanıcı filtreye tıkladığında UI'da görsel hata oluyor olabilir. Loading state'in animasyonu yanlış kurulmuş olabilir.",
      debuggingApproach:
        "Önce ekrandaki davranışı reprodüce ederim, sonra animasyon ve transition tarafını kontrol ederim.",
      proposedSolution:
        "Loading state için skeleton component eklerim. Liste boşken empty state gösteririm. CSS transition'ları daha tutarlı hale getiririm.",
    },
    githubProject: {
      repoUrl: "https://github.com/denizsahin/landing-collection",
      note: "Landing page koleksiyonum. SCSS, Tailwind ve animasyon ağırlıklı.",
    },
    motivation:
      "UI ve görsel tasarım ilgi alanım. Tasarımcıyla çalışıp pixel-perfect ekranlar çıkarmayı seviyorum. Daha önce 4 farklı landing page projesi çıkardım.",
    workStyleAnswers: { ws_1: 2, ws_2: 2, ws_3: 4, ws_4: 3, ws_5: 4, ws_6: 2 },
    status: "evaluated",
    evaluation: {
      segment: "C",
      overallFit: 52,
      evidenceConfidence: "MEDIUM",
      summary:
        "Güçlü görsel/UI sezgisi var ancak rolün özünde olan state, API ve TypeScript tarafında kanıtı zayıf. Pure UI/landing seviyesinde takılı kalmış.",
      strengths: [
        "Responsive ve UI animasyonlarında deneyim",
        "Tasarım iş birliği güçlü",
      ],
      risks: [
        "TypeScript ve state yönetimi seçilen yetenekler arasında yok",
        "API akışına dair somut kanıt yok",
        "Senaryoyu sadece UI penceresinden okumuş",
      ],
      interviewQuestions: [
        "Şu ana kadar yaptığın projelerden hangisinde async veri akışı yönettin?",
        "TypeScript'i ne kadar süredir kullanıyorsun, hangi seviyede tip kuruyorsun?",
        "Bu listeleme bug'ında UI tarafını ayrı, veri tarafını ayrı nasıl ayrıştırırsın?",
      ],
      skillAreaScores: {
        ui_component: 84,
        state_interaction: 44,
        api_data_flow: 36,
        error_debugging: 42,
        typescript_safety: 32,
        code_quality: 58,
        testing: 30,
        communication: 64,
      },
    },
  },
  {
    id: "c_006",
    fullName: "Cem Aksoy",
    email: "cem.aksoy@example.com",
    experienceLevel: "Junior",
    appliedAt: "2026-05-08T19:55:00Z",
    selectedSkills: ["HTML", "CSS", "JavaScript", "Git"],
    scenario: {
      problemAnalysis: "Filter çalışmıyor.",
      debuggingApproach: "Bakar düzeltirim.",
      proposedSolution: "Kod düzeltilir.",
    },
    githubProject: {
      repoUrl: "https://github.com/cem-fake-user",
    },
    motivation: "Çalışmak istiyorum.",
    workStyleAnswers: { ws_1: 3, ws_2: 3, ws_3: 3, ws_4: 3, ws_5: 3, ws_6: 3 },
    status: "evaluated",
    evaluation: {
      segment: "D",
      overallFit: 22,
      evidenceConfidence: "LOW",
      summary:
        "Başvuru tamamlanmış ancak ortaya çıkan kanıt çok zayıf. Senaryo cevapları tek kelimelik, GitHub repo'sunda iz yok, motivasyon yüzeysel.",
      strengths: ["Başvuruyu tamamlamış"],
      risks: [
        "Senaryoya yatırım yapılmamış",
        "Frontend kanıtı yok",
        "Motivasyon ve work style yanıtları belirsiz",
      ],
      interviewQuestions: [
        "Son 6 ayda öğrendiğin frontend konularından örnek verebilir misin?",
        "Daha önce gerçekten teslim ettiğin bir frontend projesi var mı?",
      ],
      skillAreaScores: {
        ui_component: 28,
        state_interaction: 22,
        api_data_flow: 18,
        error_debugging: 22,
        typescript_safety: 18,
        code_quality: 24,
        testing: 16,
        communication: 26,
      },
    },
  },
];

/** Tek bir adayı id ile çek. Bulunamazsa undefined döner. */
export function getCandidate(id: string): CandidateApplication | undefined {
  return MOCK_CANDIDATES.find((c) => c.id === id) as
    | CandidateApplication
    | undefined;
}
