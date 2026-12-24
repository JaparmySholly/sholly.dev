import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ShollyAssistantWidget from './components/ShollyAssistantWidget';
import HomePage from './pages/HomePage';
import BlogPage from './pages/BlogPage';
import ArticlePage from './pages/ArticlePage';
import UnsubscribePage from './pages/UnsubscribePage';
import ConfirmSubscriptionPage from './pages/ConfirmSubscriptionPage';
import AdminBlogPage from './pages/AdminBlogPage';

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-obsidian-900 text-[var(--text-primary)] transition-colors duration-200">
          <Navbar />
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/blog" element={<BlogPage />} />
              <Route path="/blog/:slug" element={<ArticlePage />} />
              <Route path="/confirm-subscription" element={<ConfirmSubscriptionPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />
              <Route path="/admin" element={<AdminBlogPage />} />
              <Route path="/admin/blog" element={<AdminBlogPage />} />
            </Routes>
          </div>
          <Footer />
          <ShollyAssistantWidget />
        </div>
      </BrowserRouter>
    </ThemeProvider>
  );
}
