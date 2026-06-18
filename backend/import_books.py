"""
import_books.py
--------------
books.csv dosyasını temizler ve MySQL/PostgreSQL veritabanına aktarır.
Kullanım: python import_books.py

Gereksinimler: pip install pandas mysql-connector-python python-dotenv
"""

import html
import os
import math
import pandas as pd
import mysql.connector
from dotenv import load_dotenv

load_dotenv()

# --- VERİTABANI BAĞLANTISI ---
DB_CONFIG = {
    "host":     os.getenv("DB_HOST", "localhost"),
    "port":     int(os.getenv("DB_PORT", 3306)),
    "user":     os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "library_db"),
    "charset":  "utf8mb4",
}

CSV_PATH = os.getenv("CSV_PATH", "books.csv")
BATCH_SIZE = 5000   # Her seferinde kaç satır eklenecek


def clean_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """Ham CSV'yi temizler, proje gereksinimlerine uygun hâle getirir."""

    # Gereksiz URL sütunlarını kaldır
    df = df.drop(columns=["Image-URL-S", "Image-URL-M", "Image-URL-L"], errors="ignore")

    # Sütun adlarını SQL dostu yap
    df.columns = ["isbn", "title", "author", "year", "publisher"]

    # HTML entity decode
    for col in ["title", "author", "publisher"]:
        df[col] = df[col].apply(
            lambda x: html.unescape(str(x)).strip() if pd.notna(x) else x
        )
    df["isbn"] = df["isbn"].str.replace(r"[-\s]", "", regex=True).str.strip()

    # Kritik alan eksik satırları at
    df = df.dropna(subset=["title", "author", "publisher"])

    # Year sütunundaki "2002.0" gibi ondalıklı görünümleri düzelt
    df["year"] = df["year"].astype(str).str.replace(r"\.0$", "", regex=True)

    # Year: sayısal olmayanları at, geçersizleri NULL yap
    df = df[df["year"].str.match(r"^\d+$", na=False)].copy()
    df["year"] = df["year"].astype(int)
    df.loc[(df["year"] == 0) | (df["year"] > 2026), "year"] = None

    # Duplicate ISBN → ilkini tut
    df = df.drop_duplicates(subset="isbn", keep="first")

    # Uzunluk sınırlamaları (VARCHAR limitleri)
    df["isbn"]      = df["isbn"].str[:20]
    df["title"]     = df["title"].str[:500]
    df["author"]    = df["author"].str[:200]
    df["publisher"] = df["publisher"].str[:200]

    return df.reset_index(drop=True)


def import_to_db(df: pd.DataFrame) -> None:
    conn = mysql.connector.connect(**DB_CONFIG)
    cursor = conn.cursor()

    sql = """
        INSERT IGNORE INTO books (isbn, title, author, year, publisher)
        VALUES (%s, %s, %s, %s, %s)
    """

    total = len(df)
    batches = math.ceil(total / BATCH_SIZE)

    for i in range(batches):
        batch = df.iloc[i * BATCH_SIZE : (i + 1) * BATCH_SIZE]
        rows = [
            (
                row["isbn"],
                row["title"],
                row["author"],
                None if pd.isna(row["year"]) else int(row["year"]),
                row["publisher"],
            )
            for _, row in batch.iterrows()
        ]
        cursor.executemany(sql, rows)
        conn.commit()
        pct = min(100, round((i + 1) / batches * 100))
        print(f"  [{pct:3d}%] {min((i+1)*BATCH_SIZE, total):,}/{total:,} satır aktarıldı")

    cursor.close()
    conn.close()
    print("✓ İçe aktarma tamamlandı.")


if __name__ == "__main__":
    print("1) CSV okunuyor...")
    # sep=";" yerine sep="," yapıldı, encoding utf-8 olarak güncellendi.
    raw = pd.read_csv(CSV_PATH, encoding="utf-8", sep=",",
                      on_bad_lines="skip", dtype=str)
    print(f"   {len(raw):,} ham satır")

    print("2) Temizleniyor...")
    clean = clean_dataframe(raw)
    print(f"   {len(clean):,} temiz satır")

    print("3) Veritabanına aktarılıyor...")
    import_to_db(clean)