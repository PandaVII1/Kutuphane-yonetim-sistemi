import { useState, useEffect } from 'react'
import { Routes, Route, useNavigate, Link } from 'react-router-dom'
import axios from 'axios'

// --- TİP TANIMLAMALARI ---
interface Book {
  isbn: string; title: string; author: string; publisher: string;
  year: number; available_copies: number; total_copies: number;
}

interface User {
  user_id: number; username: string; email: string; role: string;
}

// --- 1. GİRİŞ SAYFASI ---
function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await axios.post('http://localhost:8000/auth/login', { username, password })
      localStorage.setItem('token', response.data.access_token)
      localStorage.setItem('role', response.data.role)
      localStorage.setItem('user_id', response.data.user_id || '') 
      navigate('/books')
    } catch (error) {
      setMessage('Giriş başarısız! Bilgilerinizi kontrol edin.')
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="bg-gray-800 p-8 rounded-lg shadow-xl w-96 border border-gray-700">
        <h1 className="text-2xl font-bold text-center text-blue-400 mb-6">Kütüphane Girişi</h1>
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <input type="text" placeholder="Kullanıcı Adı" className="bg-gray-700 text-white border border-gray-600 p-2 rounded outline-none focus:border-blue-500" value={username} onChange={(e) => setUsername(e.target.value)} />
          <input type="password" placeholder="Şifre" className="bg-gray-700 text-white border border-gray-600 p-2 rounded outline-none focus:border-blue-500" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className="bg-blue-600 text-white font-bold py-2 rounded hover:bg-blue-700">Giriş Yap</button>
        </form>
        <p className="mt-4 text-center text-gray-400 text-sm">
          Hesabın yok mu? <Link to="/register" className="text-blue-400 hover:underline">Kayıt ol</Link>
        </p>
        {message && <p className="mt-4 text-center font-medium text-red-400">{message}</p>}
      </div>
    </div>
  )
}

// --- 2. KAYIT OL SAYFASI ---
function Register() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const email = `${username.replace(/\s+/g, '').toLowerCase()}@kutuphane.com`
      
      await axios.post('http://localhost:8000/auth/register', { username, password, email, role: 'student' })
      alert('Kayıt başarılı! Giriş yapabilirsiniz.')
      navigate('/')
    } catch (error: any) {
      setMessage(error.response?.data?.detail || 'Kayıt başarısız!')
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="bg-gray-800 p-8 rounded-lg shadow-xl w-96 border border-gray-700">
        <h1 className="text-2xl font-bold text-center text-emerald-400 mb-6">Yeni Kayıt</h1>
        <form onSubmit={handleRegister} className="flex flex-col gap-4">
          <input type="text" placeholder="Kullanıcı Adı" required className="bg-gray-700 text-white border border-gray-600 p-2 rounded outline-none focus:border-emerald-500" value={username} onChange={(e) => setUsername(e.target.value)} />
          <input type="password" placeholder="Şifre" required className="bg-gray-700 text-white border border-gray-600 p-2 rounded outline-none focus:border-emerald-500" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className="bg-emerald-600 text-white font-bold py-2 rounded hover:bg-emerald-700">Kayıt Ol</button>
        </form>
        <p className="mt-4 text-center text-gray-400 text-sm">
          Zaten üye misin? <Link to="/" className="text-blue-400 hover:underline">Giriş yap</Link>
        </p>
        {message && <p className="mt-4 text-center text-red-400 font-medium">{message}</p>}
      </div>
    </div>
  )
}

// --- 3. KİTAPLAR SAYFASI ---
function Books() {
  const navigate = useNavigate()
  const [allBooks, setAllBooks] = useState<Book[]>([]) 
  const [currentPage, setCurrentPage] = useState(1) 
  const booksPerPage = 18 

  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null)
  const role = localStorage.getItem('role')

  const fetchBooks = async (query = '', resetPage = false) => {
    setLoading(true)
    try {
      const url = query ? `http://localhost:8000/books?search=${query}&limit=1800` : `http://localhost:8000/books?limit=1800`
      const response = await axios.get(url)
      setAllBooks(response.data.data) 
      if (resetPage) setCurrentPage(1) 
    } catch (error) { console.error(error) } finally { setLoading(false) }
  }

  useEffect(() => { fetchBooks('', true) }, [])

  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); fetchBooks(searchTerm, true) }

  const actionReq = async (endpoint: string, isbn: string) => {
    try {
      const token = localStorage.getItem('token')
      const res = await axios.post(`http://localhost:8000/books/${endpoint}`, { isbn }, { headers: { Authorization: `Bearer ${token}` } })
      setNotification({ message: res.data.message, type: 'success' })
      fetchBooks(searchTerm, false)
    } catch (error: any) {
      setNotification({ message: error.response?.data?.detail || "Hata", type: 'error' })
    } finally { setTimeout(() => setNotification(null), 3000) }
  }

  const handleLogout = () => { localStorage.clear(); navigate('/') }

  const currentBooks = allBooks.slice((currentPage - 1) * booksPerPage, currentPage * booksPerPage);
  const totalPages = Math.ceil(allBooks.length / booksPerPage);

  return (
    <div className="min-h-screen bg-gray-900 p-8 text-white">
      <div className="max-w-6xl mx-auto bg-gray-800 p-6 rounded-lg shadow-xl border border-gray-700">
        <div className="flex justify-between items-center mb-6 border-b border-gray-700 pb-4">
          <h1 className="text-3xl font-bold text-blue-400">📚 Kütüphane Kataloğu</h1>
          <div className="flex gap-4">
            {(role === 'admin' || role === 'librarian') && <Link to="/admin" className="bg-emerald-600 hover:bg-emerald-500 px-4 py-2 rounded transition font-medium">Yönetici Paneli</Link>}
            <button onClick={handleLogout} className="bg-red-500 hover:bg-red-600 px-4 py-2 rounded transition font-medium">Çıkış Yap</button>
          </div>
        </div>

        {notification && <div className={`mb-6 p-4 rounded text-center font-bold ${notification.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>{notification.message}</div>}

        <form onSubmit={handleSearch} className="mb-8 flex gap-2">
          <input type="text" placeholder="Kitap veya yazar ara..." className="flex-1 bg-gray-700 border border-gray-600 p-3 rounded outline-none" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          <button type="submit" className="bg-blue-600 hover:bg-blue-500 px-8 rounded font-bold transition">Ara</button>
        </form>

        {loading ? <p className="text-center py-10 text-gray-400">Kitaplar aranıyor...</p> : 
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {currentBooks.map((book) => (
                <div key={book.isbn} className="bg-gray-700 p-5 rounded border border-gray-600 hover:border-blue-400 flex flex-col justify-between transition">
                  <div><h2 className="text-xl font-bold mb-2">{book.title}</h2><p className="text-sm text-gray-400">Yazar: {book.author}</p></div>
                  <div className="mt-4 pt-4 border-t border-gray-600 flex justify-between items-center">
                    <span className={`px-2 py-1 rounded text-xs font-bold ${book.available_copies > 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>Stok: {book.available_copies}</span>
                    <div className="flex gap-2">
                      {book.available_copies < book.total_copies && <button onClick={() => actionReq('return', book.isbn)} className="bg-green-600 hover:bg-green-500 px-3 py-1 rounded text-sm font-bold transition">İade</button>}
                      {book.available_copies > 0 ? <button onClick={() => actionReq('borrow', book.isbn)} className="bg-blue-600 hover:bg-blue-500 px-3 py-1 rounded text-sm font-bold transition">Ödünç Al</button> : <button onClick={() => actionReq('reserve', book.isbn)} className="bg-purple-600 hover:bg-purple-500 px-3 py-1 rounded text-sm font-bold transition">Sıraya Gir</button>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="flex justify-center items-center mt-10 gap-6">
                <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="bg-blue-600 px-5 py-2 rounded font-bold disabled:bg-gray-700 disabled:text-gray-500 transition">← Önceki</button>
                <span className="bg-gray-700 px-4 py-2 rounded font-medium border border-gray-600">Sayfa <span className="text-blue-400">{currentPage}</span> / {totalPages}</span>
                <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="bg-blue-600 px-5 py-2 rounded font-bold disabled:bg-gray-700 disabled:text-gray-500 transition">Sonraki →</button>
              </div>
            )}
          </>
        }
      </div>
    </div>
  )
}

// --- 4. YÖNETİCİ PANELİ (ADMIN DASHBOARD) ---
function AdminDashboard() {
  const [mostBorrowed, setMostBorrowed] = useState<any[]>([])
  const [overdue, setOverdue] = useState<any[]>([])
  const [inventory, setInventory] = useState<Book[]>([])
  const [users, setUsers] = useState<User[]>([]) 
  
  const [adminMsg, setAdminMsg] = useState<{message: string, type: 'success' | 'error'} | null>(null)
  
  const [newBook, setNewBook] = useState({ isbn: '', title: '', author: '', publisher: '', year: '', total_copies: '1' })
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'student' }) 
  const [searchQuery, setSearchQuery] = useState('')

  const myUserId = localStorage.getItem('user_id') 

  const fetchAdminData = async (query = '') => {
    const token = localStorage.getItem('token')
    try {
      const res1 = await axios.get('http://localhost:8000/reports/most-borrowed', { headers: { Authorization: `Bearer ${token}` } })
      const res2 = await axios.get('http://localhost:8000/reports/overdue', { headers: { Authorization: `Bearer ${token}` } })
      const invUrl = query ? `http://localhost:8000/books?search=${query}&limit=1800` : `http://localhost:8000/books?limit=1800`
      const res3 = await axios.get(invUrl)
      
      setMostBorrowed(res1.data.data)
      setOverdue(res2.data.data)
      setInventory(res3.data.data)
      
      try {
        const resUsers = await axios.get('http://localhost:8000/users', { headers: { Authorization: `Bearer ${token}` } })
        setUsers(resUsers.data.data || resUsers.data) 
      } catch (err) {
        console.log("Kullanıcı listesi çekilemedi.")
      }

    } catch (error) { console.error("Veriler çekilemedi", error) }
  }

  useEffect(() => { fetchAdminData() }, [])

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const token = localStorage.getItem('token')
      const bookData = { ...newBook, year: parseInt(newBook.year) || null, total_copies: parseInt(newBook.total_copies) || 1 }
      const res = await axios.post('http://localhost:8000/books', bookData, { headers: { Authorization: `Bearer ${token}` } })
      setAdminMsg({ message: res.data.message, type: 'success' })
      setNewBook({ isbn: '', title: '', author: '', publisher: '', year: '', total_copies: '1' })
      fetchAdminData(searchQuery) 
    } catch (error: any) {
      setAdminMsg({ message: error.response?.data?.detail || "Ekleme hatası", type: 'error' })
    } finally { setTimeout(() => setAdminMsg(null), 3000) }
  }

  const handleDeleteBook = async (isbn: string, title: string) => {
    if (!window.confirm(`"${title}" adlı kitabı kalıcı olarak silmek istediğinize emin misiniz?`)) return;
    try {
      const token = localStorage.getItem('token')
      const res = await axios.delete(`http://localhost:8000/books/${isbn}`, { headers: { Authorization: `Bearer ${token}` } })
      setAdminMsg({ message: res.data.message, type: 'success' })
      fetchAdminData(searchQuery)
    } catch (error: any) {
      setAdminMsg({ message: error.response?.data?.detail || "Silme hatası", type: 'error' })
    } finally { setTimeout(() => setAdminMsg(null), 3000) }
  }

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const userPayload = {
        ...newUser,
        email: `${newUser.username.replace(/\s+/g, '').toLowerCase()}@kutuphane.com`
      }

      await axios.post('http://localhost:8000/auth/register', userPayload)
      setAdminMsg({ message: "Kullanıcı başarıyla eklendi!", type: 'success' })
      setNewUser({ username: '', password: '', role: 'student' })
      fetchAdminData() 
    } catch (error: any) {
      setAdminMsg({ message: error.response?.data?.detail || "Kullanıcı eklenemedi!", type: 'error' })
    } finally { setTimeout(() => setAdminMsg(null), 3000) }
  }

  const handleDeleteUser = async (user_id: number, username: string) => {
    if (user_id.toString() === myUserId) {
        alert("Kendi hesabınızı silemezsiniz!");
        return;
    }
    if (!window.confirm(`"${username}" adlı kullanıcıyı sistemden tamamen silmek istediğinize emin misiniz?`)) return;
    try {
      const token = localStorage.getItem('token')
      await axios.delete(`http://localhost:8000/users/${user_id}`, { headers: { Authorization: `Bearer ${token}` } })
      setAdminMsg({ message: "Kullanıcı sistemden silindi.", type: 'success' })
      fetchAdminData()
    } catch (error: any) {
      setAdminMsg({ message: error.response?.data?.detail || "Kullanıcı silinemedi! (Ödünç aldığı kitaplar olabilir)", type: 'error' })
    } finally { setTimeout(() => setAdminMsg(null), 3000) }
  }

  return (
    <div className="min-h-screen bg-gray-900 p-8 text-white">
      <div className="max-w-7xl mx-auto bg-gray-800 p-6 rounded-lg shadow-xl border border-gray-700">
        <div className="flex justify-between items-center mb-8 border-b border-gray-700 pb-4">
          <h1 className="text-3xl font-bold text-emerald-400">⚙️ Yönetici Paneli</h1>
          <Link to="/books" className="bg-gray-600 hover:bg-gray-500 text-white px-4 py-2 rounded transition font-medium">Kataloğa Dön</Link>
        </div>

        {adminMsg && <div className={`mb-6 p-4 rounded-lg font-bold text-center ${adminMsg.type === 'success' ? 'bg-green-500/20 text-green-400 border border-green-500/50' : 'bg-red-500/20 text-red-400 border border-red-500/50'}`}>{adminMsg.message}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <div className="bg-gray-700 p-4 rounded-lg border border-gray-600">
            <h2 className="text-xl font-bold text-blue-300 mb-4">En Çok Ödünç Alınanlar</h2>
            <div className="overflow-x-auto max-h-64 custom-scrollbar">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b border-gray-600 text-gray-400"><th className="pb-2">Kitap Adı</th><th className="pb-2">Yazar</th><th className="pb-2 text-center">İşlem</th></tr></thead>
                <tbody>{mostBorrowed.map((b, i) => (<tr key={i} className="border-b border-gray-600/50 hover:bg-gray-600/30"><td className="py-2 pr-2 line-clamp-1" title={b.title}>{b.title}</td><td className="py-2 text-gray-300">{b.author}</td><td className="py-2 text-center font-bold text-emerald-400">{b.borrow_count}</td></tr>))}</tbody>
              </table>
            </div>
          </div>
          <div className="bg-gray-700 p-4 rounded-lg border border-gray-600">
            <h2 className="text-xl font-bold text-red-400 mb-4">Gecikmiş İadeler</h2>
            <div className="overflow-x-auto max-h-64 custom-scrollbar">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b border-gray-600 text-gray-400"><th className="pb-2">Öğrenci</th><th className="pb-2">Kitap Adı</th><th className="pb-2 text-center">Gecikme</th></tr></thead>
                <tbody>{overdue.length === 0 ? <tr><td colSpan={3} className="py-4 text-center text-green-400">Gecikmiş kitap bulunmuyor! 🎉</td></tr> : overdue.map((o, i) => (<tr key={i} className="border-b border-gray-600/50 hover:bg-gray-600/30"><td className="py-2 text-gray-300">{o.username}</td><td className="py-2 pr-2 line-clamp-1" title={o.title}>{o.title}</td><td className="py-2 text-center font-bold text-red-400">{o.days_overdue} Gün</td></tr>))}</tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8 border-t border-gray-700 pt-8">
          <div className="lg:col-span-2 bg-gray-700 p-6 rounded-lg border border-gray-600">
            <h2 className="text-xl font-bold text-emerald-400 mb-4">➕ Yeni Kitap Ekle</h2>
            <form onSubmit={handleAddBook} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input type="text" placeholder="ISBN (Örn: 9781234567890)" required className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-emerald-500 outline-none" value={newBook.isbn} onChange={(e) => setNewBook({...newBook, isbn: e.target.value})} />
              <input type="text" placeholder="Kitap Adı" required className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-emerald-500 outline-none" value={newBook.title} onChange={(e) => setNewBook({...newBook, title: e.target.value})} />
              <input type="text" placeholder="Yazar Adı" required className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-emerald-500 outline-none" value={newBook.author} onChange={(e) => setNewBook({...newBook, author: e.target.value})} />
              <input type="text" placeholder="Yayınevi" required className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-emerald-500 outline-none" value={newBook.publisher} onChange={(e) => setNewBook({...newBook, publisher: e.target.value})} />
              <div className="flex gap-4">
                <input type="number" placeholder="Yıl" className="w-1/2 bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-emerald-500 outline-none" value={newBook.year} onChange={(e) => setNewBook({...newBook, year: e.target.value})} />
                <input type="number" placeholder="Kopya Sayısı" required min="1" className="w-1/2 bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-emerald-500 outline-none" value={newBook.total_copies} onChange={(e) => setNewBook({...newBook, total_copies: e.target.value})} />
              </div>
              <button type="submit" className="md:col-span-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded transition mt-2">Kitabı Sisteme Ekle</button>
            </form>
          </div>

          {/* DÜZELTİLEN SATIR 1: h-[320px] -> h-80 */}
          <div className="bg-gray-700 p-6 rounded-lg border border-red-900/50 flex flex-col h-80">
            <h2 className="text-xl font-bold text-red-400 mb-4">🗑️ Kitap Sil</h2>
            <input type="text" placeholder="Kitap veya ISBN ara..." className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-red-500 outline-none mb-4" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); fetchAdminData(e.target.value); }} />
            <div className="overflow-y-auto pr-2 space-y-2 flex-1 custom-scrollbar">
              {inventory.length === 0 ? <p className="text-center text-gray-400 text-sm mt-4">Kayıt bulunamadı.</p> : inventory.map((book) => (
                <div key={book.isbn} className="flex justify-between items-center bg-gray-800 p-3 rounded border border-gray-600 hover:border-red-500/50 transition">
                  <div className="mr-2">
                    <p className="font-bold text-sm text-gray-200 line-clamp-1" title={book.title}>{book.title}</p>
                    <p className="text-xs text-gray-400">ISBN: {book.isbn}</p>
                  </div>
                  <button onClick={() => handleDeleteBook(book.isbn, book.title)} className="bg-red-600 hover:bg-red-500 text-white px-2 py-1 rounded text-xs font-bold transition shrink-0">Sil</button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 border-t border-gray-700 pt-8">
          
          {/* DÜZELTİLEN SATIR 2: h-[320px] -> h-80 */}
          <div className="bg-gray-700 p-6 rounded-lg border border-gray-600 flex flex-col h-80">
            <h2 className="text-xl font-bold text-blue-400 mb-4">👤 Kullanıcı Ekle</h2>
            <form onSubmit={handleAddUser} className="flex flex-col gap-3 flex-1">
              <input type="text" placeholder="Kullanıcı Adı" required className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-blue-500 outline-none" value={newUser.username} onChange={(e) => setNewUser({...newUser, username: e.target.value})} />
              <input type="password" placeholder="Şifre Belirle" required className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-blue-500 outline-none" value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} />
              
              <select className="bg-gray-800 text-white border border-gray-600 p-2 rounded focus:border-blue-500 outline-none" value={newUser.role} onChange={(e) => setNewUser({...newUser, role: e.target.value})}>
                <option value="student">Öğrenci (Student)</option>
                <option value="librarian">Kütüphaneci (Librarian)</option>
                <option value="admin">Yönetici (Admin)</option>
              </select>

              <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded transition mt-auto">Sisteme Kaydet</button>
            </form>
          </div>

          {/* DÜZELTİLEN SATIR 3: h-[320px] -> h-80 */}
          <div className="lg:col-span-2 bg-gray-700 p-6 rounded-lg border border-red-900/50 flex flex-col h-80">
            <h2 className="text-xl font-bold text-red-400 mb-4">👥 Sistemdeki Kullanıcılar</h2>
            <div className="overflow-y-auto pr-2 flex-1 custom-scrollbar">
              {users.length === 0 ? (
                <p className="text-center text-gray-400 text-sm mt-10">Kullanıcı verisi alınamadı. Lütfen Backend API'sinde GET /users yolunun açık olduğundan emin olun.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-600 text-gray-400">
                      <th className="pb-2">ID</th>
                      <th className="pb-2">Kullanıcı Adı</th>
                      <th className="pb-2 text-center">Rol</th>
                      <th className="pb-2 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.user_id} className="border-b border-gray-600/50 hover:bg-gray-600/30">
                        <td className="py-3 text-gray-400">#{u.user_id}</td>
                        <td className="py-3 font-bold text-gray-200">{u.username}</td>
                        <td className="py-3 text-center">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${u.role === 'admin' ? 'bg-purple-500/20 text-purple-400' : u.role === 'librarian' ? 'bg-blue-500/20 text-blue-400' : 'bg-gray-600 text-gray-300'}`}>
                            {u.role.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                           <button onClick={() => handleDeleteUser(u.user_id, u.username)} className="bg-red-600 hover:bg-red-500 text-white px-3 py-1 rounded text-xs font-bold transition">Sil</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
          
        </div>

      </div>
    </div>
  )
}

// --- 5. ANA YÖNLENDİRİCİ ---
function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/register" element={<Register />} /> 
      <Route path="/books" element={<Books />} />
      <Route path="/admin" element={<AdminDashboard />} />
    </Routes>
  )
}

export default App