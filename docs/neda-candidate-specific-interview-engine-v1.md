# NEDA Candidate-Specific Interview Question Engine v1

## 1. Problem

NEDA'nın en güçlü değerlerinden biri, firmaya adayla görüşmede ne soracağını söylemesidir.

Ancak son testlerde mülakat soruları hâlâ aday özelinden çok senaryo paketine bağlı görünüyor.
Aynı ilana başvuran farklı adaylara benzer sorular gelebiliyor.

Bu istenen davranış değildir.

Aynı senaryoya giren iki aday:
- farklı teknik cevaplar verir,
- farklı eksikler bırakır,
- farklı güçlü sinyaller gösterir,
- farklı GitHub/proje kanıtı sunar,
- farklı follow-up cevapları verir.

Bu yüzden mülakat soruları da farklı olmalıdır.

## 2. Ürün kararı

Mülakat soruları senaryo özelinde değil, aday + senaryo özelinde üretilmelidir.

Doğru akış:
Scenario Package
+ Candidate Technical Answer
+ Follow-up Answers
+ GitHub/Project Note
+ Candidate Skill Profile
+ Strong Signals
+ Weak Signals
+ Missing Signals
+ Evidence Confidence
+ Ownership Signals
-> Candidate-Specific Interview Questions

MiniVerificationQuestions veya scenarioPackage questions yalnızca fallback olmalıdır.

## 3. Aday verileri nasıl kullanılmalı?

Soru motoru şu verileri kullanmalıdır:
- Problem analizi cevabı
- Debugging / inceleme yaklaşımı
- Önerilen çözüm
- Opsiyonel kod / pseudo-code
- Follow-up / sahiplenme cevapları
- GitHub URL ve proje notu
- Adayın seçtiği ana yetenekler
- Adayın seçtiği destekleyici yetenekler
- selectedMappedTestedSkills
- coreSkillMatchRatio
- technicalScenario notes
- detected strongSignals
- weakSignals
- missingSignals
- ownershipSignals
- ownershipRisks
- evidenceConfidence
- aiUsageDeclared
- miniVerification reason

## 4. Candidate answer anchor zorunluluğu

Her mülakat sorusu adayın kendi cevabından bir anchor taşımalıdır.

Örnek anchorlar:
- "Cevabında cache ve endpoint farkından bahsettin..."
- "Follow-up cevabında userId, packageId ve paymentStatus alanlarını kritik gördün..."
- "GitHub notunda CRUD ağırlıklı bir REST API projesinden bahsediyorsun..."
- "Cevabında reconciliation job öneriyorsun..."
- "Ödeme callback'i ve package update akışını birlikte ele aldın..."

Anchor yoksa soru kişisel hissettirmez.

## 5. Emir Kaya ve Baran Yılmaz örneği

Aynı NovaRetail / Mid Backend senaryosunda iki adayın soruları farklı olmalı.

Emir Kaya:
- idempotency
- retry
- reconciliation
- event processing
- monitoring
- payment/order/inventory ilişkisi
gibi daha güçlü sinyaller verdi.

Emir'e daha derin soru:
"Cevabında payment success sonrası subscription update, cache invalidation ve reconciliation job öneriyorsun. Duplicate callback geldiğinde aynı event'in ikinci kez işlenmediğini hangi teknik kontrolle garanti edersin?"

Baran Yılmaz:
- cache
- endpoint response
- log kontrolü
gibi daha yüzeysel sinyaller verdi.
- Idempotency/reconciliation/data model derinliği sınırlı kaldı.

Baran'a daha açıcı soru:
"Cevabında cache ve endpoint farkından bahsettin. Ödeme başarılı ama abonelik state'i eski kaldığında bunun cache problemi mi, package update problemi mi, yoksa event gecikmesi mi olduğunu hangi sırayla ayırırsın?"

Bu fark, NEDA'nın adayı gerçekten okuduğunu gösterir.

## 6. Soru kategorileri

İlk 3 soru farklı kategorilere dağılmalıdır.

Kategori havuzu:
1. Doğru kaynak / kayıt kararı
2. Teknik kanıt sırası
3. Production risk / guardrail
4. Reconciliation / kalıcı doğrulama
5. Gerçek proje / GitHub doğrulama
6. Trade-off / karar gerekçesi
7. Ownership / cevabı sahiplenme
8. Test / kalite kanıtı
9. AI kullanım sahiplenmesi
10. Skill match doğrulama

Kural:
- İlk 3 soruda aynı kategori iki kez kullanılmamalı.
- Eğer aynı kategori tekrarlanıyorsa biri alternatif kategoriye dönüştürülmeli.
- Veri tutarlılığı/API/state senaryolarında en az 1 soru doğru kaynak/kayıt kararı olmalı.
- En az 1 soru production risk, test/guardrail veya reconciliation tarafını ölçmeli.
- GitHub/proje kanıtı zayıfsa 1 soru gerçek proje/proje katkısına ayrılabilir.

## 7. Muğlak ifade yasağı

Aşağıdaki ifadeler tek başına kullanılmamalıdır:
- bu problem
- bu çözüm
- bu karar
- bu senaryo
- hangi guardrail
- nasıl doğrularsın? bağlamsız şekilde

Kötü örnek:
"Bu çözümü doğrulamak için hangi test veya guardrail'i eklerdin?"

İyi örnek:
"Ödeme başarılı ama abonelik/paket state'i eski kaldığında duplicate callback, retry veya cache kaynaklı state bozulmasını engellemek için hangi test veya kontrolü eklersin?"

Her soru şu formatta olmalıdır:
[Somut bağlam] + [adaydan beklenen karar] + [doğrulama/kanıt sorusu]

## 8. Soru kartı yapısı

Her soru kartında şu alanlar olmalıdır:
- kategori rozeti
- soru
- neden soruluyor?
- hangi sinyali doğruluyor?

Opsiyonel:
- güçlü cevapta aranacak şey
- zayıf cevapta dikkat edilecek şey

"Neden?" açıklaması kategoriye özel olmalıdır.

Örnek:
Kategori: Doğru kaynak
Neden:
"Aday veri tutarsızlığını fark ediyor; çelişki durumunda hangi kaydı karar verici kabul edeceği netleşmeli."
Sinyal:
"Doğru kaynak kararı"

Kategori: Production risk
Neden:
"Aday çözüm öneriyor; canlıya almadan önce hangi riski nasıl kapatacağını açıklamalı."
Sinyal:
"Production risk sahiplenmesi"

Kategori: Reconciliation
Neden:
"Kalıcı çözüm yalnızca fix değildir; tekrar eden tutarsızlıkları yakalayacak kontrol akışı gerekir."
Sinyal:
"Kalıcı doğrulama"

## 9. Soru üretim algoritması

Önerilen akış:

1. Candidate-specific evidence topla:
   - answer snippets
   - follow-up snippets
   - project note
   - strong/weak/missing signals
   - skill profile
   - evidence confidence
2. Adayın güçlü iddialarını çıkar.
3. Eksik kalan veya doğrulanacak kararları çıkar.
4. Soru hedefleri oluştur.
5. Her soru hedefine kategori ata.
6. Aynı kategori tekrarlarını azalt.
7. İlk 3 soru için farklı kategoriler seç.
8. Her soruya candidate answer anchor ekle.
9. Muğlak ifadeleri temizle.
10. Fallback gerekiyorsa scenarioPackage / miniVerificationQuestions kullan ama kişiselleştirmeye çalış.

## 10. Fallback davranışı

Eğer aday cevabı çok kısa veya veri eksikse:
- scenarioPackage soruları kullanılabilir.
- Ancak yine de soru bağlamlı hale getirilmeli.

Kötü fallback:
"Bu problemi nasıl doğrularsın?"

İyi fallback:
"Ödeme başarılı ama sipariş/paket state'i farklı görünüyorsa ilk hangi iki teknik kaydı karşılaştırırsın?"

## 11. Kabul kriterleri

Implementation başarılı sayılması için:
- Aynı senaryodaki iki adayın ilk 3 mülakat sorusu aynı olmamalı.
- Her soru aday cevabından en az bir anchor taşımalı veya candidate-specific missing signal'a dayanmalı.
- İlk 3 soru farklı kategorilerden gelmeli.
- "Bu problem / bu çözüm" gibi muğlak ifadeler görünmemeli.
- Emir Kaya ve Baran Yılmaz gibi iki adayda sorular net şekilde farklılaşmalı.
- MiniVerificationQuestions yalnızca fallback olmalı.
- Firma soruyu doğrudan adaya okuyabilmeli.
- Soru "Neden soruluyor?" ve "Hangi sinyali doğruluyor?" alanlarıyla desteklenmeli.
- Scoring değişmemeli.
- Human Report AI/cache/Verify Voice logic bozulmamalı.

## 12. Kapsam dışı

Bu doküman implementation değildir.
Bu doküman:
- scoring calibration uygulamaz
- UI redesign yapmaz
- AI prompt değiştirmez
- Prisma migration önermez
- Verify Voice Realtime entegrasyonu yapmaz
