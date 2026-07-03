import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MarketExplorer from './pages/MarketExplorer';
import StockDetail from './pages/StockDetail';
import PortfolioPage from './pages/PortfolioPage';
import TradeHistoryPage from './pages/TradeHistoryPage';
import WatchlistPage from './pages/WatchlistPage';
import BehavioralInsight from './pages/BehavioralInsight';
import Layout from './components/Layout';
import { ThemeContext } from './context/ThemeContext';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const navigate = useNavigate();

  // Apply theme class to <html> element whenever theme changes
  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light-mode');
    } else {
      document.documentElement.classList.remove('light-mode');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (token && storedUser) {
      setUser(JSON.parse(storedUser));
    }
  }, [token]);

  const handleLogin = (newToken, userData) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
    navigate('/dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    navigate('/');
  };

  const handleTradeUpdate = (newBalance, newPortfolio) => {
    if (!user) return;
    const updatedUser = { ...user, balance: newBalance, portfolio: newPortfolio };
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  const handleWatchlistUpdate = (newWatchlist) => {
    if (!user) return;
    const updatedUser = { ...user, watchlist: newWatchlist };
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <Routes>
        <Route path="/" element={token ? <Navigate to="/dashboard" /> : <LandingPage />} />
        <Route path="/login" element={token ? <Navigate to="/dashboard" /> : <Login onLogin={handleLogin} />} />
        <Route path="/signup" element={token ? <Navigate to="/dashboard" /> : <Login onLogin={handleLogin} />} />
        
        {/* Protected Routes wrapped in Layout */}
        <Route element={token ? <Layout user={user} onLogout={handleLogout} theme={theme} onToggleTheme={toggleTheme} /> : <Navigate to="/login" />}>
          <Route path="/dashboard" element={<Dashboard user={user} />} />
          <Route path="/portfolio" element={<PortfolioPage user={user} />} />
          <Route path="/history" element={<TradeHistoryPage user={user} />} />
          <Route path="/watchlist" element={<WatchlistPage user={user} onUpdateWatchlist={handleWatchlistUpdate} />} />
          <Route path="/explore" element={<MarketExplorer user={user} />} />
          <Route path="/behavior" element={<BehavioralInsight />} />
          <Route path="/stock/:symbol" element={
            <StockDetail 
              user={user}
              onTradeUpdate={handleTradeUpdate}
              onUpdateWatchlist={handleWatchlistUpdate} 
            />
          } />
        </Route>

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </ThemeContext.Provider>
  );
}


export default App;