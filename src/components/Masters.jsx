import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import totalProductsImage from '../../assets/Product_Master/Total_Products.png';
import categoriesImage from '../../assets/Product_Master/Categories.png';
import averageBasePriceImage from '../../assets/Product_Master/Average_Base _Price.png';
import amcImage from '../../assets/Product_Master/Amc.png';
import { 
  Package, 
  Plus, 
  Trash2, 
  Edit3, 
  Search, 
  Tag, 
  Code, 
  AlertCircle,
  X,
  PlusCircle,
  CheckCircle,
  FileText,
  Eye,
  MoreHorizontal
} from 'lucide-react';

export const Masters = () => {
  const { 
    productMasters = [], 
    enquiries = [],
    tasks = [],
    taskOptions = { clients: [] },
    softwareTypes = [],
    softwareGroups = [],
    deleteSoftwareType,
    deleteSoftwareGroup,
    addProductMaster, 
    updateProductMaster, 
    deleteProductMaster 
  } = useApp();

  const safeProductMasters = Array.isArray(productMasters) ? productMasters : [];
  const projectCategories = ['CRM', 'ERP', 'Website', 'Digital Marketing'];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const projectClients = Array.isArray(taskOptions?.clients) ? taskOptions.clients : [];
  const projectClientById = new Map(projectClients.map(client => [String(client.id), client]));
  const generatedProjectNames = safeTasks.map(task => {
    const clientId = String(task.relatedClientId || task.clientId || '');
    const client = projectClientById.get(clientId);
    const clientName = task.clientName || task.companyName || client?.companyName || '';
    const activeProducts = Array.isArray(client?.activeProducts) ? client.activeProducts.filter(Boolean) : [];
    return client?.projectName || task.projectName || task.project || (activeProducts.length ? activeProducts.join(', ') : clientName ? `${clientName} implementation` : '');
  });
  const projectNameOptions = [...new Map([
    ...softwareTypes
      .filter(type => String(type.groupName || '').trim().toLowerCase() !== 'project category')
      .map(type => type.typeName),
    ...safeProductMasters.map(product => product.productName),
    ...(Array.isArray(enquiries) ? enquiries.flatMap(enquiry => [enquiry.projectName, enquiry.interestedProduct]) : []),
    ...generatedProjectNames
  ].map(name => String(name || '').trim()).filter(Boolean).map(name => [name.toLocaleLowerCase(), name])).values()];

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [openActionId, setOpenActionId] = useState(null);
  const [actionMenuPosition, setActionMenuPosition] = useState(null);

  const toggleProductActions = (event, productId) => {
    if (openActionId === productId) {
      setOpenActionId(null);
      setActionMenuPosition(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuHeight = 132;
    const top = rect.bottom + menuHeight + 8 > window.innerHeight
      ? Math.max(8, rect.top - menuHeight - 4)
      : rect.bottom + 4;
    setActionMenuPosition({ top, left: Math.max(8, Math.min(rect.right - 144, window.innerWidth - 152)) });
    setOpenActionId(productId);
  };

  useEffect(() => {
    if (openActionId === null) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!event.target.closest('[data-product-action-menu]')) {
        setOpenActionId(null);
        setActionMenuPosition(null);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setOpenActionId(null);
        setActionMenuPosition(null);
      }
    };
    const closeOnViewportChange = () => {
      setOpenActionId(null);
      setActionMenuPosition(null);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', closeOnViewportChange);
    window.addEventListener('scroll', closeOnViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', closeOnViewportChange);
      window.removeEventListener('scroll', closeOnViewportChange, true);
    };
  }, [openActionId]);
  
  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [showSoftwareTypeManager, setShowSoftwareTypeManager] = useState(false);
  const [isCustomProjectName, setIsCustomProjectName] = useState(false);

  const [formState, setFormState] = useState({
    productCode: '',
    productName: '',
    category: '',
    softwareGroup: '',
    softwareTypeId: '',
    basePrice: '',
    defaultAmc: '15',
    defaultAmcType: 'percentage',
    description: ''
  });

  const handleOpenAdd = () => {
    const productNumbers = safeProductMasters
      .map(product => Number(String(product.productCode || '').match(/^PRO-(\d+)$/i)?.[1]))
      .filter(Number.isFinite);
    setEditingProduct(null);
    setIsCustomProjectName(false);
    setFormState({
      productCode: `PRO-${Math.max(100, ...productNumbers) + 1}`,
      productName: '',
      category: '',
      softwareGroup: '',
      softwareTypeId: '',
      basePrice: '',
      defaultAmc: '15',
      defaultAmcType: 'percentage',
      description: ''
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prod) => {
    setEditingProduct(prod);
    setIsCustomProjectName(false);
    setFormState({
      productCode: prod.productCode || '',
      productName: prod.productName || '',
      category: prod.category || prod.softwareType || '',
      softwareGroup: prod.softwareGroup || '',
      softwareTypeId: prod.softwareTypeId || softwareTypes.find(item => item.groupName === prod.softwareGroup && item.typeName === (prod.category || prod.softwareType))?.id || '',
      basePrice: prod.basePrice?.toString() || '',
      defaultAmc: prod.defaultAmc?.toString() ?? '15',
      defaultAmcType: prod.defaultAmcType === 'amount' ? 'amount' : 'percentage',
      description: prod.description || ''
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formState.productName.trim() || !formState.productCode.trim()) {
      alert('Product Name and Product Code are mandatory.');
      return;
    }

    const payload = {
      productCode: formState.productCode.trim().toUpperCase(),
      productName: formState.productName.trim(),
      category: formState.category,
      softwareGroup: formState.softwareGroup,
      softwareTypeId: formState.softwareTypeId,
      basePrice: Number(formState.basePrice) || 0,
      defaultAmc: Number(formState.defaultAmc) || 0,
      defaultAmcType: formState.defaultAmcType,
      description: formState.description.trim()
    };

    if (editingProduct) {
      const saved = await updateProductMaster(editingProduct.id, payload);
      if (!saved) return;
      alert('Product Master updated successfully!');
    } else {
      const saved = await addProductMaster(payload);
      if (!saved) return;
      alert('New Product Master created and published across CRM modules!');
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (id, name) => {
    if (confirm(`Are you sure you want to delete "${name}" from Product Master?`)) {
      await deleteProductMaster(id);
    }
  };

  const handleDeleteSoftwareType = async (type) => {
    if (!window.confirm(`Delete software type "${type.typeName}" from ${type.groupName}?`)) return;
    const deleted = await deleteSoftwareType(type.id);
    if (deleted && formState.softwareTypeId === type.id) {
      setFormState(previous => ({ ...previous, category: '', softwareGroup: '', softwareTypeId: '' }));
    }
  };

  const handleDeleteSoftwareGroup = async (group) => {
    if (!window.confirm(`Delete empty software group "${group.groupName}"?`)) return;
    await deleteSoftwareGroup(group.id);
  };

  const filteredProducts = safeProductMasters.filter(p => {
    const matchesSearch = 
      (p.productName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.productCode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.softwareGroup || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'ALL' || (p.softwareGroup ? `${p.softwareGroup} / ${p.category}` : p.category) === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const avgPrice = safeProductMasters.length > 0 
    ? Math.round(safeProductMasters.reduce((s, p) => s + (p.basePrice || 0), 0) / safeProductMasters.length)
    : 0;

  const avgAMC = safeProductMasters.length > 0
    ? Math.round(safeProductMasters.reduce((sum, product) => sum + (product.defaultAmcType === 'amount'
      ? Number(product.defaultAmc) || 0
      : (Number(product.basePrice) || 0) * (Number(product.defaultAmc) || 0) / 100), 0) / safeProductMasters.length)
    : 0;

  const summaryCards = [
    { label: 'Total Products', value: String(safeProductMasters.length).padStart(2, '0'), note: 'Active Products', image: totalProductsImage, accent: '#1768bc', noteColor: '#f39a0d' },
    { label: 'Software Types', value: String(softwareTypes.length).padStart(2, '0'), note: 'Database Options', image: categoriesImage, accent: '#f39a0d', noteColor: '#f39a0d' },
    { label: 'Average Base Price', value: `₹${(avgPrice || 0).toLocaleString('en-IN')}`, note: 'Per License', image: averageBasePriceImage, accent: '#1768bc', noteColor: '#1768bc' },
    { label: 'Average Annual AMC', value: `₹${avgAMC.toLocaleString('en-IN')}`, note: 'Per Product', image: amcImage, accent: '#f39a0d', noteColor: '#f39a0d' }
  ];

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* Header Banner */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-[#1768bc] text-xs font-semibold uppercase tracking-wider mb-1">
            <span>Master Module • Software Catalog</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Product Master</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure software solutions, licensing codes, categories, standard base pricing, and AMC amount or percentage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowSoftwareTypeManager(true)} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#1768bc] hover:text-[#1768bc]">
            Manage Types
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center space-x-2 bg-[#1768bc] hover:bg-[#12579f] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-md shadow-[#1768bc]/20 transition flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f39a0d] focus-visible:ring-offset-2"
          >
            <PlusCircle className="w-4 h-4 text-[#ffc15a]" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          return (
            <div key={card.label} className="group relative min-h-[104px] min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-white via-white to-slate-50 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[88px]" style={{ backgroundColor: `${card.accent}0D` }} />
              <span aria-hidden="true" className="absolute inset-y-0 left-[88px] w-px" style={{ backgroundColor: `${card.accent}20` }} />
              <img src={card.image} alt="" aria-hidden="true" className="absolute left-3 top-1/2 z-10 h-14 w-14 -translate-y-1/2 object-contain transition-transform duration-200 group-hover:scale-105" />
              <div className="relative z-10 min-w-0 py-3.5 pl-[100px] pr-3.5">
                <div className="truncate text-[11px] font-semibold text-slate-700">{card.label}</div>
                <div className="mt-0.5 truncate text-xl font-bold leading-none tracking-tight text-slate-900" style={{ color: card.accent }}>{card.value}</div>
                <div className="mt-2 flex items-center gap-1 truncate text-[9px] font-medium text-slate-500">
                  {card.label === 'Total Products' && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: card.noteColor }} />}
                  <span>{card.note}</span>
                </div>
              </div>
              <svg className="absolute -bottom-0.5 -right-1 h-14 w-24 opacity-50" viewBox="0 0 80 48" fill="none" aria-hidden="true" style={{ color: card.accent }}>
                <path d="M0 42C13 42 14 33 24 36S39 44 50 29s19-4 30-23v42H0Z" fill="currentColor" opacity=".12" />
                <path d="M0 42C13 42 14 33 24 36S39 44 50 29s19-4 30-23" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </div>
          );
        })}
      </div>
      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by product name, code or description..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <label className="text-xs text-slate-500 font-semibold hidden sm:inline">Category:</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 outline-none w-full sm:w-auto"
          >
            <option value="ALL">All Categories ({safeProductMasters.length})</option>
            {[...new Set(safeProductMasters.map(product => product.softwareGroup ? `${product.softwareGroup} / ${product.category}` : product.category).filter(Boolean))].map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Product List Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#edf5fb] text-[#0a2552] font-semibold border-b border-[#f39a0d]/40">
                <th className="p-3.5">Product</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5 text-right">Base Price (&#8377;)</th>
                <th className="p-3.5 text-right">AMC Type / Value</th>
                <th className="p-3.5 text-right">AMC Amount (&#8377;)</th>
                <th className="p-3.5">Description</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredProducts.length > 0 ? (
                filteredProducts.map(prod => (
                  <tr key={prod.id} className="hover:bg-[#edf5fb]/60 transition">
                    <td className="p-3.5">
                      <div className="font-bold text-sm text-slate-900">{prod.productName}</div>
                      <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#1768bc]">
                        <Code className="w-3 h-3 text-[#f39a0d]" />
                        <span>{prod.productCode}</span>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className="inline-flex max-w-[220px] rounded-full border border-[#f39a0d]/30 bg-[#fff7e8] px-2.5 py-1 text-[10px] font-semibold leading-snug text-[#8a4b08]">
                        {prod.softwareGroup ? `${prod.softwareGroup} / ${prod.category}` : prod.category || 'Uncategorized'}
                      </span>
                    </td>
                    <td className="p-3.5 text-right font-bold text-slate-900 text-sm">{'\u20B9'}{(prod.basePrice || 0).toLocaleString('en-IN')}</td>
                    <td className="p-3.5 text-right font-semibold text-[#1768bc]">{prod.defaultAmcType === 'amount' ? `₹${Number(prod.defaultAmc || 0).toLocaleString('en-IN')}` : `${Number(prod.defaultAmc) || 0}%`}</td>
                    <td className="p-3.5 text-right font-bold text-slate-900 text-sm">{'\u20B9'}{Math.round(prod.defaultAmcType === 'amount' ? (Number(prod.defaultAmc) || 0) : (Number(prod.basePrice) || 0) * (Number(prod.defaultAmc) || 0) / 100).toLocaleString('en-IN')}</td>
                    <td className="p-3.5 max-w-sm">
                      <p title={prod.description || 'No description provided.'} className="line-clamp-2 cursor-help text-[11px] leading-relaxed text-slate-500">{prod.description || 'No description provided.'}</p>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="relative inline-flex" data-product-action-menu>
                        <button
                          type="button"
                          onClick={(event) => toggleProductActions(event, prod.id)}
                          className="p-2 text-slate-600 hover:text-[#1768bc] hover:bg-[#edf5fb] rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f39a0d]"
                          title="Product actions"
                          aria-label={`Actions for ${prod.productName}`}
                          aria-haspopup="menu"
                          aria-expanded={openActionId === prod.id}
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>
                        {openActionId === prod.id && actionMenuPosition && createPortal(
                          <div role="menu" data-product-action-menu style={{ position: 'fixed', top: actionMenuPosition.top, left: actionMenuPosition.left, zIndex: 9999 }} className="w-36 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setViewingProduct(prod); setOpenActionId(null); setActionMenuPosition(null); }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-[#edf5fb] hover:text-[#1768bc] transition"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { handleOpenEdit(prod); setOpenActionId(null); setActionMenuPosition(null); }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-[#edf5fb] hover:text-[#1768bc] transition"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setOpenActionId(null); setActionMenuPosition(null); handleDelete(prod.id, prod.productName); }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>,
                          document.body
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-slate-400">
                    No products found matching the search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-[#1768bc] via-[#1479bb] to-[#123b68] border-b-2 border-[#f39a0d] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5" />
                <h3 className="font-bold text-base">
                  {editingProduct ? 'Edit Product Master' : 'Add New Product to Master'}
                </h3>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Product Code *</label>
                  <input
                    type="text"
                    value={formState.productCode}
                    onChange={(e) => setFormState({ ...formState, productCode: e.target.value })}
                    required
                    placeholder="e.g. ERP-TEX-2026"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category *</label>
                  <select
                    value={formState.softwareTypeId}
                    onChange={(e) => {
                      const selectedType = softwareTypes.find(type => type.id === e.target.value);
                      setFormState(previous => ({ ...previous, softwareTypeId: e.target.value, category: selectedType?.typeName || '', softwareGroup: selectedType?.groupName || '' }));
                    }}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none"
                  >
                    <option value="">Select a category</option>
                    {editingProduct && formState.softwareTypeId && !softwareTypes.some(type => type.id === formState.softwareTypeId && type.groupName === 'Project Category') && (
                      <option value={formState.softwareTypeId}>
                        Current: {editingProduct.softwareGroup ? `${editingProduct.softwareGroup} / ` : ''}{editingProduct.category || editingProduct.softwareType}
                      </option>
                    )}
                    {softwareTypes
                      .filter(type => type.groupName === 'Project Category' && projectCategories.includes(type.typeName))
                      .sort((a, b) => projectCategories.indexOf(a.typeName) - projectCategories.indexOf(b.typeName))
                      .map(type => <option key={type.id} value={type.id}>{type.typeName}</option>)}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">Choose the project category; enter its specific project name below.</p>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Project / Product Name *</label>
                <select
                  value={isCustomProjectName ? '__custom_project_name__' : formState.productName}
                  onChange={event => {
                    if (event.target.value === '__custom_project_name__') {
                      setIsCustomProjectName(true);
                      setFormState(previous => ({ ...previous, productName: '' }));
                      return;
                    }
                    setIsCustomProjectName(false);
                    setFormState(previous => ({ ...previous, productName: event.target.value }));
                  }}
                  required={!isCustomProjectName}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none"
                >
                  <option value="">Select a project name</option>
                  {projectNameOptions.map(projectName => <option key={projectName} value={projectName}>{projectName}</option>)}
                  <option value="__custom_project_name__">+ Add a new project name</option>
                </select>
                {isCustomProjectName && (
                  <input
                    type="text"
                    value={formState.productName}
                    onChange={event => setFormState(previous => ({ ...previous, productName: event.target.value }))}
                    required
                    autoFocus
                    placeholder="Enter the new project name"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Base Price (₹) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      value={formState.basePrice}
                      onChange={(e) => setFormState({ ...formState, basePrice: e.target.value })}
                      required
                      placeholder="185000"
                      className="w-full pl-7 pr-3 py-2 rounded-lg border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none font-semibold text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Default AMC Type *</label>
                  <select
                    value={formState.defaultAmcType}
                    onChange={(e) => setFormState({ ...formState, defaultAmcType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none"
                  >
                    <option value="amount">Amount (₹)</option>
                    <option value="percentage">Percentage (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Default AMC {formState.defaultAmcType === 'amount' ? '(₹)' : '(%)'} *</label>
                  <div className="relative">
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">{formState.defaultAmcType === 'amount' ? '₹' : '%'}</span>
                    <input
                      type="number"
                      value={formState.defaultAmc}
                      onChange={(e) => setFormState({ ...formState, defaultAmc: e.target.value })}
                      required
                      placeholder={formState.defaultAmcType === 'amount' ? '25000' : '15'}
                      min="0"
                      max={formState.defaultAmcType === 'percentage' ? '100' : undefined}
                      step="0.01"
                      className="w-full pl-3 pr-7 py-2 rounded-lg border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none font-semibold text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Product Description & Scope</label>
                <textarea
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  rows={3}
                  placeholder="Key modules, database architecture, and deployment deliverables..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#1768bc] focus:ring-2 focus:ring-[#f39a0d]/20 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-[#1768bc] hover:bg-[#12579f] rounded-lg shadow-md shadow-[#1768bc]/20 transition"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product Master'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <section role="dialog" aria-modal="true" aria-labelledby="product-details-title" className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="product-details-title" className="text-base font-bold text-slate-900">{viewingProduct.productName}</h2><p className="mt-1 font-mono text-xs text-[#1768bc]">{viewingProduct.productCode}</p></div>
              <button type="button" onClick={() => setViewingProduct(null)} aria-label="Close product details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
              <div><dt className="text-slate-500">Base Price</dt><dd className="mt-1 font-bold text-slate-900">₹{(Number(viewingProduct.basePrice) || 0).toLocaleString('en-IN')}</dd></div>
              <div><dt className="text-slate-500">Annual AMC</dt><dd className="mt-1 font-bold text-slate-900">₹{Math.round(viewingProduct.defaultAmcType === 'amount' ? (Number(viewingProduct.defaultAmc) || 0) : (Number(viewingProduct.basePrice) || 0) * (Number(viewingProduct.defaultAmc) || 0) / 100).toLocaleString('en-IN')}</dd></div>
              <div><dt className="text-slate-500">Default AMC</dt><dd className="mt-1 font-bold text-slate-900">{viewingProduct.defaultAmcType === 'amount' ? `₹${Number(viewingProduct.defaultAmc || 0).toLocaleString('en-IN')}` : `${Number(viewingProduct.defaultAmc || 0)}%`}</dd></div>
              <div className="col-span-2"><dt className="text-slate-500">Category</dt><dd className="mt-1 font-semibold text-slate-900">{viewingProduct.category}</dd></div>
              <div className="col-span-2"><dt className="text-slate-500">Product Details</dt><dd className="mt-1 text-slate-800">{viewingProduct.description || 'No description provided.'}</dd></div>
            </dl>
            <div className="flex justify-end"><button type="button" onClick={() => setViewingProduct(null)} className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200">Close</button></div>
          </section>
        </div>
      )}

      {showSoftwareTypeManager && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="software-type-manager-title" className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="software-type-manager-title" className="font-bold text-slate-900">Manage Categories & Software Types</h2>
                <p className="mt-1 text-xs text-slate-500">Delete a type or an empty group separately.</p>
              </div>
              <button type="button" onClick={() => setShowSoftwareTypeManager(false)} aria-label="Close manager" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </header>
            <div className="space-y-3 overflow-y-auto p-5">
              {softwareGroups.map(group => {
                const groupTypes = softwareTypes.filter(type => type.groupId === group.id);
                return (
                  <section key={group.id} className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between gap-3 bg-slate-50 px-4 py-3">
                      <div><h3 className="text-sm font-semibold text-slate-800">{group.groupName}</h3><p className="mt-0.5 text-[11px] text-slate-500">{groupTypes.length} software type{groupTypes.length === 1 ? '' : 's'}</p></div>
                      <button type="button" onClick={() => handleDeleteSoftwareGroup(group)} disabled={groupTypes.length > 0} title={groupTypes.length ? 'Delete all software types in this group first.' : 'Delete empty group'} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" />Delete group</button>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {groupTypes.map(type => (
                        <div key={type.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                          <span className="text-sm text-slate-700">{type.typeName}</span>
                          <button type="button" onClick={() => handleDeleteSoftwareType(type)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" />Delete type</button>
                        </div>
                      ))}
                      {!groupTypes.length && <p className="px-4 py-3 text-xs text-slate-500">No software types in this group.</p>}
                    </div>
                  </section>
                );
              })}
              {!softwareGroups.length && <p className="py-8 text-center text-sm text-slate-500">No software groups available.</p>}
            </div>
            <footer className="flex justify-end border-t border-slate-100 px-5 py-3"><button type="button" onClick={() => setShowSoftwareTypeManager(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200">Done</button></footer>
          </section>
        </div>
      )}
    </div>
  );
};




