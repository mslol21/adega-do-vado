import React, { useState, useEffect, useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useData } from '../context/useData';
import { useAuth } from '../context/useAuth';
import { supabase, isOfflineMode } from '../lib/supabase';
import { useStore } from '../context/useStore';
import type { Product, Category } from '../types';
import { handleImageError, sanitizeImageUrl } from '../utils/imageFallback';
import {
  ShoppingBag, Grid, Settings, ArrowLeft, Plus,
  Edit2, Trash2, Save, X, Image as ImageIcon, CheckCircle, Search, QrCode, ClipboardList, KeyRound, ShieldCheck
} from 'lucide-react';

type Tab = 'products' | 'categories' | 'settings' | 'qrcode' | 'passwords';
type ProductForm = Omit<Partial<Product>, 'price' | 'promotionalPrice' | 'wholesalePrice'> & {
  price?: number | string;
  promotionalPrice?: number | string;
  wholesalePrice?: number | string;
};

const emptyProduct = (): Partial<Product> => ({
  name: '', description: '', price: 0, image: '', images: [],
  category: '', subcategory: 'Todos', isCustomizable: false, isActive: true, barcode: '',
});

export const AdminPanel: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const { products, categories, settings, loading,
    addProduct, updateProduct, deleteProduct,
    addCategory, updateCategory, deleteCategory, updateSettings, uploadFile } = useData();
  const { theme, id: storeId } = useStore();

  const [tab, setTab] = useState<Tab>('products');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyProduct());
  const [formSettings, setFormSettings] = useState(settings);
  const [newCatName, setNewCatName] = useState('');
  const [newCatImage, setNewCatImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  // New state for editing categories
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showCatForm, setShowCatForm] = useState(false);
  const [catForm, setCatForm] = useState<Partial<Category>>({ name: '', image: '', subcategories: ['Todos'] });
  const [adminSearch, setAdminSearch] = useState('');
  const [filterOutOfStock, setFilterOutOfStock] = useState(false);

  const [pins, setPins] = useState({
    ADMIN: localStorage.getItem(`op_pin_ADMIN_${storeId}`) || localStorage.getItem('op_pin_ADMIN') || '',
    ATENDENTE: localStorage.getItem(`op_pin_ATENDENTE_${storeId}`) || localStorage.getItem('op_pin_ATENDENTE') || '',
    RECEBIMENTO: localStorage.getItem(`op_pin_RECEBIMENTO_${storeId}`) || localStorage.getItem('op_pin_RECEBIMENTO') || '',
    PREPARACAO: localStorage.getItem(`op_pin_PREPARACAO_${storeId}`) || localStorage.getItem('op_pin_PREPARACAO') || '',
    SEPARACAO: localStorage.getItem(`op_pin_SEPARACAO_${storeId}`) || localStorage.getItem('op_pin_SEPARACAO') || '',
    ENTREGA: localStorage.getItem(`op_pin_ENTREGA_${storeId}`) || localStorage.getItem('op_pin_ENTREGA') || '',
  });
  const [pinsSaved, setPinsSaved] = useState(false);
  const pinsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pinsTimerRef.current) clearTimeout(pinsTimerRef.current);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const savePins = (e: React.FormEvent) => {
    if (!isOfflineMode) { e.preventDefault(); return; }
    e.preventDefault();
    Object.entries(pins).forEach(([role, pin]) => {
      localStorage.setItem(`op_pin_${role}_${storeId}`, pin.trim());
      localStorage.setItem(`op_pin_${role}`, pin.trim());
    });
    setPinsSaved(true);
    if (pinsTimerRef.current) clearTimeout(pinsTimerRef.current);
    pinsTimerRef.current = setTimeout(() => setPinsSaved(false), 2500);
  };

  useEffect(() => { setFormSettings(settings); }, [settings]);
  useEffect(() => {
    if (categories.length && !form.category) setForm(f => ({ ...f, category: categories[0].id }));
  }, [categories, form.category]);

  const accent = theme.accent;
  const bg = theme.bgSecondary;
  const bgCard = theme.bgMid;

  /* ── helpers ─── */
  const field = (label: string, node: React.ReactNode) => (
    <div className="space-y-1">
      <label className="text-[10px] uppercase font-bold tracking-widest block" style={{ color: `${accent}70` }}>{label}</label>
      {node}
    </div>
  );
  const input = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input {...props} className="w-full rounded-xl p-3 text-sm outline-none border transition-all"
      style={{ background: theme.bgPrimary, borderColor: `${accent}25`, color: '#fff' }} />
  );
  const textarea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
    <textarea {...props} rows={3} className="w-full rounded-xl p-3 text-sm outline-none border resize-none"
      style={{ background: theme.bgPrimary, borderColor: `${accent}25`, color: '#fff' }} />
  );
  const select = (props: React.SelectHTMLAttributes<HTMLSelectElement>, children: React.ReactNode) => (
    <select {...props} className="w-full rounded-xl p-3 text-sm outline-none border"
      style={{ background: theme.bgPrimary, borderColor: `${accent}25`, color: '#fff' }}>
      {children}
    </select>
  );

  const handleUpload = async (file: File, onDone: (url: string) => void) => {
    setUploading(true);
    try { 
      const url = await uploadFile(file); 
      onDone(url); 
    } catch (err) {
      console.error('Erro no upload de foto:', err);
      alert('Não foi possível processar a imagem. Tente uma imagem menor ou em formato JPG/PNG.');
    } finally { 
      setUploading(false); 
    }
  };

  const openAdd = () => { setEditing(null); setForm({ ...emptyProduct(), category: categories[0]?.id }); setShowForm(true); };
  const openEditCategory = (c: Category) => { setEditingCategory(c); setCatForm({ name: c.name, image: c.image, subcategories: c.subcategories }); setShowCatForm(true); };
  const closeCatForm = () => { setShowCatForm(false); setEditingCategory(null); setCatForm({ name: '', image: '', subcategories: ['Todos'] }); };
  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        await updateCategory({ ...editingCategory, ...catForm } as Category);
      } else {
        await addCategory(catForm as Category);
      }
      closeCatForm();
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      console.error('Erro ao salvar categoria:', err);
      alert(`Erro ao salvar categoria.\n\n${detail}\n\nVerifique o Console (F12) para mais detalhes.`);
    }
  };
  const openEdit = (p: Product) => { setEditing(p); setForm(p); setShowForm(true); };
  const closeForm = () => { setShowForm(false); setEditing(null); setForm(emptyProduct()); };

  const submitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parseVal = (val: string | number | undefined | null) => {
        if (val === undefined || val === null || val === '') return undefined;
        const parsed = parseFloat(val.toString().replace(',', '.'));
        return isNaN(parsed) ? undefined : parsed;
      };

      const parsedPrice = parseVal(form.price) || 0;
      const parsedPromo = parseVal(form.promotionalPrice);
      const parsedWholesale = parseVal(form.wholesalePrice);
      const parsedWholesaleMin = form.wholesaleMinQuantity !== undefined && String(form.wholesaleMinQuantity) !== '' ? parseInt(String(form.wholesaleMinQuantity), 10) : undefined;
      const parsedStock = form.stockQuantity !== undefined && String(form.stockQuantity) !== '' ? parseInt(String(form.stockQuantity), 10) : 0;

      let parsedFlavors: string[] | undefined = undefined;
      if (form.flavors) {
        if (Array.isArray(form.flavors)) {
          parsedFlavors = form.flavors;
        } else if (typeof form.flavors === 'string') {
          parsedFlavors = form.flavors.split(',').map(f => f.trim()).filter(Boolean);
        }
      }

      const cleanedForm = {
        ...form,
        price: parsedPrice,
        promotionalPrice: parsedPromo,
        wholesalePrice: parsedWholesale,
        wholesaleMinQuantity: parsedWholesaleMin,
        stockQuantity: parsedStock,
        flavors: parsedFlavors
      };

      if (editing) await updateProduct({ ...editing, ...cleanedForm } as Product);
      else await addProduct(cleanedForm as Product);
      closeForm();
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      console.error('Erro ao salvar produto:', err);
      alert(`Erro ao salvar produto.\n\n${detail}\n\nVerifique o Console (F12) para mais detalhes.`);
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings(formSettings);
    setSaved(true);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSaved(false), 2500);
  };

  /* ── sidebar items ── */
  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'products', label: 'Produtos', icon: <ShoppingBag size={18} /> },
    { id: 'categories', label: 'Categorias', icon: <Grid size={18} /> },
    { id: 'settings', label: 'Configurações', icon: <Settings size={18} /> },
    ...(isOfflineMode ? [{ id: 'passwords' as Tab, label: 'Senhas de Acesso', icon: <KeyRound size={18} /> }] : []),
    { id: 'qrcode', label: 'QR Code Balcão', icon: <QrCode size={18} /> },
  ];

  if (!isOfflineMode && authLoading) return <div className="min-h-screen grid place-items-center bg-[#080508] text-white">Verificando credenciais...</div>;
  if (!isOfflineMode && (!user || profile?.role !== 'ADMIN' || profile.store_id !== storeId)) return <Navigate to="/admin" replace />;
  if (isOfflineMode && sessionStorage.getItem('admin_auth') !== 'true') return <Navigate to="/admin" replace />;

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: theme.bgPrimary }}>
      <div className="w-10 h-10 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: accent, borderTopColor: 'transparent' }} />
    </div>
  );


  const filteredAdminProducts = products.filter(p => {
    if (filterOutOfStock) {
      if (p.stockQuantity && p.stockQuantity > 0) return false;
    }
    const search = adminSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(search) ||
      p.category?.toLowerCase().includes(search) ||
      p.subcategory?.toLowerCase().includes(search) ||
      p.barcode?.toLowerCase().includes(search)
    );
  });

  return (
    <div className="min-h-screen flex" style={{ background: theme.bgPrimary, color: '#fff' }}>

      {/* ── Sidebar ── */}
      <aside className="w-60 flex-shrink-0 flex flex-col p-5 border-r hidden md:flex" style={{ background: bg, borderColor: `${accent}15` }}>
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-serif font-bold"
            style={{ borderColor: accent, color: accent }}>
            {storeId === 'tabacaria' ? 'TB' : 'AD'}
          </div>
          <span className="font-serif font-bold text-sm uppercase tracking-wider" style={{ color: accent }}>Admin</span>
        </div>

        <nav className="flex-grow space-y-1">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-bold transition-all"
              style={tab === t.id
                ? { background: theme.gradientAccent, color: theme.bgPrimary }
                : { color: `${accent}80` }}>
              {t.icon}{t.label}
            </button>
          ))}
        </nav>

        <div className="space-y-2 mt-4">
          <Link to={`/operacao/${storeId}`}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all bg-[#C9963C]/15 border border-[#C9963C]/30 text-[#C9963C] hover:bg-[#C9963C]/25"
          >
            <ClipboardList size={16} /> Painel de Operação
          </Link>
          <Link to={`/${storeId}`}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all"
            style={{ color: `${accent}60` }}>
            <ArrowLeft size={14} /> Ver catálogo da loja
          </Link>
          <button onClick={async () => { sessionStorage.removeItem('admin_auth'); if (!isOfflineMode) await supabase.auth.signOut(); navigate('/admin'); }}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold w-full text-red-400 hover:text-red-300 transition-all">
            <ArrowLeft size={14} /> Trocar loja / Sair
          </button>
        </div>
      </aside>

      {/* ── Mobile tab bar ── */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex border-t" style={{ background: bg, borderColor: `${accent}15` }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className="flex-1 flex flex-col items-center py-3 gap-1 text-[10px] font-bold transition-all"
            style={{ color: tab === t.id ? accent : `${accent}50` }}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* ── Main ── */}
      <main className="flex-grow overflow-y-auto p-6 md:p-10 pb-24 md:pb-10">
        <div className="max-w-5xl mx-auto">

          {/* ════ PRODUCTS TAB ════ */}
          {tab === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-serif font-bold" style={{ color: accent }}>Produtos</h1>
                    <Link 
                      to={`/operacao/${storeId}`}
                      className="flex items-center gap-2 px-3 py-1 rounded-xl text-xs font-bold bg-[#C9963C]/15 border border-[#C9963C]/30 text-[#C9963C] hover:bg-[#C9963C]/25 transition-all"
                    >
                      <ClipboardList size={14} /> Ver Fluxo de Operação
                    </Link>
                  </div>
                  <p className="text-xs mt-1" style={{ color: `${accent}60` }}>{products.length} cadastrados</p>
                </div>
                <div className="flex w-full md:w-auto gap-3">
                  <div className="relative flex-grow md:w-64">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" />
                    <input 
                      type="text" 
                      placeholder="Buscar na tabela..." 
                      value={adminSearch}
                      onChange={e => setAdminSearch(e.target.value)}
                      className="w-full bg-black/20 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm outline-none focus:border-accent/40 transition-all"
                    />
                  </div>
                  <button 
                    onClick={() => setFilterOutOfStock(!filterOutOfStock)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all hover:scale-105 flex-shrink-0 border ${filterOutOfStock ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-black/20 text-white/50 border-white/10 hover:text-white/80'}`}
                  >
                    Sem Estoque
                  </button>
                  <button onClick={openAdd}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all hover:scale-105 flex-shrink-0"
                    style={{ background: theme.gradientCta, color: '#fff', boxShadow: theme.shadowCta }}>
                    <Plus size={16} /> Novo
                  </button>
                </div>
              </div>

              {/* Product table */}
              <div className="rounded-2xl overflow-hidden border" style={{ background: bg, borderColor: `${accent}15` }}>
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-widest border-b" style={{ color: `${accent}50`, borderColor: `${accent}10` }}>
                      <th className="p-4">Produto</th>
                      <th className="p-4 hidden md:table-cell">Categoria</th>
                      <th className="p-4">Preço</th>
                      <th className="p-4 hidden sm:table-cell">Promoção</th>
                      <th className="p-4 hidden sm:table-cell">Estoque</th>
                      <th className="p-4 hidden sm:table-cell">Status</th>
                      <th className="p-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAdminProducts.map(p => (
                      <tr key={p.id} className="border-b transition-colors hover:bg-white/[0.02]" style={{ borderColor: `${accent}08` }}>
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 border" style={{ borderColor: `${accent}20` }}>
                              {sanitizeImageUrl(p.image)
                                ? <img src={sanitizeImageUrl(p.image)} alt={p.name} onError={handleImageError} className="w-full h-full object-cover" />
                                : <div className="w-full h-full flex items-center justify-center" style={{ background: bgCard }}><ImageIcon size={14} style={{ color: `${accent}40` }} /></div>}
                            </div>
                            <div>
                              <div className="text-sm font-bold">{p.name}</div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px]" style={{ color: `${accent}50` }}>{p.subcategory}</span>
                                {p.barcode && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-black/40 border border-white/10 font-mono text-[#C9963C]">
                                    📊 {p.barcode}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 hidden md:table-cell text-sm" style={{ color: `${accent}70` }}>{p.category}</td>
                        <td className="p-4 text-sm font-bold" style={{ color: accent }}>R$ {p.price.toFixed(2)}</td>
                        <td className="p-4 hidden sm:table-cell text-sm font-bold" style={{ color: '#10B981' }}>
                          {p.promotionalPrice ? `R$ ${p.promotionalPrice.toFixed(2)}` : '-'}
                        </td>
                        <td className="p-4 hidden sm:table-cell">
                          <span className={`text-xs font-bold ${(!p.stockQuantity || p.stockQuantity <= 0) ? 'text-red-400' : 'text-white/60'}`}>
                            {p.stockQuantity || 0} un
                          </span>
                        </td>
                        <td className="p-4 hidden sm:table-cell">
                          <button 
                            onClick={() => updateProduct({ ...p, isActive: p.isActive === false ? true : false })}
                            title={p.isActive !== false ? 'Clique para desativar' : 'Clique para ativar'}
                            className={`px-2 py-1 rounded-full text-[10px] font-bold transition-all hover:scale-105 active:scale-95 cursor-pointer ${p.isActive !== false ? 'bg-green-500/15 text-green-400 hover:bg-green-500/25' : 'bg-red-500/15 text-red-400 hover:bg-red-500/25'}`}>
                            {p.isActive !== false ? 'Ativo' : 'Inativo'}
                          </button>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => openEdit(p)} className="p-2 rounded-lg transition-all hover:bg-white/10" style={{ color: `${accent}80` }}><Edit2 size={14} /></button>
                            <button onClick={() => deleteProduct(p.id)} className="p-2 rounded-lg text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-all"><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {products.length === 0 && (
                  <div className="py-16 text-center text-sm" style={{ color: `${accent}40` }}>Nenhum produto cadastrado.</div>
                )}
              </div>
            </div>
          )}

          {/* ════ CATEGORIES TAB ════ */}
          {tab === 'categories' && (
            <div className="space-y-6">
              <h1 className="text-2xl font-serif font-bold" style={{ color: accent }}>Categorias</h1>

              {/* Add category */}
              <div className="rounded-2xl p-6 border space-y-4" style={{ background: bg, borderColor: `${accent}15` }}>
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: `${accent}60` }}>Nova categoria</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {field('Nome', input({ placeholder: 'Ex: Charutos', value: newCatName, onChange: e => setNewCatName(e.target.value) }))}
                  {field('Subcategorias (separadas por vírgula)', input({ placeholder: 'Nacionais, Importados, Premium', value: form.subcategory, onChange: e => setForm({ ...form, subcategory: e.target.value }) }))}
                  <div className="md:col-span-2">
                    {field('Foto da categoria (URL ou upload)',
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <div className="flex-grow">
                            {input({ placeholder: 'https://...', value: newCatImage, onChange: e => setNewCatImage(e.target.value) })}
                          </div>
                          <label className="flex items-center gap-2 cursor-pointer text-xs px-4 py-2 rounded-xl font-bold transition-all flex-shrink-0"
                            style={{ background: `${accent}20`, color: accent }}>
                            <ImageIcon size={14} />
                            {uploading ? '...' : 'Upload'}
                            <input type="file" accept="image/*" className="hidden"
                              onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f, url => setNewCatImage(url)); }} />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                {sanitizeImageUrl(newCatImage) && <img src={sanitizeImageUrl(newCatImage)} alt="Preview categoria" onError={handleImageError} className="h-24 rounded-xl object-cover border" style={{ borderColor: `${accent}20` }} />}
                <button
                  onClick={async () => { 
                    if (newCatName) { 
                      const subcats = form.subcategory ? ['Todos', ...form.subcategory.split(',').map(s => s.trim())] : ['Todos'];
                      await addCategory({
                        name: newCatName,
                        image: newCatImage,
                        subcategories: subcats
                      });
                      setNewCatName(''); 
                      setNewCatImage(''); 
                      setForm(f => ({ ...f, subcategory: 'Todos' }));
                    } 
                  }}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all hover:scale-105"
                  style={{ background: theme.gradientAccent, color: theme.bgPrimary }}>
                  <Plus size={16} /> Adicionar categoria
                </button>
              </div>

              {/* Category list with visual cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {categories.map(c => (
                  <div key={c.id} className="relative rounded-2xl overflow-hidden border group" style={{ borderColor: `${accent}20` }}>
                    {sanitizeImageUrl(c.image)
                      ? <img src={sanitizeImageUrl(c.image)} alt={c.name} onError={handleImageError} className="w-full aspect-[4/3] object-cover" />
                      : <div className="w-full aspect-[4/3]" style={{ background: bgCard }} />}
                    <div className="absolute inset-0" style={{ background: `linear-gradient(to top, ${theme.bgPrimary}EE, transparent 60%)` }} />
                    <div className="absolute bottom-0 left-0 right-0 p-3 flex justify-between items-end gap-1">
                      <span className="font-serif font-bold text-sm text-white flex-grow drop-shadow-md">{c.name}</span>
                      <button onClick={() => openEditCategory(c)}
                        className="p-1.5 rounded-lg bg-blue-500 text-white shadow-lg transition-all"
                        >
                        <Edit2 size={14} />
                      </button>
                      <button onClick={() => deleteCategory(c.id)}
                        className="p-1.5 rounded-lg bg-red-500 text-white shadow-lg transition-all"
                        >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ════ PASSWORDS TAB ════ */}
          {tab === 'passwords' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <ShieldCheck size={28} className="text-[#C9963C]" />
                <div>
                  <h1 className="text-2xl font-serif font-bold" style={{ color: accent }}>Senhas & Segurança dos Setores</h1>
                  <p className="text-xs text-[#9B8E7D]">Defina as senhas e PINs de acesso para cada setor/funcionário do painel de operação.</p>
                </div>
              </div>

              <div className="rounded-2xl p-8 border max-w-2xl" style={{ background: bg, borderColor: `${accent}15` }}>
                <form onSubmit={savePins} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {field('👑 Admin / Gerência (Senha)', input({
                      type: 'password',
                      placeholder: 'Senha de Admin',
                      value: pins.ADMIN,
                      onChange: e => setPins({ ...pins, ADMIN: e.target.value })
                    }))}
                    {field('🛒 Atendente / PDV (PIN)', input({
                      type: 'text',
                      placeholder: 'Ex: 1234',
                      value: pins.ATENDENTE,
                      onChange: e => setPins({ ...pins, ATENDENTE: e.target.value })
                    }))}
                    {field('📥 Recebimento de Pedidos (PIN)', input({
                      type: 'text',
                      placeholder: 'Ex: 1234',
                      value: pins.RECEBIMENTO,
                      onChange: e => setPins({ ...pins, RECEBIMENTO: e.target.value })
                    }))}
                    {field('👨‍🍳 Cozinha & Preparação (PIN)', input({
                      type: 'text',
                      placeholder: 'Ex: 1234',
                      value: pins.PREPARACAO,
                      onChange: e => setPins({ ...pins, PREPARACAO: e.target.value })
                    }))}
                    {field('📦 Separação de Estoque (PIN)', input({
                      type: 'text',
                      placeholder: 'Ex: 1234',
                      value: pins.SEPARACAO,
                      onChange: e => setPins({ ...pins, SEPARACAO: e.target.value })
                    }))}
                    {field('🛵 Motoboy & Entregas (PIN)', input({
                      type: 'text',
                      placeholder: 'Ex: 1234',
                      value: pins.ENTREGA,
                      onChange: e => setPins({ ...pins, ENTREGA: e.target.value })
                    }))}
                  </div>

                  <div className="p-4 rounded-xl bg-[#C9963C]/10 border border-[#C9963C]/20 text-xs text-[#E6C687] space-y-1">
                    <p className="font-bold flex items-center gap-1.5">💡 Dica de Segurança:</p>
                    <p>Cada funcionário só conseguirá entrar no seu setor digitando o PIN configurado acima. Caso queira redefinir a senha de um setor, basta alterar o valor nesta tela e salvar.</p>
                  </div>

                  <button type="submit"
                    className="flex items-center gap-2 px-7 py-3 rounded-xl font-bold text-sm transition-all hover:scale-105"
                    style={{ background: theme.gradientAccent, color: theme.bgPrimary }}>
                    {pinsSaved ? <><CheckCircle size={18} /> Senhas Salvas com Sucesso!</> : <><Save size={18} /> Salvar Senhas dos Setores</>}
                  </button>
                </form>
              </div>
            </div>
          )}
          {tab === 'settings' && (
            <div className="space-y-6">
              <h1 className="text-2xl font-serif font-bold" style={{ color: accent }}>Configurações da Loja</h1>
              <div className="rounded-2xl p-8 border max-w-2xl" style={{ background: bg, borderColor: `${accent}15` }}>
                <form onSubmit={saveSettings} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {field('Nome da loja', input({ value: formSettings.name, onChange: e => setFormSettings({ ...formSettings, name: e.target.value }) }))}
                    {field('WhatsApp (55 + DDD + número)', input({ value: formSettings.whatsapp, onChange: e => setFormSettings({ ...formSettings, whatsapp: e.target.value }) }))}
                    {field('Slogan', input({ value: formSettings.slogan, onChange: e => setFormSettings({ ...formSettings, slogan: e.target.value }) }))}
                    {field('Instagram', input({ value: formSettings.instagram, placeholder: '@handle', onChange: e => setFormSettings({ ...formSettings, instagram: e.target.value }) }))}
                    <div className="md:col-span-2">
                      {field('Nicho / Descrição', input({ value: formSettings.niche, onChange: e => setFormSettings({ ...formSettings, niche: e.target.value }) }))}
                    </div>
                    {field('CEP de Origem (CEP da Loja)', input({ placeholder: '18080-000', value: formSettings.storeCep || '', onChange: e => setFormSettings({ ...formSettings, storeCep: e.target.value }) }))}
                    <div className="grid grid-cols-2 gap-4">
                      {field('Taxa Base (R$)', input({ type: 'number', step: '0.01', value: formSettings.deliveryBaseFee ?? '', onChange: e => setFormSettings({ ...formSettings, deliveryBaseFee: parseFloat(e.target.value) || 0 }) }))}
                      {field('Valor por KM (R$)', input({ type: 'number', step: '0.01', value: formSettings.deliveryFeePerKm ?? '', onChange: e => setFormSettings({ ...formSettings, deliveryFeePerKm: parseFloat(e.target.value) || 0 }) }))}
                    </div>
                    {field('Informações de Entrega (Aviso)', input({ placeholder: 'Ex: Entregamos apenas na região', value: formSettings.deliveryInfo || '', onChange: e => setFormSettings({ ...formSettings, deliveryInfo: e.target.value }) }))}
                  </div>
                  <button type="submit"
                    className="flex items-center gap-2 px-7 py-3 rounded-xl font-bold text-sm transition-all hover:scale-105"
                    style={{ background: theme.gradientAccent, color: theme.bgPrimary }}>
                    {saved ? <><CheckCircle size={18} /> Salvo!</> : <><Save size={18} /> Salvar alterações</>}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ════ QR CODE TAB ════ */}
          {tab === 'qrcode' && (
            <div className="space-y-6">
              <h1 className="text-2xl font-serif font-bold" style={{ color: accent }}>QR Code do Balcão</h1>
              <div className="rounded-3xl p-8 border flex flex-col items-center text-center max-w-xl mx-auto" 
                style={{ background: bg, borderColor: `${accent}15` }}>
                
                <div className="mb-6 p-4 bg-white rounded-2xl shadow-xl">
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(window.location.origin + '/' + storeId)}`} 
                    alt="QR Code" 
                    className="w-48 h-48 md:w-64 md:h-64"
                  />
                </div>

                <h3 className="text-xl font-bold mb-2">Acesso Rápido ao Catálogo</h3>
                <p className="text-sm mb-8" style={{ color: `${accent}70` }}>
                  Imprima este código e coloque no seu balcão. <br/>
                  O cliente escaneia e abre seu catálogo na hora!
                </p>

                <div className="flex flex-col w-full gap-3">
                  <div className="p-3 rounded-xl bg-black/20 border border-white/5 text-[10px] font-mono break-all" style={{ color: accent }}>
                    {window.location.origin + '/' + storeId}
                  </div>
                  <button 
                    onClick={() => window.print()}
                    className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-all hover:scale-105"
                    style={{ background: theme.gradientAccent, color: theme.bgPrimary }}
                  >
                    <QrCode size={18} /> Imprimir QR Code
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* ── Product Form Modal ── */}
      <>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}>
            <div
              className="w-full max-w-2xl rounded-3xl p-8 overflow-y-auto max-h-[92vh] border animate-slide-up"
              style={{ background: bg, borderColor: `${accent}25` }}>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-serif font-bold" style={{ color: accent }}>{editing ? 'Editar Produto' : 'Novo Produto'}</h2>
                <button onClick={closeForm} style={{ color: `${accent}60` }} className="hover:text-white"><X size={22} /></button>
              </div>

              <form onSubmit={submitProduct} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {field('Nome *', input({ required: true, value: form.name, onChange: e => setForm({ ...form, name: e.target.value }) }))}
                  {field('Preço (R$) *', input({ type: 'text', inputMode: 'decimal', required: true, value: form.price ?? '', onChange: e => setForm({ ...form, price: e.target.value }) }))}
                  {field('Preço Promocional (R$)', input({ type: 'text', inputMode: 'decimal', value: form.promotionalPrice ?? '', onChange: e => setForm({ ...form, promotionalPrice: e.target.value }) }))}
                  <div className="md:col-span-1">
                    {field('Descrição', textarea({ value: form.description, onChange: e => setForm({ ...form, description: e.target.value }) }))}
                  </div>
                  {field('Categoria', select({ value: form.category, onChange: e => setForm({ ...form, category: e.target.value }) },
                    categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)
                  ))}
                  {field('Subcategoria',
                    input({ placeholder: 'Ex: Importados', value: form.subcategory, onChange: e => setForm({ ...form, subcategory: e.target.value }) })
                  )}
                  {field('Preço de Atacado (R$)', 
                    input({ type: 'text', inputMode: 'decimal', value: form.wholesalePrice ?? '', onChange: e => setForm({ ...form, wholesalePrice: e.target.value }) })
                  )}
                  {field('Qtd Mínima Atacado', 
                    input({ type: 'number', value: form.wholesaleMinQuantity || '', onChange: e => setForm({ ...form, wholesaleMinQuantity: parseInt(e.target.value) }) })
                  )}
                  {field('Quantidade em Estoque', 
                    input({ type: 'number', value: form.stockQuantity || 0, onChange: e => setForm({ ...form, stockQuantity: parseInt(e.target.value) }) })
                  )}
                   {field('Sabores / Opções (separados por vírgula)', 
                     input({ 
                       placeholder: 'Ex: Menta, Morango, Uva', 
                       value: Array.isArray(form.flavors) ? form.flavors.join(', ') : (form.flavors || ''), 
                       onChange: e => setForm({ ...form, flavors: e.target.value }) 
                     })
                   )}
                   {field('Código de Barras (EAN / Barcode)', 
                     input({ 
                       placeholder: 'Ex: 7891234567890 (Leitor bipador)', 
                       value: form.barcode || '', 
                       onChange: e => setForm({ ...form, barcode: e.target.value }) 
                     })
                   )}
                </div>

                {/* Photo upload */}
                {field('Foto do Produto (Principal)',
                  <div className="space-y-3">
                    <div className="flex gap-3 items-start">
                      <div className="w-24 h-24 rounded-xl overflow-hidden border flex-shrink-0 flex items-center justify-center"
                        style={{ borderColor: `${accent}25`, background: theme.bgPrimary }}>
                        {sanitizeImageUrl(form.image)
                          ? <img src={sanitizeImageUrl(form.image)} alt="Preview produto" onError={handleImageError} className="w-full h-full object-cover" />
                          : <ImageIcon size={28} style={{ color: `${accent}30` }} />}
                      </div>
                      <div className="flex-grow space-y-2">
                        <label className="flex items-center gap-2 cursor-pointer px-4 py-3 rounded-xl text-xs font-bold w-full justify-center transition-all hover:scale-105"
                          style={{ background: theme.gradientAccent, color: theme.bgPrimary }}>
                          <Plus size={14} /> {uploading ? 'Enviando...' : 'Carregar foto principal'}
                          <input type="file" accept="image/*,video/*" className="hidden"
                            onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f, url => setForm(prev => ({ ...prev, image: url }))); }} />
                        </label>
                        {input({ placeholder: 'Ou cole um link de imagem…', value: form.image, onChange: e => setForm({ ...form, image: e.target.value }) })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Additional Images */}
                {field('Fotos Adicionais (Galeria)',
                  <div className="space-y-3">
                    {form.images && form.images.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {form.images.map((imgUrl, idx) => (
                          <div key={idx} className="w-16 h-16 rounded-lg overflow-hidden border flex-shrink-0 relative group"
                            style={{ borderColor: `${accent}25` }}>
                            <img src={sanitizeImageUrl(imgUrl)} alt={`Galeria ${idx + 1}`} onError={handleImageError} className="w-full h-full object-cover" />
                            <button type="button" onClick={() => setForm({ ...form, images: form.images?.filter((_, i) => i !== idx) })} 
                              className="absolute top-1 right-1 p-1 bg-black/70 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity">
                              <X size={10}/>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    <div className="flex flex-wrap gap-2">
                      <label className="flex items-center gap-2 cursor-pointer px-4 py-2 rounded-xl text-xs font-bold transition-all hover:scale-105"
                        style={{ border: `1px solid ${accent}40`, color: accent }}>
                        <Plus size={14} /> Upload Múltiplo
                        <input type="file" accept="image/*" multiple className="hidden"
                          onChange={async e => { 
                            const files = e.target.files; 
                            if (!files) return;
                            for (let i = 0; i < files.length; i++) {
                               await handleUpload(files[i], url => {
                                 setForm(prev => ({ ...prev, images: [...(prev.images || []), url] }));
                               });
                            }
                          }} />
                      </label>
                      <button type="button" onClick={() => {
                        const url = prompt('Cole a URL da imagem extra:');
                        if (url) setForm(prev => ({ ...prev, images: [...(prev.images || []), url] }));
                      }} className="px-4 py-2 rounded-xl text-xs font-bold transition-all hover:bg-white/5" style={{ color: `${accent}80` }}>
                        + Adicionar por Link
                      </button>
                    </div>
                  </div>
                )}

                {/* Toggles */}
                <div className="flex flex-wrap gap-5 pt-2 border-t" style={{ borderColor: `${accent}15` }}>
                  {[
                    { key: 'isActive' as keyof Product, label: 'Ativo na loja' },
                    { key: 'isCustomizable' as keyof Product, label: 'Produto especial / Kit' },
                  ].map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer text-sm">
                      <input type="checkbox" checked={!!form[key]}
                        onChange={e => setForm({ ...form, [key]: e.target.checked })}
                        className="w-4 h-4 rounded" />
                      <span style={{ color: `${accent}90` }}>{label}</span>
                    </label>
                  ))}
                </div>

                <button type="submit"
                  className="w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 text-sm transition-all hover:scale-[1.02]"
                  style={{ background: theme.gradientAccent, color: theme.bgPrimary, boxShadow: theme.shadowAccent }}>
                  <Save size={18} /> {editing ? 'Salvar alterações' : 'Cadastrar produto'}
                </button>
              </form>
            </div>
          </div>
        )}
      </>

{/* ── Category Form Modal ── */}
      <>
  {showCatForm && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}>
      <div
        className="w-full max-w-xl rounded-3xl p-8 overflow-y-auto max-h-[92vh] border animate-slide-up"
        style={{ background: bg, borderColor: `${accent}25` }}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-serif font-bold" style={{ color: accent }}>{editingCategory ? 'Editar Categoria' : 'Nova Categoria'}</h2>
          <button onClick={closeCatForm} style={{ color: `${accent}60` }} className="hover:text-white"><X size={22} /></button>
        </div>
        <form onSubmit={submitCategory} className="space-y-5">
          {field('Nome', input({ required: true, value: catForm.name || '', onChange: e => setCatForm({ ...catForm, name: e.target.value }) }))}
          {field('Imagem (URL ou upload)',
            <div className="space-y-3">
              {sanitizeImageUrl(catForm.image) && <img src={sanitizeImageUrl(catForm.image)} alt="Preview categoria" onError={handleImageError} className="h-24 rounded-xl object-cover border" style={{ borderColor: `${accent}20` }} />}
              <div className="flex gap-2">
                <div className="flex-grow">
                  {input({ placeholder: 'https://...', value: catForm.image || '', onChange: e => setCatForm({ ...catForm, image: e.target.value }) })}
                </div>
                <label className="flex items-center gap-2 cursor-pointer text-xs px-4 py-2 rounded-xl font-bold transition-all flex-shrink-0"
                  style={{ background: `${accent}20`, color: accent }}>
                  <ImageIcon size={14} />
                  {uploading ? '...' : 'Upload'}
                  <input type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f, url => setCatForm(prev => ({ ...prev, image: url }))); }} />
                </label>
              </div>
            </div>
          )}
          {field('Subcategorias (separadas por vírgula)', input({ placeholder: 'Todos, Premium', value: catForm.subcategories?.join(', ') || '', onChange: e => setCatForm({ ...catForm, subcategories: e.target.value.split(',').map(s => s.trim()) }) }))}
          <button type="submit" className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all hover:scale-105" style={{ background: theme.gradientAccent, color: theme.bgPrimary }}>
            <Save size={16} /> {editingCategory ? 'Salvar alterações' : 'Criar categoria'}
          </button>
        </form>
      </div>
    </div>
  )}
      </>
    </div>
  );
};
