import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import BlogPage from './pages/BlogPage';
import TestimonialsPage from './pages/TestimonialsPage';
import ArticlePage from './pages/ArticlePage';
import UnsubscribePage from './pages/UnsubscribePage';
import ConfirmSubscriptionPage from './pages/ConfirmSubscriptionPage';
import AdminBlogPage from './pages/AdminBlogPage';
import NewYear2027Page from './pages/NewYear2027Page';

function AppShell() {
  const { pathname } = useLocation();
  const isStandaloneGreeting = /^\/new-year-2027\/?$/i.test(pathname);

  if (isStandaloneGreeting) {
    return (
      <Routes>
        <Route path="/new-year-2027" element={<NewYear2027Page />} />
        <Route path="/new-year-2027/*" element={<NewYear2027Page />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-obsidian-900 text-[var(--text-primary)] transition-colors duration-200">
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/testimonials" element={<TestimonialsPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<ArticlePage />} />
          <Route path="/confirm-subscription" element={<ConfirmSubscriptionPage />} />
          <Route path="/unsubscribe" element={<UnsubscribePage />} />
          <Route path="/admin" element={<AdminBlogPage />} />
          <Route path="/admin/blog" element={<AdminBlogPage />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ThemeProvider>
  );
}
