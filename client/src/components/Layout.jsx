import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';

function Layout({ user, onLogout, theme, onToggleTheme }) {
  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ backgroundColor: 'var(--bg-deep)' }}>
      {/* Top Navigation */}
      <Navbar user={user} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme} />

      {/* Main Content Area */}
      <main className="flex-1 w-full overflow-y-auto custom-scrollbar">
        <div className="flex flex-col min-h-full">
          <div className="flex-1">
            <Outlet />
          </div>
          <Footer />
        </div>
      </main>
    </div>
  );
}

export default Layout;
