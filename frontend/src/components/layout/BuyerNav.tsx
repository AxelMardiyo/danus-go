import { useNavigate } from "react-router-dom";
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
  icon: "radar" | "orders" | "user";
  to: string;
}[] = [
  { key: "radar", label: "Radar Jajanan", icon: "radar", to: "/" },
  { key: "orders", label: "Pesanan Saya", icon: "orders", to: "/?tab=orders" },
  { key: "profile", label: "Profil", icon: "user", to: "/profil" },
];

/**
 * Bilah navigasi bawah mobile-first untuk seluruh alur Buyer (max 420px).
 */
export function BuyerNav({ active, activeOrderCount = 0, onSelectTab }: BuyerNavProps) {
  const navigate = useNavigate();

  function handlePress(tab: (typeof NAV_ITEMS)[number]) {
    if (onSelectTab && (tab.key === "radar" || tab.key === "orders")) {
      onSelectTab(tab.key);
      return;
    }
    navigate(tab.to);
  }

  return (
    <nav
      aria-label="Navigasi Buyer"
      className="fixed bottom-0 left-1/2 z-30 grid min-h-[62px] w-full max-w-[420px] -translate-x-1/2 grid-cols-3 gap-1 border-t border-border bg-surface/95 px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = active === item.key;
        const showBadge = item.key === "orders" && activeOrderCount > 0;

        return (
          <button
            key={item.key}
            type="button"
            aria-label={item.label}
            title={item.label}
            aria-current={isActive ? "page" : undefined}
            onClick={() => handlePress(item)}
            className={`relative flex min-h-12 items-center justify-center rounded-xl px-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 ${
              isActive
                ? "bg-brand-container text-brand"
                : "text-text-secondary hover:bg-surface-low hover:text-text-primary"
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Icon name={item.icon} size={22} />
              {showBadge ? (
                <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[11px] font-bold text-white">
                  {activeOrderCount > 9 ? "9+" : activeOrderCount}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
