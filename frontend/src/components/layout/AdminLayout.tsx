import { useState } from "react";
import { Outlet } from "react-router-dom";

import AdminSidebar from "./AdminSidebar";
import AdminHeader from "./AdminHeader";

function AdminLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const closeSidebar = () => setIsSidebarOpen(false);

  return (
    <div className="flex min-h-screen bg-background text-text-primary">
      <AdminSidebar
        isOpen={isSidebarOpen}
        collapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((c) => !c)}
        onClose={closeSidebar}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader onMenuClick={() => setIsSidebarOpen(true)} />

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 md:p-6 xl:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
