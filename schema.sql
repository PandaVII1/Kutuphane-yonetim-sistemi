-- ============================================================
-- Kütüphane Yönetim Sistemi - Veritabanı Şeması
-- IYD 328 - 2025-2026 Bahar Dönemi
-- ============================================================

-- CREATE DATABASE library_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE library_db;

-- ============================================================
-- 1. BOOKS (Kitaplar)
-- ============================================================
CREATE TABLE IF NOT EXISTS books (
    isbn         VARCHAR(20)   PRIMARY KEY,
    title        VARCHAR(500)  NOT NULL,
    author       VARCHAR(200)  NOT NULL,
    year         SMALLINT      NULL,
    publisher    VARCHAR(200)  NOT NULL,
    total_copies INT           NOT NULL DEFAULT 1,
    available_copies INT       NOT NULL DEFAULT 1,
    created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_copies CHECK (available_copies >= 0 AND available_copies <= total_copies)
);

-- Arama için full-text index
CREATE FULLTEXT INDEX idx_books_search ON books(title, author, publisher);
CREATE INDEX idx_books_author      ON books(author);
CREATE INDEX idx_books_year        ON books(year);
CREATE INDEX idx_books_publisher   ON books(publisher);

-- ============================================================
-- 2. USERS (Kullanıcılar)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    user_id      INT           PRIMARY KEY AUTO_INCREMENT,
    username     VARCHAR(50)   NOT NULL UNIQUE,
    email        VARCHAR(100)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,           -- bcrypt hash
    full_name    VARCHAR(150)  NOT NULL,
    role         ENUM('admin', 'librarian', 'student') NOT NULL DEFAULT 'student',
    is_active    BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email    ON users(email);
CREATE INDEX idx_users_role     ON users(role);

-- ============================================================
-- 3. BORROW_TRANSACTIONS (Ödünç Alma İşlemleri)
-- ============================================================
CREATE TABLE IF NOT EXISTS borrow_transactions (
    transaction_id  INT         PRIMARY KEY AUTO_INCREMENT,
    user_id         INT         NOT NULL,
    isbn            VARCHAR(20) NOT NULL,
    borrow_date     DATE        NOT NULL DEFAULT (CURRENT_DATE),
    due_date        DATE        NOT NULL,
    return_date     DATE        NULL,               -- NULL ise hâlâ ödünçte
    status          ENUM('active', 'returned', 'overdue') NOT NULL DEFAULT 'active',
    created_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    FOREIGN KEY (isbn)    REFERENCES books(isbn)    ON DELETE RESTRICT,
    CONSTRAINT chk_dates CHECK (due_date >= borrow_date),
    CONSTRAINT chk_return  CHECK (return_date IS NULL OR return_date >= borrow_date)
);

CREATE INDEX idx_bt_user_id    ON borrow_transactions(user_id);
CREATE INDEX idx_bt_isbn       ON borrow_transactions(isbn);
CREATE INDEX idx_bt_status     ON borrow_transactions(status);
CREATE INDEX idx_bt_due_date   ON borrow_transactions(due_date);

-- ============================================================
-- 4. RESERVATIONS (Rezervasyonlar)
-- ============================================================
CREATE TABLE IF NOT EXISTS reservations (
    reservation_id   INT        PRIMARY KEY AUTO_INCREMENT,
    user_id          INT        NOT NULL,
    isbn             VARCHAR(20) NOT NULL,
    reservation_date DATE       NOT NULL DEFAULT (CURRENT_DATE),
    status           ENUM('pending', 'fulfilled', 'cancelled', 'expired') NOT NULL DEFAULT 'pending',
    expires_at       DATE       NULL,               -- Rezervasyon son geçerlilik tarihi
    created_at       TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    FOREIGN KEY (isbn)    REFERENCES books(isbn)    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX idx_res_user_isbn_pending
    ON reservations(user_id, isbn, status);   -- Aynı kitap için çift pending engeller
CREATE INDEX idx_res_isbn      ON reservations(isbn);
CREATE INDEX idx_res_status    ON reservations(status);

-- ============================================================
-- ÖRNEK ADMIN KULLANICISI (şifreyi uygulama katmanında hashle)
-- password: admin123  →  bcrypt ile hashlenmiş yer tutucu
-- ============================================================
INSERT IGNORE INTO users (username, email, password_hash, full_name, role)
VALUES ('admin', 'admin@library.local',
        '$2b$12$PLACEHOLDER_HASH_REPLACE_IN_APP',
        'System Administrator', 'admin');

-- ============================================================
-- RAPORLAMA VİEW'LARI
-- ============================================================

-- En çok ödünç alınan kitaplar
CREATE OR REPLACE VIEW v_most_borrowed AS
SELECT b.isbn, b.title, b.author,
       COUNT(bt.transaction_id) AS borrow_count
FROM books b
LEFT JOIN borrow_transactions bt ON b.isbn = bt.isbn
GROUP BY b.isbn, b.title, b.author
ORDER BY borrow_count DESC;

-- Gecikmiş kitaplar
CREATE OR REPLACE VIEW v_overdue_books AS
SELECT bt.transaction_id, u.username, u.email,
       b.title, b.isbn,
       bt.borrow_date, bt.due_date,
       DATEDIFF(CURRENT_DATE, bt.due_date) AS days_overdue
FROM borrow_transactions bt
JOIN users u ON bt.user_id = u.user_id
JOIN books b ON bt.isbn   = b.isbn
WHERE bt.status = 'active'
  AND bt.due_date < CURRENT_DATE
ORDER BY days_overdue DESC;

-- Aylık ödünç alma istatistikleri
CREATE OR REPLACE VIEW v_monthly_stats AS
SELECT YEAR(borrow_date)  AS year,
       MONTH(borrow_date) AS month,
       COUNT(*)           AS total_borrows,
       COUNT(CASE WHEN status = 'returned' THEN 1 END) AS returned,
       COUNT(CASE WHEN status = 'active'   THEN 1 END) AS still_out
FROM borrow_transactions
GROUP BY YEAR(borrow_date), MONTH(borrow_date)
ORDER BY year DESC, month DESC;

