# 📚 Kütüphane Yönetim Sistemi — Başlangıç Dosyaları
## IYD 328 | 2025-2026 Bahar Dönemi

**OSTİM Teknik Üniversitesi - Bilgisayar Mühendisliği Bölümü**
**IYD 328 | 2025-2026 Bahar Dönemi Datacamp Projesi**
**Hazırlayan:** Batıkan Köse (230206030)

---

## 1. 📖 Proje Özeti
Bu proje, devasa bir veri setini optimize ederek modern web teknolojileriyle harmanlayan, uçtan uca (Full-Stack) tasarlanmış bir Kütüphane Yönetim Sistemidir. Sadece bir CRUD uygulaması olmanın ötesinde; akıllı veritabanı tetikleyicileri (triggers), asenkron API mimarisi ve karanlık tema (dark mode) odaklı dinamik bir kullanıcı deneyimi sunar. Sistem, Öğrenci ve Yönetici (Admin/Kütüphaneci) olmak üzere rol tabanlı (RBAC) yetkilendirme ile çalışmaktadır.

---

## 2. 🛠️ Kullanılan Teknolojiler

### 🌐 Frontend (Ön Yüz)
* **React (v18) & TypeScript:** Güvenli tip denetimi ve bileşen tabanlı modern UI mimarisi.
* **Vite:** Hızlı derleme ve anlık sayfa yenileme (HMR) sunan yeni nesil build aracı.
* **Tailwind CSS (v4):** Konfigürasyonsuz, modern ve tamamen duyarlı (responsive) CSS framework'ü.
* **Axios & React Router DOM:** API iletişimi ve sayfa yenilenmeden pürüzsüz yönlendirme.

### ⚙️ Backend (Arka Plan)
* **Python & FastAPI:** Asenkron (`async/await`) yapısı ile yüksek performanslı ve otomatik Swagger dokümantasyonuna sahip RESTful API.
* **JWT (JSON Web Tokens) & Passlib:** Stateless yetkilendirme ve Bcrypt ile şifre kriptolama.

### 🗄️ Veritabanı ve Altyapı
* **MySQL:** Yabancı anahtar (Foreign Key) kısıtlamaları ve karmaşık View'lar barındıran ilişkisel veritabanı.
* **Docker & Docker Compose:** 3 container'lı izole ve saniyeler içinde ayağa kalkan mimari.

---

## 3. 📁 Dosya Yapısı ve Başlangıç Dosyaları

| Dosya | Açıklama |
|-------|----------|
| `schema.sql` | Tüm tabloların, trigger'ların ve view'ların SQL tanımı |
| `import_books.py` | Ham CSV veri setini temizleyip DB'ye aktaran optimizasyon scripti |
| `docker-compose.yml` | MySQL, Backend ve Frontend'i birbirine bağlayan Docker mimarisi |
| `.env.example` | Ortam değişkenleri şablonu (DB şifreleri, JWT secret key vb.) |

---

## 4. 🗄️ Veritabanı Şeması ve Veri Temizliği

Sistem mimarisi 4 ana tablo üzerinden kurgulanmıştır:

books               → ISBN, title, author, year, publisher, available_copies, total_copies
users               → user_id, username, email, password_hash, role
borrow_transactions → transaction_id, user_id, isbn, borrow/due/return_date, status
reservations        → reservation_id, user_id, isbn, reservation_date, status 

---

## 5. 🛠️ Adım Adım Kurulum

Öncelikle projeyi bilgisayarınıza indirin ve gerekli güvenlik anahtarlarını (ortam değişkenlerini) oluşturun.

```bash
# Projeyi klonlayın
git clone <proje-github-linki>
cd kutuphane-yonetim-sistemi

# Ortam değişkenleri şablonunu kopyalayın
cp .env.example .env

cd backend

# Konteynerleri arka planda başlatın
docker-compose up -d

# Docker içindeki backend konteynerinde import scriptini tetikleyin
docker-compose exec backend python import_books.py

cd frontend

# Gerekli Node.js paketlerini yükleyin
npm install

# Geliştirici sunucusunu (Vite) başlatın
npm run dev

Tüm adımları başarıyla tamamladıktan sonra sisteme aşağıdaki bağlantılardan erişebilirsiniz:

🖥️ Kullanıcı Arayüzü (Frontend): http://localhost:5173

⚙️ API Dokümantasyonu (Swagger UI): http://localhost:8000/docs

🗄️ Veritabanı Portu: 3306 (DBeaver veya DataGrip ile bağlanmak isterseniz)

Sistemi test etmek için Swagger arayüzü (/auth/register rotası) üzerinden aşağıdaki rollerde yeni kullanıcılar oluşturabilirsiniz:

Öğrenci Yetkisi İçin Role: student

Yönetici Paneli Yetkisi İçin Role: admin veya librarian

---

## 📊 Veri Seti Temizleme Özeti

| Adım | Ayrıntı |
|------|---------|
| Ham satır sayısı | 271.380 |
| Hatalı parse satırları | 20 atlandı |
| Eksik yazar/yayınevi | 4 atlandı |
| Geçersiz yıllar (0 veya >2026) | 4.629 → NULL yapıldı |
| Duplicate ISBN | 1 kaldırıldı |
| **Temiz satır sayısı** | **271.352** |
| HTML entity decode | &amp; → & vb. düzeltildi |
| Resim URL sütunları | Kaldırıldı (DB'de tutulmaz) |

---

## 🛣️ Önerilen API Uç Noktaları

```
GET    /books                  → Kitap listesi (arama/filtre destekler)
GET    /books/{isbn}           → Kitap detayı
POST   /books                  → Kitap ekle (librarian/admin)
PUT    /books/{isbn}           → Kitap güncelle
DELETE /books/{isbn}           → Kitap sil

POST   /auth/register          → Kullanıcı kaydı
POST   /auth/login             → Giriş (JWT döner)
POST   /auth/logout            → Çıkış

GET    /users/{id}/history     → İşlem geçmişi
POST   /borrow                 → Kitap ödünç al
POST   /return/{transaction_id}→ Kitap iade et

POST   /reservations           → Rezervasyon oluştur
GET    /reservations/{id}      → Rezervasyon durumu

GET    /reports/most-borrowed  → En çok ödünç alınan
GET    /reports/overdue        → Gecikmiş kitaplar
GET    /reports/monthly        → Aylık istatistik
```
