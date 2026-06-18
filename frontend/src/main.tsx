import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css' // Senin CSS dosyanın ismi neyse
import { BrowserRouter } from 'react-router-dom' // <-- BU IMPORT ÖNEMLİ

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter> {/* <--- İŞTE EKSİK OLAN PARÇA BURASI */}
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)