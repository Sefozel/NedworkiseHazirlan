export type PublicCandidateSkillOption = {
  id: string;
  label: string;
  description: string;
};

export const MAX_CORE_SKILL_SELECTIONS = 4;
export const MAX_SUPPORTING_SKILL_SELECTIONS = 8;
export const MIN_CORE_SKILL_OPTIONS = 6;
export const MAX_CORE_SKILL_OPTIONS = 8;
export const MIN_SUPPORTING_SKILL_OPTIONS = 8;
export const MAX_SUPPORTING_SKILL_OPTIONS = 12;

export const CANDIDATE_SKILL_OPTION_BANK = [
  {
    id: "api_integration",
    label: "API entegrasyonu",
    description: "Request/response akışı ve servis entegrasyonları",
  },
  {
    id: "endpoint_behavior",
    label: "Endpoint davranışı",
    description: "Endpoint kontratı, hata durumu ve response davranışı",
  },
  {
    id: "sql_data_model",
    label: "SQL sorgu ve veri modeli",
    description: "Kayıt ilişkileri, temel sorgu ve veri modelini okuma",
  },
  {
    id: "log_debugging",
    label: "Log inceleme",
    description: "Hata izlerini log/request üzerinden takip etme",
  },
  {
    id: "error_analysis",
    label: "Hata analizi",
    description: "Semptom, kök neden ve tekrar üretme akışı",
  },
  {
    id: "data_consistency",
    label: "Veri tutarlılığı",
    description: "Servisler arası state ve kayıt tutarlılığı",
  },
  {
    id: "idempotency",
    label: "Idempotency",
    description: "Tekrar gelen olaylarda state bozulmasını önleme",
  },
  {
    id: "retry_mechanism",
    label: "Retry mekanizması",
    description: "Geçici hatalarda kontrollü tekrar deneme stratejisi",
  },
  {
    id: "queue_events",
    label: "Queue / event akışı",
    description: "Asenkron işleme ve event akışları",
  },
  {
    id: "observability",
    label: "Observability",
    description: "Log, metrik ve trace ile sistemi izleme",
  },
  {
    id: "monitoring_alerting",
    label: "Monitoring / alerting",
    description: "Canlı sistem sinyallerini takip etme ve uyarı kurma",
  },
  {
    id: "background_jobs",
    label: "Background jobs",
    description: "Arka plan işlerini ve tekrar eden süreçleri yönetme",
  },
  {
    id: "cache_redis",
    label: "Cache / Redis",
    description: "Cache geçerliliği, stale data ve invalidation akışı",
  },
  {
    id: "incident_response",
    label: "Incident response",
    description: "Canlı problemde hızlı kanıt toplama ve karar verme",
  },
  {
    id: "message_broker",
    label: "Message broker",
    description: "Servisler arası mesajlaşma ve teslim garantisi",
  },
  {
    id: "data_reconciliation",
    label: "Data reconciliation",
    description: "Kayıtları karşılaştırıp tutarsızlıkları düzeltme",
  },
  {
    id: "payment_integration",
    label: "Payment integration",
    description: "Ödeme akışı, callback ve işlem durumu ilişkisi",
  },
  {
    id: "inventory_management",
    label: "Inventory management",
    description: "Stok durumu, sipariş ve operasyonel veri ilişkisi",
  },
  {
    id: "order_state",
    label: "Order state",
    description: "Sipariş durumunun servisler arasında tutarlı kalması",
  },
  {
    id: "checkout_flow",
    label: "Checkout flow",
    description: "Sepet, ödeme ve sipariş tamamlama akışı",
  },
  {
    id: "refund_return_flow",
    label: "Refund / return flow",
    description: "İade ve geri ödeme durumlarının yönetimi",
  },
  {
    id: "fraud_basic_risk",
    label: "Fraud / basic risk",
    description: "Temel risk sinyali ve şüpheli işlem farkındalığı",
  },
  {
    id: "api_contract",
    label: "API contract",
    description: "Frontend ve backend arasında net veri sözleşmesi",
  },
  {
    id: "frontend_state_flow",
    label: "Frontend state akışı",
    description: "UI state, async response ve kullanıcı durumu ilişkisi",
  },
  {
    id: "backend_data_model",
    label: "Backend veri modeli",
    description: "Kayıt ilişkileri ve servis veri sahipliği",
  },
  {
    id: "auth_permission_flow",
    label: "Auth / permission flow",
    description: "Yetki, erişim ve permission state kararları",
  },
  {
    id: "request_response_debugging",
    label: "Request-response debugging",
    description: "İstek, response ve log üzerinden problem izleme",
  },
  {
    id: "type_safety",
    label: "Type safety",
    description: "Tip güvenliği ve veri modelini koruma",
  },
  {
    id: "release_risk_analysis",
    label: "Release risk analizi",
    description: "Canlıya alma öncesi risk ve geri dönüş planı",
  },
  {
    id: "fullstack_product_development",
    label: "Full-stack ürün geliştirme",
    description: "Frontend, backend ve ürün davranışını birlikte tasarlama",
  },
  {
    id: "architecture_standardization",
    label: "Mimari standardizasyon",
    description: "Teknik standardı, ortak katmanı ve sürdürülebilir ayrımı kurma",
  },
  {
    id: "reporting_api_design",
    label: "Report API / dashboard tasarımı",
    description: "Raporlama API'si, dashboard hesaplaması ve veri sözleşmesini tasarlama",
  },
  {
    id: "production_readiness",
    label: "Production readiness",
    description: "Canlı sistem riski, migration, monitoring ve rollback planını düşünme",
  },
  {
    id: "technical_leadership",
    label: "Teknik liderlik",
    description: "Review, mentorluk, ekip standardı ve teknik karar iletişimi",
  },
  {
    id: "metric_reporting_systems",
    label: "Metric / reporting sistemleri",
    description: "Metrik tanımı, raporlama tutarlılığı ve dashboard güvenilirliği",
  },
  {
    id: "feature_flag",
    label: "Feature flag",
    description: "Özellik açma/kapama ve kontrollü rollout akışı",
  },
  {
    id: "billing_subscription",
    label: "Billing / subscription logic",
    description: "Plan, ödeme ve entitlement ilişkisi",
  },
  {
    id: "tenant_data",
    label: "Tenant data",
    description: "Çoklu müşteri verisi ve veri izolasyonu",
  },
  {
    id: "audit_log",
    label: "Audit log",
    description: "Kritik karar ve değişikliklerin izlenebilirliği",
  },
  {
    id: "admin_dashboard",
    label: "Admin dashboard",
    description: "Operasyon ve yönetim ekranı akışları",
  },
  {
    id: "entitlement_state",
    label: "Entitlement state",
    description: "Kullanıcının hak, plan ve erişim durumunu okuma",
  },
  {
    id: "react_components",
    label: "React component yapısı",
    description: "Component davranışı, props ve UI state ilişkisi",
  },
  {
    id: "state_management",
    label: "State management",
    description: "UI state, async response ve veri akışını yönetme",
  },
  {
    id: "api_data_fetching",
    label: "API data fetching",
    description: "API response, loading ve error state yönetimi",
  },
  {
    id: "loading_error_state",
    label: "Loading / error state",
    description: "Bekleme, hata ve boş durumların kullanıcıya yansıması",
  },
  {
    id: "responsive_ui",
    label: "Responsive UI",
    description: "Farklı ekranlarda düzen ve kullanılabilirlik",
  },
  {
    id: "accessibility",
    label: "Accessibility",
    description: "Erişilebilir UI davranışı ve semantik yapı",
  },
  {
    id: "component_testing",
    label: "Component testing",
    description: "Component davranışını testlerle güvenceye alma",
  },
  {
    id: "design_system",
    label: "Design system",
    description: "Tutarlı component ve tasarım standardı kullanımı",
  },
  {
    id: "storybook",
    label: "Storybook",
    description: "Component davranışını izole dokümante etme",
  },
  {
    id: "ui_performance",
    label: "UI performance",
    description: "Kullanıcı deneyimini etkileyen hız ve kaynak kullanımı",
  },
  {
    id: "form_management",
    label: "Form yönetimi",
    description: "Form state, validation ve hata akışları",
  },
  {
    id: "browser_compatibility",
    label: "Browser compatibility",
    description: "Tarayıcı farklarını ve uyumluluk risklerini yönetme",
  },
  {
    id: "animation_interaction",
    label: "Animation / interaction polish",
    description: "Etkileşim hissi ve mikro animasyon detayları",
  },
  {
    id: "user_flow",
    label: "User flow",
    description: "Kullanıcı yolculuğu ve görev tamamlanabilirliği",
  },
  {
    id: "testing_library",
    label: "Testing Library",
    description: "Kullanıcı davranışına yakın UI testleri yazma",
  },
  {
    id: "component_documentation",
    label: "Component documentation",
    description: "Component kullanımını ekip için açık hale getirme",
  },
  {
    id: "visual_regression",
    label: "Visual regression",
    description: "UI kırılmalarını görsel testlerle yakalama",
  },
  {
    id: "game_state",
    label: "Game state",
    description: "Oyun durumunu client ve server arasında tutarlı yönetme",
  },
  {
    id: "matchmaking",
    label: "Matchmaking",
    description: "Oyuncu eşleştirme ve oturum kurma akışları",
  },
  {
    id: "session_management",
    label: "Session management",
    description: "Oturum, bağlantı ve süreklilik kararları",
  },
  {
    id: "client_server_sync",
    label: "Client-server sync",
    description: "Client ve server state senkronizasyonu",
  },
  {
    id: "latency",
    label: "Latency",
    description: "Gecikme etkisi ve canlı deneyim riski",
  },
  {
    id: "telemetry_liveops",
    label: "Telemetry / liveops",
    description: "Canlı oyun verisi ve operasyonel takip",
  },
  {
    id: "in_game_economy",
    label: "In-game economy",
    description: "Oyun içi ekonomi ve denge akışları",
  },
  {
    id: "leaderboard",
    label: "Leaderboard",
    description: "Sıralama, skor ve tutarlılık yönetimi",
  },
  {
    id: "real_time_event_processing",
    label: "Real-time event processing",
    description: "Anlık event işleme ve yüksek hacimli veri akışı",
  },
  {
    id: "transaction_integrity",
    label: "Transaction integrity",
    description: "İşlem bütünlüğü ve veri kaybı riskini önleme",
  },
  {
    id: "ledger_balance_consistency",
    label: "Ledger / balance consistency",
    description: "Bakiye, ledger ve hesap tutarlılığı",
  },
  {
    id: "audit_trail",
    label: "Audit trail",
    description: "İşlem ve karar geçmişinin izlenebilirliği",
  },
  {
    id: "fraud_signal",
    label: "Fraud signal",
    description: "Şüpheli işlem sinyallerini tanıma",
  },
  {
    id: "compliance_basics",
    label: "Compliance basics",
    description: "Temel uyum ve kayıt sorumlulukları",
  },
  {
    id: "payment_settlement",
    label: "Payment settlement",
    description: "Ödeme mutabakatı ve settlement akışı",
  },
  {
    id: "service_provisioning",
    label: "Service provisioning",
    description: "Abonelik/servis aktivasyon ve durum akışları",
  },
  {
    id: "network_api_integration",
    label: "Network/API integration",
    description: "Operasyonel network servisleriyle entegrasyon",
  },
  {
    id: "subscriber_state",
    label: "Subscriber state",
    description: "Abone durumunu sistemler arasında tutarlı okuma",
  },
  {
    id: "sla_uptime",
    label: "SLA / uptime",
    description: "Kesintisiz hizmet ve operasyonel güvenilirlik",
  },
  {
    id: "high_volume_events",
    label: "High-volume event processing",
    description: "Yüksek hacimli event akışlarını yönetme",
  },
  {
    id: "operational_dashboard",
    label: "Operational dashboard",
    description: "Operasyonel metrikleri ve durumları izleme",
  },
  {
    id: "data_privacy",
    label: "Data privacy",
    description: "Hassas veriyi doğru erişim ve saklama ile koruma",
  },
  {
    id: "patient_record_consistency",
    label: "Patient record consistency",
    description: "Kritik kayıtların tutarlılığını koruma",
  },
  {
    id: "integration_reliability",
    label: "Integration reliability",
    description: "Harici sistemlerle güvenilir veri alışverişi",
  },
  {
    id: "access_control",
    label: "Access control",
    description: "Rol, izin ve erişim kurallarını yönetme",
  },
  {
    id: "data_accuracy",
    label: "Data accuracy",
    description: "Veri doğruluğu ve kayıt kalitesini koruma",
  },
  {
    id: "progress_tracking",
    label: "Progress tracking",
    description: "Kullanıcı ilerlemesini güvenilir biçimde izleme",
  },
  {
    id: "assessment_integrity",
    label: "Assessment integrity",
    description: "Değerlendirme sonucunun güvenilirliğini koruma",
  },
  {
    id: "content_delivery",
    label: "Content delivery",
    description: "İçeriğin doğru kullanıcıya doğru zamanda ulaşması",
  },
  {
    id: "user_engagement",
    label: "User engagement",
    description: "Kullanıcı etkileşimini ve sürekliliği takip etme",
  },
  {
    id: "reporting_dashboarding",
    label: "Reporting / dashboarding",
    description: "Veriyi karar ekranlarına dönüştürme",
  },
  {
    id: "candidate_pipeline",
    label: "Candidate pipeline",
    description: "Aday akışı ve aşama takibi",
  },
  {
    id: "role_skill_matching",
    label: "Role/skill matching",
    description: "Rol beklentisi ile aday sinyallerini eşleştirme",
  },
  {
    id: "scorecard_rubric",
    label: "Scorecard / rubric",
    description: "Tutarlı değerlendirme kriterleriyle çalışma",
  },
  {
    id: "interview_workflow",
    label: "Interview workflow",
    description: "Görüşme sürecini ve aksiyonları yönetme",
  },
  {
    id: "notification_flow",
    label: "Notification flow",
    description: "Bildirim ve takip akışlarını tasarlama",
  },
  {
    id: "problem_solving",
    label: "Problem çözme",
    description: "Belirsiz veri problemini parçalara ayırma",
  },
  {
    id: "technical_communication",
    label: "Teknik iletişim",
    description: "Teknik kararı ekip ve ürün diliyle açıklama",
  },
  {
    id: "api_data_flow",
    label: "API/veri akışı",
    description: "Sistemler arası veri hareketini okuma",
  },
  {
    id: "data_modeling",
    label: "Veri modeli",
    description: "Kayıt ilişkileri ve veri sahipliğini anlama",
  },
  {
    id: "quality_awareness",
    label: "Kalite farkındalığı",
    description: "Regresyon, test ve kullanıcı etkisini düşünme",
  },
  {
    id: "documentation",
    label: "Dokümantasyon",
    description: "Teknik kararları ekip için anlaşılır kaydetme",
  },
  {
    id: "team_communication",
    label: "Takım iletişimi",
    description: "Teknik konuları ekip içinde açıkça paylaşma",
  },
  {
    id: "test_approach",
    label: "Test yaklaşımı",
    description: "Doğrulama ve regresyon riskini planlama",
  },
  {
    id: "operational_awareness",
    label: "Operasyonel farkındalık",
    description: "Canlı sistem etkisini ve izlenebilirliği düşünme",
  },
  {
    id: "product_logic",
    label: "Ürün mantığı",
    description: "Teknik kararın kullanıcı ve iş akışına etkisini anlama",
  },
  {
    id: "user_impact",
    label: "Kullanıcı etkisi",
    description: "Teknik problemin son kullanıcı deneyimine etkisini görme",
  },
  {
    id: "test_scenario_design",
    label: "Test senaryosu tasarımı",
    description: "Beklenen davranışı ve riskli durumları testlere çevirme",
  },
  {
    id: "regression_analysis",
    label: "Regression analizi",
    description: "Değişikliğin mevcut davranışı bozma riskini anlama",
  },
  {
    id: "bug_reproduction",
    label: "Bug reproduction",
    description: "Hatayı tekrar üretilebilir adımlara indirme",
  },
  {
    id: "api_tests",
    label: "API testleri",
    description: "Endpoint davranışını test verisiyle doğrulama",
  },
  {
    id: "test_data_management",
    label: "Test verisi yönetimi",
    description: "Test için güvenilir veri hazırlama ve ayırma",
  },
  {
    id: "edge_case_analysis",
    label: "Edge case analizi",
    description: "Sınır durumları ve beklenmedik akışları yakalama",
  },
  {
    id: "automation_basics",
    label: "Automation basics",
    description: "Tekrarlı kontrolleri otomasyonla güvenceye alma",
  },
  {
    id: "quality_risk_analysis",
    label: "Kalite risk analizi",
    description: "Kalite ve release riskini önceliklendirme",
  },
  {
    id: "playwright_cypress",
    label: "Playwright / Cypress",
    description: "Tarayıcı tabanlı otomasyon testleri",
  },
  {
    id: "exploratory_testing",
    label: "Exploratory testing",
    description: "Ürünü serbest keşif ile risk açısından inceleme",
  },
  {
    id: "accessibility_testing",
    label: "Accessibility testing",
    description: "Erişilebilirlik davranışlarını test etme",
  },
  {
    id: "performance_testing",
    label: "Performance testing",
    description: "Performans ve yük davranışını doğrulama",
  },
  {
    id: "test_reporting",
    label: "Test reporting",
    description: "Test sonucunu anlaşılır rapora dönüştürme",
  },
  {
    id: "ci_test_pipeline",
    label: "CI test pipeline",
    description: "Testleri CI akışına bağlama",
  },
  {
    id: "mock_data",
    label: "Mock data",
    description: "Güvenilir sahte veriyle test hazırlama",
  },
  {
    id: "release_validation",
    label: "Release validation",
    description: "Canlıya çıkış öncesi son doğrulama",
  },
  {
    id: "ci_cd",
    label: "CI/CD",
    description: "Build, test ve deploy akışlarını yönetme",
  },
  {
    id: "container_deployment",
    label: "Container / deployment",
    description: "Servislerin paketlenmesi ve yayınlanması",
  },
  {
    id: "cloud_infrastructure",
    label: "Cloud infrastructure",
    description: "Bulut servisleri ve altyapı kaynakları",
  },
  {
    id: "log_metric_trace",
    label: "Log/metric/trace analizi",
    description: "Gözlemlenebilirlik sinyallerinden karar çıkarma",
  },
  {
    id: "rollback_strategy",
    label: "Rollback stratejisi",
    description: "Hatalı yayını güvenli biçimde geri alma",
  },
  {
    id: "reliability",
    label: "Reliability",
    description: "Sistemin güvenilir ve sürekli çalışmasını sağlama",
  },
  {
    id: "kubernetes",
    label: "Kubernetes",
    description: "Container orkestrasyonu ve servis yönetimi",
  },
  {
    id: "terraform",
    label: "Terraform",
    description: "Altyapıyı kod olarak yönetme",
  },
  {
    id: "security_basics",
    label: "Security basics",
    description: "Temel güvenlik ve erişim kararları",
  },
  {
    id: "cost_monitoring",
    label: "Cost monitoring",
    description: "Altyapı maliyetini izleme ve iyileştirme",
  },
  {
    id: "slo_sla",
    label: "SLO/SLA",
    description: "Hizmet seviyesi hedefleri ve güvenilirlik takibi",
  },
  {
    id: "backup_restore",
    label: "Backup/restore",
    description: "Veri kurtarma ve geri yükleme stratejisi",
  },
  {
    id: "queue_infrastructure",
    label: "Queue infrastructure",
    description: "Mesaj kuyruğu altyapısını yönetme",
  },
  {
    id: "secret_management",
    label: "Secret management",
    description: "Gizli anahtar ve erişim bilgilerini koruma",
  },
  {
    id: "sql",
    label: "SQL",
    description: "Sorgu yazma ve veri ilişkilerini okuma",
  },
  {
    id: "data_modeling_analytics",
    label: "Data modelleme",
    description: "Analitik veri modelini tasarlama",
  },
  {
    id: "data_quality",
    label: "Data quality",
    description: "Veri kalitesi problemlerini tanıma",
  },
  {
    id: "etl_elt",
    label: "ETL/ELT",
    description: "Veri taşıma ve dönüştürme süreçleri",
  },
  {
    id: "metric_definition",
    label: "Metric definition",
    description: "İş metriklerini net ve ölçülebilir tanımlama",
  },
  {
    id: "debugging_data_pipeline",
    label: "Debugging data pipeline",
    description: "Veri pipeline hatalarını izleme",
  },
  {
    id: "dashboarding",
    label: "Dashboarding",
    description: "Veriyi görsel karar ekranına dönüştürme",
  },
  {
    id: "data_validation",
    label: "Data validation",
    description: "Veri doğruluğunu kurallarla kontrol etme",
  },
  {
    id: "dbt",
    label: "dbt",
    description: "Analitik dönüşümleri yönetme",
  },
  {
    id: "airflow",
    label: "Airflow",
    description: "Workflow ve veri işleri orkestrasyonu",
  },
  {
    id: "bi_tools",
    label: "BI tools",
    description: "İş zekası araçlarıyla raporlama",
  },
  {
    id: "data_warehouse",
    label: "Data warehouse",
    description: "Analitik veri ambarı yapıları",
  },
  {
    id: "experiment_analysis",
    label: "Experiment analysis",
    description: "Deney sonuçlarını veriyle yorumlama",
  },
  {
    id: "event_tracking",
    label: "Event tracking",
    description: "Ürün event’lerinin neyi temsil ettiğini anlama",
  },
  {
    id: "funnel_analysis",
    label: "Funnel analysis",
    description: "Funnel adımlarında düşüş ve dönüşüm analizi",
  },
  {
    id: "dashboard_metrics",
    label: "Dashboard / metrik yorumlama",
    description: "Dashboard sonucunu ham veri ve metrik tanımıyla birlikte okuma",
  },
  {
    id: "segment_cohort_analysis",
    label: "Segment / cohort analizi",
    description: "Kullanıcı grubu, cohort ve segment kırılımı yorumlama",
  },
  {
    id: "product_analytics_tools",
    label: "Product analytics tools",
    description: "Ürün analitiği araçlarını yorumlama",
  },
  {
    id: "looker_metabase",
    label: "Looker/Metabase",
    description: "BI/dashboard araçlarıyla çalışma",
  },
  {
    id: "retention_analysis",
    label: "Retention analysis",
    description: "Kullanıcı elde tutma metriklerini yorumlama",
  },
  {
    id: "data_quality_monitoring",
    label: "Data quality monitoring",
    description: "Veri kalitesi sinyallerini takip etme",
  },
  {
    id: "experiment_ab_testing",
    label: "Experiment / A-B test okuryazarlığı",
    description: "Deney sonuçlarını ve temel test metriklerini okuma",
  },
  {
    id: "basic_statistics",
    label: "Basic statistics",
    description: "Temel oran, dağılım ve karşılaştırma mantığı",
  },
  {
    id: "data_storytelling",
    label: "Data storytelling",
    description: "Veri bulgusunu anlaşılır hikâyeye dönüştürme",
  },
  {
    id: "stakeholder_communication",
    label: "Stakeholder communication",
    description: "Teknik olmayan ekibe veri bulgusunu açıklama",
  },
  {
    id: "anomaly_detection",
    label: "Anomaly detection",
    description: "Beklenmeyen veri davranışını yakalama",
  },
  {
    id: "privacy_basics",
    label: "Privacy basics",
    description: "Veri mahremiyeti ve saklama farkındalığı",
  },
] as const satisfies readonly PublicCandidateSkillOption[];

export const FIXED_PRODUCT_FRONTEND_CORE_SKILL_OPTIONS = [
  "react_components",
  "state_management",
  "api_integration",
  "type_safety",
  "loading_error_state",
  "responsive_ui",
  "accessibility",
  "component_testing",
].map((id) => optionById(id));

export const FIXED_PRODUCT_FRONTEND_SUPPORTING_SKILL_OPTIONS = [
  "api_data_fetching",
  "design_system",
  "storybook",
  "ui_performance",
  "form_management",
  "browser_compatibility",
  "user_flow",
  "testing_library",
  "component_documentation",
  "visual_regression",
  "error_analysis",
  "observability",
].map((id) => optionById(id));

export function optionById(id: string): PublicCandidateSkillOption {
  const option = CANDIDATE_SKILL_OPTION_BANK.find((item) => item.id === id);
  if (!option) {
    throw new Error(`Unknown candidate skill option: ${id}`);
  }
  return option;
}
