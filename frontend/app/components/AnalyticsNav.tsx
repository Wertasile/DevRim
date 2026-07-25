import { Activity, BarChart3, BookOpenText } from 'lucide-react';
import React from 'react';
import { NavLink } from 'react-router';

const items = [
  { to: '/stats', label: 'Stats', icon: <BarChart3 size={16} /> },
  { to: '/reading-history', label: 'Reading History', icon: <BookOpenText size={16} /> },
  { to: '/activity', label: 'Activity', icon: <Activity size={16} /> },
];

const AnalyticsNav = () => {
  return (
    <nav className="flex flex-wrap gap-3" aria-label="Analytics pages">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `inline-flex items-center gap-2 border-[3px] border-black px-4 py-2 text-sm font-semibold transition-transform duration-200 ${
              isActive ? 'bg-[#1F1F1F] text-[#FFF8EC] -translate-y-1' : 'bg-[#FFF8EC] hover:-translate-y-1'
            }`
          }
        >
          {item.icon}
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
};

export default AnalyticsNav;
