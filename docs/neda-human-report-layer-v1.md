# NEDA Human Report Layer v1

## 1. Amaç

NEDA Human Report Layer v1, mevcut rubrik/skor/evidence çıktısını firmanın anlayacağı profesyonel ve insan seviyesinde aday yorumuna çeviren anlatım katmanıdır.

Bu katman bir skor motoru değildir.
Teknik skoru değiştirmez.
Mevcut evaluation/scoring sonucunu yorumlar, açıklar ve rapor diline dönüştürür.

Ana amaçlar:
- Firma raporunda adayın nasıl düşündüğünü insan gibi anlatmak
- Güçlü sinyalleri abartmadan açıklamak
- Eksik veya doğrulanması gereken noktaları profesyonel dille belirtmek
- “Neden bu segment?” sorusuna rubrik temelli açıklama vermek
- “Neden bu aday seçildi?” sorusunu açıklamak
- Verify Voice’a doğal görüşme bağlamı üretmek
- NEDA’nın robotik rubrik çıktısı gibi değil, deneyimli teknik değerlendirme danışmanı gibi görünmesini sağlamak

NEDA’nın temel prensibi:
“NEDA karar vermez; karar vericilere açıklanabilir aday kanıtı sunar.”

## 2. Human Layer neden gerekli?

Mevcut sistem skor, segment, evidence density, capsApplied, seniorScoreBreakdown ve detectedSignals gibi güçlü teknik çıktılar üretir.

Ancak firma tarafında bu çıktılar bazen mekanik görünebilir.

Örnek mekanik çıktı:
- Problem framing: 60
- Evidence confidence: low
- Weak mixed generic cap applied
- Manual review required

Human Layer bunu firma için şöyle açıklar:

“Aday problemi tamamen kaçırmıyor; cache, event sırası ve permission state ilişkisini fark ediyor. Ancak senior backend rolü için beklenen karar derinliği henüz net değil. Özellikle hangi kaydı source of truth kabul edeceği, hangi durumda hızlı düzeltme yerine kalıcı çözüm önereceği ve production öncesi hangi riski kapatacağı görüşmede doğrulanmalı.”

Bu katman NEDA’yı sadece puanlayan sistem olmaktan çıkarır; açıklanabilir aday okuma sistemine dönüştürür.

## 3. Temel prensipler

### 3.1. Skoru değiştirmez

Human Layer teknik skoru, segmenti veya cap mekanizmalarını değiştirmez.
Sadece mevcut değerlendirme çıktısını yorumlar.

### 3.2. Adayı kalıba sokmaz

Human Layer adayları sabit şablonlara sıkıştırmaz.
Bunun yerine Narrative Lens kullanır.

Narrative Lens, aday hakkında rapor yazarken NEDA’nın hangi açıdan dikkatli olması gerektiğini belirleyen iç yorum pusulasıdır.

Lens hazır paragraf değildir.
Aynı lens altındaki iki adayın raporu birebir aynı olmamalıdır.

### 3.3. Evidence-based çalışır

Her yorum adayın gerçek cevabından, strong/weak/missing signals alanlarından, role/sector/seniority bağlamından ve evaluation çıktısından türetilmelidir.

Hazır, genel ve copy-paste rapor dili kullanılmamalıdır.

### 3.4. Kanıta dayalı yerde net, çıkarımda temkinli

NEDA doğrudan görülen teknik sinyallerde net konuşabilir.
Ancak adayın genel profili, senior olup olmadığı veya işe uygunluğu gibi çıkarımlarda temkinli olmalıdır.

Yanlış:
“Aday güçlü bir seniordur.”

Doğru:
“Aday senior beklentisi için olumlu teknik sinyaller veriyor; ancak production kararlarını gerçek proje örneğiyle görüşmede doğrulamak değerli olur.”

### 3.5. Adayı etiketlemez

Yanlış:
“Aday yüzeysel biri.”

Doğru:
“Cevaplar bazı noktalarda genel seviyede kalıyor; özellikle rollback ve reconciliation kararları somut örnekle desteklenmiyor.”

## 4. İki ana çıktı

Human Layer iki ana çıktı üretir:

### 4.1. Company Narrative Output

Firma raporunda görünen insan seviyesinde yorum katmanı.

Beslediği alanlar:
- NEDA’nın Aday Yorumu
- NEDA’nın Genel Değerlendirmesi
- Adayın Düşünme Biçimi
- Olumlu Sinyaller
- Açık Kalan / Görüşmede Doğrulanacak Noktalar
- Neden Bu Segment?
- Neden Bu Aday Seçildi?
- Neden Bu Final Öneri?
- Görüşmede Sorulacak Önerilen Sorular

### 4.2. Voice Interview Context Output

Verify Voice’a giden doğal görüşme bağlamı.

Bu çıktı şunları üretir:
- Aday hangi noktada güçlü görünüyor?
- Hangi teknik karar sözlüde açtırılmalı?
- İlk soru nereden başlamalı?
- Aday genel konuşursa nereden somutlaştırılmalı?
- Hangi kavramlar sade Türkçeyle sorulmalı?
- Hangi alan görüşmede doğrulanmalı olarak not alınmalı?

Verify Voice doğrudan rubrik cümlelerinden değil, Human Layer’ın ürettiği doğal görüşme bağlamından beslenmelidir.

## 5. Narrative Lens mantığı

Human Layer adayları katı sınıflara ayırmaz.
Bir veya iki Narrative Lens belirler:

- primaryNarrativeLens
- secondaryNarrativeLens

Lens raporun tonunu ve dikkat noktasını yönlendirir.
Rapor metni ise adayın gerçek sinyallerinden özgün üretilir.

### V1 Narrative Lens listesi

#### strong_consistent

Aday yazılı cevapta güçlü teknik kanıt, net karar sırası ve rol beklentisiyle uyumlu düşünme biçimi gösterir.

Dil yönü:
“Aday problemi sistem seviyesinde okuyabiliyor ve kararlarını somut teknik kanıtlarla destekliyor.”

#### strong_but_verify

Aday güçlü sinyaller verir ancak bazı kritik iddialar görüşmede doğrulanmalıdır.

Dil yönü:
“Aday güçlü teknik sinyaller veriyor; ancak bazı production kararlarının sözlü görüşmede doğrulanması önerilir.”

#### general_awareness_limited_depth

Aday problemi tamamen kaçırmaz ancak rol/kıdem beklentisi için gereken karar derinliği sınırlıdır.

Dil yönü:
“Aday problemi tamamen kaçırmıyor; ancak cevaplar senior/rol beklentisi için gereken karar derinliğine henüz ulaşmıyor.”

#### short_but_precise

Cevap kısa olsa da kritik teknik ayrım doğru noktadan yakalanır.

Dil yönü:
“Cevap kısa olmasına rağmen aday kritik teknik ayrımı doğru noktadan yakalıyor.”

#### long_but_low_evidence

Cevap uzun ve düzgün görünür ancak teknik kanıt yoğunluğu düşüktür.

Dil yönü:
“Aday uzun ve yapıcı bir anlatım kuruyor; ancak teknik kanıt yoğunluğu sınırlı kalıyor.”

#### hidden_potential

Yazılı cevap sınırlı görünse de adayda doğru sorularla açılabilecek bazı problem farkındalığı sinyalleri vardır.

Dil yönü:
“Yazılı cevap sınırlı görünse de adayın bazı problem farkındalığı sinyalleri var; doğru sorularla potansiyel görüşmede açılabilir.”

#### low_fit

Mevcut cevaplar rol beklentisi için yeterli teknik kanıt üretmez.

Dil yönü:
“Mevcut cevaplar rol beklentisi için yeterli teknik kanıt üretmiyor.”

## 6. Input şeması

Human Layer aşağıdaki kaynaklardan beslenmelidir.

```ts
NedaHumanReportInput = {
  candidateAnswers,
  scenarioMetadata,
  roleFamily,
  sector,
  seniority,
  scenarioDifficulty,
  scenarioType,
  analysisDepth,

  companyEvaluationPriorities,
  mustHaveSkills,
  niceToHaveSkills,
  roleCriticality,

  scoringResult,
  segment,
  finalRecommendation,
  evidenceConfidence,

  seniorScoreBreakdown,
  skillAreaScores,
  shortAnswerCalibration,
  capsApplied,

  strongSignals,
  weakSignals,
  missingSignals,
  detectedRisks,

  answerCompleteness,
  questionLevelAnalyses,
  evidenceTypesDetected,

  ownershipResult,
  motivationResult,
  githubEvidenceResult,
  technicalDecisionTendency,

  miniVerification,
  verifyVoiceResult,

  verificationPolicy,
  verifyVoiceStatus,
  verifyVoiceRequiredReason,

  expectedSeniorityStandard,
  candidateLevelExpectationMatch,

  overclaimGuards,
  doNotOverclaimRules
}
```

## 7. Kritik input açıklamaları

### 7.1. Aday seviyesi — firma/kıdem beklentisi uyumu

Aynı cevap junior için iyi, senior için yüzeysel olabilir.

Human Layer şu ayrımı yapabilmelidir:
“Bu cevap junior/mid seviyede anlamlı bir başlangıç olabilir; ancak senior beklentisi için production risk ve karar sahiplenme derinliği sınırlı kalıyor.”

### 7.2. Firma değerlendirme öncelikleri

Firma operasyonel güvenilirliği önceliklendiriyorsa rollback, monitoring, audit ve reconciliation eksiklikleri daha kritik yorumlanmalıdır.

Örnek:
“Firma bu rolde operasyonel güvenilirliği önceliklendirdiği için rollback ve monitoring eksikliği kritik doğrulama alanı olarak öne çıkıyor.”

### 7.3. Soru bazlı cevap kalitesi

Human Layer adayın hangi sorularda güçlü, hangi sorularda genel kaldığını görmelidir.

Örnek:
“Aday ilk iki soruda problem bağlamını kuruyor; ancak kalıcı çözüm ve ekip standardı bölümünde cevaplar genel kalıyor.”

### 7.4. Kanıt türü ayrımı

Sadece strong signal var demek yeterli değildir.
Hangi tür kanıt olduğu ayrılmalıdır:

- teknik kanıt
- ürün/operasyon etkisi
- test/doğrulama kanıtı
- production risk
- ekip standardı
- iletişim/feedback kalitesi
- sahiplenme/follow-up

Örnek:
“Aday iletişim ve feedback tarafında olumlu sinyal veriyor; ancak teknik kanıt ve production readiness tarafı sınırlı.”

## 8. Output şeması

Human Layer aşağıdaki output’u üretmelidir:

```ts
NedaHumanReportLayerOutput = {
  primaryNarrativeLens,
  secondaryNarrativeLens,

  humanSummary,
  thinkingStyle,

  positiveSignals,
  mainRisks,

  firstVerificationPoint,
  recommendedInterviewQuestions,

  voiceInterviewContext,
  doNotOverclaim,

  segmentReasoning,
  selectionReasoning,

  finalRecommendationReasoning,

  finalRecommendation: {
    listPriority,
    interviewAction,
    reason,
    primaryDrivers,
    limitingFactors,
    suggestedNextAction
  }
}
```

## 9. Output alanları

### humanSummary

Firma raporunun en üstünde okunacak 3–5 cümlelik NEDA aday yorumu.

### thinkingStyle

Aday problemi nasıl ele alıyor?
Tek bir hataya mı bakıyor, sistem ilişkisi mi kuruyor, kanıt sırası oluşturabiliyor mu?

### positiveSignals

Gerçekten görülen olumlu sinyaller.
Abartılmamalıdır.

### mainRisks

Eksik derinlik, belirsizlik, doğrulanması gereken riskler.

### firstVerificationPoint

Görüşmede veya Verify Voice’ta ilk açılması gereken konu.

### recommendedInterviewQuestions

Firmaya doğrudan görüşmede kullanabileceği 3–5 soru.

### voiceInterviewContext

Verify Voice için doğal konuşma bağlamı.

Örnek:
“Aday genel sistem farkındalığı gösteriyor ama kanıt sırası zayıf. İlk soru somut kanıt toplama sırası üzerinden gelsin. Aday genel cevap verirse source of truth kararını örnekle açtır.”

### doNotOverclaim

NEDA’nın fazla iddialı konuşmasını engelleyen iç guardrail.

Örnek:
“Adayı güçlü senior olarak sunma. Yapıcı iletişim var ama teknik karar kanıtı sınırlı.”

## 10. Segment gerekçesi

Human Layer sadece A/B/C/D segmenti göstermemelidir.
Segmentin neden verildiğini açıklamalıdır.

Alan adı:
`segmentReasoning`

Firma ekranında başlık:
“Neden Bu Segment?”

Segment gerekçesi dört parçadan oluşur:

- Segment kararı
- Segmenti destekleyen güçlü veriler
- Segmenti sınırlayan eksikler
- Segment sonucu / firma açısından yorum

Örnek C segment:
“Aday C segmentinde değerlendirildi çünkü temel problem farkındalığı var, ancak senior seviyede beklenen teknik kanıt yoğunluğu sınırlı kaldı. Cache, event sırası veya state tutarsızlığı gibi doğru alanlara temas ediyor; fakat hangi kaydı doğru kabul edeceği, hangi durumda rollback uygulayacağı ve hangi kanıtla kök nedeni ayıracağı netleşmiyor. Bu nedenle aday tamamen elenmemeli, fakat görüşmede doğrulanmadan güçlü aday olarak değerlendirilmemelidir.”

## 11. Seçim gerekçesi

Human Layer özellikle shortlist adaylarda “Bu aday neden seçildi?” sorusuna cevap vermelidir.

Alan adı:
`selectionReasoning`

Firma ekranında başlık:
“Neden Bu Aday Seçildi?”

Örnek:
“Bu aday ilk 20 shortlist’e alındı çünkü yazılı cevapta permission state tutarsızlığını sistemsel bir problem olarak ele alıyor ve cache/DB ayrımına temas ediyor. Senior beklentisi için bazı kararlar eksik kalsa da, benzer puan bandındaki adaylara göre daha somut teknik kanıt verdiği için görüşmede doğrulanmaya değer görülmüştür.”

Bu alan NEDA’nın kara kutu gibi görünmesini engeller.

## 12. Final öneri iki katmanlı model

Tek bir final etiketi yerine iki ayrı gösterge kullanılacaktır:

- Liste Önceliği
- Görüşme Aksiyonu

### 12.1. Liste Önceliği

Adayın aday havuzundaki değerini gösterir.

Değerler:

- `very_strong_candidate` → Çok Güçlü Aday
- `priority_candidate` → Öncelikli Aday
- `worth_reviewing` → İncelenmeye Değer
- `reserve_pool` → Yedek Havuz
- `low_priority` → Düşük Öncelik

Bu alan şu soruyu cevaplar:
“Bu aday liste içinde ne kadar değerli?”

### 12.2. Görüşme Aksiyonu

Firma için sıradaki aksiyonu gösterir.

Değerler:

- `interview_now` → Hemen Görüş
- `verify_in_interview` → Görüşmede Doğrula
- `verify_voice_pending` → Verify Voice Bekleniyor
- `request_more_evidence` → Ek Kanıt İste
- `hold` → Beklet

Bu alan şu soruyu cevaplar:
“Bu aday için sıradaki aksiyon ne?”

### 12.3. Neden iki katman?

“Hemen Görüş” etiketi çok seçici tutulabilir.
Ancak diğer değerli adayların düşük algılanmaması için Liste Önceliği ayrı gösterilir.

Örnek:
Liste Önceliği: Öncelikli Aday
Görüşme Aksiyonu: Görüşmede Doğrula

Bu şu anlama gelir:
“Bu aday değerli ve üst sıralarda; fakat bazı kararları görüşmede açılmalı.”

## 13. Firma raporu görünümü

Firma raporu iki katmanlı olmalıdır:

- Hızlı görünüm
- Detaylı görünüm

### 13.1. Hızlı görünüm

Üst kartlar:

- Teknik Senaryo Performansı
- Liste Önceliği
- Görüşme Aksiyonu
- NEDA’nın Aday Yorumu
- Verify Voice varsa Verify Voice Doğrulaması

### 13.2. Detaylı görünüm

Alt bölümler:

- NEDA’nın Genel Değerlendirmesi
- Adayın Düşünme Biçimi
- Olumlu Sinyaller
- Açık Kalan / Görüşmede Doğrulanacak Noktalar
- Neden Bu Segment?
- Neden Bu Aday Seçildi?
- Neden Bu Final Öneri?
- Görüşmede Sorulacak Önerilen Sorular
- Verify Voice Doğrulama Bağlamı

## 14. Dil kuralları

NEDA firma raporunda profesyonel, teknik ama okunabilir bir dil kullanmalıdır.

NEDA karakteri:

- deneyimli teknik işe alım danışmanı
- teknik lider gözüyle yorum yapan değerlendirme asistanı
- sakin
- kanıta dayalı
- abartısız
- yargısız

### 14.1. Kaçınılacak ifadeler

- kesinlikle
- kanıtlandı
- başarısız
- yetersiz
- zayıf aday
- AI kullanmış olabilir
- şüpheli
- riskli kişi
- güvenilmez
- senior değil

### 14.2. Kullanılacak dil

- mevcut cevaplara göre
- bu cevapta görülen sinyal
- görüşmede doğrulanmalı
- teknik kanıt sınırlı
- karar gerekçesi netleşmeli
- rol beklentisi için ek doğrulama gerekir
- sahiplenme düzeyi kısmi

### 14.3. Gözlem + yorum + doğrulama önerisi

İdeal cümle yapısı:

Gözlem:
“Aday, cache ve DB state farkını birlikte kontrol edeceğini söylüyor.”

Yorum:
“Bu, problemi yalnızca frontend davranışı olarak değil, veri tutarlılığı açısından da düşündüğünü gösteriyor.”

Doğrulama:
“Görüşmede hangi log veya event kaydının karar verdirici olacağını açması değerli olur.”

## 15. Verify Voice bağlantısı

Human Layer Verify Voice’a doğal konuşma bağlamı üretir.

Verify Voice doğrudan rubrik cümlelerini okumamalıdır.
Human Layer şu bağlamı üretmelidir:

- ilk sorunun hangi alandan gelmesi gerektiği
- adayın hangi iddiasının açtırılacağı
- teknik terimlerin sadeleştirilmiş hali
- aday genel cevap verirse hangi açıdan somutlaştırılacağı
- hangi alanın görüşmede doğrulanacağı

## 16. Regression beklentileri

Human Layer aşağıdaki aday tiplerinde test edilmelidir:

### Güçlü aday

Beklenen:

- `strong_consistent` veya `strong_but_verify` lens
- güçlü ama abartısız NEDA yorumu
- Hemen Görüş veya Görüşmede Doğrula

### Zayıf/generic aday

Beklenen:

- `general_awareness_limited_depth` veya `low_fit` lens
- teknik derinlik sınırlı dili
- düşük öncelik / görüşmede doğrula / yedek havuz bağlama göre

### Long generic aday

Beklenen:

- `long_but_low_evidence` lens
- uzun cevap övülmez
- teknik kanıt yoğunluğu sınırlı açıklanır

### Short but precise aday

Beklenen:

- `short_but_precise` lens
- cevap kısa diye cezalandırılmaz
- kritik teknik ayrım öne çıkarılır

### Hidden potential aday

Beklenen:

- `hidden_potential` lens
- aday abartılmaz
- görüşmede doğrulanabilir potansiyel olarak sunulur

## 17. Kapsam dışı

Bu doküman bir kod implementasyonu değildir.
Bu v1 dokümanı:

- scoring motorunu değiştirmez
- segment hesaplamasını değiştirmez
- Verify Voice teknik entegrasyonu yapmaz
- UI redesign kararı vermez
- otomatik karar/verdict sistemi değildir

## 18. İlk uygulama önerisi

İlk implementation aşamasında Human Layer şu şekilde kurulabilir:

1. Existing evaluation output alınır.
2. Narrative Lens belirlenir.
3. Evidence-based narrative fields üretilir.
4. SegmentReasoning ve SelectionReasoning üretilir.
5. FinalRecommendation iki katmanlı modele dönüştürülür.
6. Firma raporunda hızlı ve detaylı görünüm beslenir.
7. Verify Voice için voiceInterviewContext üretilir.

## 19. Net ürün kararı

NEDA Human Report Layer v1, mevcut değerlendirme motorunun üstünde çalışan insan seviyesinde açıklama katmanıdır. Adayları kalıba sokmaz; Narrative Lens ile yorum yönünü belirler. Her rapor adayın gerçek cevaplarından ve evidence sinyallerinden özgün üretilir. Firma tarafına sadece skor değil, neden bu segment, neden bu aday seçildi ve sıradaki en doğru aksiyon ne sorularının cevabını verir. Ayrıca Verify Voice’un doğal ve aday özelinde ilerlemesi için görüşme bağlamı üretir.

## 20. AI Narrative Generator v1

AI Narrative Generator v1, Human Report Layer’ın deterministic çıktısını değiştirmeden onun üstünde çalışan opsiyonel anlatım iyileştirme katmanıdır.

Kurallar:

- Rule-based Human Layer önce çalışır.
- AI karar vermez; yalnızca rapor metnini daha doğal ve profesyonel hale getirir.
- AI teknik skor, segment, evidence density, cap sonucu, liste önceliği veya görüşme aksiyonunu değiştiremez.
- AI yalnızca structured JSON output üretir.
- Validator ve deterministic fallback zorunludur.
- AI output validator’dan geçmezse deterministic Human Layer output’u kullanılır.
- `OPENAI_API_KEY` yalnızca server-side okunur; client payload, console log veya UI içine sızdırılmaz.
- AI başarısız olursa rapor bozulmaz; mevcut deterministic rapor gösterilir.
- Weak/generic adaylarda overclaim engellenir.
- Strong adaylar gereksiz zayıflatılmaz.
- Sector language guard korunur; SaaS, Fintech, Logistics, Gaming/Frontend bağlamına yanlış sektör terimi sızdırılmaz.

Merge edilebilen alanlar:

- `humanSummary`
- `thinkingStyle`
- `positiveSignals`
- `mainRisks`
- `firstVerificationPoint`
- `recommendedInterviewQuestions`
- `voiceInterviewContext`
- `segmentReasoning.summary`
- `segmentReasoning.interpretation`
- `selectionReasoning.reason`
- `selectionReasoning.whyWorthReviewing`
- `finalRecommendationReasoning`
- `doNotOverclaim`

Merge edilmeyen karar alanları:

- `primaryNarrativeLens`
- `secondaryNarrativeLens`
- `finalRecommendation.listPriority`
- `finalRecommendation.interviewAction`
- `overallFit`
- `segment`
- `scoreBreakdown`
- `capsApplied`
- `evidenceConfidence`
