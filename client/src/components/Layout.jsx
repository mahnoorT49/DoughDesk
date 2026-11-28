import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Logo from './Logo';

// Sidebar + page area. <Outlet /> is where the current page appears.
export default function Layout() {
  const [open, setOpen] = useState(false); // phone menu open or closed

  return (
    <div className="app-layout">
      {/* Phone only: brown top bar with the logo and the menu button */}
      <header className="topbar">
        <Logo />
        <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Menu">
          <span /><span /><span />
        </button>
      </header>

      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      {open && <div className="sidebar-overlay" onClick={() => setOpen(false)} />}

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}