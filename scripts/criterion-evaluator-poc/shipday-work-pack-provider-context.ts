import type { CriterionEvaluatorExecutionFixture } from "./contract";

export type ShipdayWorkPackProviderContext = Pick<
  CriterionEvaluatorExecutionFixture,
  "candidatePack" | "evaluatorPack"
>;

export const SHIPDAY_WORK_PACK_PROVIDER_CONTEXT =
{
  "candidatePack": {
    "version": "scenario-work-pack-v2",
    "caseId": "ai_work_pack_cms5y8x7p000el0ug1b8gfrm0_cms5ygzl30008l0gjul06z4ju",
    "caseHash": "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5",
    "packHash": "86f51edac4228e9e3ae9ea3a9f7de7081854ea7d17d7759487287d504e182099",
    "title": "Kurye Atama Akışında Filtre ve Uygunluk Tutarlılığı",
    "answerSections": [
      {
        "id": "q1",
        "title": "Mevcut akışı teşhis et",
        "phase": "diagnosis",
        "prompt": "Mevcut kanıtlara dayanarak filtrelenmiş liste, atama isteği ve ekran güncellemesi arasındaki olası kopuş noktalarını açıkla. Kanıt ile varsayımı ayır.",
        "responseMode": "diagnosis_and_recommendation",
        "expectedResponseParts": [
          "En az iki olası kopuş noktası",
          "Her nokta için ilgili kanıt",
          "Doğrulanması gereken belirsizlikler"
        ],
        "relevantArtifactIds": [
          "art-brief",
          "art-ui-code",
          "art-attempts",
          "art-repro"
        ],
        "required": true,
        "estimatedMinutes": 5
      },
      {
        "id": "q3",
        "title": "React akışını uygula",
        "phase": "implementation",
        "prompt": "Mevcut bileşeni geliştirerek filtre değişimleri, seçim, istek yaşam döngüsü, hata gösterimi ve başarılı atama sonrası ekran durumunu nasıl yöneteceğini göster. Kod veya ayrıntılı pseudocode kullanabilirsin.",
        "responseMode": "code_and_explanation",
        "expectedResponseParts": [
          "Önerilen state yapısı",
          "İstek öncesi, sırasında ve sonrasındaki davranış",
          "Başarı ve hata işleme örneği",
          "Filtre veya veri değişiminde seçimin ele alınması"
        ],
        "relevantArtifactIds": [
          "art-api",
          "art-ui-code",
          "art-repro"
        ],
        "required": true,
        "estimatedMinutes": 7
      }
    ],
    "artifacts": [
      {
        "id": "art-api",
        "type": "api",
        "subtype": "current_assignment_endpoint",
        "title": "Mevcut teslimata kurye atama API sözleşmesi",
        "description": "İstemcinin kullandığı mevcut atama uç noktası ve şema biçimleri.",
        "fileName": "mevcut-atama-api.json",
        "content": {
          "kind": "rest_contract",
          "method": "POST",
          "path": "/v1/deliveries/{deliveryId}/courier-assignment",
          "request": {
            "schema": "{ \"courierId\": \"string\" }"
          },
          "successResponse": {
            "schema": "{ \"deliveryId\": \"string\", \"courierId\": \"string\", \"assignmentStatus\": \"string\" }"
          },
          "errorResponse": {
            "schema": "{ \"code\": \"string\", \"message\": \"string\" }"
          }
        },
        "languageOrFormat": "application/json",
        "downloadable": true,
        "candidateVisible": true,
        "evidenceTier": "core",
        "sourceCaseHash": "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5"
      },
      {
        "id": "art-attempts",
        "type": "data",
        "subtype": "assignment_request_samples",
        "title": "Gözlenen atama denemeleri",
        "description": "Aynı operasyon oturumunda kaydedilmiş sentetik atama isteği ve yanıt örnekleri.",
        "fileName": "atama-denemeleri.json",
        "content": {
          "kind": "table",
          "tableName": "assignment_attempts",
          "description": "Aynı operasyon oturumunda kaydedilmiş sentetik atama isteği ve yanıt örnekleri.",
          "columns": [
            {
              "name": "attempt_time",
              "type": "string",
              "nullable": false,
              "description": "İsteğin kaydedildiği zaman"
            },
            {
              "name": "delivery_id",
              "type": "string",
              "nullable": false,
              "description": "Teslimat kimliği"
            },
            {
              "name": "courier_id",
              "type": "string",
              "nullable": false,
              "description": "Seçilen kurye kimliği"
            },
            {
              "name": "ui_zone_filter",
              "type": "string",
              "nullable": false,
              "description": "İstemcide seçili bölge"
            },
            {
              "name": "ui_online_only",
              "type": "boolean",
              "nullable": false,
              "description": "İstemcideki çevrimiçi filtresi"
            },
            {
              "name": "http_status",
              "type": "number",
              "nullable": false,
              "description": "Gözlenen yanıt durum kodu"
            },
            {
              "name": "response_code",
              "type": "string",
              "nullable": false,
              "description": "Servisin döndürdüğü kod"
            },
            {
              "name": "response_message",
              "type": "string",
              "nullable": false,
              "description": "Servisin döndürdüğü mesaj"
            }
          ],
          "rows": [
            {
              "attempt_time": "2025-02-12T10:14:03Z",
              "delivery_id": "dlv-4821",
              "courier_id": "cr-208",
              "ui_zone_filter": "north",
              "ui_online_only": true,
              "http_status": 409,
              "response_code": "COURIER_UNAVAILABLE",
              "response_message": "Courier is not available for this delivery"
            },
            {
              "attempt_time": "2025-02-12T10:16:41Z",
              "delivery_id": "dlv-4821",
              "courier_id": "cr-214",
              "ui_zone_filter": "north",
              "ui_online_only": true,
              "http_status": 200,
              "response_code": "ASSIGNED",
              "response_message": "Assignment created"
            },
            {
              "attempt_time": "2025-02-12T10:18:09Z",
              "delivery_id": "dlv-4970",
              "courier_id": "cr-214",
              "ui_zone_filter": "all",
              "ui_online_only": true,
              "http_status": 409,
              "response_code": "COURIER_UNAVAILABLE",
              "response_message": "Courier is not available for this delivery"
            }
          ]
        },
        "languageOrFormat": "application/json",
        "downloadable": true,
        "candidateVisible": true,
        "evidenceTier": "core",
        "sourceCaseHash": "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5"
      },
      {
        "id": "art-brief",
        "type": "product_research",
        "subtype": "feature_brief",
        "title": "Kurye atama ekranı: mevcut ürün bağlamı",
        "description": "Atama ekranının mevcut kullanım amacı ve gözlenen ürün davranışı için kısa bağlam.",
        "fileName": "kurye-atama-baglami.json",
        "content": {
          "kind": "product_requirement",
          "documentSections": [
            {
              "heading": "Ekranın amacı",
              "body": "Operasyon kullanıcısı, açık bir teslimat için filtrelenmiş kurye listesinden bir kurye seçer ve atama ya da yeniden atama işlemi başlatır."
            },
            {
              "heading": "Mevcut filtreler",
              "body": "Liste; hizmet bölgesi, çevrimiçi durumu ve araç tipi filtreleri ile daraltılabiliyor. Filtreler tarayıcıda seçili teslimatın kimliğiyle birlikte tutuluyor."
            },
            {
              "heading": "Gözlenen durum",
              "body": "Kullanıcı bir kurye seçtikten sonra atama isteği gönderiliyor. Bazı isteklerde servis uygun olmadığını bildiriyor. Bazı başarılı yanıtlardan sonra teslimat kartındaki atanan kurye adı, kullanıcı sayfayı yenileyene kadar eski kalabiliyor."
            },
            {
              "heading": "Kapsam",
              "body": "Bu çalışma yalnızca tek teslimat için manuel kurye atama ve yeniden atama akışını kapsar. Rota optimizasyonu ve otomatik kurye önerisi kapsam dışıdır."
            }
          ]
        },
        "languageOrFormat": "application/json",
        "downloadable": true,
        "candidateVisible": true,
        "evidenceTier": "core",
        "sourceCaseHash": "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5"
      },
      {
        "id": "art-repro",
        "type": "repro_observation",
        "subtype": "manual_reproduction",
        "title": "Manuel yeniden üretim gözlemleri",
        "description": "Operasyon ortamına benzer sentetik ortamda kaydedilmiş adımlı gözlemler.",
        "fileName": "atama-yeniden-uretim.json",
        "content": {
          "kind": "repro_observation",
          "reproObservations": [
            {
              "observationId": "obs-01",
              "input": "Teslimat dlv-4821; bölge filtresi north; sadece çevrimiçi açık",
              "steps": [
                "Kurye atama panelini aç.",
                "north bölgesini seç ve sadece çevrimiçi filtresini açık bırak.",
                "cr-208 kuryesini seç.",
                "Ata düğmesine bir kez bas."
              ],
              "observedBehavior": "cr-208 listede görünür. İstek sonrasında görünür bir hata mesajı oluşmaz ve seçim ekranda kalır.",
              "environment": "Web uygulaması, test operasyon alanı",
              "expectedBehavior": "Kullanıcı atama sonucunu ekranda anlayabilmelidir.",
              "sourceRef": "manual-session-12",
              "notes": "İstek sonucunda tarayıcı konsolunda yanıt işlenmiş bir kullanıcı mesajı gözlenmedi."
            },
            {
              "observationId": "obs-02",
              "input": "Teslimat dlv-4821; bölge filtresi north; sadece çevrimiçi açık",
              "steps": [
                "Paneli yeniden aç.",
                "cr-214 kuryesini seç.",
                "Ata düğmesine bir kez bas.",
                "Teslimat kartına dön."
              ],
              "observedBehavior": "Atama isteği tamamlandıktan sonra panel kapanmaz; teslimat kartında atanan kurye alanı önceki değerini göstermeye devam eder.",
              "environment": "Web uygulaması, test operasyon alanı",
              "expectedBehavior": "Başarılı işlemden sonra ilgili ekran alanları güncel durumu yansıtmalıdır.",
              "sourceRef": "manual-session-12",
              "notes": "Sayfa yenilendikten sonra teslimat kartında farklı bir kurye adı görünür."
            }
          ]
        },
        "languageOrFormat": "application/json",
        "downloadable": true,
        "candidateVisible": true,
        "evidenceTier": "core",
        "sourceCaseHash": "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5"
      },
      {
        "id": "art-ui-code",
        "type": "code",
        "subtype": "react_component",
        "title": "Mevcut React kurye atama bileşeni",
        "description": "Atama panelinin mevcut istemci tarafı uygulamasından ilgili kesit.",
        "fileName": "CourierAssignmentPanel.jsx",
        "content": {
          "kind": "source_file",
          "fileName": "CourierAssignmentPanel.jsx",
          "language": "JavaScript / React",
          "code": "import { useEffect, useState } from 'react';\n\nexport default function CourierAssignmentPanel({ deliveryId, couriers }) {\n  const [zone, setZone] = useState('all');\n  const [onlineOnly, setOnlineOnly] = useState(true);\n  const [visibleCouriers, setVisibleCouriers] = useState([]);\n  const [selectedCourierId, setSelectedCourierId] = useState(null);\n  const [assigning, setAssigning] = useState(false);\n\n  useEffect(() => {\n    setVisibleCouriers(\n      couriers.filter((courier) =>\n        (zone === 'all' || courier.zone === zone) &&\n        (!onlineOnly || courier.online)\n      )\n    );\n  }, [zone, onlineOnly]);\n\n  async function assignCourier() {\n    if (!selectedCourierId) return;\n    setAssigning(true);\n    await fetch(`/v1/deliveries/${deliveryId}/courier-assignment`, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/json' },\n      body: JSON.stringify({ courierId: selectedCourierId })\n    });\n    setAssigning(false);\n  }\n\n  return (\n    <section>\n      <select value={zone} onChange={(event) => setZone(event.target.value)}>\n        <option value=\"all\">Tüm bölgeler</option>\n        <option value=\"north\">Kuzey</option>\n        <option value=\"central\">Merkez</option>\n      </select>\n      <label>\n        <input type=\"checkbox\" checked={onlineOnly}\n          onChange={(event) => setOnlineOnly(event.target.checked)} />\n        Sadece çevrimiçi\n      </label>\n      <ul>\n        {visibleCouriers.map((courier) => (\n          <li key={courier.id}>\n            <button onClick={() => setSelectedCourierId(courier.id)}>\n              {courier.name} — {courier.vehicleType}\n            </button>\n          </li>\n        ))}\n      </ul>\n      <button disabled={assigning || !selectedCourierId} onClick={assignCourier}>\n        {assigning ? 'Atanıyor…' : 'Ata'}\n      </button>\n    </section>\n  );\n}"
        },
        "languageOrFormat": "text/javascript",
        "downloadable": true,
        "candidateVisible": true,
        "evidenceTier": "core",
        "sourceCaseHash": "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5"
      }
    ]
  },
  "evaluatorPack": {
    "version": "scenario-work-pack-evaluation-v3",
    "evaluatorContractVersion": "evaluator-integrity-v1",
    "caseId": "ai_work_pack_cms5y8x7p000el0ug1b8gfrm0_cms5ygzl30008l0gjul06z4ju",
    "caseHash": "dbab6be9c957ca492592da1ed027b93be1a2cb2a1b7632839d8065f2508463f5",
    "candidatePackHash": "86f51edac4228e9e3ae9ea3a9f7de7081854ea7d17d7759487287d504e182099",
    "trustedSourceLedgerIdentity": "trusted-evaluator-source-ledger-v1:36d8c8b4af90f9f2311d110947d853f4a4cdd0421a83c3a6da7d1ddf96d9963e",
    "answerSectionRubric": [
      {
        "answerSectionId": "q1",
        "measuredCapabilityIds": [
          "api_data_flow",
          "react_state_management"
        ],
        "criteria": [
          {
            "id": "q1-c1",
            "capabilityId": "api_data_flow",
            "evidenceRefs": [
              {
                "artifactId": "art-attempts",
                "fieldId": "http_status"
              },
              {
                "artifactId": "art-attempts",
                "fieldId": "response_code"
              },
              {
                "artifactId": "art-repro",
                "fieldId": "observedBehavior"
              }
            ],
            "strongSignal": "API sonucunu kullanıcı arayüzü davranışından ayırır ve 409 yanıtlarını somut gözlemlerle ilişkilendirir.",
            "weakSignal": "Yalnızca genel olarak frontend ve backend uyumsuzluğundan söz eder.",
            "disqualifyingError": "Gözlenen tüm reddedilmeleri API’nin başarılı atama yanıtı olarak yorumlar."
          },
          {
            "id": "q1-c2",
            "capabilityId": "react_state_management",
            "evidenceRefs": [
              {
                "artifactId": "art-ui-code",
                "fieldId": "code"
              },
              {
                "artifactId": "art-repro",
                "fieldId": "notes"
              }
            ],
            "strongSignal": "Bileşendeki durum güncellemelerinin teslimat kartı ve hata görünürlüğüyle ilişkisini açıkça inceler.",
            "weakSignal": "Kodun yalnızca filtreleme kısmını anlatır.",
            "disqualifyingError": "Kodda olmayan bir hata veya teslimat güncelleme mekanizması bulunduğunu iddia eder."
          }
        ]
      },
      {
        "answerSectionId": "q3",
        "measuredCapabilityIds": [
          "react_state_management",
          "framework_usage"
        ],
        "criteria": [
          {
            "id": "q3-c1",
            "capabilityId": "react_state_management",
            "evidenceRefs": [
              {
                "artifactId": "art-ui-code",
                "fieldId": "code"
              },
              {
                "artifactId": "art-repro",
                "fieldId": "observedBehavior"
              }
            ],
            "strongSignal": "Yüklenme, hata, seçili kurye ve başarılı sonuç sonrası görünüm için açık durum geçişleri kurar.",
            "weakSignal": "Yalnızca fetch çağrısına try/catch ekler.",
            "disqualifyingError": "Atama sürerken tekrar gönderimi etkin bırakır ve sonuç durumunu hiç işlemez."
          },
          {
            "id": "q3-c2",
            "capabilityId": "framework_usage",
            "evidenceRefs": [
              {
                "artifactId": "art-ui-code",
                "fieldId": "code"
              },
              {
                "artifactId": "art-repro",
                "fieldId": "expectedBehavior"
              }
            ],
            "strongSignal": "React state ve props akışını kullanarak teslimat görünümünün yenilenmesi için uygulanabilir bir veri sahipliği yaklaşımı tanımlar.",
            "weakSignal": "Sayfanın her başarıda zorunlu olarak tamamen yenilenmesini tek çözüm olarak verir.",
            "disqualifyingError": "Bileşen dışındaki teslimat bilgisinin kendiliğinden güncellendiğini varsayar."
          }
        ]
      }
    ],
    "artifactEvidenceMap": [
      {
        "artifactId": "art-attempts",
        "expectedUse": "Gözlenen atama denemeleri materyali ilgili soruda kanıt olarak kullanılmalı.",
        "visibleFieldIds": [
          "attempt_time",
          "courier_id",
          "delivery_id",
          "http_status",
          "response_code",
          "response_message",
          "ui_online_only",
          "ui_zone_filter"
        ],
        "answerSectionIds": [
          "q1",
          "q2",
          "q4",
          "q5"
        ]
      },
      {
        "artifactId": "art-repro",
        "expectedUse": "Manuel yeniden üretim gözlemleri materyali ilgili soruda kanıt olarak kullanılmalı.",
        "visibleFieldIds": [
          "environment",
          "expectedBehavior",
          "input",
          "notes",
          "observationId",
          "observedBehavior",
          "sourceRef",
          "steps"
        ],
        "answerSectionIds": [
          "q1",
          "q3",
          "q4"
        ]
      },
      {
        "artifactId": "art-ui-code",
        "expectedUse": "Mevcut React kurye atama bileşeni materyali ilgili soruda kanıt olarak kullanılmalı.",
        "visibleFieldIds": [
          "code"
        ],
        "answerSectionIds": [
          "q1",
          "q3",
          "q4",
          "q5"
        ]
      }
    ]
  }
} as const satisfies ShipdayWorkPackProviderContext;
