# NEDA Candidate Application Experience v1

## 1. Amaç

Bu karar notu aday başvuru deneyimindeki üç alanı netleştirir:

- test edilen yeteneklerin aday tarafından beyan edilmesi
- destekleyici yeteneklerin profil bağlamı olarak toplanması
- senaryo cevabı ve çalışma tarzı adımlarının daha adil ve kullanılabilir hale gelmesi

Bu doküman OpenAI entegrasyonu, Human Report AI değişikliği, Verify Voice entegrasyonu veya Scenario Engine core logic değişikliği değildir.

## 2. Test edilen yetenekler

Test edilen yetenekler firma ve senaryo tarafından belirlenir. Aday bu listeyi değiştiremez.

v2 kararıyla aday bu listeyi doğrudan görmez. Adaya bunun yerine rol/sektör bağlamına uygun doğal bir yetenek havuzu gösterilir.

Kural:

- Aday en az 12 public yetenek seçeneği görür.
- Aday en fazla 5 alan seçebilir.
- Public seçenekler yalnızca `id`, `label` ve kısa açıklama taşır.
- Hidden scoring mapping server tarafında yapılır.
- Public UI veya client payload içinde `mapsToTestedSkill`, `isScored`, `isRequired` veya `isTested` gibi alanlar bulunmaz.

Adaydan beklenen, havuzdaki alanlardan kendisine en yakın olanları seçmesidir.

Örnek yapı:

```json
{
  "selectedSkillOptionIds": ["api_integration", "log_debugging", "queue_events"],
  "testedSkills": ["REST API", "PostgreSQL", "Debugging", "Data consistency"],
  "selectedMappedTestedSkills": ["REST API", "Debugging"],
  "testedSkillMatchRatio": 0.5,
  "requiredSkillMatchScore": 50,
  "selectedSupportingSkills": ["Queue / event akışı"],
  "supportingSkillsScored": false
}
```

Bu beyan teknik cevabın yerine geçmez. NEDA teknik cevabı ayrıca değerlendirir.

## 3. Sınırlı puan sinyali

Test edilen yetenek beyanı genel uygunluk tarafında küçük ve sınırlı bir profil uyumu sinyali olarak okunabilir.

Kural:

- `testedSkillMatchRatio = selectedMappedTestedSkills.length / testedSkills.length`
- `requiredSkillMatchScore = Math.round(testedSkillMatchRatio * 100)`
- Teknik senaryo skoru, senior review teknik skoru veya dynamic technical score bu beyanla değiştirilmez.
- Genel uygunluk üzerindeki etki küçük ve bounded kalır.

Önerilen etki bandı:

- `ratio >= 0.75`: sınırlı destek
- `ratio >= 0.5`: nötr veya çok küçük destek
- `ratio < 0.5`: sınırlı uyarı

Bu sinyal teknik performansı domine etmemelidir.

## 4. Destekleyici yetenekler

Destekleyici yetenekler aday profiline bağlam sağlar. Puanlamaya doğrudan dahil edilmez.

Örnekler:

- Queue
- Event-driven architecture
- Observability
- Payment integration
- Inventory management
- Monitoring / alerting
- Redis / cache
- Message broker
- Background jobs
- API integration
- CI/CD
- Testing
- Clean architecture
- Security basics
- Data reconciliation
- Incident response

Frontend bağlamında destekleyici yetenekler korunabilir:

- Storybook
- Design system
- Accessibility
- State management
- Testing Library
- Performance
- Responsive design
- Component architecture

Kural:

- Destekleyici yetenekler aday tarafından seçilebilir.
- Hard 4 limit kullanılmaz.
- Duplicate skill gösterilmez.
- `supportingSkillsScored` her zaman `false` olmalıdır.

## 5. Senaryo cevap ekranı

Aday senaryo cevabı yazarken senaryo bağlamını kaybetmemelidir.

Desktop davranışı:

- sol kolon cevap alanlarıdır
- sağ kolon sticky compact scenario context panelidir
- sağ panel kendi içinde scroll olabilir
- panelde senaryo özeti, bildirilen problem, adaydan beklenenler ve cevap kontrol listesi yer alır

Mobile davranışı:

- sağ panel yerine üstte compact accordion gösterilir
- cevap alanları tek kolon akar

Amaç adayın cevap yazarken sürekli yukarı-aşağı kaymasını önlemektir.

## 6. Çalışma tarzı soruları

Çalışma tarzı soruları iki makul profesyonel tercih arasında kurulmalıdır.

Kural:

- 1 ve 5 iki farklı çalışma eğilimini temsil eder.
- 5 otomatik olarak daha iyi cevap sayılmaz.
- Hiçbir uç açıkça kötü görünmemelidir.
- Adaya “doğru/yanlış cevap yok” mesajı verilmelidir.
- Backend adayda frontend-specific soru gösterilmemelidir.

Bu alan teknik skoru domine etmez. Daha çok çalışma eğilimi, iletişim ve ekip uyumu bağlamı üretir.

## 7. Geriye uyumluluk

Eski başvurularda `candidateSkillProfile` olmayabilir.

Fallback:

```json
{
  "selectedSkillOptionIds": [],
  "selectedMappedTestedSkills": [],
  "testedSkillMatchRatio": null,
  "requiredSkillMatchScore": null,
  "supportingSkillsScored": false
}
```

Bu alan yoksa değerlendirme veya rapor ekranı crash etmemelidir.

## 8. AI entegrasyonu notu

Bu v1 uygulamasında OpenAI entegrasyonu eklenmez.

İleride AI şu alanlara bağlanabilir:

- Yeni ilan analizi ve senaryo brief üretimi
- Role/firma özel senaryo başlığı ve problem üretimi
- Adaya gösterilen senaryo görev metni
- Follow-up ve sahiplenme soruları
- Firma bağlamından test yetenek önerisi

Bu entegrasyon yapılırken raw prompt, raw response, API key, cache key veya debug metadata aday/firma ekranına sızdırılmamalıdır.

## 9. Kapsam dışı

Bu doküman:

- Human Report AI davranışını değiştirmez
- Prisma AI cache davranışını değiştirmez
- Verify Voice logic değiştirmez
- Scenario Engine core generation logic değiştirmez
- PDF/export implementasyonu yapmaz
- aday raporu ekranını yeniden tasarlamaz
