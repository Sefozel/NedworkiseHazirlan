# NEDA Scoring Calibration Guardrail v1

## 1. Problem

Son testlerde NEDA bazı adayları fazla cömert puanlıyor.

Örnek gözlem:
- Emir Kaya güçlü ama doğrulanması gereken adaydı.
- Teknik ve genel skor 95 / Segment A seviyesine çıktı.
- Evidence confidence hâlâ Medium idi.
- GitHub/proje kanıtı otomatik doğrulanmamıştı.
- Yine de overallFit çok yüksek göründü.

Diğer örnek:
- Baran Yılmaz daha zayıf/orta adaydı.
- Teknik senaryo 83 olmasına rağmen overallFit 88 ve Segment A çıktı.
- JSON'da scoreBreakdown şu şekildeydi:
  - technicalScenario: 83
  - skillConsistency: 100
  - githubEvidence: 68
  - motivation: 96
  - workStyle: 90
  - ownership boost: +2
  - candidateSkillMatch boost: +1
- Evidence confidence Medium idi.
- Teknik karar gerekçesi sınırlı ve trade-off farkındalığı sınırlı olarak notlanmıştı.

Bu durum firmada şu yanlış algıyı yaratabilir:
- "Aday neredeyse kusursuz."
- "Segment A ise doğrulamaya çok gerek yok."
- "Skor neden bu kadar yüksek anlayamıyorum."

## 2. Ürün kararı

NEDA'da skorlar daha temkinli ve açıklanabilir olmalı.

Ana karar:
- Teknik Performans ve Genel Uygunluk ayrı okunmalı.
- Teknik cevap güçlü olabilir ama genel uygunluk kanıt güveni, GitHub/proje doğrulaması, ownership/follow-up ve diğer destekleyici sinyallere göre daha temkinli kalabilir.
- Medium evidence confidence varken 95+ / Segment A kolay verilmemeli.
- Segment A güçlü aday anlamına gelir; ancak kanıt güveni orta ise "A / görüşmede doğrula" veya "Öncelikli ama doğrulanmalı" dili kullanılmalı.
- 95+ skorlar nadir olmalı.

## 3. Teknik Performans ve Genel Uygunluk ayrımı

Teknik Performans şunlardan etkilenir:
- teknik senaryo cevabı
- problem framing
- investigation/debugging yaklaşımı
- solution design
- role/senario specific signals
- technical communication
- senior review breakdown varsa ilgili teknik alt boyutlar

Genel Uygunluk şunlardan etkilenir:
- teknik performans
- GitHub/proje kanıtı
- motivasyon
- çalışma tarzı
- ownership/follow-up
- candidate skill match
- evidence confidence
- Verify Voice sonucu varsa doğrulama etkisi

Kural:
Teknik Performans yüksek olabilir; Genel Uygunluk daha düşük/temkinli olabilir.

## 4. Evidence confidence guardrail

Eğer evidenceConfidence = MEDIUM ise:
- overallFit 90+ daha zor olmalı.
- 95+ ancak çok güçlü teknik cevap + güçlü proje/GitHub kanıtı + güçlü ownership/Verify Voice doğrulaması varsa mümkün olmalı.
- Medium evidence ile 95+ çıkıyorsa sistem nedenini çok açık anlatmalı veya soft cap uygulamalı.

Öneri:
- Medium evidence için soft cap: 88-90 bandı.
- High evidence olmadan 95+ verilmemeli.
- GitHub otomatik analiz edilmemişse veya proje katkısı doğrulanmamışsa, A segment verilebilir ama "Görüşmede Doğrula" aksiyonu ve temkin rozetleri görünmeli.

## 5. SkillConsistency problemi

Mevcut JSON'da skillConsistency 100 geliyor ve %15 ağırlıkla overallFit'i ciddi yükseltiyor.

Sorun:
skillConsistency içinde bazı alanlar aday başarısı değil, sistemin doğru paket oluşturması veya guardrail'in çalışması gibi görünüyor:
- packageSkillAlignment
- noSupportingSkillBoost

Bunlar adaya doğrudan pozitif puan gibi dönmemeli.

Yeni karar:
- SkillConsistency adayın cevabında test edilen yeteneklerin gerçekten desteklenip desteklenmediğini ölçmeli.
- Package alignment sistem kalitesi ise aday overall skoruna yüksek ağırlıkla dahil edilmemeli.
- noSupportingSkillBoost aday başarısı değil; "destekleyici yeteneklerin puanlanmadığını" gösteren güvenlik notudur.
- SkillConsistency overallFit'e katkısı düşürülmeli veya supporting metric olarak gösterilmeli.
- SkillConsistency 100 tek başına adayı A seviyesine taşımamalı.

## 6. WorkStyle ve Motivation ağırlığı

Motivation ve WorkStyle değerli sinyallerdir; ancak teknik işe alımda teknik senaryo kadar belirleyici olmamalıdır.

Sorun:
- WorkStyle 90 ve %15 ağırlıkla overallFit'i fazla yükseltebiliyor.
- Motivation 96 gibi yüksek skorlar teknik eksikleri fazla kapatabiliyor.

Yeni karar:
- WorkStyle profil/eğilim sinyali olarak okunmalı.
- Motivation rol ilgisini destekler ama teknik uygunluğu domine etmemeli.
- WorkStyle ağırlığı daha düşük olmalı veya confidence/fit note olarak çalışmalı.
- Motivation yüksekliği Segment A kararını tek başına desteklememeli.

Öneri:
- WorkStyle ağırlığı %5-8 bandına çekilebilir.
- Motivation ağırlığı %5-10 bandında kalabilir ama teknik eksikleri aşırı kapatmamalı.

## 7. Candidate Skill Match

Adayın seçtiği ana yetenekler role yakınlık sinyali üretir.

Kural:
- Candidate Skill Match teknik cevabın yerine geçmez.
- Candidate Skill Match technicalScenarioScore'u değiştirmez.
- Candidate Skill Match overallFit üzerinde sadece küçük/tie-breaker etkisi yapar.
- Destekleyici yetenekler puanlamaya dahil edilmez.

Öneri:
- coreSkillMatchRatio >= 0.75 ise maksimum +2 veya +3.
- coreSkillMatchRatio >= 0.5 ise 0 veya +1.
- coreSkillMatchRatio < 0.5 ise -1 / -2 gibi sınırlı uyarı.
- Supporting skills scoreImpact her zaman 0.

## 8. Ownership / Follow-up

Ownership ölçüldüyse:
- Güven ve doğrulama kararını etkiler.
- Sınırlı boost verebilir.
- Ancak tek başına overallFit'i şişirmemeli.

Ownership ölçülmediyse:
- 0/100 olarak cezalandırılmamalı.
- "not_measured" kabul edilmeli.
- Görüşmede veya Verify Voice ile doğrulanacak alana dönüşmeli.

## 9. Segment A guardrail

Segment A için sadece overallFit eşiği yeterli olmamalı.

Segment A için önerilen şartlar:
- Teknik Performans yüksek olmalı.
- Evidence confidence High veya güçlü doğrulama sinyali olmalı.
- GitHub/proje kanıtı güçlü veya Verify Voice/follow-up güçlü olmalı.
- Kritik missing signal olmamalı.
- Teknik karar gerekçesi sınırlı notu varsa A yerine B+ / A- / Öncelikli ama doğrulanmalı çizgisi düşünülmeli.

Eğer sistem sadece A/B/C/D destekliyorsa:
- A segment verilebilir ama etiket/yorum mutlaka temkinli olmalı:
  - "Öncelikli Aday"
  - "Görüşmede Doğrula"
  - "Kanıt güveni orta"
  - "Proje katkısı doğrulanmalı"

## 10. Beklenen sonuç örnekleri

Emir Kaya gibi güçlü ama doğrulanması gereken aday:
- Teknik Performans: 85-90
- Genel Uygunluk: 78-86
- Segment: B+ / A- veya A ama "Görüşmede Doğrula"
- Liste: Öncelikli Aday
- Aksiyon: Görüşmede Doğrula
- Kanıt Güveni: Orta

Baran Yılmaz gibi orta/zayıf aday:
- Teknik Performans: 65-78 veya teknik cevaba göre 80 civarı
- Genel Uygunluk: 65-78
- Segment: B veya C
- Liste: İncelenmeye Değer / Yedek Havuz
- Aksiyon: Görüşmede Doğrula / Ek Kanıt İste
- Kanıt Güveni: Orta/Düşük-Orta

## 11. Kabul kriterleri

Implementation başarılı sayılması için:
- evidenceConfidence MEDIUM iken overallFit 95+ kolay çıkmamalı.
- SkillConsistency 100 overallFit'i aşırı şişirmemeli.
- packageSkillAlignment aday başarısı gibi puanlanmamalı.
- noSupportingSkillBoost adaya pozitif puan gibi dönmemeli.
- WorkStyle teknik skoru domine etmemeli.
- Motivation teknik eksikleri aşırı kapatmamalı.
- Candidate Skill Match küçük/tie-breaker sinyal olarak kalmalı.
- Supporting skills puana dahil olmamalı.
- Segment A daha temkinli verilmeli.
- Teknik Performans / Genel Uygunluk ayrımı korunmalı.
- Existing strong/weak regression adaylarıyla test yapılmalı.

## 12. Kapsam dışı

Bu doküman implementation değildir.
Bu doküman:
- UI redesign yapmaz
- AI prompt değiştirmez
- Prisma migration önermez
- Verify Voice logic değiştirmez
- mülakat sorusu motorunu değiştirmez
