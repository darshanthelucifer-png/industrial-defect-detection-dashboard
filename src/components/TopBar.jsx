import PropTypes from "prop-types";
import { Menu, Bell, RefreshCw } from "lucide-react";
import { format } from "date-fns";

/**
 * Top navigation bar with mobile menu toggle, page title, and live clock.
 */
export default function TopBar({ onMenuOpen, title }) {
  return (
    <header className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 h-16 flex items-center justify-between sticky top-0 z-10">
      {/* Left: hamburger + title */}
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuOpen}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
        <h1 className="text-lg font-semibold text-[#0F172A]">{title}</h1>
      </div>

      {/* Right: timestamp + notifications */}
      <div className="flex items-center gap-3">
        <span className="hidden sm:block text-sm text-slate-500">
          {format(new Date(), "EEE, MMM d • HH:mm")}
        </span>
        <div className="relative">
          <button className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors">
            <Bell size={18} />
          </button>
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
        </div>
        <button className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors">
          <RefreshCw size={18} />
        </button>
        <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-semibold">
          QC
        </div>
      </div>
    </header>
  );
}

TopBar.propTypes = {
  onMenuOpen: PropTypes.func.isRequired,
  title: PropTypes.string.isRequired,
};
