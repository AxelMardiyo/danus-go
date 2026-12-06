import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { Icon } from "../ui/Icon";

export type BuyerNavTab = "radar" | "orders" | "profile";

interface BuyerNavProps {
  active: BuyerNavTab;
  activeOrderCount?: number;
  onSelectTab?: (tab: BuyerNavTab) => void;
}

const NAV_ITEMS: {
  key: BuyerNavTab;
  label: string;
  shortLabel: string;
  icon: "radar" | "orders" | "user";
  to: string;
}[] = [
  { key: "radar", label: "Radar Jajanan", shortLabel: "Radar", icon: "radar", to: "/" },
  { key: "orders", label: "Pesanan Saya", shortLabel: "Pesanan", icon: "orders", to: "/?tab=orders" },
  { key: "profile", label: "Profil", shortLabel: "Profil", icon: "user", to: "/profil" },
];

/**
 * Navigasi responsif Buyer: Bottom Nav thumb-friendly di mobile (<md) dan Top Nav Bar di tablet/desktop (md+).
 */
export function BuyerNav({ active, activeOrderCount = 0, onSelectTab }: BuyerNavProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  function handlePress(tab: (typeof NAV_ITEMS)[number]) {
    if (onSelectTab && (tab.key === "radar" || tab.key === "orders")) {
      onSelectTab(tab.key);
      return;
    }
    navigate(tab.to);
  }

  return (
    <>
      {/* Desktop & Tablet Top Navigation Bar */}
      <header className="sticky top-0 z-[var(--z-nav)] hidden border-b border-border bg-surface/95 backdrop-blur md:block">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-6">
          <button
            type="button"
            onClick={() => handlePress(NAV_ITEMS[0])}
            className="flex items-center gap-2.5 rounded-xl px-1 py-1 text-left focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand font-[Poppins] text-base font-bold text-white">
              D
            </span>
            <span>
              <span className="block font-[Poppins] text-lg font-bold leading-5 text-brand">DanusGo</span>
              <span className="block text-[11px] font-medium text-text-secondary">Campus Food Hub</span>
            </span>
          </button>

          <nav aria-label="Navigasi Buyer Desktop" className="flex items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = active === item.key;
              const showBadge = item.key === "orders" && activeOrderCount > 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => handlePress(item)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-[12px] px-3.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-brand ${
                    isActive
                      ? "bg-brand-container text-brand"
                      : "text-text-secondary hover:bg-surface-low hover:text-text-primary"
                  }`}
                >
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {showBadge ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-terracotta px-1.5 text-[11px] font-bold text-white">
                      {activeOrderCount > 9 ? "9+" : activeOrderCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
            {user?.role === "SELLER" ? (
              <button
                type="button"
                onClick={() => navigate("/seller")}
                className="ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-[12px] border border-border bg-surface-low px-3.5 text-sm font-semibold text-brand transition hover:bg-brand-container focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Icon name="store" size={16} />
                <span>Portal Seller</span>
              </button>
            ) : null}
          </nav>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Buyer"
        className="fixed bottom-0 left-0 right-0 z-[var(--z-nav)] grid min-h-[64px] grid-cols-3 gap-1 border-t border-border bg-surface/95 px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.key;
          const showBadge = item.key === "orders" && activeOrderCount > 0;

          return (
            <button
              key={item.key}
              type="button"
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => handlePress(item)}
              className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 ${
                isActive
                  ? "bg-brand-container text-brand"
                  : "text-text-secondary hover:bg-surface-low hover:text-text-primary"
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon name={item.icon} size={20} />
                {showBadge ? (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-bold text-white">
                    {activeOrderCount > 9 ? "9+" : activeOrderCount}
                  </span>
                ) : null}
              </span>
              <span className="text-[11px] font-semibold leading-none">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
