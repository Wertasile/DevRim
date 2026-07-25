import { googleLogout } from '@react-oauth/google';
import { BarChart3, Compass, Flame, HelpCircle, Layers3, LogOut, Menu, Plus, Users, X } from 'lucide-react';
import React, { useState } from 'react';
import { NavLink } from 'react-router';
import { useUser } from '~/context/userContext';

const items = [
  { icon: <Compass size={18} />, label: 'Explore', to: '/dashboard', featured: true },
  { icon: <Flame size={18} />, label: 'Trending', to: '/dashboard' },
  { icon: <Users size={18} />, label: 'Communities', to: '/community' },
  { icon: <Layers3 size={18} />, label: 'Collections', to: '/reading-history' },
  { icon: <BarChart3 size={18} />, label: 'Analytics', to: '/stats' },
];

const utilityItems = [
  { icon: <HelpCircle size={18} />, label: 'Help', to: '/about' },
];

const Sidebar = () => {
  const [isMinimized, setIsMinimized] = useState(false);
  const { setUser } = useUser();

  const handleLogout = async () => {
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/logout`, {
        method: 'post',
        credentials: 'include',
      });
    } catch (error) {
      console.warn('Logout failed', error);
    }

    googleLogout();
    setUser(null);
    window.location.href = '/';
  };

  return (
    <aside
      className={`dashboard-sidebar ${isMinimized ? 'dashboard-sidebar--collapsed' : ''}`}
      aria-label="Primary navigation"
    >
      <div className="dashboard-sidebar__panel">
        <div className="dashboard-sidebar__topbar">
          <button
            type="button"
            onClick={() => setIsMinimized(!isMinimized)}
            className="dashboard-sidebar__toggle icon-button icon-button--ghost"
            aria-label={isMinimized ? 'Expand sidebar' : 'Minimize sidebar'}
          >
            {isMinimized ? <Menu size={18} /> : <X size={18} />}
          </button>
        </div>

        <div className="dashboard-sidebar__group">
          {items.map((item, idx) => (
            <NavLink
              key={idx}
              to={item.to}
              className={({ isActive }) =>
                `dashboard-sidebar__link ${item.featured ? 'dashboard-sidebar__link--featured' : ''} ${isActive ? 'is-active' : ''}`
              }
              aria-label={item.label}
              onClick={() => {
                if (window.innerWidth < 768) {
                  setIsMinimized(true);
                }
              }}
            >
              {item.icon}
              {!isMinimized && <span>{item.label}</span>}
            </NavLink>
          ))}
        </div>

        <div className="dashboard-sidebar__group dashboard-sidebar__group--cta">
          <NavLink to="/blog/new" className="primary-btn dashboard-sidebar__compose">
            <Plus size={18} />
            {!isMinimized && <span>Create Post</span>}
          </NavLink>
        </div>

        <div className="dashboard-sidebar__group dashboard-sidebar__group--utility">
          {utilityItems.map((item, idx) => (
            <NavLink
              key={idx}
              to={item.to}
              className="dashboard-sidebar__link dashboard-sidebar__link--utility"
              aria-label={item.label}
            >
              {item.icon}
              {!isMinimized && <span>{item.label}</span>}
            </NavLink>
          ))}

          <button type="button" className="dashboard-sidebar__link dashboard-sidebar__link--utility" onClick={handleLogout}>
            <LogOut size={18} />
            {!isMinimized && <span>Logout</span>}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
