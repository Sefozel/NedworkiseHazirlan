const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const roleSlug = "product-frontend-developer";

const role = {
  title: "Product Frontend Developer",
  shortTitle: "Frontend Developer",
  stack: ["React", "TypeScript", "API", "State", "Debugging"],
  tagline: "CV'de yazan yetenekleri kanıta çeviriyoruz.",
  promise:
    "Neda karar vermez, karar vericilere açıklanabilir aday kanıt raporu sunar.",
  description:
    "Ürün ekranlarında React + TypeScript ile veri çeken, state yöneten ve hataları sorumluluk alarak çözen bir frontend geliştirici arıyoruz.",
  evaluationAreas: [
    "React component mimarisi",
    "TypeScript ve tip güvenliği",
    "REST API entegrasyonu",
    "State yönetimi",
    "Hata ve loading akışı (debugging)",
    "GitHub kanıtı",
    "Motivasyon ve rol uyumu",
  ],
};

const skillGroups = [
  {
    label: "Framework ve dil",
    skills: ["React", "TypeScript", "JavaScript", "Next.js", "Vite", "HTML", "CSS"],
  },
  {
    label: "Component ve UI",
    skills: [
      "Component",
      "Props",
      "Reusable component",
      "Responsive design",
      "Form yönetimi",
      "Routing",
    ],
  },
  {
    label: "State ve etkileşim",
    skills: [
      "State",
      "Hooks",
      "useEffect",
      "Context API",
      "Redux",
      "Zustand",
      "React Query",
    ],
  },
  {
    label: "API ve veri akışı",
    skills: [
      "REST API",
      "JSON",
      "Fetch/Axios",
      "Async/Await",
      "Pagination",
      "Filtering",
      "Sorting",
      "Authentication flow",
    ],
  },
  {
    label: "Hata yönetimi ve kalite",
    skills: [
      "Error handling",
      "Loading state",
      "Clean code",
      "Folder structure",
      "Refactoring",
      "Type safety",
    ],
  },
  {
    label: "Test ve sürüm",
    skills: [
      "Git",
      "GitHub",
      "README",
      "Jest",
      "React Testing Library",
      "Cypress",
    ],
  },
];

const skillAreas = [
  { key: "ui_component", label: "UI / Component geliştirme" },
  { key: "state_interaction", label: "State ve etkileşim yönetimi" },
  { key: "api_data_flow", label: "API ve veri akışı" },
  { key: "error_debugging", label: "Hata yönetimi / debugging" },
  { key: "typescript_safety", label: "TypeScript / kod güvenliği" },
  { key: "code_quality", label: "Kod kalitesi / mimari düzen" },
  { key: "testing", label: "Test ve kalite farkındalığı" },
  { key: "communication", label: "Teknik iletişim / ürün mantığı" },
];

const mockCandidates = [
  {
    id: "c_001",
    fullName: "Selin Yılmaz",
    email: "selin.yilmaz@example.com",
    linkedinUrl: "https://linkedin.com/in/selinyilmaz",
    githubUrl: "https://github.com/selinyilmaz",
    experienceLevel: "Mid",
    appliedAt: "2026-05-12T09:21:00Z",
    selectedSkills: ["React", "TypeScript", "REST API", "Error handling"],
    supportingSkills: ["React Query", "Testing Library"],
    scenario: {
      problemAnalysis:
        "Kategori filtresi state'i ile listenin fetch tetikleyicisi senkron değil. Eski response son state'in üzerine yazıyor olabilir.",
      debuggingApproach:
        "React DevTools ve Network sekmesiyle filter değişiminde istek sırasını doğrular, AbortController veya request id ihtiyacını kontrol ederim.",
      proposedSolution:
        "Önceki request'i iptal eder, sadece güncel filter snapshot'ına ait response'u state'e yazar ve loading/error state'ini açık modelle tutarım.",
      codeSnippet:
        "useEffect(() => {\n  const controller = new AbortController();\n  return () => controller.abort();\n}, [category]);",
    },
    githubProject: {
      repoUrl: "https://github.com/selinyilmaz/saas-product-panel",
      note: "React Query ile filtreleme, pagination ve cache yönetimi içeren ürün listeleme paneli.",
    },
    motivation:
      "SaaS ürünlerde tablo ve liste ekranlarıyla çalışıyorum. Filtreleme, sayfalama ve API state problemlerini kalıcı şekilde çözmeyi seviyorum.",
    workStyleAnswers: { ws_1: 4, ws_2: 5, ws_3: 5, ws_4: 4, ws_5: 4, ws_6: 5 },
    evaluation: {
      segment: "A",
      overallFit: 88,
      evidenceConfidence: "HIGH",
      summary:
        "React + TypeScript + API debugging tarafında güçlü ve somut kanıt sunuyor.",
      strengths: [
        "Race condition'ı doğru tanımlıyor",
        "Kalıcı request yönetimi öneriyor",
        "GitHub projesi rolle doğrudan ilişkili",
      ],
      risks: ["Test kanıtı sınırlı"],
      interviewQuestions: [
        "React Query ile aynı problemi nasıl modellerdin?",
        "Filter state'ini URL'e bağlamanın artıları neler?",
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
    supportingSkills: ["Storybook", "Design system"],
    scenario: {
      problemAnalysis:
        "Filter state ile liste arasındaki bağ doğru kurulmamış, component render akışı eski datayı göstermiş olabilir.",
      debuggingApproach:
        "Önce state değişimini ve render akışını izler, skeleton ve empty state davranışlarını ayrıştırırım.",
      proposedSolution:
        "Filter değişiminde liste durumunu loading'e alıp response sonrası günceller, component sorumluluklarını ayrıştırırım.",
    },
    githubProject: {
      repoUrl: "https://github.com/mertaydin/ui-kit-react",
      note: "Reusable component library ve Storybook dokümantasyonu.",
    },
    motivation:
      "Component sistemleri ve tasarım sistemleri ilgi alanım. Ürün ekranlarında tutarlı UI ve responsive davranış kurmayı seviyorum.",
    workStyleAnswers: { ws_1: 3, ws_2: 3, ws_3: 5, ws_4: 5, ws_5: 3, ws_6: 3 },
    evaluation: {
      segment: "B",
      overallFit: 74,
      evidenceConfidence: "MEDIUM",
      summary:
        "UI/component sezgisi güçlü; veri akışı ve debugging derinliği mülakatta netleştirilmeli.",
      strengths: ["Component ayrıştırma yaklaşımı iyi", "UI kit kanıtı var"],
      risks: ["API ve state akışı kanıtı orta seviyede"],
      interviewQuestions: [
        "Bu listeleme problemini veri akışı tarafında nasıl çözerdin?",
        "Storybook dışında hangi testleri eklersin?",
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
];

function productFrontendCandidate(input) {
  const scores = input.scores;
  const confidence = input.evidenceConfidence;
  return {
    id: input.id,
    fullName: input.fullName,
    email: input.email,
    linkedinUrl: `https://linkedin.com/in/${input.id}`,
    githubUrl: `https://github.com/${input.id}`,
    experienceLevel: input.experienceLevel,
    appliedAt: input.appliedAt,
    selectedSkills: input.selectedSkills,
    supportingSkills: input.supportingSkills ?? [],
    scenario: input.scenario,
    githubProject: {
      repoUrl: input.repoUrl ?? `https://github.com/${input.id}/neda-demo`,
      note: input.repoNote,
    },
    motivation: input.motivation,
    workStyleAnswers: input.workStyleAnswers ?? {
      ws_1: 4,
      ws_2: 4,
      ws_3: 4,
      ws_4: 4,
      ws_5: 4,
      ws_6: 4,
    },
    evaluation: {
      segment: input.segment,
      overallFit: input.overallFit,
      evidenceConfidence: confidence,
      summary: input.summary,
      strengths: input.strengths,
      risks: input.risks,
      interviewQuestions: input.interviewQuestions,
      skillAreaScores: scores,
      technicalScenarioScore: scores.error_debugging,
      skillConsistencyScore: scores.api_data_flow,
      githubEvidenceScore: Math.max(35, Math.min(90, scores.code_quality - 4)),
      motivationScore: Math.max(45, Math.min(90, scores.communication)),
      workStyleScore: Math.max(45, Math.min(90, scores.state_interaction)),
      ownershipScore: Math.max(40, Math.min(90, scores.communication - 2)),
      ownershipConfidence: confidence,
      levelFit:
        input.segment === "A"
          ? "MATCH"
          : input.segment === "B"
            ? "PARTIAL_MATCH"
            : "NEEDS_VERIFICATION",
      miniVerificationRequired: input.segment !== "A",
      miniVerificationPriority: input.segment === "C" ? "HIGH" : "MEDIUM",
      miniVerificationReason:
        input.segment === "A"
          ? ""
          : "Teknik kararların kısa görüşmede doğrulanması önerilir.",
      miniVerificationQuestions:
        input.segment === "A"
          ? []
          : ["Bu problemi ilk hangi teknik kanıtla doğrulardın?"],
    },
  };
}

const additionalProductFrontendCandidates = [
  productFrontendCandidate({
    id: "pf_strong_react_api_state",
    fullName: "Güçlü teknik cevap - React API state",
    email: "strong.frontend.state@example.com",
    experienceLevel: "Mid",
    appliedAt: "2026-05-19T14:20:00Z",
    selectedSkills: ["React", "TypeScript", "REST API", "State"],
    supportingSkills: ["React Query", "Error handling"],
    scenario: {
      problemAnalysis:
        "Kategori değiştiğinde eski response son state'in üzerine yazıyor; request sırası, filter snapshot ve cache invalidation birlikte incelenmeli.",
      debuggingApproach:
        "Network request id, React DevTools state değişimi ve cache key değerini karşılaştırırım.",
      proposedSolution:
        "Filter değişiminde request id üretir, sadece aktif filter snapshot'ına ait response'u state'e yazarım.",
      codeSnippet:
        "latestRequest.current = requestId;\nif (latestRequest.current === requestId) setItems(data);",
    },
    repoNote: "Request ordering, cache key ve loading state örnekleri içeren demo repo.",
    motivation:
      "Ürün ekranlarında veri tutarlılığı ve kullanıcıya doğru state göstermek ilgimi çekiyor.",
    segment: "A",
    overallFit: 86,
    evidenceConfidence: "HIGH",
    summary:
      "React state, REST API ve race condition ayrımını güçlü teknik kanıtla açıklıyor.",
    strengths: [
      "Request ordering problemini doğru çerçeveliyor",
      "Cache key ve filter snapshot ilişkisini görüyor",
      "Kalıcı state guard öneriyor",
    ],
    risks: ["Test otomasyonu örneği görüşmede açılabilir"],
    interviewQuestions: [
      "Bu request guard yaklaşımını React Query ile nasıl kurarsın?",
      "Stale response'u unit testte nasıl yakalarsın?",
    ],
    scores: {
      ui_component: 82,
      state_interaction: 88,
      api_data_flow: 86,
      error_debugging: 90,
      typescript_safety: 84,
      code_quality: 82,
      testing: 70,
      communication: 84,
    },
  }),
  productFrontendCandidate({
    id: "pf_qa_202605_react_api",
    fullName: "QA 202605 React API test adayı",
    email: "qa.202605.frontend@example.com",
    experienceLevel: "Junior",
    appliedAt: "2026-05-19T13:10:00Z",
    selectedSkills: ["React", "TypeScript", "REST API", "Testing Library"],
    supportingSkills: ["Jest", "Error handling"],
    scenario: {
      problemAnalysis:
        "Filtre değişiminde eski data kalıyor olabilir. API response sırası ve loading state birlikte test edilmeli.",
      debuggingApproach:
        "Mock API ile hızlı/slow response senaryosu kurar, component'in son filtreye ait datayı gösterdiğini test ederim.",
      proposedSolution:
        "Response filter değerini aktif filter ile karşılaştırır, mismatch varsa state'e yazmam.",
      codeSnippet:
        "expect(screen.getByText('Yeni kategori')).toBeInTheDocument();",
    },
    repoNote: "Testing Library ile async state ve stale response testleri.",
    motivation:
      "Frontend hatalarını testle görünür hale getirmek ve regressionsız çözmek istiyorum.",
    segment: "A",
    overallFit: 84,
    evidenceConfidence: "HIGH",
    summary:
      "Junior seviyede async state ve test yaklaşımı güçlü; regression senaryosunu somut kuruyor.",
    strengths: [
      "Mock API ile response sırası testini düşünüyor",
      "Loading/error state ayrımını açık kuruyor",
      "Test kanıtı rol beklentisiyle uyumlu",
    ],
    risks: ["Production cache stratejisi daha ileri görüşmede açılabilir"],
    interviewQuestions: [
      "Slow response testinde hangi assertion karar verdirici olur?",
      "Loading state'i error state'ten nasıl ayırırsın?",
    ],
    scores: {
      ui_component: 78,
      state_interaction: 84,
      api_data_flow: 82,
      error_debugging: 86,
      typescript_safety: 80,
      code_quality: 78,
      testing: 88,
      communication: 82,
    },
  }),
  productFrontendCandidate({
    id: "pf_ayse_demir_mid",
    fullName: "Ayşe Demir",
    email: "ayse.demir.frontend@example.com",
    experienceLevel: "Mid",
    appliedAt: "2026-05-18T15:40:00Z",
    selectedSkills: ["React", "TypeScript", "React Query", "REST API"],
    supportingSkills: ["Zustand", "Pagination"],
    scenario: {
      problemAnalysis:
        "Cache key kategori filtresini içermiyorsa eski sonuçlar yeni filtrede gösterilebilir.",
      debuggingApproach:
        "React Query key'lerini ve network payload'larını karşılaştırır, invalidation davranışını izlerim.",
      proposedSolution:
        "Query key'e filter parametresini ekler, keepPreviousData kullanımını ürün beklentisine göre ayarlarım.",
    },
    repoNote: "React Query filtreleme ve pagination örnekleri.",
    motivation:
      "Data-heavy SaaS ekranlarında cache ve state davranışını doğru modellemeyi seviyorum.",
    segment: "A",
    overallFit: 83,
    evidenceConfidence: "HIGH",
    summary:
      "React Query cache key ve API filter state ilişkisini güçlü şekilde açıklıyor.",
    strengths: [
      "Cache key problemini doğru yakalıyor",
      "Pagination/filter parametrelerini birlikte düşünüyor",
      "Kalıcı query modelleme öneriyor",
    ],
    risks: ["UI edge state testleri görüşmede doğrulanmalı"],
    interviewQuestions: [
      "keepPreviousData açıkken kullanıcıya hangi loading davranışını gösterirsin?",
      "Query key tasarımını nasıl test edersin?",
    ],
    scores: {
      ui_component: 78,
      state_interaction: 86,
      api_data_flow: 88,
      error_debugging: 82,
      typescript_safety: 80,
      code_quality: 82,
      testing: 68,
      communication: 80,
    },
  }),
  productFrontendCandidate({
    id: "pf_can_kaya_mid",
    fullName: "Can Kaya",
    email: "can.kaya.frontend@example.com",
    experienceLevel: "Mid",
    appliedAt: "2026-05-18T11:25:00Z",
    selectedSkills: ["React", "CSS", "Component", "Responsive design"],
    supportingSkills: ["Storybook", "Design system"],
    scenario: {
      problemAnalysis:
        "Liste ve kart componentleri aynı state'i farklı props yoluyla alıyor olabilir.",
      debuggingApproach:
        "Props akışını, empty/loading state varyasyonlarını ve responsive kırılımları Storybook üzerinde izlerim.",
      proposedSolution:
        "Liste state'ini tek container'da toplar, kart ve tabloya aynı normalized data modelini geçiririm.",
    },
    repoNote: "Responsive ürün kartları ve Storybook varyasyonları.",
    motivation:
      "Component sistemlerinde tutarlı veri gösterimi ve responsive kalite üzerine çalışmak istiyorum.",
    segment: "B",
    overallFit: 76,
    evidenceConfidence: "MEDIUM",
    summary:
      "Component ve UI mimarisi güçlü; API/data-flow derinliği orta seviyede.",
    strengths: [
      "Component sınırlarını iyi okuyor",
      "Storybook varyasyonlarıyla UI state kontrolü öneriyor",
    ],
    risks: ["API response sırası ve cache davranışı daha netleşmeli"],
    interviewQuestions: [
      "Aynı data kart ve tabloda farklı görünürse ilk hangi kanıtı kontrol edersin?",
      "Storybook dışında hangi integration testini eklersin?",
    ],
    scores: {
      ui_component: 88,
      state_interaction: 74,
      api_data_flow: 68,
      error_debugging: 70,
      typescript_safety: 72,
      code_quality: 82,
      testing: 60,
      communication: 78,
    },
  }),
  productFrontendCandidate({
    id: "pf_ece_arslan_junior",
    fullName: "Ece Arslan",
    email: "ece.arslan.frontend@example.com",
    experienceLevel: "Junior",
    appliedAt: "2026-05-17T16:15:00Z",
    selectedSkills: ["React", "JavaScript", "REST API", "Loading state"],
    supportingSkills: ["HTML", "CSS"],
    scenario: {
      problemAnalysis:
        "API'den cevap geç gelince loading kapanmadan eski liste görünüyor olabilir.",
      debuggingApproach:
        "Network sekmesinde istekleri izler, component state değişimini React DevTools ile takip ederim.",
      proposedSolution:
        "Filter değişince listeyi loading'e alır, response gelince günceller ve hata durumunu ayrı gösteririm.",
    },
    repoNote: "Basit React listeleme ve loading/error state örneği.",
    motivation:
      "React ile gerçek ürün ekranlarında API verisini doğru göstermek istiyorum.",
    segment: "B",
    overallFit: 72,
    evidenceConfidence: "MEDIUM",
    summary:
      "Junior için anlamlı debugging başlangıcı var; kalıcı request guard derinliği görüşmede açılmalı.",
    strengths: [
      "Loading/error state ayrımına temas ediyor",
      "Network ve React DevTools kullanmayı düşünüyor",
    ],
    risks: ["Race condition ve request ordering henüz sınırlı"],
    interviewQuestions: [
      "Eski response yeni listeyi bozarsa bunu nasıl engellersin?",
      "Loading state'i ne zaman kapatırsın?",
    ],
    scores: {
      ui_component: 72,
      state_interaction: 72,
      api_data_flow: 70,
      error_debugging: 74,
      typescript_safety: 58,
      code_quality: 66,
      testing: 48,
      communication: 74,
    },
  }),
  productFrontendCandidate({
    id: "pf_baran_celik_mid",
    fullName: "Baran Çelik",
    email: "baran.celik.frontend@example.com",
    experienceLevel: "Mid",
    appliedAt: "2026-05-17T10:30:00Z",
    selectedSkills: ["React", "TypeScript", "Zustand", "REST API"],
    supportingSkills: ["Form yönetimi", "Authentication flow"],
    scenario: {
      problemAnalysis:
        "Global store içinde eski filter değeri kalmış olabilir; API request payload'ı ile UI state karşılaştırılmalı.",
      debuggingApproach:
        "Store snapshot, request payload ve route query parametrelerini aynı akışta izlerim.",
      proposedSolution:
        "Filter state'i tek source üzerinden yönetir, request payload'ı typed modelle üretirim.",
    },
    repoNote: "Zustand store ve TypeScript modelleme örneği.",
    motivation:
      "State yönetimi ve typed frontend mimarisi üzerinde derinleşmek istiyorum.",
    segment: "B",
    overallFit: 73,
    evidenceConfidence: "MEDIUM",
    summary:
      "Store/API payload tutarlılığına temas ediyor; test ve edge case kanıtı orta seviyede.",
    strengths: [
      "Global store ve API payload ilişkisini fark ediyor",
      "TypeScript modelleme öneriyor",
    ],
    risks: ["Request ordering ve test kanıtı görüşmede açılmalı"],
    interviewQuestions: [
      "Store state ile URL query çelişirse hangisini doğru kabul edersin?",
      "Bu akışı hangi testle güvenceye alırsın?",
    ],
    scores: {
      ui_component: 70,
      state_interaction: 78,
      api_data_flow: 74,
      error_debugging: 70,
      typescript_safety: 78,
      code_quality: 76,
      testing: 55,
      communication: 72,
    },
  }),
  productFrontendCandidate({
    id: "pf_zeynep_koc_junior",
    fullName: "Zeynep Koç",
    email: "zeynep.koc.frontend@example.com",
    experienceLevel: "Junior",
    appliedAt: "2026-05-16T09:15:00Z",
    selectedSkills: ["React", "CSS", "Component", "Form yönetimi"],
    supportingSkills: ["HTML", "Responsive design"],
    scenario: {
      problemAnalysis:
        "Filtre formu değişince liste yenilenmiyor olabilir; input state ile liste state bağını kontrol ederim.",
      debuggingApproach:
        "Form submit ve onChange akışını izler, component props'larını kontrol ederim.",
      proposedSolution:
        "Filter değişiminde fetch'i tetikler, empty/loading/error state eklerim.",
    },
    repoNote: "React form ve basit API listeleme örneği.",
    motivation:
      "Form ve liste ekranlarında kullanıcı deneyimini geliştirmek istiyorum.",
    segment: "C",
    overallFit: 60,
    evidenceConfidence: "LOW",
    summary:
      "Temel React form/state farkındalığı var; API debugging ve kalıcı çözüm kanıtı sınırlı.",
    strengths: ["Input state ile liste state bağını fark ediyor"],
    risks: [
      "API response sırası ve cache davranışı yok",
      "Test kanıtı sınırlı",
    ],
    interviewQuestions: [
      "Filter değişiminde hangi request'in doğru olduğunu nasıl anlarsın?",
      "Eski verinin ekranda kalmasını hangi test yakalar?",
    ],
    scores: {
      ui_component: 66,
      state_interaction: 60,
      api_data_flow: 54,
      error_debugging: 55,
      typescript_safety: 48,
      code_quality: 58,
      testing: 35,
      communication: 64,
    },
  }),
  productFrontendCandidate({
    id: "pf_zayif_teknik_cevap",
    fullName: "Zayıf teknik cevap - frontend",
    email: "weak.frontend.answer@example.com",
    experienceLevel: "Junior",
    appliedAt: "2026-05-15T17:20:00Z",
    selectedSkills: ["React", "CSS", "JavaScript"],
    supportingSkills: ["Component"],
    scenario: {
      problemAnalysis:
        "Muhtemelen küçük bir hata vardır. Sayfayı yenileyince düzelebilir.",
      debuggingApproach:
        "Console'a bakarım ve ekipten yardım isterim. Test ortamında denerim.",
      proposedSolution:
        "Kodda gerekli düzeltmeyi yapar, tekrar kontrol ederim.",
    },
    repoUrl: "https://github.com/neda/internal-project-evidence",
    repoNote: "Public repo paylaşılmadı; teknik cevap yüzeysel kaldı.",
    motivation: "Frontend tarafında kendimi geliştirmek istiyorum.",
    segment: "C",
    overallFit: 56,
    evidenceConfidence: "LOW",
    summary:
      "Genel farkındalık var; ancak React/API debugging için somut kanıt ve çözüm derinliği sınırlı.",
    strengths: ["Yardım isteme ve test ortamında deneme farkındalığı var"],
    risks: [
      "React state, request sırası ve API kanıtı yok",
      "Kalıcı çözüm önerisi genel kaldı",
    ],
    interviewQuestions: [
      "Bu problemde ilk hangi teknik kanıta bakarsın?",
      "Eski response'un state'e yazıldığını nasıl anlarsın?",
    ],
    scores: {
      ui_component: 58,
      state_interaction: 52,
      api_data_flow: 50,
      error_debugging: 52,
      typescript_safety: 44,
      code_quality: 50,
      testing: 35,
      communication: 62,
    },
  }),
  productFrontendCandidate({
    id: "pf_omer_yildiz_mid",
    fullName: "Ömer Yıldız",
    email: "omer.yildiz.frontend@example.com",
    experienceLevel: "Mid",
    appliedAt: "2026-05-15T12:05:00Z",
    selectedSkills: ["React", "TypeScript", "REST API", "Refactoring"],
    supportingSkills: ["Folder structure", "Clean code"],
    scenario: {
      problemAnalysis:
        "Fetch logic component içinde dağılmış olabilir; filter state ve data state ayrışmadığı için eski veri kalıyor.",
      debuggingApproach:
        "Component sorumluluklarını ve custom hook içindeki dependency listesini incelerim.",
      proposedSolution:
        "Data fetching'i custom hook'a alır, dependency ve cleanup davranışını netleştiririm.",
    },
    repoNote: "Custom hook ve frontend refactoring örnekleri.",
    motivation: "Bakımı kolay React kodu ve net veri akışı kurmak istiyorum.",
    segment: "B",
    overallFit: 75,
    evidenceConfidence: "MEDIUM",
    summary:
      "Kod organizasyonu ve hook sorumluluğu güçlü; request ordering kanıtı orta seviyede.",
    strengths: [
      "Custom hook sorumluluğunu doğru konumluyor",
      "Dependency ve cleanup davranışına temas ediyor",
    ],
    risks: ["API response kanıtı daha somut açılmalı"],
    interviewQuestions: [
      "Custom hook dependency listesini nasıl test edersin?",
      "Cleanup hangi durumda yetersiz kalır?",
    ],
    scores: {
      ui_component: 74,
      state_interaction: 76,
      api_data_flow: 70,
      error_debugging: 72,
      typescript_safety: 78,
      code_quality: 84,
      testing: 58,
      communication: 76,
    },
  }),
  productFrontendCandidate({
    id: "pf_emre_sahin_mid",
    fullName: "Emre Şahin",
    email: "emre.sahin.frontend@example.com",
    experienceLevel: "Mid",
    appliedAt: "2026-05-14T09:35:00Z",
    selectedSkills: ["React", "TypeScript", "Pagination", "REST API"],
    supportingSkills: ["Sorting", "Filtering"],
    scenario: {
      problemAnalysis:
        "Pagination ve filter state aynı anda değiştiğinde eski page parametresi yeni filtreye uygulanıyor olabilir.",
      debuggingApproach:
        "Request query parametrelerini, page reset davranışını ve response metadata'yı kontrol ederim.",
      proposedSolution:
        "Filter değişince page'i resetler, query parametrelerini typed helper ile üretir ve metadata doğrulaması eklerim.",
    },
    repoNote: "Pagination/filter/sorting API entegrasyonu.",
    motivation: "Karmaşık liste ekranlarında doğru query modeli kurmayı seviyorum.",
    segment: "A",
    overallFit: 82,
    evidenceConfidence: "HIGH",
    summary:
      "Pagination, filtering ve API metadata ilişkisini güçlü şekilde açıklıyor.",
    strengths: [
      "Page reset ve filter query ilişkisini doğru yakalıyor",
      "Typed query helper öneriyor",
      "Response metadata kontrolüne temas ediyor",
    ],
    risks: ["UI regression testi görüşmede açılabilir"],
    interviewQuestions: [
      "Filter değişince page reset davranışını nasıl test edersin?",
      "Response metadata beklenenden farklıysa ne yaparsın?",
    ],
    scores: {
      ui_component: 78,
      state_interaction: 82,
      api_data_flow: 84,
      error_debugging: 82,
      typescript_safety: 82,
      code_quality: 80,
      testing: 66,
      communication: 80,
    },
  }),
];

const juniorBackendDemoCandidates = [
  productFrontendCandidate({
    id: "jb_telconet_service_state",
    fullName: "Junior Backend servis state güçlü cevap",
    email: "junior.backend.service.state@example.com",
    experienceLevel: "Junior",
    appliedAt: "2026-05-13T15:20:00Z",
    selectedSkills: ["REST API", "SQL", "Debugging", "Logs"],
    supportingSkills: ["Observability", "Data model"],
    scenario: {
      problemAnalysis:
        "Paket değişikliği sonrası API response ile DB state farklı olabilir; servis state ve log correlation birlikte kontrol edilmeli.",
      debuggingApproach:
        "Request id üzerinden logları, API response payload'ını ve ilgili DB kaydını karşılaştırırım.",
      proposedSolution:
        "Yanlış state yazan akışı bulur, state transition kontrolünü ve regression testini eklerim.",
    },
    repoNote: "REST API debugging, log correlation ve SQL state kontrol örnekleri.",
    motivation:
      "Backend servislerinde veri tutarlılığı ve log üzerinden problem ayırma becerimi geliştirmek istiyorum.",
    segment: "B",
    overallFit: 72,
    evidenceConfidence: "MEDIUM",
    summary:
      "Junior backend için servis state, log ve API response ilişkisini anlamlı şekilde kuruyor.",
    strengths: [
      "Log/API response/DB state karşılaştırmasına temas ediyor",
      "State transition kontrolünü kalıcı çözüm olarak öneriyor",
    ],
    risks: ["Idempotency/retry ve production guardrail henüz junior seviyede sınırlı"],
    interviewQuestions: [
      "API response ile DB state farklıysa ilk hangi kaydı doğru kabul edersin?",
      "Request id ile log correlation'ı nasıl kurarsın?",
    ],
    scores: {
      ui_component: 55,
      state_interaction: 70,
      api_data_flow: 74,
      error_debugging: 76,
      typescript_safety: 62,
      code_quality: 68,
      testing: 58,
      communication: 72,
    },
  }),
  productFrontendCandidate({
    id: "jb_telconet_basic_logs",
    fullName: "Junior Backend temel log/API cevap",
    email: "junior.backend.basic.logs@example.com",
    experienceLevel: "Junior",
    appliedAt: "2026-05-13T11:45:00Z",
    selectedSkills: ["REST API", "SQL", "Debugging"],
    supportingSkills: ["Logs"],
    scenario: {
      problemAnalysis:
        "Sorun API veya veritabanındaki paket bilgisinden kaynaklanıyor olabilir.",
      debuggingApproach:
        "Önce loglara ve API cevabına bakar, sonra DB kaydını kontrol ederim.",
      proposedSolution:
        "Hatalı kayıt varsa düzeltir ve tekrar aynı paket değişikliğini test ederim.",
    },
    repoNote: "Basit REST API ve SQL debugging örnekleri.",
    motivation:
      "Backend tarafında log okuyarak ve API davranışını izleyerek gelişmek istiyorum.",
    segment: "C",
    overallFit: 58,
    evidenceConfidence: "LOW",
    summary:
      "Temel log/API farkındalığı var; ancak servis state, veri modeli ve kalıcı guardrail kanıtı sınırlı.",
    strengths: ["Log, API response ve DB kaydını birlikte kontrol etmeyi düşünüyor"],
    risks: [
      "Source of truth kararı netleşmiyor",
      "Idempotency/retry ve production risk açıklaması yok",
    ],
    interviewQuestions: [
      "İlk bakacağın en temel teknik kayıt hangisi olur?",
      "API cevabı ile DB kaydı farklıysa nasıl karar verirsin?",
    ],
    scores: {
      ui_component: 48,
      state_interaction: 58,
      api_data_flow: 60,
      error_debugging: 60,
      typescript_safety: 52,
      code_quality: 55,
      testing: 42,
      communication: 62,
    },
  }),
];

const seniorRegressionCandidateIds = [
  "sr_fullstack_saas_strong",
  "sr_backend_telecom_b",
  "sr_fullstack_saas_weak",
  "sr_backend_telecom_long_generic",
  "sr_backend_telecom_short_d",
];

function scoreSet({
  technical = 60,
  debugging = 60,
  communication = 60,
  quality = 60,
  testing = 55,
}) {
  return {
    ui_component: Math.max(45, Math.min(90, technical - 8)),
    state_interaction: technical,
    api_data_flow: technical,
    error_debugging: debugging,
    typescript_safety: Math.max(45, Math.min(90, technical - 4)),
    code_quality: quality,
    testing,
    communication,
  };
}

function scenarioSnapshot({
  id,
  templateId,
  companyName,
  jobTitle,
  roleFamily,
  sector,
  seniority,
  title,
  problemContext,
  expectedStrongSignals,
  weakSignals,
}) {
  return {
    id: `${id}-package`,
    templateId,
    templateVersion: "seed-regression-v1",
    evaluationConfigVersion: "seed-regression-v1",
    selectionTagsJson: ["senior-regression", sector, roleFamily, seniority],
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    title,
    variant: "regression",
    scenarioType: "Senior Review Simulation",
    difficulty: "Senior",
    estimatedDurationMinutes: 35,
    rubricProfile: `${roleFamily}_${sector}_${seniority}`,
    companyContext:
      `${companyName}, ${sector} alanında çalışan ve production kararlarında veri tutarlılığını önemseyen bir ürün/operasyon ekibidir.`,
    problemContext,
    reportedProblemJson: [problemContext],
    candidateTask:
      "Verilen çözümü teknik lider bakışıyla değerlendir; doğru kanıtları, production riskini, hızlı fix / kalıcı çözüm ayrımını ve ekip standardını açıkla.",
    answerFieldsJson: [
      "Çözümde doğru bulduğun noktalar",
      "Eksik/riskli gördüğün noktalar",
      "Production’a almadan önce ne isterdin?",
      "Junior/Mid geliştiriciye nasıl feedback verirdin?",
      "Kalıcı çözüm veya ekip standardı önerin nedir?",
    ],
    measuredSkillAreasJson: [
      "Problem framing",
      "Technical evidence",
      "Production readiness",
      "Decision ownership",
      "Team guardrail",
    ],
    testedSkillsJson: [
      "REST API",
      "Data consistency",
      "Debugging",
      "Reliability",
      "Technical leadership",
    ],
    supportingSkillsJson: ["Communication", "Code review"],
    expectedStrongSignalsJson: expectedStrongSignals,
    weakSignalsJson: weakSignals,
    followUpQuestionsJson: [
      "Hangi kaydı doğru kabul edersin?",
      "Hangi kanıt kök nedeni ayırır?",
      "Hangi durumda rollback veya ek kanıt istersin?",
    ],
    companyExplanation:
      "Bu seed senaryosu NEDA senior regression kontrolleri için kalıcı olarak oluşturulur.",
    seniorReviewCaseJson: {
      caseTitle: title,
      caseContext: problemContext,
      juniorOrMidSolution: {
        authorLevel: "Mid",
        summary:
          "Geliştirici hızlı kontrol ve test öneriyor; teknik liderden production riskleri ve kalıcı guardrail bekleniyor.",
        answerSections: [
          {
            label: "Önerilen hızlı çözüm",
            value: "Cache temizlenir, endpoint tekrar denenir ve test ortamında kontrol edilir.",
          },
          {
            label: "Eksik kalan alan",
            value:
              "Source of truth, idempotency/retry, rollback ve kalıcı ekip standardı yeterince net değildir.",
          },
        ],
      },
      knownIssuesForEvaluator: weakSignals,
      reviewInstructions: [
        "Teknik kanıt sırasını ve production karar sahiplenmesini değerlendir.",
        "Genel iletişim cümlelerini teknik kanıt yerine sayma.",
      ],
    },
    jobAnalysis: {
      id: `${id}-job`,
      jobTitle,
      roleFamily,
      seniority,
      companyName,
      sector,
      productType: sector === "SaaS" ? "B2B SaaS platform" : "Telecom service platform",
    },
  };
}

function demoAnalysisOutput({
  companyName,
  sector,
  productType,
  targetUsers,
  roleFamily,
  seniority,
  candidateTimeLimit,
  businessProblems,
  criticalSkillAreas,
  testedSkills,
  supportingSkills,
  recommendedScenarioType,
  scenarioBriefText,
}) {
  return {
    companyContextSummary:
      `${companyName}, ${sector} alanında ${productType} geliştiren; hedef kullanıcı olarak ${targetUsers} kitlesine odaklanan bir demo bağlamıdır.`,
    roleFamily,
    seniority,
    criticalSkillAtlasAreas: criticalSkillAreas,
    recommendedDuration: candidateTimeLimit,
    businessProblems,
    testedSkillRecommendations: testedSkills,
    supportingSkillRecommendations: supportingSkills,
    recommendedScenarioType,
    scenarioBriefText,
    customScenarioIncluded: false,
  };
}

function demoScenarioBrief({
  companyName,
  sector,
  productType,
  targetUsers,
  roleFamily,
  seniority,
  jobTitle,
  candidateTimeLimit,
  scenarioPreference,
  recommendedScenarioType,
  scenarioContext,
  problemContext,
  measuredSkillAreas,
  testedSkills,
  supportingSkills,
  expectedSignals,
  followUpDirections,
  successDefinition,
}) {
  return {
    companyName,
    sector,
    productType,
    targetUsers,
    roleFamily,
    seniority,
    jobTitle,
    candidateTimeLimit,
    scenarioPreference,
    recommendedScenarioType,
    scenarioContext,
    problemContext,
    measuredSkillAreas,
    testedSkills,
    supportingSkills,
    expectedSignals,
    followUpDirections,
    successDefinition,
  };
}

function buildDemoJobAnalysisData(companyProfile, input) {
  const analysisOutput = demoAnalysisOutput({
    companyName: companyProfile.companyName,
    sector: companyProfile.sector,
    productType: companyProfile.productType,
    targetUsers: companyProfile.targetUsers,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    candidateTimeLimit: input.candidateTimeLimit,
    businessProblems: input.businessProblems,
    criticalSkillAreas: input.criticalSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
    recommendedScenarioType: input.recommendedScenarioType,
    scenarioBriefText: input.scenarioContext,
  });
  const scenarioBrief = demoScenarioBrief({
    companyName: companyProfile.companyName,
    sector: companyProfile.sector,
    productType: companyProfile.productType,
    targetUsers: companyProfile.targetUsers,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    jobTitle: input.jobTitle,
    candidateTimeLimit: input.candidateTimeLimit,
    scenarioPreference: input.scenarioPreference,
    recommendedScenarioType: input.recommendedScenarioType,
    scenarioContext: input.scenarioContext,
    problemContext: input.businessProblems,
    measuredSkillAreas: input.criticalSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
    expectedSignals: input.expectedSignals,
    followUpDirections: input.followUpDirections,
    successDefinition: input.successDefinition,
  });

  return {
    companyProfileId: companyProfile.id,
    jobTitle: input.jobTitle,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    jobPostText: input.jobPostText,
    firstMonthResponsibilities: input.firstMonthResponsibilities,
    successDefinition: input.successDefinition,
    techStack: JSON.stringify(input.techStack),
    mustHaveSkills: JSON.stringify(input.mustHaveSkills),
    niceToHaveSkills: JSON.stringify(input.niceToHaveSkills),
    criticalSkillAreas: JSON.stringify(input.criticalSkillAreas),
    evaluationPriorities: JSON.stringify(input.evaluationPriorities),
    analysisDepth: input.analysisDepth,
    candidateTimeLimit: input.candidateTimeLimit,
    scenarioPreference: input.scenarioPreference,
    wantsCustomScenario: false,
    analysisOutputJson: JSON.stringify(analysisOutput),
    scenarioBriefJson: JSON.stringify(scenarioBrief),
  };
}

function parseSeedJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function createDemoScenarioPackage(jobAnalysis, companyProfile) {
  const scenarioBrief = parseSeedJson(jobAnalysis.scenarioBriefJson, {});
  const isSenior = jobAnalysis.seniority === "Senior";
  const problemContext =
    typeof scenarioBrief.scenarioContext === "string"
      ? scenarioBrief.scenarioContext
      : jobAnalysis.successDefinition;
  const reportedProblemJson = Array.isArray(scenarioBrief.problemContext)
    ? scenarioBrief.problemContext
    : [problemContext];
  const measuredSkillAreasJson = Array.isArray(scenarioBrief.measuredSkillAreas)
    ? scenarioBrief.measuredSkillAreas
    : parseSeedJson(jobAnalysis.criticalSkillAreas, []);
  const testedSkillsJson = Array.isArray(scenarioBrief.testedSkills)
    ? scenarioBrief.testedSkills
    : parseSeedJson(jobAnalysis.mustHaveSkills, []);
  const supportingSkillsJson = Array.isArray(scenarioBrief.supportingSkills)
    ? scenarioBrief.supportingSkills
    : parseSeedJson(jobAnalysis.niceToHaveSkills, []);
  const expectedStrongSignalsJson = Array.isArray(scenarioBrief.expectedSignals)
    ? scenarioBrief.expectedSignals
    : [];
  const followUpQuestionsJson = Array.isArray(scenarioBrief.followUpDirections)
    ? scenarioBrief.followUpDirections
    : [];
  const seniorReviewCaseJson = isSenior
    ? JSON.stringify({
        caseTitle: `${companyProfile.companyName} — ${jobAnalysis.jobTitle}`,
        caseContext: problemContext,
        juniorOrMidSolution: {
          authorLevel: "Mid",
          summary:
            "Demo seed senaryosunda hızlı kontrol önerisi vardır; senior adaydan production riski ve kalıcı karar gerekçesi beklenir.",
          answerSections: [
            {
              label: "Hızlı çözüm önerisi",
              value:
                "Servis veya cache yeniden denenir ve problem test ortamında kontrol edilir.",
            },
            {
              label: "Senior doğrulama alanı",
              value:
                "Source of truth, rollback/reconciliation, idempotency/retry ve production guardrail kararları netleşmelidir.",
            },
          ],
        },
        knownIssuesForEvaluator: [
          "Genel kontrol cümleleri teknik kanıt yerine sayılmamalıdır.",
        ],
        reviewInstructions: [
          "Adayın teknik kanıt sırasını ve karar sahiplenmesini değerlendir.",
        ],
      })
    : undefined;
  const now = new Date();
  const scenarioMode = isSenior
    ? "SENIOR_REVIEW_SIMULATION"
    : "STANDARD_SCENARIO";
  const title =
    typeof scenarioBrief.recommendedScenarioType === "string"
      ? scenarioBrief.recommendedScenarioType
      : `${jobAnalysis.jobTitle} demo senaryosu`;
  const scenarioType =
    typeof scenarioBrief.scenarioPreference === "string"
      ? scenarioBrief.scenarioPreference
      : jobAnalysis.scenarioPreference;
  const difficulty = isSenior ? "Senior" : jobAnalysis.seniority;
  const estimatedDurationMinutes = isSenior ? 35 : 12;
  const candidateTask = isSenior
    ? "Verilen çözümü teknik lider bakışıyla değerlendir; doğru kanıtları, production riskini ve kalıcı çözüm kararını açıkla."
    : "Verilen problemi teknik kanıtlarla ayrıştır; nasıl debug edeceğini ve kalıcı çözümünü açıkla.";
  const answerFieldsJson = isSenior
    ? [
        "Doğru bulduğun teknik noktalar",
        "Eksik veya riskli gördüğün kararlar",
        "Production öncesi hangi kanıtı isterdin?",
        "Kalıcı çözüm veya ekip standardı önerin nedir?",
      ]
    : [
        "Problemin olası nedeni",
        "Debug yaklaşımın",
        "Kalıcı çözüm önerin",
      ];
  const companyContext =
    `${companyProfile.companyName}, ${companyProfile.sector} alanında ${companyProfile.productType} bağlamında demo değerlendirme yürütür.`;
  const rubricProfile = `${jobAnalysis.roleFamily}_${companyProfile.sector}_${jobAnalysis.seniority}`;
  const companyExplanation =
    "Bu kayıt, NEDA demo seed akışında job analysis, scenario suggestion, scenario package ve aday rapor ilişkilerini stabil tutmak için oluşturulur.";
  const suggestion = await prisma.scenarioSuggestion.create({
    data: {
      jobAnalysisId: jobAnalysis.id,
      variant: "seed-demo",
      scenarioMode,
      title,
      scenarioType,
      difficulty,
      estimatedDurationMinutes,
      companyContext,
      problemContext,
      reportedProblemJson: JSON.stringify(reportedProblemJson),
      candidateTask,
      answerFieldsJson: JSON.stringify(answerFieldsJson),
      measuredSkillAreasJson: JSON.stringify(measuredSkillAreasJson),
      testedSkillsJson: JSON.stringify(testedSkillsJson),
      supportingSkillsJson: JSON.stringify(supportingSkillsJson),
      expectedStrongSignalsJson: JSON.stringify(expectedStrongSignalsJson),
      weakSignalsJson: JSON.stringify([]),
      followUpQuestionsJson: JSON.stringify(followUpQuestionsJson),
      rubricProfile,
      companyExplanation,
      seniorReviewCaseJson,
      isSelected: true,
      selectedAt: now,
    },
  });

  return prisma.scenarioPackage.create({
    data: {
      jobAnalysisId: jobAnalysis.id,
      sourceScenarioSuggestionId: suggestion.id,
      status: "READY",
      title,
      variant: suggestion.variant,
      scenarioMode,
      scenarioType,
      difficulty,
      estimatedDurationMinutes,
      companyContext,
      problemContext,
      reportedProblemJson: JSON.stringify(reportedProblemJson),
      candidateTask,
      answerFieldsJson: JSON.stringify(answerFieldsJson),
      measuredSkillAreasJson: JSON.stringify(measuredSkillAreasJson),
      testedSkillsJson: JSON.stringify(testedSkillsJson),
      supportingSkillsJson: JSON.stringify(supportingSkillsJson),
      expectedStrongSignalsJson: JSON.stringify(expectedStrongSignalsJson),
      weakSignalsJson: JSON.stringify([]),
      followUpQuestionsJson: JSON.stringify(followUpQuestionsJson),
      rubricProfile,
      companyExplanation,
      seniorReviewCaseJson,
      candidatePreviewJson: JSON.stringify({
        companyName: companyProfile.companyName,
        jobTitle: jobAnalysis.jobTitle,
        scenarioContext: problemContext,
        reportedProblems: reportedProblemJson,
        answerFields: answerFieldsJson,
        scenarioMode,
      }),
      companyEvidenceJson: JSON.stringify({
        measuredSkillAreas: measuredSkillAreasJson,
        testedSkills: testedSkillsJson,
        supportingSkills: supportingSkillsJson,
        expectedStrongSignals: expectedStrongSignalsJson,
      }),
      preparedAt: now,
      publishedAt: now,
    },
  });
}

function withJobAnalysisLink(candidate, jobAnalysis, companyProfile, scenarioPackage) {
  const scenarioPackageSnapshot = candidate.scenarioPackageSnapshot
    ? {
        ...candidate.scenarioPackageSnapshot,
        id: scenarioPackage?.id ?? candidate.scenarioPackageSnapshot.id,
        jobAnalysis: {
          ...candidate.scenarioPackageSnapshot.jobAnalysis,
          id: jobAnalysis.id,
          jobTitle: jobAnalysis.jobTitle,
          roleFamily: jobAnalysis.roleFamily,
          seniority: jobAnalysis.seniority,
          companyName: companyProfile.companyName,
          sector: companyProfile.sector,
          productType: companyProfile.productType,
        },
      }
    : candidate.scenarioPackageSnapshot;

  return {
    ...candidate,
    companyProfileId: companyProfile.id,
    jobAnalysisId: jobAnalysis.id,
    scenarioPackageId: scenarioPackage?.id,
    scenarioPackageSnapshot,
  };
}

function seniorRubricDebug({
  evidenceDensity,
  hardTechnicalAnchorCount,
  overallAnswerClass,
  followUpSeverity,
  strongSignals,
  weakSignals,
  missingSignals,
  longGenericCapApplied = false,
  weakMixedGenericCapApplied = false,
  scoreCapsApplied = false,
  scoreCapReason,
}) {
  return {
    shortAnswerCalibration: {
      evidenceDensityOverall: evidenceDensity,
      hardTechnicalAnchorCount,
      overallAnswerClass,
      longButGenericDetected: overallAnswerClass === "long_generic",
      shortButStrongDetected: overallAnswerClass === "short_precise",
      scoreCapsApplied,
      scoreCapReason,
      followUpSeverity,
    },
    detectedSignals: {
      strongSignals,
      weakSignals,
      missingSignals,
    },
    seniorScoreBreakdown: {
      problemFraming: evidenceDensity === "high" ? 88 : evidenceDensity === "medium" ? 72 : 50,
      evidenceQuality: hardTechnicalAnchorCount >= 5 ? 90 : hardTechnicalAnchorCount >= 2 ? 68 : 42,
      productionReadiness: hardTechnicalAnchorCount >= 5 ? 88 : hardTechnicalAnchorCount >= 2 ? 62 : 38,
      decisionOwnership: hardTechnicalAnchorCount >= 4 ? 86 : hardTechnicalAnchorCount >= 2 ? 64 : 40,
      teamGuardrail: hardTechnicalAnchorCount >= 4 ? 82 : 58,
    },
    capsApplied: scoreCapReason ? [{ reason: scoreCapReason }] : [],
    longGenericCapApplied,
    weakMixedGenericCapApplied,
    skillContext: {
      testedSkills: ["REST API", "Data consistency", "Debugging", "Reliability"],
      supportingSkills: ["Technical communication", "Code review"],
    },
  };
}

const seniorRegressionCandidates = [
  {
    id: "sr_fullstack_saas_strong",
    fullName: "sefa özel Güçlü Senior Fullstack / SaaS aday cevabı",
    email: "senior.fullstack.strong@example.com",
    linkedinUrl: "https://linkedin.com/in/neda-senior-fullstack-strong",
    githubUrl: "https://github.com/neda/senior-fullstack-strong",
    experienceLevel: "Senior",
    appliedAt: "2026-05-20T10:00:00Z",
    selectedSkills: ["React", "TypeScript", "REST API", "State"],
    supportingSkills: ["Data consistency", "Reliability", "Code review"],
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageSnapshot: scenarioSnapshot({
      id: "sr-fullstack-saas-strong",
      templateId: "senior-fullstack-saas-billing-permission",
      companyName: "CoreOps",
      jobTitle: "Senior Fullstack Developer",
      roleFamily: "Fullstack",
      sector: "SaaS",
      seniority: "Senior",
      title: "Billing plan, feature flag ve permission state tutarsızlığı",
      problemContext:
        "Yeni billing plan migration sonrası bazı kullanıcılarda feature flag açık görünürken API permission endpoint eski yetki durumunu döndürüyor.",
      expectedStrongSignals: [
        "billing plan / permission source of truth",
        "API permission contract",
        "feature flag etkisi",
        "rollback",
        "reconciliation",
        "audit/correlation id",
        "monitoring / guardrail",
      ],
      weakSignals: ["Sadece cache temizliği yeterli değildir."],
    }),
    dynamicScenarioAnswers: [
      {
        label: "Çözümde doğru bulduğun noktalar",
        value:
          "Frontend semptomunu cache veya UI bug gibi ele almak yerine billing plan, permission state ve feature flag ilişkisini birlikte kontrol ederim.",
      },
      {
        label: "Eksik/riskli gördüğün noktalar",
        value:
          "Önce source of truth netleşmeli: billing plan kaydı mı, entitlement servisi mi, API permission contract mı karar verdirici olacak? Log, API response, DB state ve audit/correlation id ile kanıt sırası kurulmadan rollout güvenli olmaz.",
      },
      {
        label: "Production’a almadan önce ne isterdin?",
        value:
          "Migration/backfill etkisi, backward compatibility, rollback koşulu ve reconciliation job planı netleşsin isterim. Feature flag açıldıysa eski plan gören kullanıcıların etkisi monitoring ile izlenmeli.",
      },
      {
        label: "Junior/Mid geliştiriciye feedback",
        value:
          "Cache temizliği hızlı bir deneme olabilir ama kalıcı çözüm için permission contract ve billing plan source of truth kararını dokümante etmesini isterim.",
      },
      {
        label: "Kalıcı çözüm veya ekip standardı",
        value:
          "Entitlement değişiklikleri için contract test, audit log, correlation id, reconciliation ve rollback checklist’i ekip standardı olur.",
      },
    ],
    dynamicFollowUpAnswers: [
      {
        question: "Hangi kayıt source of truth olmalı?",
        answer:
          "Entitlement/permission servisinin normalized state’i karar verdirici olmalı; billing plan migration kaydı ve API response bu state ile reconcile edilmeli.",
      },
    ],
    scenario: {
      problemAnalysis:
        "Permission state, feature flag ve billing plan tutarsızlığı production rollout problemi olarak ele alınmalı.",
      debuggingApproach:
        "API permission response, DB entitlement kaydı, billing migration logu, audit/correlation id ve feature flag event sırasını karşılaştırırım.",
      proposedSolution:
        "Source of truth kararı, rollback koşulu, reconciliation job ve monitoring guardrail ile kalıcı düzeltme planlarım.",
    },
    githubProject: {
      repoUrl: "https://github.com/neda/internal-project-evidence",
      note:
        "Public repo yok; aday entitlement migration, rollout ve audit/correlation id kararlarını yazılı cevapta örneklendirdi.",
    },
    motivation:
      "SaaS platformlarda entitlement ve billing state tutarlılığını production riski olarak yönetmeyi önemsiyorum.",
    workStyleAnswers: { ws_1: 5, ws_2: 5, ws_3: 4, ws_4: 5, ws_5: 5, ws_6: 5 },
    evaluation: {
      segment: "A",
      overallFit: 91,
      evidenceConfidence: "MEDIUM",
      summary:
        "Senior Fullstack/SaaS bağlamında permission state, feature flag ve billing plan ilişkisini güçlü teknik kanıtlarla ele alıyor.",
      strengths: [
        "source of truth ve API permission contract kararını bağlamsal kuruyor",
        "rollback ve reconciliation production planına bağlanıyor",
        "audit/correlation id ve monitoring guardrail öneriyor",
      ],
      risks: [
        "GitHub/proje katkısı otomatik doğrulanmadı; gerçek proje veya incident örneği görüşmede teyit edilmeli",
      ],
      interviewQuestions: [
        "Permission state, feature flag ve billing plan birbirini tutmuyorsa hangi kaydı doğru kabul edersin?",
        "Hangi durumda rollback, hangi durumda reconciliation job seçerdin?",
        "Bu rollout için hangi monitoring ve guardrail’i zorunlu görürdün?",
      ],
      skillAreaScores: scoreSet({
        technical: 90,
        debugging: 92,
        communication: 88,
        quality: 88,
        testing: 78,
      }),
      technicalScenarioScore: 92,
      skillConsistencyScore: 86,
      githubEvidenceScore: 62,
      motivationScore: 82,
      workStyleScore: 90,
      ownershipScore: 88,
      ownershipConfidence: "MEDIUM",
      levelFit: "MATCH",
      miniVerificationRequired: true,
      miniVerificationPriority: "MEDIUM",
      miniVerificationReason:
        "Güçlü yazılı kararlar gerçek proje/incident örneğiyle doğrulanmalı.",
      miniVerificationQuestions: [
        "Bu kararı gerçek bir production incident içinde nasıl uyguladığını anlatır mısın?",
      ],
      rubricDebugJson: seniorRubricDebug({
        evidenceDensity: "high",
        hardTechnicalAnchorCount: 8,
        overallAnswerClass: "long_strong",
        followUpSeverity: "soft",
        strongSignals: [
          "source of truth ve permission contract açık",
          "rollback ve reconciliation production planına bağlanıyor",
          "audit/correlation id ile izlenebilirlik kuruyor",
        ],
        weakSignals: ["GitHub/proje katkısı otomatik doğrulanmadı"],
        missingSignals: ["Gerçek incident örneği görüşmede doğrulanmalı"],
      }),
    },
  },
  {
    id: "sr_backend_telecom_b",
    fullName: "Sefa Özel senior backend telecom",
    email: "senior.backend.telecom@example.com",
    linkedinUrl: "https://linkedin.com/in/neda-senior-backend-telecom",
    githubUrl: "https://github.com/neda/senior-backend-telecom",
    experienceLevel: "Senior",
    appliedAt: "2026-05-20T09:30:00Z",
    selectedSkills: ["REST API", "Debugging", "TypeScript", "Clean code"],
    supportingSkills: ["Data model", "Reliability"],
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageSnapshot: scenarioSnapshot({
      id: "sr-backend-telecom-b",
      templateId: "senior-backend-telecom-service-state",
      companyName: "TelcoNet",
      jobTitle: "Senior Backend Developer",
      roleFamily: "Backend",
      sector: "Telecom",
      seniority: "Senior",
      title: "Paket değişikliği sonrası servis state ve veri modeli tutarsızlığı",
      problemContext:
        "Paket değişikliği sonrası bazı abonelerde servis state güncellenmiş görünürken veri modeli ve API response farklı durum döndürüyor.",
      expectedStrongSignals: [
        "service state",
        "API response",
        "data model",
        "log evidence",
        "retry/idempotency",
      ],
      weakSignals: [
        "Kaynak sistem ve idempotency/retry kararı tam netleşmeyebilir.",
      ],
    }),
    dynamicScenarioAnswers: [
      {
        label: "Problem çerçevesi",
        value:
          "Servis state, API response ve veri modeli aynı paketi göstermiyorsa tek ekran hatası değil, backend consistency problemi olarak ele alırım.",
      },
      {
        label: "Kanıt yaklaşımı",
        value:
          "İlk olarak request log, API response, servis state event’i ve data model kaydını karşılaştırırım. Hızlı çözüm için cache/state refresh denenebilir.",
      },
      {
        label: "Risk ve kalıcı çözüm",
        value:
          "Kalıcı çözümde kaynak sistem ve event ordering netleşmeli. Retry/idempotency ve production monitoring tarafını görüşmede daha detaylandırmam gerekir.",
      },
    ],
    dynamicFollowUpAnswers: [
      {
        question: "Hızlı çözüm / kalıcı çözüm ayrımı",
        answer:
          "Hızlı çözüm servis state refresh olabilir; kalıcı çözüm event ordering ve retry davranışını düzeltmek olmalı.",
      },
    ],
    scenario: {
      problemAnalysis:
        "Servis state, log, API response ve veri modeli arasında consistency problemi var.",
      debuggingApproach:
        "Request loglarını, API response’u ve data model kaydını karşılaştırır; event ordering ihtimalini kontrol ederim.",
      proposedSolution:
        "Hızlı refresh geçici olabilir; kalıcı çözümde retry/idempotency ve state transition standardı netleşmeli.",
    },
    githubProject: {
      repoUrl: "https://github.com/neda/internal-project-evidence",
      note:
        "Public repo yok; aday servis state ve veri modeli tutarlılığına yazılı cevapta temas etti.",
    },
    motivation:
      "Telecom backend sistemlerinde servis state tutarlılığı ve operasyonel güvenilirlik ilgimi çekiyor.",
    workStyleAnswers: { ws_1: 4, ws_2: 4, ws_3: 4, ws_4: 4, ws_5: 3, ws_6: 4 },
    evaluation: {
      segment: "B",
      overallFit: 74,
      evidenceConfidence: "MEDIUM",
      summary:
        "Backend/Telecom bağlamında servis state, log, API response ve veri modeli ilişkisini fark ediyor; bazı senior kararlar görüşmede netleşmeli.",
      strengths: [
        "service state, log, API response ve data model ilişkisini görüyor",
        "hızlı çözüm / kalıcı çözüm ayrımına temas ediyor",
      ],
      risks: [
        "source of truth kararı tam net değil",
        "idempotency/retry ve production risk kararları görüşmede açılmalı",
      ],
      interviewQuestions: [
        "Servis state ile veri modeli farklı görünüyorsa hangi iki teknik kanıtı önce karşılaştırırsın?",
        "Aynı paket değişikliği event’i tekrar gelirse idempotency veya retry kontrolünü nasıl kurarsın?",
      ],
      skillAreaScores: scoreSet({
        technical: 74,
        debugging: 76,
        communication: 74,
        quality: 72,
        testing: 64,
      }),
      technicalScenarioScore: 76,
      skillConsistencyScore: 70,
      githubEvidenceScore: 55,
      motivationScore: 75,
      workStyleScore: 76,
      ownershipScore: 68,
      ownershipConfidence: "MEDIUM",
      levelFit: "PARTIAL_MATCH",
      miniVerificationRequired: true,
      miniVerificationPriority: "MEDIUM",
      miniVerificationReason:
        "Senior backend kararları için source of truth ve idempotency/retry açılmalı.",
      miniVerificationQuestions: [
        "Paket değişikliği event’i duplicate gelirse state’i nasıl korursun?",
      ],
      rubricDebugJson: seniorRubricDebug({
        evidenceDensity: "medium",
        hardTechnicalAnchorCount: 2,
        overallAnswerClass: "medium_evidence",
        followUpSeverity: "soft",
        strongSignals: [
          "service state, log, API response ve data model ilişkisini görüyor",
          "hızlı çözüm / kalıcı çözüm ayrımına temas ediyor",
        ],
        weakSignals: [
          "source of truth kararı tam net değil",
          "idempotency/retry ve production risk kararları görüşmede açılmalı",
        ],
        missingSignals: ["reconciliation veya rollback koşulu sınırlı"],
      }),
    },
  },
  {
    id: "sr_fullstack_saas_weak",
    fullName: "sefa özel senior fullstack SaaS zayıf/yüzeysel",
    email: "senior.fullstack.weak@example.com",
    linkedinUrl: "https://linkedin.com/in/neda-senior-fullstack-weak",
    githubUrl: "https://github.com/neda/senior-fullstack-weak",
    experienceLevel: "Senior",
    appliedAt: "2026-05-20T09:00:00Z",
    selectedSkills: ["React", "TypeScript", "REST API", "Debugging"],
    supportingSkills: ["Communication"],
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageSnapshot: scenarioSnapshot({
      id: "sr-fullstack-saas-weak",
      templateId: "senior-fullstack-saas-billing-permission",
      companyName: "CoreOps",
      jobTitle: "Senior Fullstack Developer",
      roleFamily: "Fullstack",
      sector: "SaaS",
      seniority: "Senior",
      title: "Billing plan, feature flag ve permission state tutarsızlığı",
      problemContext:
        "Feature flag açıkken bazı kullanıcılarda billing plan ve permission state farklı görünür.",
      expectedStrongSignals: [
        "source of truth",
        "API permission contract",
        "rollback/reconciliation",
      ],
      weakSignals: [
        "Genel frontend/backend kontrolü senior karar kanıtı için yeterli değildir.",
      ],
    }),
    dynamicScenarioAnswers: [
      {
        label: "Problem analizi",
        value:
          "Cache temizliği işe yarayabilir. Frontend ve backend birlikte kontrol edilmeli.",
      },
      {
        label: "İnceleme yaklaşımı",
        value:
          "Test ortamında dener, API ve frontend tarafına bakar, ekip ile birlikte review yaparım.",
      },
      {
        label: "Çözüm",
        value:
          "Gerekirse flag kapatılır ve ilgili endpoint tekrar kontrol edilir. Sonra ekipçe kalıcı çözüm konuşulur.",
      },
    ],
    dynamicFollowUpAnswers: [
      {
        question: "Hangi kanıt karar verdirici olur?",
        answer:
          "Backend cevabına ve frontend state’e bakarım; detayını testte görmem gerekir.",
      },
    ],
    scenario: {
      problemAnalysis:
        "Frontend ve backend arasında tutarsızlık olabilir. Cache temizliği denenebilir.",
      debuggingApproach:
        "API ve frontend birlikte kontrol edilmeli, test ortamında tekrar denenmeli.",
      proposedSolution:
        "Ekiple review yapıp uygun çözümü uygularım.",
    },
    githubProject: {
      repoUrl: "https://github.com/neda/internal-project-evidence",
      note:
        "Public repo yok; yazılı cevapta senior teknik kanıt sınırlı kaldı.",
    },
    motivation:
      "Fullstack rollerde ürün problemlerini ekipçe çözmeyi seviyorum.",
    workStyleAnswers: { ws_1: 5, ws_2: 5, ws_3: 5, ws_4: 5, ws_5: 5, ws_6: 5 },
    evaluation: {
      segment: "C",
      overallFit: 57,
      evidenceConfidence: "LOW",
      summary:
        "Problemi genel düzeyde fark ediyor; senior seviyede beklenen source of truth, kanıt sırası ve rollback/reconciliation kararları sınırlı.",
      strengths: [
        "frontend/backend etkisini birlikte düşünmeye çalışıyor",
      ],
      risks: [
        "source of truth, API permission contract ve veri sahibi net değil",
        "log/API/DB kanıt sırası somutlaşmıyor",
        "rollback ve reconciliation kararı yok",
      ],
      interviewQuestions: [
        "Permission state tutarsızlığında hangi kaydı doğru kabul edersin?",
        "İlk iki somut teknik kanıtın ne olurdu?",
      ],
      skillAreaScores: scoreSet({
        technical: 55,
        debugging: 58,
        communication: 68,
        quality: 55,
        testing: 52,
      }),
      technicalScenarioScore: 52,
      skillConsistencyScore: 54,
      githubEvidenceScore: 40,
      motivationScore: 68,
      workStyleScore: 85,
      ownershipScore: 72,
      ownershipConfidence: "LOW",
      levelFit: "NEEDS_VERIFICATION",
      miniVerificationRequired: true,
      miniVerificationPriority: "HIGH",
      miniVerificationReason:
        "Yazılı cevap düşük kanıtlı; senior kararlar görüşmede doğrulanmalı.",
      miniVerificationQuestions: [
        "Bu problemde ilk iki teknik kanıtın ne olurdu?",
        "Hangi kayıt source of truth olurdu?",
      ],
      rubricDebugJson: seniorRubricDebug({
        evidenceDensity: "low",
        hardTechnicalAnchorCount: 0,
        overallAnswerClass: "short_generic",
        followUpSeverity: "required",
        scoreCapsApplied: true,
        scoreCapReason: "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP",
        weakMixedGenericCapApplied: true,
        strongSignals: ["frontend/backend etkisini birlikte düşünmeye çalışıyor"],
        weakSignals: [
          "Source of truth, rollback ve reconciliation somutlaşmıyor",
          "Teknik kanıtlar genel kontrol seviyesinde kalıyor",
        ],
        missingSignals: [
          "API permission contract",
          "log/API/DB kanıt sırası",
          "rollback/reconciliation",
        ],
      }),
    },
  },
  {
    id: "sr_backend_telecom_long_generic",
    fullName: "sefa özel genel uzun cevap",
    email: "senior.backend.long@example.com",
    linkedinUrl: "https://linkedin.com/in/neda-senior-backend-long",
    githubUrl: "https://github.com/neda/senior-backend-long",
    experienceLevel: "Senior",
    appliedAt: "2026-05-20T08:30:00Z",
    selectedSkills: ["REST API", "Debugging", "Clean code", "TypeScript"],
    supportingSkills: ["Team communication"],
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageSnapshot: scenarioSnapshot({
      id: "sr-backend-telecom-long",
      templateId: "senior-backend-telecom-service-state",
      companyName: "TelcoNet",
      jobTitle: "Senior Backend Developer",
      roleFamily: "Backend",
      sector: "Telecom",
      seniority: "Senior",
      title: "Servis state ve veri modeli tutarsızlığı",
      problemContext:
        "Paket değişikliği sonrası servis state, API response ve veri modeli farklı sonuçlar gösterebiliyor.",
      expectedStrongSignals: [
        "service state",
        "API response",
        "data model",
        "idempotency/retry",
      ],
      weakSignals: ["Uzun anlatım somut teknik kanıt yerine geçmez."],
    }),
    dynamicScenarioAnswers: [
      {
        label: "Uzun değerlendirme",
        value:
          "Öncelikle konuyu ekiplerle birlikte değerlendiririm. Kullanıcı etkisini anlamak, test ortamında denemek, gerekirse ilgili servisleri kontrol etmek ve herkesle konuşmak gerekir. Bu tarz durumlarda sakin kalmak, problemi parçalara ayırmak, süreçleri gözden geçirmek, iletişimi güçlü tutmak ve çözümü kontrollü şekilde yapmak önemlidir. İlgili ekiplerden bilgi alır, analiz eder, sonra kalıcı çözüm için plan yaparım.",
      },
      {
        label: "Çözüm önerisi",
        value:
          "Genel olarak loglara bakılır, servisler kontrol edilir, test yapılır ve gerekirse rollback düşünülür. Ama hangi kaydın doğru olduğu ortamda netleşir.",
      },
    ],
    dynamicFollowUpAnswers: [
      {
        question: "Somut kanıt nedir?",
        answer:
          "Loglara ve servislere bakmak gerekir; detay ortamda anlaşılır.",
      },
    ],
    scenario: {
      problemAnalysis:
        "Bu önemli bir tutarsızlık olabilir ve ekiplerle koordineli analiz edilmelidir.",
      debuggingApproach:
        "Loglara bakar, servisleri kontrol eder, test ortamında dener ve ilgili ekiplerle konuşurum.",
      proposedSolution:
        "Planlı ve dikkatli ilerleyerek kalıcı çözüm üretirim.",
    },
    githubProject: {
      repoUrl: "https://github.com/neda/internal-project-evidence",
      note:
        "Public repo yok; uzun anlatımda teknik kanıt yoğunluğu sınırlı kaldı.",
    },
    motivation:
      "Backend problemlerinde ekiplerle birlikte çalışarak kalıcı çözümler üretmek isterim.",
    workStyleAnswers: { ws_1: 5, ws_2: 5, ws_3: 4, ws_4: 5, ws_5: 4, ws_6: 5 },
    evaluation: {
      segment: "C",
      overallFit: 57,
      evidenceConfidence: "LOW",
      summary:
        "Uzun ve yapıcı bir anlatım var; ancak teknik kanıt yoğunluğu düşük ve senior karar gerekçesi somutlaşmıyor.",
      strengths: ["yapıcı review dili kuruyor"],
      risks: [
        "Teknik kanıt yoğunluğu sınırlı",
        "service state, API response ve data model kanıt sırası kurulmadı",
        "idempotency/retry ve production risk kararı net değil",
      ],
      interviewQuestions: [
        "Anlattığın çözümü gerçek bir incident üzerinden hangi log/API/veri modeli kanıtıyla savunursun?",
        "Servis state ile veri modeli çeliştiğinde hangi kaydı doğru kabul edersin?",
      ],
      skillAreaScores: scoreSet({
        technical: 54,
        debugging: 56,
        communication: 72,
        quality: 58,
        testing: 50,
      }),
      technicalScenarioScore: 50,
      skillConsistencyScore: 56,
      githubEvidenceScore: 38,
      motivationScore: 72,
      workStyleScore: 82,
      ownershipScore: 64,
      ownershipConfidence: "LOW",
      levelFit: "NEEDS_VERIFICATION",
      miniVerificationRequired: true,
      miniVerificationPriority: "HIGH",
      miniVerificationReason:
        "Uzun anlatım teknik kanıt yoğunluğu ile desteklenmedi; gerçek incident örneği istenmeli.",
      miniVerificationQuestions: [
        "Gerçek bir incident örneğinde hangi log/API/data model kanıtına baktın?",
      ],
      rubricDebugJson: seniorRubricDebug({
        evidenceDensity: "low",
        hardTechnicalAnchorCount: 0,
        overallAnswerClass: "long_generic",
        followUpSeverity: "required",
        scoreCapsApplied: true,
        scoreCapReason: "LONG_GENERIC_LOW_EVIDENCE_CAP",
        longGenericCapApplied: true,
        strongSignals: ["yapıcı review dili kuruyor"],
        weakSignals: [
          "Teknik kanıt yoğunluğu sınırlı",
          "Log/API/veri modeli kanıt sırası bağlamsal kurulmadı",
        ],
        missingSignals: [
          "source of truth",
          "idempotency/retry",
          "production risk decision",
        ],
      }),
    },
  },
  {
    id: "sr_backend_telecom_short_d",
    fullName: "sefa özel telecom kısa cevap",
    email: "senior.backend.short@example.com",
    linkedinUrl: "https://linkedin.com/in/neda-senior-backend-short",
    githubUrl: "https://github.com/neda/senior-backend-short",
    experienceLevel: "Senior",
    appliedAt: "2026-05-20T08:00:00Z",
    selectedSkills: ["REST API", "Debugging"],
    supportingSkills: ["Backend"],
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageSnapshot: scenarioSnapshot({
      id: "sr-backend-telecom-short",
      templateId: "senior-backend-telecom-service-state",
      companyName: "TelcoNet",
      jobTitle: "Senior Backend Developer",
      roleFamily: "Backend",
      sector: "Telecom",
      seniority: "Senior",
      title: "Telecom servis state kısa cevap regression",
      problemContext:
        "Servis state ve veri modeli tutarsızlığı kısa cevapla değerlendirilmiştir.",
      expectedStrongSignals: [
        "service state",
        "API response",
        "data model",
        "source of truth",
      ],
      weakSignals: [
        "Kısa cevapta senior karar kanıtı ve kanıt akışı sınırlıdır.",
      ],
    }),
    dynamicScenarioAnswers: [
      {
        label: "Kısa cevap",
        value:
          "Loglara ve API’ye bakarım. Gerekirse tekrar denerim.",
      },
    ],
    dynamicFollowUpAnswers: [
      {
        question: "İlk karar kanıtı",
        answer: "API cevabı ve log kontrol edilir.",
      },
    ],
    scenario: {
      problemAnalysis: "Log/API kontrolü gerekir.",
      debuggingApproach: "API ve loglara bakarım.",
      proposedSolution: "Tekrar dener, gerekirse düzeltirim.",
    },
    githubProject: {
      repoUrl: "https://github.com/neda/internal-project-evidence",
      note:
        "Public repo yok; kısa cevapta service state/data model/source-of-truth açıklanmadı.",
    },
    motivation:
      "Backend servis problemleriyle çalışmak istiyorum.",
    workStyleAnswers: { ws_1: 4, ws_2: 4, ws_3: 4, ws_4: 4, ws_5: 4, ws_6: 4 },
    evaluation: {
      segment: "D",
      overallFit: 45,
      evidenceConfidence: "LOW",
      summary:
        "Kısa cevap log/API kontrolüne temas ediyor; ancak senior backend beklentisi için service state, data model, source-of-truth ve idempotency/retry kararları yok.",
      strengths: ["log/API kontrol ihtiyacına temas ediyor"],
      risks: [
        "service state ve data model ilişkisi açıklanmıyor",
        "source of truth ve idempotency/retry kararı yok",
        "senior karar gerekçesi ve kanıt akışı sınırlı",
      ],
      interviewQuestions: [
        "Bu problemde ilk bakacağın en temel teknik kayıt hangisi olurdu?",
        "Servis state ile data model farklıysa hangi kaydı doğru kabul edersin?",
      ],
      skillAreaScores: scoreSet({
        technical: 42,
        debugging: 45,
        communication: 50,
        quality: 42,
        testing: 38,
      }),
      technicalScenarioScore: 42,
      skillConsistencyScore: 40,
      githubEvidenceScore: 30,
      motivationScore: 58,
      workStyleScore: 70,
      ownershipScore: 45,
      ownershipConfidence: "LOW",
      levelFit: "UNDERQUALIFIED_RISK",
      miniVerificationRequired: true,
      miniVerificationPriority: "HIGH",
      miniVerificationReason:
        "Düşük kanıtlı kısa cevap; ilerleme öncesi ek teknik kanıt gerekir.",
      miniVerificationQuestions: [
        "İlk teknik kayıt hangisi olurdu ve ne görürsen kök nedeni anlardın?",
      ],
      rubricDebugJson: seniorRubricDebug({
        evidenceDensity: "low",
        hardTechnicalAnchorCount: 1,
        overallAnswerClass: "short_generic",
        followUpSeverity: "required",
        scoreCapsApplied: true,
        scoreCapReason: "SHORT_LOW_EVIDENCE_CAP",
        strongSignals: ["log/API kontrol ihtiyacına temas ediyor"],
        weakSignals: [
          "service state ve data model ilişkisi açıklanmıyor",
          "source of truth ve idempotency/retry kararı yok",
        ],
        missingSignals: [
          "source of truth",
          "idempotency/retry",
          "production risk",
          "kanıt akışı",
        ],
      }),
    },
  },
];

async function main() {
  const savedRole = await prisma.role.upsert({
    where: { slug: roleSlug },
    update: {
      ...role,
      stack: JSON.stringify(role.stack),
      evaluationAreas: JSON.stringify(role.evaluationAreas),
    },
    create: {
      slug: roleSlug,
      ...role,
      stack: JSON.stringify(role.stack),
      evaluationAreas: JSON.stringify(role.evaluationAreas),
    },
  });

  await prisma.candidateApplication.deleteMany({ where: { roleId: savedRole.id } });
  await prisma.scenario.deleteMany({ where: { roleId: savedRole.id } });
  await prisma.skill.deleteMany({ where: { roleId: savedRole.id } });
  await prisma.skillArea.deleteMany({ where: { roleId: savedRole.id } });

  let sortOrder = 0;
  for (const group of skillGroups) {
    for (const skill of group.skills) {
      await prisma.skill.create({
        data: {
          roleId: savedRole.id,
          name: skill,
          groupName: group.label,
          sortOrder: sortOrder++,
        },
      });
    }
  }

  for (const [index, area] of skillAreas.entries()) {
    await prisma.skillArea.create({
      data: {
        roleId: savedRole.id,
        key: area.key,
        label: area.label,
        sortOrder: index,
      },
    });
  }

  const savedSkillAreas = await prisma.skillArea.findMany({
    where: { roleId: savedRole.id },
  });
  const skillAreaIdByKey = new Map(
    savedSkillAreas.map((area) => [area.key, area.id])
  );

  await prisma.scenario.create({
    data: {
      roleId: savedRole.id,
      slug: "product-list-filtering-bug",
      title: "Ürün listeleme ekranında filtreleme hatası",
      description:
        "REST API'den beslenen ürün listeleme ekranında kategori filtresi ve loading state sorunu.",
      prompt:
        "Kategori filtresi seçildiğinde liste bazen yanlış güncelleniyor, eski veri ekranda kalıyor veya loading state doğru çalışmıyor.",
      facts: JSON.stringify([
        { label: "Stack", value: "React + TypeScript" },
        { label: "Veri kaynağı", value: "REST API" },
        { label: "Beklenen süre", value: "~10 dk" },
      ]),
      evalPoints: JSON.stringify([
        "Problemi nasıl ayrıştırdığı",
        "Hatayı tekrar üretme stratejisi",
        "Kalıcı çözüm önerisi",
      ]),
    },
  });

  const pixelForgeCompany = await prisma.companyProfile.upsert({
    where: { companyName: "PixelForge Games" },
    update: {
      sector: "Gaming",
      productType: "Product analytics dashboard",
      targetUsers: "Product managers and game operations teams",
      companyDescription:
        "PixelForge Games, canlı oyun operasyonlarında ürün metrikleri ve dashboard ekranları kullanan demo şirkettir.",
      realBusinessProblems:
        "Dashboard filtreleri, stale API responses, component state ve loading/error davranışları ürün ekipleri için kritik hale gelir.",
    },
    create: {
      companyName: "PixelForge Games",
      sector: "Gaming",
      productType: "Product analytics dashboard",
      targetUsers: "Product managers and game operations teams",
      companyDescription:
        "PixelForge Games, canlı oyun operasyonlarında ürün metrikleri ve dashboard ekranları kullanan demo şirkettir.",
      realBusinessProblems:
        "Dashboard filtreleri, stale API responses, component state ve loading/error davranışları ürün ekipleri için kritik hale gelir.",
    },
  });
  const coreOpsCompany = await prisma.companyProfile.upsert({
    where: { companyName: "CoreOps" },
    update: {
      sector: "SaaS",
      productType: "B2B SaaS platform",
      targetUsers: "Operations and admin users",
      companyDescription:
        "CoreOps, feature flag, billing plan ve permission state tutarlılığının kritik olduğu B2B SaaS demo şirketidir.",
      realBusinessProblems:
        "Billing plan migration sonrası feature flag, API permission contract ve DB permission state arasında tutarsızlık yaşanabilir.",
    },
    create: {
      companyName: "CoreOps",
      sector: "SaaS",
      productType: "B2B SaaS platform",
      targetUsers: "Operations and admin users",
      companyDescription:
        "CoreOps, feature flag, billing plan ve permission state tutarlılığının kritik olduğu B2B SaaS demo şirketidir.",
      realBusinessProblems:
        "Billing plan migration sonrası feature flag, API permission contract ve DB permission state arasında tutarsızlık yaşanabilir.",
    },
  });
  const telcoNetCompany = await prisma.companyProfile.upsert({
    where: { companyName: "TelcoNet" },
    update: {
      sector: "Telecom",
      productType: "Telecom service platform",
      targetUsers: "Service operations and support teams",
      companyDescription:
        "TelcoNet, paket değişikliği sonrası servis state ve veri modeli tutarlılığını izleyen telecom demo şirketidir.",
      realBusinessProblems:
        "Paket değişikliği sonrası servis state, log/API response ve veri modeli arasında tutarsızlık oluşabilir.",
    },
    create: {
      companyName: "TelcoNet",
      sector: "Telecom",
      productType: "Telecom service platform",
      targetUsers: "Service operations and support teams",
      companyDescription:
        "TelcoNet, paket değişikliği sonrası servis state ve veri modeli tutarlılığını izleyen telecom demo şirketidir.",
      realBusinessProblems:
        "Paket değişikliği sonrası servis state, log/API response ve veri modeli arasında tutarsızlık oluşabilir.",
    },
  });

  await prisma.jobAnalysis.deleteMany({
    where: {
      OR: [
        {
          companyProfileId: pixelForgeCompany.id,
          jobTitle: "Junior Product Frontend Developer",
          roleFamily: "Frontend",
          seniority: "Junior",
        },
        {
          companyProfileId: telcoNetCompany.id,
          jobTitle: "Junior Backend Developer",
          roleFamily: "Backend",
          seniority: "Junior",
        },
        {
          companyProfileId: coreOpsCompany.id,
          jobTitle: "Senior Fullstack Developer",
          roleFamily: "Fullstack",
          seniority: "Senior",
        },
        {
          companyProfileId: telcoNetCompany.id,
          jobTitle: "Senior Backend Developer",
          roleFamily: "Backend",
          seniority: "Senior",
        },
      ],
    },
  });

  const pixelForgeFrontendJob = await prisma.jobAnalysis.create({
    data: buildDemoJobAnalysisData(pixelForgeCompany, {
      jobTitle: "Junior Product Frontend Developer",
      roleFamily: "Frontend",
      seniority: "Junior",
      jobPostText:
        "React ve TypeScript ile ürün dashboard ekranlarında API verisi, state ve loading/error akışlarını yönetecek junior frontend geliştirici.",
      firstMonthResponsibilities:
        "Ürün listeleme ve dashboard ekranlarında filter state, REST API response ve component state davranışlarını iyileştirmek.",
      successDefinition:
        "Aday, stale response ve loading/error problemlerini anlaşılır teknik kanıtlarla ayırabilir.",
      techStack: ["React", "TypeScript", "REST API", "CSS", "Testing Library"],
      mustHaveSkills: ["React", "TypeScript", "REST API", "Debugging"],
      niceToHaveSkills: ["React Query", "Storybook", "Design system"],
      criticalSkillAreas: [
        "Framework kullanımı",
        "API ve veri akışı",
        "Kod okuma ve debugging",
        "Teknik iletişim ve karar açıklama",
      ],
      evaluationPriorities: ["Kalite", "Ürün mantığı", "Teknik iletişim"],
      analysisDepth: "Dengeli Analiz",
      candidateTimeLimit: "12 dakika",
      scenarioPreference: "Debugging senaryosu",
      recommendedScenarioType: "Frontend ürün/veri akışı debugging senaryosu",
      scenarioContext:
        "Kategori filtresi değiştiğinde dashboard veya ürün listeleme ekranında eski response son state'in üzerine yazabilir.",
      businessProblems: [
        "Stale API response kullanıcıya yanlış ürün verisi gösterebilir.",
        "Loading/error state ayrımı ürün güvenini etkiler.",
      ],
      testedSkills: ["React", "TypeScript", "REST API", "State management"],
      supportingSkills: ["Testing Library", "Technical communication"],
      expectedSignals: [
        "request ordering",
        "filter snapshot",
        "loading/error state",
        "component boundary",
      ],
      followUpDirections: [
        "Stale response'u hangi kanıtla ayırırsın?",
        "Filter state ve API payload ilişkisini nasıl doğrularsın?",
      ],
    }),
  });
  const telcoNetJuniorBackendJob = await prisma.jobAnalysis.create({
    data: buildDemoJobAnalysisData(telcoNetCompany, {
      jobTitle: "Junior Backend Developer",
      roleFamily: "Backend",
      seniority: "Junior",
      jobPostText:
        "Telecom servis akışlarında log, API response ve veri modeli üzerinden temel backend debugging yapacak junior geliştirici.",
      firstMonthResponsibilities:
        "Paket değişikliği sonrası servis state ve veri modeli tutarsızlıklarını teknik kanıtlarla incelemek.",
      successDefinition:
        "Aday, ilk teknik kanıtları doğru sırayla seçip servis state problemini temel düzeyde açıklayabilir.",
      techStack: ["Node.js", "REST API", "SQL", "Observability"],
      mustHaveSkills: ["REST API", "SQL", "Debugging"],
      niceToHaveSkills: ["Message queues", "Idempotency"],
      criticalSkillAreas: [
        "API ve veri akışı",
        "Veri tabanı / veri modelleme",
        "Kod okuma ve debugging",
      ],
      evaluationPriorities: ["Kalite", "Operasyonel güvenilirlik"],
      analysisDepth: "Dengeli Analiz",
      candidateTimeLimit: "12 dakika",
      scenarioPreference: "Debugging senaryosu",
      recommendedScenarioType: "Backend servis state debugging senaryosu",
      scenarioContext:
        "Paket değişikliği sonrası servis state, log/API response ve veri modeli farklı sonuçlar gösterebilir.",
      businessProblems: [
        "Servis state ve veri modeli tutarsızlığı müşteri destek operasyonunu etkiler.",
        "Log ve API response kanıtı olmadan kök neden ayrımı zayıf kalır.",
      ],
      testedSkills: ["REST API", "SQL", "Debugging", "Service state"],
      supportingSkills: ["Technical communication"],
      expectedSignals: ["log correlation", "API response", "DB state"],
      followUpDirections: [
        "İlk bakacağın teknik kayıt hangisi olur?",
        "API response ile DB state farklıysa nasıl ilerlersin?",
      ],
    }),
  });
  const coreOpsSeniorFullstackJob = await prisma.jobAnalysis.create({
    data: buildDemoJobAnalysisData(coreOpsCompany, {
      jobTitle: "Senior Fullstack Developer",
      roleFamily: "Fullstack",
      seniority: "Senior",
      jobPostText:
        "Feature flag, billing plan ve API permission contract tutarlılığını uçtan uca sahiplenebilecek senior fullstack geliştirici.",
      firstMonthResponsibilities:
        "Billing migration sonrası permission state tutarsızlıklarında source of truth, rollback ve reconciliation kararlarını netleştirmek.",
      successDefinition:
        "Aday, yazılı cevapta API/DB/log kanıtı, rollback/reconciliation ve production guardrail kararlarını açıklayabilir.",
      techStack: ["React", "TypeScript", "Node.js", "REST API", "PostgreSQL"],
      mustHaveSkills: ["REST API", "Data consistency", "Debugging", "Technical leadership"],
      niceToHaveSkills: ["Feature flags", "Observability", "Billing systems"],
      criticalSkillAreas: [
        "API ve veri akışı",
        "Veri tabanı / veri modelleme",
        "Kod kalitesi ve mimari ayrım",
        "Teknik iletişim ve karar açıklama",
      ],
      evaluationPriorities: ["Mimari", "Operasyonel güvenilirlik", "Teknik iletişim"],
      analysisDepth: "İleri Seviye Analiz",
      candidateTimeLimit: "20 dakika",
      scenarioPreference: "Senior review simülasyonu",
      recommendedScenarioType: "Senior Fullstack SaaS permission state review",
      scenarioContext:
        "Feature flag açık görünürken billing plan ve API permission endpoint farklı yetki durumu döndürüyor.",
      businessProblems: [
        "Permission state tutarsızlığı kullanıcı erişimini ve müşteri operasyonunu etkiler.",
        "Billing plan migration kararlarında source of truth ve rollback koşulu açık olmalıdır.",
      ],
      testedSkills: ["REST API", "Data consistency", "Debugging", "Reliability"],
      supportingSkills: ["Technical leadership", "Code review"],
      expectedSignals: [
        "source of truth",
        "API permission contract",
        "feature flag",
        "rollback",
        "reconciliation",
      ],
      followUpDirections: [
        "Hangi kaydı doğru kabul edersin?",
        "Rollback ve reconciliation ayrımını hangi kanıtla yaparsın?",
      ],
    }),
  });
  const telcoNetSeniorBackendJob = await prisma.jobAnalysis.create({
    data: buildDemoJobAnalysisData(telcoNetCompany, {
      jobTitle: "Senior Backend Developer",
      roleFamily: "Backend",
      seniority: "Senior",
      jobPostText:
        "Telecom servislerinde log/API response, servis state ve veri modeli tutarlılığını production seviyesinde değerlendirecek senior backend geliştirici.",
      firstMonthResponsibilities:
        "Paket değişikliği sonrası servis state tutarsızlıklarında source of truth, idempotency/retry ve production risk kararlarını netleştirmek.",
      successDefinition:
        "Aday, servis state ve veri modeli tutarsızlığını kanıt sırası, idempotency/retry ve canlı operasyon riskiyle açıklayabilir.",
      techStack: ["Node.js", "REST API", "SQL", "Event processing", "Observability"],
      mustHaveSkills: ["REST API", "Data consistency", "Debugging", "Reliability"],
      niceToHaveSkills: ["Idempotency", "Event ordering", "Incident response"],
      criticalSkillAreas: [
        "API ve veri akışı",
        "Veri tabanı / veri modelleme",
        "Test ve kalite farkındalığı",
        "Teknik iletişim ve karar açıklama",
      ],
      evaluationPriorities: ["Operasyonel güvenilirlik", "Mimari", "Kalite"],
      analysisDepth: "İleri Seviye Analiz",
      candidateTimeLimit: "20 dakika",
      scenarioPreference: "Senior review simülasyonu",
      recommendedScenarioType: "Senior Backend Telecom service state review",
      scenarioContext:
        "Paket değişikliği sonrası servis state, log/API response ve veri modeli arasında tutarsızlık oluşuyor.",
      businessProblems: [
        "Servis state ve veri modeli tutarsızlığı müşteri paket durumunu yanlış gösterebilir.",
        "Retry/idempotency ve source of truth kararı netleşmezse production riski büyür.",
      ],
      testedSkills: ["REST API", "Data consistency", "Debugging", "Reliability"],
      supportingSkills: ["Technical leadership", "Code review"],
      expectedSignals: [
        "service state",
        "log/API response",
        "data model",
        "idempotency/retry",
        "production risk",
      ],
      followUpDirections: [
        "Servis state ve veri modelini hangi kanıtla karşılaştırırsın?",
        "Retry tekrar gelirse state bozulmasını nasıl engellersin?",
      ],
    }),
  });
  const pixelForgeFrontendPackage = await createDemoScenarioPackage(
    pixelForgeFrontendJob,
    pixelForgeCompany
  );
  const telcoNetJuniorBackendPackage = await createDemoScenarioPackage(
    telcoNetJuniorBackendJob,
    telcoNetCompany
  );
  const coreOpsSeniorFullstackPackage = await createDemoScenarioPackage(
    coreOpsSeniorFullstackJob,
    coreOpsCompany
  );
  const telcoNetSeniorBackendPackage = await createDemoScenarioPackage(
    telcoNetSeniorBackendJob,
    telcoNetCompany
  );

  const productFrontendCandidatesWithJobAnalysis = [
    ...mockCandidates,
    ...additionalProductFrontendCandidates,
  ].map((candidate) =>
    withJobAnalysisLink(
      candidate,
      pixelForgeFrontendJob,
      pixelForgeCompany,
      pixelForgeFrontendPackage
    )
  );
  const juniorBackendCandidatesWithJobAnalysis = juniorBackendDemoCandidates.map(
    (candidate) =>
      withJobAnalysisLink(
        candidate,
        telcoNetJuniorBackendJob,
        telcoNetCompany,
        telcoNetJuniorBackendPackage
      )
  );
  const seniorRegressionCandidatesWithJobAnalysis = seniorRegressionCandidates.map(
    (candidate) => {
      if (
        candidate.id === "sr_fullstack_saas_strong" ||
        candidate.id === "sr_fullstack_saas_weak"
      ) {
        return withJobAnalysisLink(
          candidate,
          coreOpsSeniorFullstackJob,
          coreOpsCompany,
          coreOpsSeniorFullstackPackage
        );
      }

      return withJobAnalysisLink(
        candidate,
        telcoNetSeniorBackendJob,
        telcoNetCompany,
        telcoNetSeniorBackendPackage
      );
    }
  );
  const allCandidates = [
    ...productFrontendCandidatesWithJobAnalysis,
    ...juniorBackendCandidatesWithJobAnalysis,
    ...seniorRegressionCandidatesWithJobAnalysis,
  ];
  if (prisma.nedaHumanReportAiCache) {
    await prisma.nedaHumanReportAiCache.deleteMany({
      where: {
        OR: [
          { applicationId: { in: seniorRegressionCandidateIds } },
          { candidateId: { in: seniorRegressionCandidateIds } },
        ],
      },
    });
  }

  for (const candidate of allCandidates) {
    await prisma.candidateApplication.create({
      data: {
        id: candidate.id,
        roleId: savedRole.id,
        jobAnalysisId: candidate.jobAnalysisId,
        companyProfileId: candidate.companyProfileId,
        scenarioPackageId: candidate.scenarioPackageId,
        applicationSource: candidate.applicationSource ?? "FIXED_PRODUCT_FRONTEND",
        scenarioPackageSnapshotJson: candidate.scenarioPackageSnapshot
          ? JSON.stringify(candidate.scenarioPackageSnapshot)
          : undefined,
        dynamicScenarioAnswersJson: candidate.dynamicScenarioAnswers
          ? JSON.stringify(candidate.dynamicScenarioAnswers)
          : undefined,
        dynamicFollowUpAnswersJson: candidate.dynamicFollowUpAnswers
          ? JSON.stringify(candidate.dynamicFollowUpAnswers)
          : undefined,
        fullName: candidate.fullName,
        email: candidate.email,
        linkedinUrl: candidate.linkedinUrl,
        githubUrl: candidate.githubUrl,
        experienceLevel: candidate.experienceLevel,
        appliedAt: new Date(candidate.appliedAt),
        selectedSkills: JSON.stringify(candidate.selectedSkills),
        supportingSkills: JSON.stringify(candidate.supportingSkills ?? []),
        scenarioProblemAnalysis: candidate.scenario.problemAnalysis,
        scenarioDebuggingApproach: candidate.scenario.debuggingApproach,
        scenarioProposedSolution: candidate.scenario.proposedSolution,
        scenarioCodeSnippet: candidate.scenario.codeSnippet,
        followUpCriticalDecision: candidate.technicalFollowUp?.criticalDecision,
        followUpTradeoffChoice: candidate.technicalFollowUp?.tradeoffChoice,
        followUpReproductionPlan: candidate.technicalFollowUp?.reproductionPlan,
        followUpAiUsage: candidate.technicalFollowUp?.aiUsage,
        githubProjectRepoUrl: candidate.githubProject.repoUrl,
        githubProjectNote: candidate.githubProject.note,
        motivation: candidate.motivation,
        workStyleAnswers: JSON.stringify(candidate.workStyleAnswers),
        status: "evaluated",
        evaluation: {
          create: {
            segment: candidate.evaluation.segment,
            overallFit: candidate.evaluation.overallFit,
            evidenceConfidence: candidate.evaluation.evidenceConfidence,
            summary: candidate.evaluation.summary,
            strengths: JSON.stringify(candidate.evaluation.strengths),
            risks: JSON.stringify(candidate.evaluation.risks),
            interviewQuestions: JSON.stringify(
              candidate.evaluation.interviewQuestions
            ),
            targetRoleLevel: candidate.experienceLevel,
            estimatedCandidateLevel:
              candidate.evaluation.estimatedCandidateLevel ?? candidate.experienceLevel,
            levelFit: candidate.evaluation.levelFit,
            seniorityExplanation:
              candidate.evaluation.seniorityExplanation ??
              "Seed regression adayı için kıdem uyumu yazılı kanıtlara göre yorumlanır.",
            seniorityInterviewCheckpoints: JSON.stringify(
              candidate.evaluation.seniorityInterviewCheckpoints ?? []
            ),
            technicalScenarioScore: candidate.evaluation.technicalScenarioScore,
            skillConsistencyScore: candidate.evaluation.skillConsistencyScore,
            githubEvidenceScore: candidate.evaluation.githubEvidenceScore,
            motivationScore: candidate.evaluation.motivationScore,
            workStyleScore: candidate.evaluation.workStyleScore,
            ownershipScore: candidate.evaluation.ownershipScore,
            ownershipConfidence: candidate.evaluation.ownershipConfidence,
            ownershipSummary:
              candidate.evaluation.ownershipSummary ??
              "Öz-beyan ve yazılı teknik kanıt birlikte yorumlanmalıdır.",
            miniVerificationRequired:
              candidate.evaluation.miniVerificationRequired ?? false,
            miniVerificationPriority:
              candidate.evaluation.miniVerificationPriority ?? "LOW",
            miniVerificationReason:
              candidate.evaluation.miniVerificationReason ?? "",
            miniVerificationQuestions: JSON.stringify(
              candidate.evaluation.miniVerificationQuestions ?? []
            ),
            evaluationSource: "RUBRIC_DRAFT",
            evaluationConfigVersion: "seed-regression-v1",
            assessmentPromptVersion: "seed-regression-v1",
            reportPromptVersion: "seed-regression-v1",
            modelName: "seed-mock",
            rubricDebugJson: candidate.evaluation.rubricDebugJson
              ? JSON.stringify(candidate.evaluation.rubricDebugJson)
              : undefined,
            skillAreaScores: {
              create: Object.entries(candidate.evaluation.skillAreaScores).map(
                ([key, score]) => ({
                  skillAreaId: skillAreaIdByKey.get(key),
                  score:
                    typeof score === "number" ? score : score.score,
                  confidence:
                    typeof score === "number"
                      ? candidate.evaluation.evidenceConfidence
                      : score.confidence,
                  evidenceNote:
                    typeof score === "number" ? "" : score.evidenceNote,
                })
              ),
            },
          },
        },
      },
    });
  }

  console.log(
    `Seeded ${allCandidates.length} evaluated candidates (${mockCandidates.length + additionalProductFrontendCandidates.length} product frontend, ${juniorBackendDemoCandidates.length} junior backend, ${seniorRegressionCandidates.length} senior regression), ${sortOrder} skills and ${skillAreas.length} skill areas.`
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
