import { Link, useNavigate } from 'react-router-dom';
import { Heart, Send, Store, Trash2 } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { CATEGORY_IMAGES } from '../data/seedData';
import { formatInr } from '../lib/format';
import { ConditionBadge, FreshnessBadge } from '../components/ui/Badges';

export function WishlistPage() {
  const { wishlists, inventory, toggleWishlist } = useSparePulse();
  const navigate = useNavigate();

  const savedItems = wishlists
    .map((w) => inventory.find((i) => i.id === w.inventoryItemId))
    .filter(Boolean);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
          <Heart className="w-5 h-5 text-red-500" />
          Saved Parts Wishlist
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
          Quickly re-order or verify stock freshness for critical spares you monitor.
        </p>
      </div>

      {savedItems.length === 0 ? (
        <div className="sp-card rounded-2xl p-10 text-center space-y-3">
          <Heart className="w-8 h-8 mx-auto opacity-40" />
          <h2 className="text-sm font-bold">Your wishlist is empty</h2>
          <p className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>
            Save parts from the Smart Parts Catalog for instant emergency sourcing later.
          </p>
          <Link to="/request/find" className="inline-flex rounded-lg px-4 py-2 text-xs font-bold text-white" style={{ backgroundColor: 'var(--sp-blue)' }}>
            Browse Smart Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedItems.map((item) => {
            if (!item) return null;
            return (
              <article key={item.id} className="sp-card rounded-2xl overflow-hidden flex flex-col justify-between">
                <div>
                  <img src={CATEGORY_IMAGES[item.category]} alt={item.partName} className="w-full h-32 object-cover" />
                  <div className="p-4 space-y-2">
                    <h3 className="text-sm font-bold">{item.partName}</h3>
                    <div className="font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                      {item.partNumber} · {formatInr(item.unitPrice)}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <ConditionBadge condition={item.condition} />
                      <FreshnessBadge state={item.freshness} />
                    </div>
                    <Link to={`/store/${item.orgId}`} className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline" style={{ color: 'var(--sp-blue-text)' }}>
                      <Store className="w-3 h-3" /> {item.supplierName}
                    </Link>
                  </div>
                </div>
                <div className="px-4 py-2.5 border-t flex items-center justify-between" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => void toggleWishlist(item.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                    style={{ color: 'var(--sp-urgent-text)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/request/urgent', { state: { partName: item.partName, partNumber: item.partNumber, category: item.category } })}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--sp-blue)' }}
                  >
                    <Send className="w-3 h-3" /> Request
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
