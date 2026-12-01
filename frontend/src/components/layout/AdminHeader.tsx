type AdminHeaderProps = {
  onMenuClick: () => void;
};

function AdminHeader({ onMenuClick }: AdminHeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 md:px-8">
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Buka menu admin" onClick={onMenuClick} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 md:hidden">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-6 w-6">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>

        <p className="text-sm font-medium text-gray-500">Administration</p>
      </div>

      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className="text-sm font-semibold text-gray-800">Administrator</p>
          <p className="text-xs text-gray-500">Admin</p>
        </div>

        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-900">A</div>
      </div>
    </header>
  );
}

export default AdminHeader;
