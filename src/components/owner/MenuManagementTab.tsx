import React, { useMemo, useState } from 'react';
import {
  Edit3,
  FolderPlus,
  ImagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { db, saveImageBlob } from '../../db/shahujiDb';
import { broadcastSyncEvent } from '../../services/realtimeSync';
import { pushMenuToBackend } from '../../services/backendSync';
import {
  MenuCategory,
  MenuItem,
  PortionPrice,
  PortionType,
  RestaurantSettings,
} from '../../types/restaurant';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { DietaryBadge } from '../customer/FoodItemCard';

interface MenuManagementTabProps {
  categories: MenuCategory[];
  menuItems: MenuItem[];
  settings: RestaurantSettings;
}

const PORTION_TYPES: PortionType[] = ['Regular', 'Full Plate', 'Half Plate', 'Large'];

const ItemRowThumb: React.FC<{ blobId?: string; name: string }> = ({ blobId, name }) => {
  const url = useBlobUrl(blobId);
  if (!url) {
    return (
      <div className="w-12 h-12 rounded-xl bg-forest-50 border border-forest-100 flex items-center justify-center text-forest-700 font-display font-bold text-sm shrink-0">
        {name.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={name}
      className="w-12 h-12 rounded-xl object-cover border border-forest-100 shrink-0"
    />
  );
};

export const MenuManagementTab: React.FC<MenuManagementTabProps> = ({
  categories,
  menuItems,
  settings,
}) => {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');

  // Item Editor Modal
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isNewItem, setIsNewItem] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCatId, setFormCatId] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formDietary, setFormDietary] = useState<'veg' | 'non-veg'>('veg');
  const [formAvailable, setFormAvailable] = useState(true);
  const [formPrepTime, setFormPrepTime] = useState(12);
  const [formOfferTag, setFormOfferTag] = useState('');
  const [formDiscountPct, setFormDiscountPct] = useState(0);
  const [formPopular, setFormPopular] = useState(false);
  const [formRecommended, setFormRecommended] = useState(false);
  const [formPortions, setFormPortions] = useState<PortionPrice[]>([
    { portion: 'Regular', price: 100 },
  ]);
  const [formImageBlobId, setFormImageBlobId] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Category Modal
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const previewUrl = useBlobUrl(formImageBlobId);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((it) => {
      if (filterCat !== 'all' && it.categoryId !== filterCat) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [menuItems, filterCat, search]);

  const openCreateModal = () => {
    setIsNewItem(true);
    setEditingItem(null);
    setFormName('');
    setFormCatId(categories[0]?.id ?? '');
    setFormDesc('');
    setFormDietary('veg');
    setFormAvailable(true);
    setFormPrepTime(12);
    setFormOfferTag('');
    setFormDiscountPct(0);
    setFormPopular(false);
    setFormRecommended(false);
    setFormPortions([{ portion: 'Regular', price: 100 }]);
    setFormImageBlobId(undefined);
    setFormError(null);
    setShowItemModal(true);
  };

  const [showItemModal, setShowItemModal] = useState(false);

  const openEditModal = (item: MenuItem) => {
    setIsNewItem(false);
    setEditingItem(item);
    setFormName(item.name);
    setFormCatId(item.categoryId);
    setFormDesc(item.description);
    setFormDietary(item.dietary);
    setFormAvailable(item.available);
    setFormPrepTime(item.prepTimeMinutes);
    setFormOfferTag(item.offerTag ?? '');
    setFormDiscountPct(item.discountPercent ?? 0);
    setFormPopular(Boolean(item.popular));
    setFormRecommended(Boolean(item.recommended));
    setFormPortions(item.portions.map((p) => ({ ...p })));
    setFormImageBlobId(item.imageBlobId);
    setFormError(null);
    setShowItemModal(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const blobId = await saveImageBlob(file);
      setFormImageBlobId(blobId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Image upload failed');
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formName.trim()) {
      setFormError('Food item name is required.');
      return;
    }
    if (!formCatId) {
      setFormError('Please choose a category.');
      return;
    }
    const validPortions = formPortions.filter((p) => p.price > 0);
    if (validPortions.length === 0) {
      setFormError('Add at least one portion option with price greater than 0.');
      return;
    }

    // Deduplicate portion types
    const seen = new Set<PortionType>();
    for (const p of validPortions) {
      if (seen.has(p.portion)) {
        setFormError(`Duplicate portion "${p.portion}" is not allowed.`);
        return;
      }
      seen.add(p.portion);
    }

    setSaving(true);
    try {
      const now = Date.now();
      const record: MenuItem = {
        id: isNewItem
          ? `item-${now}-${Math.random().toString(36).slice(2, 6)}`
          : editingItem!.id,
        categoryId: formCatId,
        name: formName.trim(),
        description: formDesc.trim(),
        portions: validPortions,
        dietary: formDietary,
        available: formAvailable,
        prepTimeMinutes: Math.max(1, Number(formPrepTime) || 12),
        offerTag: formOfferTag.trim() || undefined,
        discountPercent: Math.min(90, Math.max(0, Number(formDiscountPct) || 0)),
        popular: formPopular,
        recommended: formRecommended,
        imageBlobId: formImageBlobId,
        needsPriceVerification: false,
        createdAt: isNewItem ? now : editingItem!.createdAt,
        updatedAt: now,
      };
      await db.menuItems.put(record);
      pushMenuToBackend();
      broadcastSyncEvent({ type: 'MENU_UPDATED' });
      setShowItemModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save menu item.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    await db.menuItems.update(item.id, {
      available: !item.available,
      updatedAt: Date.now(),
    });
    pushMenuToBackend();
    broadcastSyncEvent({ type: 'MENU_UPDATED' });
  };

  const handleDeleteItem = async (item: MenuItem) => {
    if (!window.confirm(`Delete "${item.name}" permanently from SHAHUJI FOOD menu?`)) {
      return;
    }
    await db.menuItems.delete(item.id);
    pushMenuToBackend();
    broadcastSyncEvent({ type: 'MENU_UPDATED' });
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const slug = newCatName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const newCat: MenuCategory = {
      id: `cat-${slug}-${Date.now().toString(36)}`,
      name: newCatName.trim(),
      slug,
      description: newCatDesc.trim() || 'Freshly prepared house specials',
      sortOrder: categories.length + 1,
      active: true,
    };
    await db.categories.put(newCat);
    pushMenuToBackend();
    broadcastSyncEvent({ type: 'MENU_UPDATED' });
    setNewCatName('');
    setNewCatDesc('');
    setShowCatModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-forest-100 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search menu items to edit prices or spellings..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-cream-300 bg-cream-50 text-sm focus:border-forest-600 focus:outline-none"
            />
          </div>
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-cream-300 bg-cream-50 text-sm font-semibold focus:border-forest-600 focus:outline-none"
          >
            <option value="all">All Categories ({menuItems.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCatModal(true)}
            className="px-3.5 py-2.5 rounded-xl border border-forest-300 text-forest-800 hover:bg-forest-50 text-xs sm:text-sm font-bold flex items-center gap-1.5"
          >
            <FolderPlus className="w-4 h-4" />
            New Category
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Food Item
          </button>
        </div>
      </div>

      {/* Items List */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {filteredItems.map((item) => {
          const catName =
            categories.find((c) => c.id === item.categoryId)?.name ?? 'Uncategorized';
          return (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 border border-forest-100 shadow-card flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <ItemRowThumb blobId={item.imageBlobId} name={item.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <DietaryBadge dietary={item.dietary} />
                    <span className="text-[11px] font-bold text-forest-700 bg-forest-50 px-2 py-0.5 rounded-full">
                      {catName}
                    </span>
                    {item.discountPercent ? (
                      <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                        {item.discountPercent}% OFF
                      </span>
                    ) : null}
                  </div>
                  <h4 className="font-display font-bold text-base text-charcoal mt-1 truncate">
                    {item.name}
                  </h4>
                  <p className="text-xs text-charcoal-light line-clamp-1">
                    {item.description || 'No description'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-cream-200">
                {item.portions.map((p) => (
                  <span
                    key={p.portion}
                    className="px-2.5 py-1 rounded-lg bg-cream-100 text-xs font-bold text-forest-900 border border-cream-300"
                  >
                    {p.portion.replace(' Plate', '')}: {settings.currencySymbol}
                    {p.price}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleToggleAvailability(item)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    item.available
                      ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                      : 'bg-red-100 text-red-900 hover:bg-red-200'
                  }`}
                >
                  {item.available ? '● Available' : '○ Unavailable'}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="px-3 py-1.5 rounded-xl bg-forest-50 hover:bg-forest-100 text-forest-800 text-xs font-bold flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item)}
                    aria-label={`Delete ${item.name}`}
                    className="p-1.5 rounded-xl text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-3 sm:p-4">
          <div
            className="fixed inset-0"
            onClick={() => setShowItemModal(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveItem}
            className="relative z-10 w-full max-w-2xl bg-cream-100 rounded-3xl shadow-2xl border border-forest-100 max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="bg-forest-800 text-cream-100 px-5 py-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {isNewItem ? 'Add New Food Item' : `Edit · ${editingItem?.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="p-1.5 rounded-xl hover:bg-forest-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Food Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Category *
                  </label>
                  <select
                    value={formCatId}
                    onChange={(e) => setFormCatId(e.target.value)}
                    className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-charcoal mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2 text-sm focus:border-forest-600 focus:outline-none"
                />
              </div>

              {/* Portions & Prices */}
              <div className="bg-white rounded-2xl p-4 border border-forest-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-forest-800">
                    Portions &amp; Prices ({settings.currencySymbol})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextPortion =
                        PORTION_TYPES.find(
                          (pt) => !formPortions.some((fp) => fp.portion === pt)
                        ) ?? 'Half Plate';
                      setFormPortions([...formPortions, { portion: nextPortion, price: 80 }]);
                    }}
                    className="text-xs font-bold text-forest-700 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Portion
                  </button>
                </div>

                {formPortions.map((p, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={p.portion}
                      onChange={(e) => {
                        const updated = [...formPortions];
                        updated[idx].portion = e.target.value as PortionType;
                        setFormPortions(updated);
                      }}
                      className="flex-1 rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm font-semibold"
                    >
                      {PORTION_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={p.price}
                      onChange={(e) => {
                        const updated = [...formPortions];
                        updated[idx].price = Number(e.target.value);
                        setFormPortions(updated);
                      }}
                      className="w-28 rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm font-bold"
                    />
                    {formPortions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormPortions(formPortions.filter((_, i) => i !== idx))
                        }
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Meta & Image */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Dietary Type
                  </label>
                  <select
                    value={formDietary}
                    onChange={(e) => setFormDietary(e.target.value as 'veg' | 'non-veg')}
                    className="w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="veg">Veg</option>
                    <option value="non-veg">Non-Veg</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Prep Time (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={formPrepTime}
                    onChange={(e) => setFormPrepTime(Number(e.target.value))}
                    className="w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={formDiscountPct}
                    onChange={(e) => setFormDiscountPct(Number(e.target.value))}
                    className="w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Offer Badge
                  </label>
                  <input
                    type="text"
                    placeholder="E.g., Chef Special"
                    value={formOfferTag}
                    onChange={(e) => setFormOfferTag(e.target.value)}
                    className="w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAvailable}
                    onChange={(e) => setFormAvailable(e.target.checked)}
                    className="rounded text-forest-700"
                  />
                  Available for Ordering
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPopular}
                    onChange={(e) => setFormPopular(e.target.checked)}
                    className="rounded text-forest-700"
                  />
                  Mark Popular (Bestseller)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRecommended}
                    onChange={(e) => setFormRecommended(e.target.checked)}
                    className="rounded text-forest-700"
                  />
                  Chef&apos;s Recommended
                </label>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-forest-100 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Food preview"
                      className="w-16 h-16 rounded-xl object-cover border border-forest-200"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-cream-100 border border-dashed border-forest-300 flex items-center justify-center text-forest-600">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-charcoal">
                      Food Photograph (Stored in IndexedDB Blob)
                    </div>
                    <div className="text-[11px] text-charcoal-light">
                      JPG, PNG, WebP up to 4 MB
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-forest-50 hover:bg-forest-100 text-forest-800 text-xs font-bold">
                    Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  {formImageBlobId && (
                    <button
                      type="button"
                      onClick={() => setFormImageBlobId(undefined)}
                      className="text-xs text-red-600 font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-forest-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="px-4 py-2.5 rounded-xl border border-forest-200 text-sm font-bold text-charcoal"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 text-sm font-bold disabled:opacity-60"
              >
                {saving ? 'Saving...' : isNewItem ? 'Create Food Item' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4">
          <div
            className="fixed inset-0"
            onClick={() => setShowCatModal(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleAddCategory}
            className="relative z-10 w-full max-w-md bg-cream-100 rounded-3xl shadow-2xl border border-forest-100 overflow-hidden"
          >
            <div className="bg-forest-800 text-cream-100 px-5 py-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Create Menu Category</h3>
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="p-1.5 rounded-xl hover:bg-forest-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-bold text-charcoal mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="E.g., Beverages & Lassi"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-charcoal mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  placeholder="Chilled drinks & fresh juices"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="p-4 bg-white border-t border-forest-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="px-4 py-2 rounded-xl border border-forest-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-forest-800 text-cream-100 text-xs font-bold"
              >
                Create Category
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
