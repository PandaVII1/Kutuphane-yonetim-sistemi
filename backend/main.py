import mysql.connector
from datetime import datetime, timedelta
from fastapi import FastAPI, HTTPException, status, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from database import get_db_connection
from auth import get_password_hash, verify_password, create_access_token, get_current_user, require_librarian_or_admin

app = FastAPI(title="Kütüphane Yönetim Sistemi API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Modelleri ---
class UserRegister(BaseModel):
    username: str
    password: str
    email: Optional[str] = "belirtilmedi@kutuphane.com"
    full_name: Optional[str] = "Sistem Kullanıcısı" # HATA BURADAYDI: Veritabanı bunu zorunlu istiyor!
    role: str = "student"

class UserLogin(BaseModel):
    username: str
    password: str

class BookCreate(BaseModel):
    isbn: str
    title: str
    author: str
    year: int = None
    publisher: str
    total_copies: int = 1

class BorrowRequest(BaseModel):
    isbn: str

# --- UÇ NOKTALAR (ENDPOINTS) ---

@app.get("/")
def read_root():
    return {"message": "Kütüphane API'sine Hoş Geldiniz!"}

# 1. KİTAP LİSTELEME VE ARAMA
@app.get("/books")
def get_books(limit: int = 20, offset: int = 0, search: str = None):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True) 
        if search:
            query = "SELECT * FROM books WHERE title LIKE %s OR author LIKE %s LIMIT %s OFFSET %s"
            cursor.execute(query, (f"%{search}%", f"%{search}%", limit, offset))
        else:
            cursor.execute("SELECT * FROM books LIMIT %s OFFSET %s", (limit, offset))
        books = cursor.fetchall()
        return {"status": "success", "data": books}
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

# 2. YETKİLİLER İÇİN KİTAP EKLEME / SİLME
@app.post("/books", status_code=status.HTTP_201_CREATED)
def add_book(book: BookCreate, user: dict = Depends(require_librarian_or_admin)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        sql = """INSERT INTO books (isbn, title, author, year, publisher, total_copies, available_copies) 
                 VALUES (%s, %s, %s, %s, %s, %s, %s)"""
        cursor.execute(sql, (book.isbn, book.title, book.author, book.year, book.publisher, book.total_copies, book.total_copies))
        conn.commit()
        return {"message": f"'{book.title}' kütüphaneye başarıyla eklendi!"}
    except mysql.connector.IntegrityError:
        raise HTTPException(status_code=400, detail="Bu ISBN numarasına sahip bir kitap zaten mevcut.")
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

@app.delete("/books/{isbn}")
def delete_book(isbn: str, user: dict = Depends(require_librarian_or_admin)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM books WHERE isbn = %s", (isbn,))
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Kitap bulunamadı.")
        return {"message": "Kitap sistemden silindi."}
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

# 3. KİTAP ÖDÜNÇ ALMA, İADE VE REZERVASYON
@app.post("/books/borrow")
def borrow_book(request: BorrowRequest, user: dict = Depends(get_current_user)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT available_copies FROM books WHERE isbn = %s", (request.isbn,))
        book = cursor.fetchone()
        if not book:
            raise HTTPException(status_code=404, detail="Kitap bulunamadı.")
        if book["available_copies"] <= 0:
            raise HTTPException(status_code=400, detail="Bu kitabın boşta kopyası kalmamış. Lütfen rezervasyon yapın.")
        
        cursor.execute("SELECT * FROM borrow_transactions WHERE user_id = %s AND isbn = %s AND status = 'active'", (user["user_id"], request.isbn))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Bu kitabı zaten ödünç aldınız ve henüz iade etmediniz.")

        cursor.execute("UPDATE books SET available_copies = available_copies - 1 WHERE isbn = %s", (request.isbn,))
        due_date = (datetime.now() + timedelta(days=14)).date()
        sql = "INSERT INTO borrow_transactions (user_id, isbn, borrow_date, due_date, status) VALUES (%s, %s, CURDATE(), %s, 'active')"
        cursor.execute(sql, (user["user_id"], request.isbn, due_date))
        conn.commit()
        return {"message": "Kitap başarıyla ödünç alındı!", "due_date": due_date}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

@app.post("/books/return")
def return_book(request: BorrowRequest, user: dict = Depends(get_current_user)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT transaction_id FROM borrow_transactions WHERE user_id = %s AND isbn = %s AND status = 'active'", (user["user_id"], request.isbn))
        transaction = cursor.fetchone()
        if not transaction:
            raise HTTPException(status_code=404, detail="Bu kitaba ait aktif bir ödünç alma işleminiz bulunamadı.")
            
        cursor.execute("UPDATE borrow_transactions SET status = 'returned', return_date = CURDATE() WHERE transaction_id = %s", (transaction["transaction_id"],))
        cursor.execute("UPDATE books SET available_copies = available_copies + 1 WHERE isbn = %s", (request.isbn,))
        conn.commit()
        return {"message": "Kitap başarıyla iade edildi, teşekkürler!"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

@app.post("/books/reserve")
def reserve_book(request: BorrowRequest, user: dict = Depends(get_current_user)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT available_copies FROM books WHERE isbn = %s", (request.isbn,))
        book = cursor.fetchone()
        if not book:
            raise HTTPException(status_code=404, detail="Kitap bulunamadı.")
        if book["available_copies"] > 0:
            raise HTTPException(status_code=400, detail="Bu kitap şu an rafta mevcut, doğrudan ödünç alabilirsiniz.")
            
        cursor.execute("SELECT * FROM reservations WHERE user_id = %s AND isbn = %s AND status = 'pending'", (user["user_id"], request.isbn))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Bu kitap için zaten aktif bir rezervasyonunuz var.")

        cursor.execute("INSERT INTO reservations (user_id, isbn) VALUES (%s, %s)", (user["user_id"], request.isbn))
        conn.commit()
        return {"message": "Kitap başarıyla rezerve edildi! Stoklara girdiğinde size ayrılacaktır."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

# 4. YÖNETİCİ RAPORLARI (SQL View'lar üzerinden)
@app.get("/reports/most-borrowed")
def report_most_borrowed(user: dict = Depends(require_librarian_or_admin)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM v_most_borrowed LIMIT 50")
        return {"status": "success", "data": cursor.fetchall()}
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

@app.get("/reports/overdue")
def report_overdue(user: dict = Depends(require_librarian_or_admin)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM v_overdue_books")
        return {"status": "success", "data": cursor.fetchall()}
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

# --- KULLANICI YÖNETİMİ ---
@app.get("/users")
def get_users(user: dict = Depends(require_librarian_or_admin)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        # full_name veritabanından çekiliyor
        cursor.execute("SELECT user_id, username, email, role, full_name FROM users ORDER BY user_id DESC")
        users = cursor.fetchall()
        return {"status": "success", "data": users}
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

@app.delete("/users/{user_id}")
def delete_user(user_id: int, current_user: dict = Depends(require_librarian_or_admin)):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM users WHERE user_id = %s", (user_id,))
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
        return {"message": "Kullanıcı sistemden başarıyla silindi."}
    except mysql.connector.IntegrityError:
        raise HTTPException(status_code=400, detail="Hata! Bu kullanıcının ödünç aldığı kitaplar veya rezervasyonları var.")
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

# 5. KİMLİK DOĞRULAMA (Kayıt / Giriş)
@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register(user: UserRegister):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE username = %s OR email = %s", (user.username, user.email))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Kullanıcı adı veya e-posta zaten kayıtlı.")
        
        hashed_pw = get_password_hash(user.password)
        
        # HATA BURADAYDI: full_name veritabanı sorgusuna tekrar eklendi!
        sql = "INSERT INTO users (username, email, password_hash, full_name, role) VALUES (%s, %s, %s, %s, %s)"
        cursor.execute(sql, (user.username, user.email, hashed_pw, user.full_name, user.role))
        conn.commit()
        return {"message": "Kullanıcı başarıyla kaydedildi!"}
    except Exception as e:
        # Eğer MySQL hala bir hata verirse artık gizlenmeyecek, kırmızı ekranda tam sebebi yazacak
        raise HTTPException(status_code=500, detail=f"Veritabanı Hatası: {str(e)}")
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()

@app.post("/auth/login")
def login(user: UserLogin):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE username = %s", (user.username,))
        db_user = cursor.fetchone()
        if not db_user or not verify_password(user.password, db_user["password_hash"]):
            raise HTTPException(status_code=401, detail="Hatalı kullanıcı adı veya şifre.")
        token_data = {"sub": db_user["username"], "role": db_user["role"], "user_id": db_user["user_id"]}
        access_token = create_access_token(data=token_data)
        
        return {
            "access_token": access_token, 
            "token_type": "bearer", 
            "role": db_user["role"],
            "user_id": db_user["user_id"] 
        }
    finally:
        if 'cursor' in locals(): cursor.close()
        if 'conn' in locals(): conn.close()