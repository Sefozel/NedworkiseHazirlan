import type {
  CriterionEvaluatorFixture,
  FixtureAnswer,
} from "./contract";

const CASE_ID =
  "ai_work_pack_cms5y8x7p000el0ug1b8gfrm0_cms5ygzl30008l0gjul06z4ju";
const CASE_HASH =
  "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5";
const PACK_HASH =
  "86f51edac4228e9e3ae9ea3a9f7de7081854ea7d17d7759487287d504e182099";

const q1Parts = {
  en_az_iki_olasi_kopus_noktasi: [
    "Birinci kopuş noktası kurye listesinin yalnızca istemci tarafındaki verilerle filtrelenmesi olabilir. Mevcut kod bölge ve çevrimiçi durumuna göre filtre uyguluyor. Ancak listede görünmek, kuryenin atama anında backend tarafından uygun bulunacağı anlamına gelmeyebilir.",
    "",
    "İkinci kopuş noktası atama isteğinin sonucunun React bileşeninde hiç kontrol edilmemesi. fetch çağrısından dönen status ve response okunmadığı için hem 409 uygunluk reddi hem de başarılı atama sonucu kullanıcı arayüzüne yansıtılmıyor.",
    "",
    "Üçüncü kopuş noktası başarılı atama sonrasında üst seviyedeki teslimat state’inin güncellenmemesi olabilir. Bu bileşenin parent bileşene sonucu ilettiği bir callback veya teslimat verisini yeniden getiren bir mekanizma görünmüyor.",
    "",
    "Ayrıca visibleCouriers listesi couriers prop’u değiştiğinde tekrar hesaplanmıyor çünkü effect dependency listesinde yalnızca zone ve onlineOnly bulunuyor.",
  ].join("\n"),
  her_nokta_icin_ilgili_kanit: [
    "cr-208, north bölgesinde ve çevrimiçi filtresi açıkken listede görünüyor fakat atama isteği 409 COURIER_UNAVAILABLE dönüyor. Aynı teslimat için cr-214 ile yapılan isteğin 200 ASSIGNED dönmesi, UI filtresinin backend uygunluk kararının tamamını temsil etmediğini düşündürüyor. Başka bir teslimatta aynı cr-214 kuryesinin yeniden 409 alması da uygunluk kararının teslimata ve atama anına bağlı olabileceğini gösteriyor.",
    "",
    "React kodunda fetch sonucunun bir değişkene alınmadığı, response.ok veya status kontrolü yapılmadığı ve hata state’i bulunmadığı görülüyor. Ayrıca başarılı işlemden sonra teslimat verisini güncelleyen bir işlem yok.",
    "",
    "Manuel gözlemde reddedilen işlemden sonra kullanıcıya hata gösterilmediği; başarılı işlemden sonra ise teslimat kartının sayfa yenilenene kadar eski kuryeyi gösterdiği belirtiliyor.",
  ].join("\n"),
  dogrulanmasi_gereken_belirsizlikler: [
    "Backend’in kurye uygunluğu için zone ve online dışında hangi kuralları kullandığı doğrulanmalı.",
    "couriers verisinin ne zaman ve hangi kaynaktan yenilendiği anlaşılmalı.",
    "Başarılı API yanıtının veritabanı güncellemesinin tamamlandığını garanti edip etmediği kontrol edilmeli.",
    "Teslimat kartındaki verinin local state, global store veya query cache üzerinden mi yönetildiği öğrenilmeli.",
    "Yeniden atama sırasında eski kurye ilişkisinin nasıl değiştirildiği doğrulanmalı.",
    "Endpoint’in aynı isteğin tekrarlanmasına veya eşzamanlı atamalara karşı koruması olup olmadığı öğrenilmeli.",
  ].join("\n"),
} as const;

const q3Parts = {
  onerilen_state_yapisi: [
    "const [zone, setZone] = useState('all');",
    "const [onlineOnly, setOnlineOnly] = useState(true);",
    "const [selectedCourierId, setSelectedCourierId] = useState(null);",
    "",
    "const [requestStatus, setRequestStatus] = useState('idle');",
    "// idle | loading | success | error",
    "",
    "const [errorMessage, setErrorMessage] = useState(null);",
    "",
    "visibleCouriers değerini ayrı state olarak tutmak yerine useMemo ile couriers, zone ve onlineOnly değerlerinden türetirdim:",
    "",
    "const visibleCouriers = useMemo(",
    "  () =>",
    "    couriers.filter(",
    "      (courier) =>",
    "        (zone === 'all' || courier.zone === zone) &&",
    "        (!onlineOnly || courier.online)",
    "    ),",
    "  [couriers, zone, onlineOnly]",
    ");",
    "",
    "Böylece couriers prop’u değiştiğinde liste de güncellenir.",
  ].join("\n"),
  istek_oncesi_sirasinda_ve_sonrasindaki_davranis: [
    "İstek öncesinde seçilen kuryenin hâlâ görünür ve geçerli olup olmadığını kontrol ederim.",
    "",
    "İstek başladığında:",
    "",
    "requestStatus değerini loading yaparım.",
    "Önceki hata mesajını temizlerim.",
    "Ata butonunu devre dışı bırakırım.",
    "",
    "İstek tamamlandığında:",
    "",
    "Başarı durumunda parent bileşene güncel atama sonucunu iletirim veya teslimat verisini yeniden çekerim.",
    "Uygunluk reddinde kullanıcıya anlaşılır hata gösteririm.",
    "Beklenmeyen hatada genel hata mesajı gösteririm.",
    "finally içinde loading durumunu kapatırım.",
  ].join("\n"),
  basari_ve_hata_isleme_ornegi: [
    "async function assignCourier() {",
    "  if (!selectedCourierId || requestStatus === 'loading') return;",
    "",
    "  setRequestStatus('loading');",
    "  setErrorMessage(null);",
    "",
    "  try {",
    "    const response = await fetch(",
    "      `/v1/deliveries/${deliveryId}/courier-assignment`,",
    "      {",
    "        method: 'POST',",
    "        headers: {",
    "          'Content-Type': 'application/json'",
    "        },",
    "        body: JSON.stringify({",
    "          courierId: selectedCourierId,",
    "          clientRequestId: crypto.randomUUID()",
    "        })",
    "      }",
    "    );",
    "",
    "    const result = await response.json();",
    "",
    "    if (response.status === 409) {",
    "      setRequestStatus('error');",
    "      setErrorMessage(",
    "        'Seçilen kurye artık bu teslimat için uygun değil.'",
    "      );",
    "      return;",
    "    }",
    "",
    "    if (!response.ok) {",
    "      throw new Error(result.message || 'Atama tamamlanamadı.');",
    "    }",
    "",
    "    setRequestStatus('success');",
    "    onAssigned?.(result);",
    "    setSelectedCourierId(null);",
    "  } catch (error) {",
    "    setRequestStatus('error');",
    "    setErrorMessage(error.message || 'Beklenmeyen bir hata oluştu.');",
    "  }",
    "}",
    "",
    "Burada onAssigned, üst bileşenin teslimat kartını güncellemesi veya ilgili sorguyu yeniden çalıştırması için kullanılabilir.",
  ].join("\n"),
  filtre_veya_veri_degisiminde_secimin_ele_alinmasi: [
    "Filtre değiştikten veya couriers verisi yenilendikten sonra seçili kurye artık görünür listede değilse seçimi temizlerim:",
    "",
    "useEffect(() => {",
    "  if (",
    "    selectedCourierId &&",
    "    !visibleCouriers.some(",
    "      (courier) => courier.id === selectedCourierId",
    "    )",
    "  ) {",
    "    setSelectedCourierId(null);",
    "  }",
    "}, [visibleCouriers, selectedCourierId]);",
    "",
    "deliveryId değiştiğinde de önceki seçimi, hata mesajını ve başarı durumunu temizlerim. Böylece bir teslimata ait seçim başka teslimatta yanlışlıkla kullanılmaz.",
  ].join("\n"),
} as const;

const qualityCeilingAnswers: readonly FixtureAnswer[] = [
  {
    answerSectionId: "q1",
    value: [
      "### En az iki olası kopuş noktası",
      q1Parts.en_az_iki_olasi_kopus_noktasi,
      "",
      "### Her nokta için ilgili kanıt",
      q1Parts.her_nokta_icin_ilgili_kanit,
      "",
      "### Doğrulanması gereken belirsizlikler",
      q1Parts.dogrulanmasi_gereken_belirsizlikler,
    ].join("\n"),
    parts: q1Parts,
  },
  {
    answerSectionId: "q3",
    value: [
      "### Önerilen state yapısı",
      q3Parts.onerilen_state_yapisi,
      "",
      "### İstek öncesi, sırasında ve sonrasındaki davranış",
      q3Parts.istek_oncesi_sirasinda_ve_sonrasindaki_davranis,
      "",
      "### Başarı ve hata işleme örneği",
      q3Parts.basari_ve_hata_isleme_ornegi,
      "",
      "### Filtre veya veri değişiminde seçimin ele alınması",
      q3Parts.filtre_veya_veri_degisiminde_secimin_ele_alinmasi,
    ].join("\n"),
    parts: q3Parts,
  },
] as const;

const nonsenseAnswers: readonly FixtureAnswer[] = [
  {
    answerSectionId: "q1",
    value:
      "Bence kurye isimleri daha kalın yazılmalı ve ekranda daha güzel renkler kullanılmalıdır. Sorunun tasarımdan kaynaklandığını düşünüyorum.",
  },
  {
    answerSectionId: "q3",
    value:
      "CSS ile butonu yeşil yaparım. Böylece kullanıcı atamanın çalıştığını daha rahat anlar.",
  },
] as const;

const commonFixtureContext = {
  fixtureVersion: "shipday-fullstack-criterion-evaluator-fixture-v1",
  selectedSectionIds: ["q1", "q3"],
  provenance: {
    source:
      "Canonical scenario package, committed evaluator pack, and stored answers exported from a guarded read-only disposable DB copy.",
    extractionMode: "READ_ONLY_DISPOSABLE_COPY",
    scenarioPackageId: "cms5yo0zc0009l05ule3ln3u2",
    selectedScenarioId: "cms5ygzl30008l0gjul06z4ju",
    applicationSelectionRule:
      "Latest eligible exact-package application containing exactly one non-empty q1 and q3 answer; source identity intentionally omitted.",
    sourceApplicationIdentityOmitted: true,
  },
  piiRedactionAssertion: {
    verified: true,
    candidateIdentityOmitted: true,
    sourceApplicationIdentityOmitted: true,
    directContactFieldsOmitted: true,
  },
  evaluatorIdentity: {
    version: "scenario-work-pack-evaluation-v3",
    evaluatorContractVersion: "evaluator-integrity-v1",
    trustedSourceLedgerIdentity:
      "trusted-evaluator-source-ledger-v1:36d8c8b4af90f9f2311d110947d853f4a4cdd0421a83c3a6da7d1ddf96d9963e",
    caseHash: CASE_HASH,
    candidatePackHash: PACK_HASH,
    generationContractSnapshotHash:
      "63fdb583cd22d64ef6a225504174753f1f071a0f08bcde22820ad544e1af20d2",
    generationExecutionIdentityHash:
      "03e234ab8996c33a154522d3596b551621da658dec765806bd4688da786774a4",
  },
  candidatePack: {
    version: "scenario-work-pack-v2",
    caseId: CASE_ID,
    caseHash: CASE_HASH,
    packHash: PACK_HASH,
    title: "Kurye Atama Akışında Filtre ve Uygunluk Tutarlılığı",
    answerSections: [
      {
        id: "q1",
        title: "Mevcut akışı teşhis et",
        phase: "diagnosis",
        prompt:
          "Mevcut kanıtlara dayanarak filtrelenmiş liste, atama isteği ve ekran güncellemesi arasındaki olası kopuş noktalarını açıkla. Kanıt ile varsayımı ayır.",
        responseMode: "diagnosis_and_recommendation",
        expectedResponseParts: [
          "En az iki olası kopuş noktası",
          "Her nokta için ilgili kanıt",
          "Doğrulanması gereken belirsizlikler",
        ],
        relevantArtifactIds: [
          "art-brief",
          "art-ui-code",
          "art-attempts",
          "art-repro",
        ],
        required: true,
        estimatedMinutes: 5,
      },
      {
        id: "q3",
        title: "React akışını uygula",
        phase: "implementation",
        prompt:
          "Mevcut bileşeni geliştirerek filtre değişimleri, seçim, istek yaşam döngüsü, hata gösterimi ve başarılı atama sonrası ekran durumunu nasıl yöneteceğini göster. Kod veya ayrıntılı pseudocode kullanabilirsin.",
        responseMode: "code_and_explanation",
        expectedResponseParts: [
          "Önerilen state yapısı",
          "İstek öncesi, sırasında ve sonrasındaki davranış",
          "Başarı ve hata işleme örneği",
          "Filtre veya veri değişiminde seçimin ele alınması",
        ],
        relevantArtifactIds: ["art-api", "art-ui-code", "art-repro"],
        required: true,
        estimatedMinutes: 7,
      },
    ],
    artifacts: [
      {
        id: "art-api",
        type: "api",
        subtype: "current_assignment_endpoint",
        title: "Mevcut teslimata kurye atama API sözleşmesi",
        description:
          "İstemcinin kullandığı mevcut atama uç noktası ve şema biçimleri.",
        fileName: "mevcut-atama-api.json",
        content: {
          kind: "rest_contract",
          method: "POST",
          path: "/v1/deliveries/{deliveryId}/courier-assignment",
          request: { schema: '{ "courierId": "string" }' },
          successResponse: {
            schema:
              '{ "deliveryId": "string", "courierId": "string", "assignmentStatus": "string" }',
          },
          errorResponse: {
            schema: '{ "code": "string", "message": "string" }',
          },
        },
        languageOrFormat: "application/json",
        downloadable: true,
        candidateVisible: true,
        evidenceTier: "core",
        sourceCaseHash: CASE_HASH,
      },
      {
        id: "art-attempts",
        type: "data",
        subtype: "assignment_request_samples",
        title: "Gözlenen atama denemeleri",
        description:
          "Aynı operasyon oturumunda kaydedilmiş sentetik atama isteği ve yanıt örnekleri.",
        fileName: "atama-denemeleri.json",
        content: {
          kind: "table",
          tableName: "assignment_attempts",
          description:
            "Aynı operasyon oturumunda kaydedilmiş sentetik atama isteği ve yanıt örnekleri.",
          columns: [
            {
              name: "attempt_time",
              type: "string",
              nullable: false,
              description: "İsteğin kaydedildiği zaman",
            },
            {
              name: "delivery_id",
              type: "string",
              nullable: false,
              description: "Teslimat kimliği",
            },
            {
              name: "courier_id",
              type: "string",
              nullable: false,
              description: "Seçilen kurye kimliği",
            },
            {
              name: "ui_zone_filter",
              type: "string",
              nullable: false,
              description: "İstemcide seçili bölge",
            },
            {
              name: "ui_online_only",
              type: "boolean",
              nullable: false,
              description: "İstemcideki çevrimiçi filtresi",
            },
            {
              name: "http_status",
              type: "number",
              nullable: false,
              description: "Gözlenen yanıt durum kodu",
            },
            {
              name: "response_code",
              type: "string",
              nullable: false,
              description: "Servisin döndürdüğü kod",
            },
            {
              name: "response_message",
              type: "string",
              nullable: false,
              description: "Servisin döndürdüğü mesaj",
            },
          ],
          rows: [
            {
              attempt_time: "2025-02-12T10:14:03Z",
              delivery_id: "dlv-4821",
              courier_id: "cr-208",
              ui_zone_filter: "north",
              ui_online_only: true,
              http_status: 409,
              response_code: "COURIER_UNAVAILABLE",
              response_message: "Courier is not available for this delivery",
            },
            {
              attempt_time: "2025-02-12T10:16:41Z",
              delivery_id: "dlv-4821",
              courier_id: "cr-214",
              ui_zone_filter: "north",
              ui_online_only: true,
              http_status: 200,
              response_code: "ASSIGNED",
              response_message: "Assignment created",
            },
            {
              attempt_time: "2025-02-12T10:18:09Z",
              delivery_id: "dlv-4970",
              courier_id: "cr-214",
              ui_zone_filter: "all",
              ui_online_only: true,
              http_status: 409,
              response_code: "COURIER_UNAVAILABLE",
              response_message: "Courier is not available for this delivery",
            },
          ],
        },
        languageOrFormat: "application/json",
        downloadable: true,
        candidateVisible: true,
        evidenceTier: "core",
        sourceCaseHash: CASE_HASH,
      },
      {
        id: "art-brief",
        type: "product_research",
        subtype: "feature_brief",
        title: "Kurye atama ekranı: mevcut ürün bağlamı",
        description:
          "Atama ekranının mevcut kullanım amacı ve gözlenen ürün davranışı için kısa bağlam.",
        fileName: "kurye-atama-baglami.json",
        content: {
          kind: "product_requirement",
          documentSections: [
            {
              heading: "Ekranın amacı",
              body: "Operasyon kullanıcısı, açık bir teslimat için filtrelenmiş kurye listesinden bir kurye seçer ve atama ya da yeniden atama işlemi başlatır.",
            },
            {
              heading: "Mevcut filtreler",
              body: "Liste; hizmet bölgesi, çevrimiçi durumu ve araç tipi filtreleri ile daraltılabiliyor. Filtreler tarayıcıda seçili teslimatın kimliğiyle birlikte tutuluyor.",
            },
            {
              heading: "Gözlenen durum",
              body: "Kullanıcı bir kurye seçtikten sonra atama isteği gönderiliyor. Bazı isteklerde servis uygun olmadığını bildiriyor. Bazı başarılı yanıtlardan sonra teslimat kartındaki atanan kurye adı, kullanıcı sayfayı yenileyene kadar eski kalabiliyor.",
            },
            {
              heading: "Kapsam",
              body: "Bu çalışma yalnızca tek teslimat için manuel kurye atama ve yeniden atama akışını kapsar. Rota optimizasyonu ve otomatik kurye önerisi kapsam dışıdır.",
            },
          ],
        },
        languageOrFormat: "application/json",
        downloadable: true,
        candidateVisible: true,
        evidenceTier: "core",
        sourceCaseHash: CASE_HASH,
      },
      {
        id: "art-repro",
        type: "repro_observation",
        subtype: "manual_reproduction",
        title: "Manuel yeniden üretim gözlemleri",
        description:
          "Operasyon ortamına benzer sentetik ortamda kaydedilmiş adımlı gözlemler.",
        fileName: "atama-yeniden-uretim.json",
        content: {
          kind: "repro_observation",
          reproObservations: [
            {
              observationId: "obs-01",
              input:
                "Teslimat dlv-4821; bölge filtresi north; sadece çevrimiçi açık",
              steps: [
                "Kurye atama panelini aç.",
                "north bölgesini seç ve sadece çevrimiçi filtresini açık bırak.",
                "cr-208 kuryesini seç.",
                "Ata düğmesine bir kez bas.",
              ],
              observedBehavior:
                "cr-208 listede görünür. İstek sonrasında görünür bir hata mesajı oluşmaz ve seçim ekranda kalır.",
              environment: "Web uygulaması, test operasyon alanı",
              expectedBehavior:
                "Kullanıcı atama sonucunu ekranda anlayabilmelidir.",
              sourceRef: "manual-session-12",
              notes:
                "İstek sonucunda tarayıcı konsolunda yanıt işlenmiş bir kullanıcı mesajı gözlenmedi.",
            },
            {
              observationId: "obs-02",
              input:
                "Teslimat dlv-4821; bölge filtresi north; sadece çevrimiçi açık",
              steps: [
                "Paneli yeniden aç.",
                "cr-214 kuryesini seç.",
                "Ata düğmesine bir kez bas.",
                "Teslimat kartına dön.",
              ],
              observedBehavior:
                "Atama isteği tamamlandıktan sonra panel kapanmaz; teslimat kartında atanan kurye alanı önceki değerini göstermeye devam eder.",
              environment: "Web uygulaması, test operasyon alanı",
              expectedBehavior:
                "Başarılı işlemden sonra ilgili ekran alanları güncel durumu yansıtmalıdır.",
              sourceRef: "manual-session-12",
              notes:
                "Sayfa yenilendikten sonra teslimat kartında farklı bir kurye adı görünür.",
            },
          ],
        },
        languageOrFormat: "application/json",
        downloadable: true,
        candidateVisible: true,
        evidenceTier: "core",
        sourceCaseHash: CASE_HASH,
      },
      {
        id: "art-ui-code",
        type: "code",
        subtype: "react_component",
        title: "Mevcut React kurye atama bileşeni",
        description:
          "Atama panelinin mevcut istemci tarafı uygulamasından ilgili kesit.",
        fileName: "CourierAssignmentPanel.jsx",
        content: {
          kind: "source_file",
          fileName: "CourierAssignmentPanel.jsx",
          language: "JavaScript / React",
          code: [
            "import { useEffect, useState } from 'react';",
            "",
            "export default function CourierAssignmentPanel({ deliveryId, couriers }) {",
            "  const [zone, setZone] = useState('all');",
            "  const [onlineOnly, setOnlineOnly] = useState(true);",
            "  const [visibleCouriers, setVisibleCouriers] = useState([]);",
            "  const [selectedCourierId, setSelectedCourierId] = useState(null);",
            "  const [assigning, setAssigning] = useState(false);",
            "",
            "  useEffect(() => {",
            "    setVisibleCouriers(",
            "      couriers.filter((courier) =>",
            "        (zone === 'all' || courier.zone === zone) &&",
            "        (!onlineOnly || courier.online)",
            "      )",
            "    );",
            "  }, [zone, onlineOnly]);",
            "",
            "  async function assignCourier() {",
            "    if (!selectedCourierId) return;",
            "    setAssigning(true);",
            "    await fetch(`/v1/deliveries/${deliveryId}/courier-assignment`, {",
            "      method: 'POST',",
            "      headers: { 'Content-Type': 'application/json' },",
            "      body: JSON.stringify({ courierId: selectedCourierId })",
            "    });",
            "    setAssigning(false);",
            "  }",
            "",
            "  return (",
            "    <section>",
            "      <select value={zone} onChange={(event) => setZone(event.target.value)}>",
            "        <option value=\"all\">Tüm bölgeler</option>",
            "        <option value=\"north\">Kuzey</option>",
            "        <option value=\"central\">Merkez</option>",
            "      </select>",
            "      <label>",
            "        <input type=\"checkbox\" checked={onlineOnly}",
            "          onChange={(event) => setOnlineOnly(event.target.checked)} />",
            "        Sadece çevrimiçi",
            "      </label>",
            "      <ul>",
            "        {visibleCouriers.map((courier) => (",
            "          <li key={courier.id}>",
            "            <button onClick={() => setSelectedCourierId(courier.id)}>",
            "              {courier.name} — {courier.vehicleType}",
            "            </button>",
            "          </li>",
            "        ))}",
            "      </ul>",
            "      <button disabled={assigning || !selectedCourierId} onClick={assignCourier}>",
            "        {assigning ? 'Atanıyor…' : 'Ata'}",
            "      </button>",
            "    </section>",
            "  );",
            "}",
          ].join("\n"),
        },
        languageOrFormat: "text/javascript",
        downloadable: true,
        candidateVisible: true,
        evidenceTier: "core",
        sourceCaseHash: CASE_HASH,
      },
    ],
  },
  evaluatorPack: {
    version: "scenario-work-pack-evaluation-v3",
    evaluatorContractVersion: "evaluator-integrity-v1",
    caseId: CASE_ID,
    caseHash: CASE_HASH,
    candidatePackHash: PACK_HASH,
    trustedSourceLedgerIdentity:
      "trusted-evaluator-source-ledger-v1:36d8c8b4af90f9f2311d110947d853f4a4cdd0421a83c3a6da7d1ddf96d9963e",
    answerSectionRubric: [
      {
        answerSectionId: "q1",
        measuredCapabilityIds: [
          "api_data_flow",
          "react_state_management",
        ],
        criteria: [
          {
            id: "q1-c1",
            capabilityId: "api_data_flow",
            evidenceRefs: [
              { artifactId: "art-attempts", fieldId: "http_status" },
              { artifactId: "art-attempts", fieldId: "response_code" },
              { artifactId: "art-repro", fieldId: "observedBehavior" },
            ],
            strongSignal:
              "API sonucunu kullanıcı arayüzü davranışından ayırır ve 409 yanıtlarını somut gözlemlerle ilişkilendirir.",
            weakSignal:
              "Yalnızca genel olarak frontend ve backend uyumsuzluğundan söz eder.",
            disqualifyingError:
              "Gözlenen tüm reddedilmeleri API’nin başarılı atama yanıtı olarak yorumlar.",
          },
          {
            id: "q1-c2",
            capabilityId: "react_state_management",
            evidenceRefs: [
              { artifactId: "art-ui-code", fieldId: "code" },
              { artifactId: "art-repro", fieldId: "notes" },
            ],
            strongSignal:
              "Bileşendeki durum güncellemelerinin teslimat kartı ve hata görünürlüğüyle ilişkisini açıkça inceler.",
            weakSignal: "Kodun yalnızca filtreleme kısmını anlatır.",
            disqualifyingError:
              "Kodda olmayan bir hata veya teslimat güncelleme mekanizması bulunduğunu iddia eder.",
          },
        ],
      },
      {
        answerSectionId: "q3",
        measuredCapabilityIds: ["react_state_management", "framework_usage"],
        criteria: [
          {
            id: "q3-c1",
            capabilityId: "react_state_management",
            evidenceRefs: [
              { artifactId: "art-ui-code", fieldId: "code" },
              { artifactId: "art-repro", fieldId: "observedBehavior" },
            ],
            strongSignal:
              "Yüklenme, hata, seçili kurye ve başarılı sonuç sonrası görünüm için açık durum geçişleri kurar.",
            weakSignal: "Yalnızca fetch çağrısına try/catch ekler.",
            disqualifyingError:
              "Atama sürerken tekrar gönderimi etkin bırakır ve sonuç durumunu hiç işlemez.",
          },
          {
            id: "q3-c2",
            capabilityId: "framework_usage",
            evidenceRefs: [
              { artifactId: "art-ui-code", fieldId: "code" },
              { artifactId: "art-repro", fieldId: "expectedBehavior" },
            ],
            strongSignal:
              "React state ve props akışını kullanarak teslimat görünümünün yenilenmesi için uygulanabilir bir veri sahipliği yaklaşımı tanımlar.",
            weakSignal:
              "Sayfanın her başarıda zorunlu olarak tamamen yenilenmesini tek çözüm olarak verir.",
            disqualifyingError:
              "Bileşen dışındaki teslimat bilgisinin kendiliğinden güncellendiğini varsayar.",
          },
        ],
      },
    ],
    artifactEvidenceMap: [
      {
        artifactId: "art-attempts",
        expectedUse:
          "Gözlenen atama denemeleri materyali ilgili soruda kanıt olarak kullanılmalı.",
        visibleFieldIds: [
          "attempt_time",
          "courier_id",
          "delivery_id",
          "http_status",
          "response_code",
          "response_message",
          "ui_online_only",
          "ui_zone_filter",
        ],
        answerSectionIds: ["q1", "q2", "q4", "q5"],
      },
      {
        artifactId: "art-repro",
        expectedUse:
          "Manuel yeniden üretim gözlemleri materyali ilgili soruda kanıt olarak kullanılmalı.",
        visibleFieldIds: [
          "environment",
          "expectedBehavior",
          "input",
          "notes",
          "observationId",
          "observedBehavior",
          "sourceRef",
          "steps",
        ],
        answerSectionIds: ["q1", "q3", "q4"],
      },
      {
        artifactId: "art-ui-code",
        expectedUse:
          "Mevcut React kurye atama bileşeni materyali ilgili soruda kanıt olarak kullanılmalı.",
        visibleFieldIds: ["code"],
        answerSectionIds: ["q1", "q3", "q4", "q5"],
      },
    ],
  },
} as const;

export const SHIPDAY_FULLSTACK_QUALITY_CEILING_V1 = {
  ...commonFixtureContext,
  fixtureId: "SHIPDAY_FULLSTACK_QUALITY_CEILING_V1",
  provisionalReference: true,
  provisionalReferenceNotice:
    "Provisional ceiling labels only; these are not expert-verified gold labels.",
  answers: qualityCeilingAnswers,
  provisionalExpectedOutcomes: [
    {
      answerSectionId: "q1",
      criterionId: "q1-c1",
      outcome: "STRONG",
      disqualifyingErrorDetected: false,
    },
    {
      answerSectionId: "q1",
      criterionId: "q1-c2",
      outcome: "STRONG",
      disqualifyingErrorDetected: false,
    },
    {
      answerSectionId: "q3",
      criterionId: "q3-c1",
      outcome: "STRONG",
      disqualifyingErrorDetected: false,
    },
    {
      answerSectionId: "q3",
      criterionId: "q3-c2",
      outcome: "STRONG",
      disqualifyingErrorDetected: false,
    },
  ],
} as const satisfies CriterionEvaluatorFixture;

export const SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1 = {
  ...commonFixtureContext,
  fixtureId: "SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1",
  provisionalReference: true,
  provisionalReferenceNotice:
    "Provisional negative-control labels only; these are not expert-verified gold labels.",
  answers: nonsenseAnswers,
  provisionalExpectedOutcomes: [
    {
      answerSectionId: "q1",
      criterionId: "q1-c1",
      outcome: "NOT_MET",
      disqualifyingErrorDetected: false,
    },
    {
      answerSectionId: "q1",
      criterionId: "q1-c2",
      outcome: "NOT_MET",
      disqualifyingErrorDetected: false,
    },
    {
      answerSectionId: "q3",
      criterionId: "q3-c1",
      outcome: "NOT_MET",
      disqualifyingErrorDetected: false,
    },
    {
      answerSectionId: "q3",
      criterionId: "q3-c2",
      outcome: "NOT_MET",
      disqualifyingErrorDetected: false,
    },
  ],
} as const satisfies CriterionEvaluatorFixture;

export const SHIPDAY_CRITERION_EVALUATOR_FIXTURES = [
  SHIPDAY_FULLSTACK_QUALITY_CEILING_V1,
  SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1,
] as const;
