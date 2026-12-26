import React, { useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Tabs,
  Tab,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  InputAdornment,
  IconButton,
  Tooltip,
  Badge,
  Grid,
  Divider,
} from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import SearchIcon from '@mui/icons-material/Search';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import TuneIcon from '@mui/icons-material/Tune';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import ClearOutlinedIcon from '@mui/icons-material/ClearOutlined';
import { apiClient } from '../../api/client';
import type {
  InventoryCatalogItem,
  Material,
  Product,
  ProductionUnit,
  StockTransaction,
} from '../../types';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { LoadingState } from '../../components/common/LoadingState';
import { EmptyState } from '../../components/common/EmptyState';
import { ExportActions } from '../../components/common/ExportActions';
import { exportToExcel, exportToPdf } from '../../utils/exportUtils';

interface OpeningStockEntry {
  id: string;
  opening_number: string;
  material?: string | null;
  material_name?: string | null;
  product?: string | null;
  product_name?: string | null;
  unit: string;
  unit_code?: string;
  quantity: string | number;
  rate: string | number;
  value: string | number;
  location?: string | null;
  location_name?: string | null;
  reason?: string;
  date: string;
  created_at: string;
}

export const InventoryPage: React.FC = () => {
  const queryClient = useQueryClient();
  // 0: Stock, 1: Low Stock, 2: Old Stock, 3: History
  const [activeTab, setActiveTab] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'PRODUCT' | 'MATERIAL'>('ALL');
  const [locationFilter, setLocationFilter] = useState('');

  // Add / Edit Old Stock Modal
  const [oldStockModalOpen, setOldStockModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<OpeningStockEntry | null>(null);
  const [entryType, setEntryType] = useState<'PRODUCT' | 'MATERIAL'>('PRODUCT');
  const [entryItemId, setEntryItemId] = useState('');
  const [entryLocationId, setEntryLocationId] = useState('');
  const [entryQty, setEntryQty] = useState<number>(0);
  const [entryRate, setEntryRate] = useState<number>(0);
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [entryReason, setEntryReason] = useState('Old stock entry');

  // View Old Stock Modal
  const [viewingEntry, setViewingEntry] = useState<OpeningStockEntry | null>(null);

  // Quick Adjust Modal
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState<InventoryCatalogItem | null>(null);
  const [adjustLocation, setAdjustLocation] = useState('');
  const [systemQty, setSystemQty] = useState(0);
  const [physicalQty, setPhysicalQty] = useState(0);
  const [adjustReason, setAdjustReason] = useState('');

  // Transfer Modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferItemType, setTransferItemType] = useState<'PRODUCT' | 'MATERIAL'>('PRODUCT');
  const [transferItemId, setTransferItemId] = useState('');
  const [transferFrom, setTransferFrom] = useState('');
  const [transferTo, setTransferTo] = useState('');
  const [transferQty, setTransferQty] = useState(0);

  // Queries
  const { data: allItems = [], isLoading: loadingItems } = useQuery<InventoryCatalogItem[]>({
    queryKey: ['inventory-all-items'],
    queryFn: async () => {
      const res = await apiClient.get('/inventory/balances/all_items/');
      return Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.results || [];
    },
    refetchInterval: 15000,
  });

  const { data: oldStockEntries = [], isLoading: loadingOldStock } = useQuery<OpeningStockEntry[]>({
    queryKey: ['opening-stock-list'],
    queryFn: async () => {
      const res = await apiClient.get('/inventory/opening-stock/');
      return Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.results || [];
    },
  });

  const { data: transactions = [], isLoading: loadingTx } = useQuery<StockTransaction[]>({
    queryKey: ['stock-transactions'],
    queryFn: async () => {
      const res = await apiClient.get('/inventory/transactions/');
      return Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.results || [];
    },
    enabled: activeTab === 3,
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['products-list'],
    queryFn: async () => {
      const res = await apiClient.get('/products/');
      return Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.results || [];
    },
  });

  const { data: materials = [] } = useQuery<Material[]>({
    queryKey: ['materials-list'],
    queryFn: async () => {
      const res = await apiClient.get('/materials/');
      return Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.results || [];
    },
  });

  const { data: locations = [] } = useQuery<ProductionUnit[]>({
    queryKey: ['production-units'],
    queryFn: async () => {
      const res = await apiClient.get('/production-units/');
      return Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.results || [];
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['inventory-all-items'] });
    queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
    queryClient.invalidateQueries({ queryKey: ['opening-stock-list'] });
    queryClient.invalidateQueries({ queryKey: ['stock-transactions'] });
    queryClient.invalidateQueries({ queryKey: ['stock-balances'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
  };

  // Filtered Stock Items
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((it) => {
      if (typeFilter !== 'ALL' && it.item_type !== typeFilter) return false;
      if (locationFilter) {
        const hasLoc = (it.locations || []).some(
          (l) => l.location_id === locationFilter && l.quantity !== 0
        );
        if (!hasLoc) return false;
      }
      if (q) {
        return (
          it.item_name.toLowerCase().includes(q) ||
          it.item_code.toLowerCase().includes(q) ||
          (it.location_names || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allItems, search, typeFilter, locationFilter]);

  // Low Stock Items (sorted lowest stock first)
  const lowStockItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems
      .filter((it) => it.status === 'LOW_STOCK' || it.status === 'OUT_OF_STOCK')
      .filter((it) => {
        if (typeFilter !== 'ALL' && it.item_type !== typeFilter) return false;
        if (locationFilter) {
          const hasLoc = (it.locations || []).some((l) => l.location_id === locationFilter);
          if (!hasLoc) return false;
        }
        if (q) {
          return (
            it.item_name.toLowerCase().includes(q) ||
            it.item_code.toLowerCase().includes(q) ||
            (it.location_names || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.usable_quantity - b.usable_quantity);
  }, [allItems, search, typeFilter, locationFilter]);

  // Filtered Old Stock Entries
  const filteredOldStock = useMemo(() => {
    const q = search.trim().toLowerCase();
    return oldStockEntries.filter((e) => {
      if (typeFilter === 'PRODUCT' && !e.product) return false;
      if (typeFilter === 'MATERIAL' && !e.material) return false;
      if (locationFilter && e.location !== locationFilter) return false;
      if (q) {
        return (
          (e.opening_number || '').toLowerCase().includes(q) ||
          (e.product_name || '').toLowerCase().includes(q) ||
          (e.material_name || '').toLowerCase().includes(q) ||
          (e.location_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [oldStockEntries, search, typeFilter, locationFilter]);

  const totalLowCount = useMemo(
    () => allItems.filter((i) => i.status === 'LOW_STOCK' || i.status === 'OUT_OF_STOCK').length,
    [allItems]
  );
  const inStockCount = useMemo(
    () => allItems.filter((i) => i.status === 'IN_STOCK').length,
    [allItems]
  );

  // Open Add Old Stock modal (optionally prefilled for an item)
  const openAddOldStock = (item?: InventoryCatalogItem) => {
    setEditingEntry(null);
    if (item) {
      setEntryType(item.item_type);
      setEntryItemId(item.id);
      setEntryRate(item.cost_price || 0);
      setEntryLocationId(item.locations?.[0]?.location_id || locations[0]?.id || '');
    } else {
      setEntryType('PRODUCT');
      setEntryItemId('');
      setEntryRate(0);
      setEntryLocationId(locations[0]?.id || '');
    }
    setEntryQty(0);
    setEntryDate(new Date().toISOString().split('T')[0]);
    setEntryReason('Old stock entry');
    setOldStockModalOpen(true);
  };

  // Open Edit Old Stock modal
  const openEditOldStock = (entry: OpeningStockEntry) => {
    setEditingEntry(entry);
    setEntryType(entry.product ? 'PRODUCT' : 'MATERIAL');
    setEntryItemId(entry.product || entry.material || '');
    setEntryLocationId(entry.location || locations[0]?.id || '');
    setEntryQty(Number(entry.quantity || 0));
    setEntryRate(Number(entry.rate || 0));
    setEntryDate(entry.date || new Date().toISOString().split('T')[0]);
    setEntryReason(entry.reason || '');
    setOldStockModalOpen(true);
  };

  // Save Old Stock (Add or Edit)
  const saveOldStockMutation = useMutation({
    mutationFn: async () => {
      const selectedUnit =
        entryType === 'PRODUCT'
          ? (products.find((p) => p.id === entryItemId) as any)?.unit
          : (materials.find((m) => m.id === entryItemId) as any)?.unit;

      if (editingEntry) {
        return apiClient.patch(`/inventory/opening-stock/${editingEntry.id}/`, {
          quantity: Number(entryQty),
          rate: Number(entryRate),
          location: entryLocationId || null,
          date: entryDate,
          reason: entryReason,
        });
      }
      return apiClient.post('/inventory/opening-stock/', {
        product: entryType === 'PRODUCT' ? entryItemId : null,
        material: entryType === 'MATERIAL' ? entryItemId : null,
        unit: selectedUnit,
        quantity: Number(entryQty),
        rate: Number(entryRate),
        location: entryLocationId || null,
        date: entryDate,
        reason: entryReason,
      });
    },
    onSuccess: () => {
      invalidateAll();
      setOldStockModalOpen(false);
    },
    onError: (err: any) => {
      alert(err?.response?.data?.message || err?.message || 'Failed to save stock entry');
    },
  });

  // Open Adjust Modal
  const openAdjust = (item: InventoryCatalogItem) => {
    setAdjustItem(item);
    const defaultLoc = item.locations?.[0]?.location_id || locations[0]?.id || '';
    const locQty = item.locations?.find((l) => l.location_id === defaultLoc)?.quantity ?? item.usable_quantity;
    setAdjustLocation(defaultLoc);
    setSystemQty(locQty);
    setPhysicalQty(locQty);
    setAdjustReason('');
    setAdjustOpen(true);
  };

  const adjustMutation = useMutation({
    mutationFn: async () => {
      if (!adjustItem) return;
      return apiClient.post('/inventory/adjustments/', {
        product: adjustItem.item_type === 'PRODUCT' ? adjustItem.id : null,
        material: adjustItem.item_type === 'MATERIAL' ? adjustItem.id : null,
        unit: adjustItem.unit_id,
        location: adjustLocation,
        system_quantity: Number(systemQty),
        physical_quantity: Number(physicalQty),
        reason_type: 'PHYSICAL_COUNT',
        reason: adjustReason || 'Manual adjustment',
      });
    },
    onSuccess: () => {
      invalidateAll();
      setAdjustOpen(false);
    },
    onError: (err: any) => {
      alert(err?.response?.data?.message || err?.message || 'Adjustment failed');
    },
  });

  const transferMutation = useMutation({
    mutationFn: async () => {
      const unitId =
        transferItemType === 'PRODUCT'
          ? (products.find((p) => p.id === transferItemId) as any)?.unit
          : (materials.find((m) => m.id === transferItemId) as any)?.unit;
      return apiClient.post('/inventory/transfers/', {
        product: transferItemType === 'PRODUCT' ? transferItemId : null,
        material: transferItemType === 'MATERIAL' ? transferItemId : null,
        unit: unitId,
        quantity: Number(transferQty),
        from_location: transferFrom,
        to_location: transferTo,
        notes: 'Warehouse transfer',
      });
    },
    onSuccess: () => {
      invalidateAll();
      setTransferOpen(false);
    },
    onError: (err: any) => {
      alert(err?.response?.data?.message || err?.message || 'Transfer failed');
    },
  });

  const emailAlertMutation = useMutation({
    mutationFn: async () => apiClient.post('/notifications/check_low_stock/', { force_email: true }),
    onSuccess: (res) => {
      const count = res.data?.data?.alerts_triggered ?? 0;
      alert(`Low stock check complete. ${count} alert(s) sent to admin emails & app notifications.`);
      queryClient.invalidateQueries({ queryKey: ['notifications-list'] });
    },
  });

  const handleExport = (format: 'excel' | 'pdf') => {
    if (activeTab === 0 || activeTab === 1) {
      const rows = activeTab === 0 ? filteredItems : lowStockItems;
      const title = activeTab === 0 ? 'Stock Balance' : 'Low Stock Report';
      const cols = [
        { header: 'Code', key: 'item_code' },
        { header: 'Item', key: 'item_name' },
        { header: 'Type', key: 'item_type' },
        { header: 'Warehouse', key: 'location_names' },
        { header: 'Stock', key: 'usable_quantity' },
        { header: 'Min', key: 'minimum_stock' },
        { header: 'Unit', key: 'unit_code' },
        { header: 'Status', key: 'status' },
      ];
      if (format === 'excel') exportToExcel(title.replace(/\s+/g, '_'), title, cols, rows);
      else exportToPdf(title.replace(/\s+/g, '_'), title, cols, rows);
    } else if (activeTab === 2) {
      const cols = [
        { header: 'Entry #', key: 'opening_number' },
        { header: 'Item', accessor: (e: OpeningStockEntry) => e.product_name || e.material_name || '' },
        { header: 'Warehouse', key: 'location_name' },
        { header: 'Qty', key: 'quantity' },
        { header: 'Unit', key: 'unit_code' },
        { header: 'Rate', key: 'rate' },
        { header: 'Date', key: 'date' },
      ];
      if (format === 'excel') exportToExcel('Old_Stock', 'Old Stock Entries', cols, filteredOldStock);
      else exportToPdf('Old_Stock', 'Old Stock Entries', cols, filteredOldStock);
    } else {
      const cols = [
        { header: 'Date', accessor: (t: StockTransaction) => (t.created_at || '').slice(0, 10) },
        { header: 'Type', key: 'transaction_type' },
        { header: 'Item', accessor: (t: StockTransaction) => t.product_name || t.material_name || '' },
        { header: 'Qty', key: 'quantity' },
        { header: 'Unit', key: 'unit_code' },
        { header: 'Balance', key: 'balance_after' },
        { header: 'Notes', key: 'notes' },
      ];
      if (format === 'excel') exportToExcel('Stock_History', 'Stock History', cols, transactions);
      else exportToPdf('Stock_History', 'Stock History', cols, transactions);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}>
      <PageHeader
        title="Inventory"
        action={
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <ExportActions
              onExportExcel={() => handleExport('excel')}
              onExportPdf={() => handleExport('pdf')}
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<SwapHorizIcon />}
              onClick={() => {
                setTransferItemId('');
                setTransferFrom(locations[0]?.id || '');
                setTransferTo(locations[1]?.id || locations[0]?.id || '');
                setTransferQty(0);
                setTransferOpen(true);
              }}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Transfer
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={() => openAddOldStock()}
              sx={{ bgcolor: '#14532D', textTransform: 'none', fontWeight: 700, '&:hover': { bgcolor: '#166534' } }}
            >
              Add Old Stock
            </Button>
          </Box>
        }
      />

      {/* 3 Simple Summary Cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
          gap: 1.5,
        }}
      >
        <StatCard
          title="In Stock"
          value={inStockCount}
          icon={<CheckCircleOutlineRoundedIcon fontSize="small" />}
          iconColor="#16A34A"
          iconBg="#F0FDF4"
          onClick={() => setActiveTab(0)}
        />
        <StatCard
          title="Low Stock"
          value={totalLowCount}
          icon={<WarningAmberOutlinedIcon fontSize="small" />}
          iconColor={totalLowCount > 0 ? '#DC2626' : '#059669'}
          iconBg={totalLowCount > 0 ? '#FEF2F2' : '#ECFDF5'}
          onClick={() => setActiveTab(1)}
        />
        <StatCard
          title="Old Stock Entries"
          value={oldStockEntries.length}
          icon={<Inventory2OutlinedIcon fontSize="small" />}
          iconColor="#2563EB"
          iconBg="#EFF6FF"
          onClick={() => setActiveTab(2)}
        />
      </Box>

      {/* Main Card with Simple 4 Tabs */}
      <Card sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none' }}>
        <Box sx={{ borderBottom: '1px solid #E2E8F0', px: 2 }}>
          <Tabs
            value={activeTab}
            onChange={(_, v) => setActiveTab(v)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab label="Stock" sx={{ textTransform: 'none', fontWeight: 700 }} />
            <Tab
              sx={{ textTransform: 'none', fontWeight: 700 }}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  Low Stock
                  {totalLowCount > 0 && (
                    <Badge
                      badgeContent={totalLowCount}
                      color="error"
                      sx={{ ml: 1, '& .MuiBadge-badge': { position: 'static', transform: 'none' } }}
                    />
                  )}
                </Box>
              }
            />
            <Tab label="Old Stock" sx={{ textTransform: 'none', fontWeight: 700 }} />
            <Tab label="History" sx={{ textTransform: 'none', fontWeight: 700 }} />
          </Tabs>
        </Box>

        <CardContent sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          {/* Simple Filter Row (for Tabs 0, 1, 2) */}
          {activeTab !== 3 && (
            <Box
              sx={{
                display: 'flex',
                gap: 1.5,
                mb: 2,
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              <TextField
                size="small"
                placeholder="Search item or warehouse..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: { xs: '100%', sm: 240 }, flexGrow: { xs: 1, sm: 0 } }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" sx={{ color: '#94A3B8' }} />
                      </InputAdornment>
                    ),
                    endAdornment: search ? (
                      <InputAdornment position="end">
                        <IconButton size="small" onClick={() => setSearch('')}>
                          <ClearOutlinedIcon fontSize="small" />
                        </IconButton>
                      </InputAdornment>
                    ) : null,
                  },
                }}
              />

              <TextField
                select
                size="small"
                label="Type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                sx={{ minWidth: 130 }}
              >
                <MenuItem value="ALL">All</MenuItem>
                <MenuItem value="PRODUCT">Products</MenuItem>
                <MenuItem value="MATERIAL">Materials</MenuItem>
              </TextField>

              <TextField
                select
                size="small"
                label="Warehouse"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                sx={{ minWidth: 180 }}
              >
                <MenuItem value="">All Warehouses</MenuItem>
                {locations.map((loc) => (
                  <MenuItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </MenuItem>
                ))}
              </TextField>

              {activeTab === 1 && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<EmailOutlinedIcon />}
                  disabled={emailAlertMutation.isPending}
                  onClick={() => emailAlertMutation.mutate()}
                  sx={{ textTransform: 'none', fontWeight: 600, ml: { sm: 'auto' } }}
                >
                  {emailAlertMutation.isPending ? 'Sending...' : 'Email Admins'}
                </Button>
              )}
            </Box>
          )}

          {/* TAB 0: STOCK */}
          {activeTab === 0 && (
            loadingItems ? (
              <LoadingState rows={6} />
            ) : filteredItems.length === 0 ? (
              <EmptyState title="No stock items found" />
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 680 }}>
                  <TableHead sx={{ bgcolor: '#F8FAFC' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>ITEM</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>TYPE</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>WAREHOUSE</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>STOCK</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>MIN</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>STATUS</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>ACTION</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredItems.map((it) => (
                      <TableRow key={`${it.item_type}-${it.id}`} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: '#0F172A' }}>
                            {it.item_name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: '#64748B' }}>
                            {it.item_code}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={it.item_type === 'PRODUCT' ? 'Product' : 'Material'}
                            color={it.item_type === 'PRODUCT' ? 'primary' : 'default'}
                            variant="outlined"
                            sx={{ fontWeight: 600, height: 22 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                            <LocationOnOutlinedIcon sx={{ fontSize: 15, color: '#64748B' }} />
                            <Typography variant="body2" sx={{ color: '#334155', fontSize: '0.82rem' }}>
                              {it.location_names || 'Not Assigned'}
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, color: it.usable_quantity <= 0 ? '#DC2626' : '#0F172A' }}>
                          {it.usable_quantity.toLocaleString('en-IN')} {it.unit_code}
                        </TableCell>
                        <TableCell align="right" sx={{ color: '#64748B' }}>
                          {it.minimum_stock}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={it.status === 'OUT_OF_STOCK' ? 'Out' : it.status === 'LOW_STOCK' ? 'Low' : 'OK'}
                            color={it.status === 'OUT_OF_STOCK' ? 'error' : it.status === 'LOW_STOCK' ? 'warning' : 'success'}
                            sx={{ fontWeight: 700, height: 22 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Add Stock">
                            <IconButton size="small" color="primary" onClick={() => openAddOldStock(it)}>
                              <AddRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Adjust Stock">
                            <IconButton size="small" onClick={() => openAdjust(it)}>
                              <TuneIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )
          )}

          {/* TAB 1: LOW STOCK SCREEN */}
          {activeTab === 1 && (
            loadingItems ? (
              <LoadingState rows={5} />
            ) : lowStockItems.length === 0 ? (
              <EmptyState title="All stock levels are healthy" />
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 640 }}>
                  <TableHead sx={{ bgcolor: '#FEF2F2' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, color: '#991B1B' }}>ITEM</TableCell>
                      <TableCell sx={{ fontWeight: 700, color: '#991B1B' }}>WAREHOUSE</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: '#991B1B' }}>STOCK</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: '#991B1B' }}>MIN</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: '#991B1B' }}>SHORT</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: '#991B1B' }}>ACTION</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lowStockItems.map((it) => {
                      const shortage = Math.max(0, it.minimum_stock - it.usable_quantity);
                      return (
                        <TableRow key={`low-${it.id}`} hover>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: '#0F172A' }}>
                              {it.item_name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#64748B' }}>
                              {it.item_code} • {it.item_type === 'PRODUCT' ? 'Product' : 'Material'}
                            </Typography>
                          </TableCell>
                          <TableCell>{it.location_names || 'Not Assigned'}</TableCell>
                          <TableCell align="right">
                            <Chip
                              size="small"
                              label={`${it.usable_quantity} ${it.unit_code}`}
                              color={it.usable_quantity <= 0 ? 'error' : 'warning'}
                              sx={{ fontWeight: 700, height: 22 }}
                            />
                          </TableCell>
                          <TableCell align="right">{it.minimum_stock}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700, color: '#DC2626' }}>
                            {shortage} {it.unit_code}
                          </TableCell>
                          <TableCell align="right">
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<AddRoundedIcon />}
                              onClick={() => openAddOldStock(it)}
                              sx={{ bgcolor: '#14532D', textTransform: 'none', fontWeight: 600, '&:hover': { bgcolor: '#166534' } }}
                            >
                              Restock
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )
          )}

          {/* TAB 2: OLD STOCK (ADD / EDIT / VIEW) */}
          {activeTab === 2 && (
            loadingOldStock ? (
              <LoadingState rows={5} />
            ) : filteredOldStock.length === 0 ? (
              <EmptyState title="No old stock entries yet" actionText="Add Old Stock" onAction={() => openAddOldStock()} />
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 680 }}>
                  <TableHead sx={{ bgcolor: '#F8FAFC' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>ENTRY #</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>ITEM</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>WAREHOUSE</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>QTY</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>RATE</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>DATE</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>ACTION</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredOldStock.map((entry) => (
                      <TableRow key={entry.id} hover>
                        <TableCell sx={{ fontWeight: 600, color: '#2563EB' }}>{entry.opening_number}</TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {entry.product_name || entry.material_name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: '#64748B' }}>
                            {entry.product ? 'Product' : 'Material'}
                          </Typography>
                        </TableCell>
                        <TableCell>{entry.location_name || 'Main Warehouse'}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>
                          {Number(entry.quantity).toLocaleString('en-IN')} {entry.unit_code}
                        </TableCell>
                        <TableCell align="right">₹{Number(entry.rate || 0).toLocaleString('en-IN')}</TableCell>
                        <TableCell>{entry.date}</TableCell>
                        <TableCell align="right">
                          <Tooltip title="View">
                            <IconButton size="small" onClick={() => setViewingEntry(entry)}>
                              <VisibilityOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Edit">
                            <IconButton size="small" color="primary" onClick={() => openEditOldStock(entry)}>
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )
          )}

          {/* TAB 3: HISTORY */}
          {activeTab === 3 && (
            loadingTx ? (
              <LoadingState rows={6} />
            ) : transactions.length === 0 ? (
              <EmptyState title="No stock history yet" />
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 680 }}>
                  <TableHead sx={{ bgcolor: '#F8FAFC' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>DATE</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>TYPE</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>ITEM</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>WAREHOUSE</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>QTY</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>BALANCE</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {transactions.map((tx) => {
                      const isOut = Boolean(tx.from_location && !tx.to_location);
                      return (
                        <TableRow key={tx.id} hover>
                          <TableCell>{(tx.created_at || '').slice(0, 10)}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={tx.transaction_type.replace(/_/g, ' ')}
                              color={isOut ? 'error' : 'success'}
                              variant="outlined"
                              sx={{ fontWeight: 600, height: 22 }}
                            />
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>{tx.product_name || tx.material_name}</TableCell>
                          <TableCell>{tx.to_location_name || tx.from_location_name || '-'}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700, color: isOut ? '#DC2626' : '#16A34A' }}>
                            {isOut ? '-' : '+'}{Number(tx.quantity).toLocaleString('en-IN')} {tx.unit_code}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            {Number(tx.balance_after).toLocaleString('en-IN')}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )
          )}
        </CardContent>
      </Card>

      {/* ADD / EDIT OLD STOCK MODAL */}
      <Dialog open={oldStockModalOpen} onClose={() => setOldStockModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingEntry ? `Edit Old Stock (${editingEntry.opening_number})` : 'Add Old Stock'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {!editingEntry && (
              <Grid size={{ xs: 12 }}>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Chip
                    label="Product"
                    clickable
                    color={entryType === 'PRODUCT' ? 'primary' : 'default'}
                    onClick={() => {
                      setEntryType('PRODUCT');
                      setEntryItemId('');
                    }}
                    sx={{ fontWeight: 700 }}
                  />
                  <Chip
                    label="Material"
                    clickable
                    color={entryType === 'MATERIAL' ? 'primary' : 'default'}
                    onClick={() => {
                      setEntryType('MATERIAL');
                      setEntryItemId('');
                    }}
                    sx={{ fontWeight: 700 }}
                  />
                </Box>
              </Grid>
            )}

            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                size="small"
                label={entryType === 'PRODUCT' ? 'Product' : 'Material'}
                disabled={Boolean(editingEntry)}
                value={entryItemId}
                onChange={(e) => {
                  const id = e.target.value;
                  setEntryItemId(id);
                  if (entryType === 'PRODUCT') {
                    const p = products.find((x) => x.id === id);
                    if (p?.cost_price) setEntryRate(Number(p.cost_price));
                  }
                }}
              >
                {entryType === 'PRODUCT'
                  ? products.map((p) => (
                      <MenuItem key={p.id} value={p.id}>
                        {p.product_name} ({p.product_code})
                      </MenuItem>
                    ))
                  : materials.map((m) => (
                      <MenuItem key={m.id} value={m.id}>
                        {m.name} ({m.material_code})
                      </MenuItem>
                    ))}
              </TextField>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Warehouse Location"
                required
                value={entryLocationId}
                onChange={(e) => setEntryLocationId(e.target.value)}
              >
                {locations.map((loc) => (
                  <MenuItem key={loc.id} value={loc.id}>
                    {loc.name} ({loc.production_unit_code})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Quantity"
                slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                value={entryQty}
                onChange={(e) => setEntryQty(parseFloat(e.target.value) || 0)}
              />
            </Grid>

            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Rate (₹)"
                slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                value={entryRate}
                onChange={(e) => setEntryRate(parseFloat(e.target.value) || 0)}
              />
            </Grid>

            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Date"
                slotProps={{ inputLabel: { shrink: true } }}
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </Grid>

            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="Reason"
                value={entryReason}
                onChange={(e) => setEntryReason(e.target.value)}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOldStockModalOpen(false)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!entryItemId || !entryLocationId || entryQty <= 0 || saveOldStockMutation.isPending}
            onClick={() => saveOldStockMutation.mutate()}
            sx={{ bgcolor: '#14532D', textTransform: 'none', fontWeight: 700, '&:hover': { bgcolor: '#166534' } }}
          >
            {saveOldStockMutation.isPending ? 'Saving...' : editingEntry ? 'Save Changes' : 'Add Stock'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* VIEW OLD STOCK MODAL */}
      <Dialog open={Boolean(viewingEntry)} onClose={() => setViewingEntry(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {viewingEntry?.opening_number}
        </DialogTitle>
        <DialogContent>
          {viewingEntry && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Item</Typography>
                <Typography variant="body2" fontWeight={700}>{viewingEntry.product_name || viewingEntry.material_name}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Warehouse</Typography>
                <Typography variant="body2" fontWeight={600}>{viewingEntry.location_name || 'Main Warehouse'}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Quantity</Typography>
                <Typography variant="body2" fontWeight={700}>{Number(viewingEntry.quantity)} {viewingEntry.unit_code}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Rate</Typography>
                <Typography variant="body2" fontWeight={600}>₹{Number(viewingEntry.rate || 0)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Value</Typography>
                <Typography variant="body2" fontWeight={700}>₹{Number(viewingEntry.value || 0).toLocaleString('en-IN')}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Date</Typography>
                <Typography variant="body2" fontWeight={600}>{viewingEntry.date}</Typography>
              </Box>
              {viewingEntry.reason && (
                <>
                  <Divider sx={{ my: 0.5 }} />
                  <Typography variant="caption" color="text.secondary">Reason</Typography>
                  <Typography variant="body2">{viewingEntry.reason}</Typography>
                </>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setViewingEntry(null)} sx={{ textTransform: 'none' }}>Close</Button>
          <Button
            variant="contained"
            startIcon={<EditOutlinedIcon />}
            onClick={() => {
              const e = viewingEntry!;
              setViewingEntry(null);
              openEditOldStock(e);
            }}
            sx={{ bgcolor: '#14532D', textTransform: 'none', '&:hover': { bgcolor: '#166534' } }}
          >
            Edit
          </Button>
        </DialogActions>
      </Dialog>

      {/* QUICK ADJUST MODAL */}
      <Dialog open={adjustOpen} onClose={() => setAdjustOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Adjust — {adjustItem?.item_name}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Warehouse Location"
              value={adjustLocation}
              onChange={(e) => {
                const locId = e.target.value;
                setAdjustLocation(locId);
                const locQty = adjustItem?.locations?.find((l) => l.location_id === locId)?.quantity ?? 0;
                setSystemQty(locQty);
                setPhysicalQty(locQty);
              }}
            >
              {locations.map((loc) => (
                <MenuItem key={loc.id} value={loc.id}>{loc.name}</MenuItem>
              ))}
            </TextField>

            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <TextField fullWidth size="small" label="System" disabled value={systemQty} />
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="New Qty"
                  value={physicalQty}
                  onChange={(e) => setPhysicalQty(parseFloat(e.target.value) || 0)}
                />
              </Grid>
            </Grid>

            <TextField
              fullWidth
              size="small"
              label="Reason"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setAdjustOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!adjustLocation || adjustMutation.isPending}
            onClick={() => adjustMutation.mutate()}
            sx={{ bgcolor: '#14532D', textTransform: 'none', fontWeight: 700, '&:hover': { bgcolor: '#166534' } }}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* TRANSFER MODAL */}
      <Dialog open={transferOpen} onClose={() => setTransferOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Transfer Stock</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Chip
                label="Product"
                clickable
                color={transferItemType === 'PRODUCT' ? 'primary' : 'default'}
                onClick={() => {
                  setTransferItemType('PRODUCT');
                  setTransferItemId('');
                }}
              />
              <Chip
                label="Material"
                clickable
                color={transferItemType === 'MATERIAL' ? 'primary' : 'default'}
                onClick={() => {
                  setTransferItemType('MATERIAL');
                  setTransferItemId('');
                }}
              />
            </Box>

            <TextField
              select
              fullWidth
              size="small"
              label={transferItemType === 'PRODUCT' ? 'Product' : 'Material'}
              value={transferItemId}
              onChange={(e) => setTransferItemId(e.target.value)}
            >
              {transferItemType === 'PRODUCT'
                ? products.map((p) => <MenuItem key={p.id} value={p.id}>{p.product_name}</MenuItem>)
                : materials.map((m) => <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}
            </TextField>

            <TextField select fullWidth size="small" label="From Warehouse" value={transferFrom} onChange={(e) => setTransferFrom(e.target.value)}>
              {locations.map((loc) => <MenuItem key={loc.id} value={loc.id}>{loc.name}</MenuItem>)}
            </TextField>

            <TextField select fullWidth size="small" label="To Warehouse" value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
              {locations.map((loc) => <MenuItem key={loc.id} value={loc.id}>{loc.name}</MenuItem>)}
            </TextField>

            <TextField
              fullWidth
              size="small"
              type="number"
              label="Quantity"
              slotProps={{ htmlInput: { min: 1, step: 'any' } }}
              value={transferQty}
              onChange={(e) => setTransferQty(parseFloat(e.target.value) || 0)}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setTransferOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!transferItemId || !transferFrom || !transferTo || transferFrom === transferTo || transferQty <= 0 || transferMutation.isPending}
            onClick={() => transferMutation.mutate()}
            sx={{ bgcolor: '#14532D', textTransform: 'none', fontWeight: 700, '&:hover': { bgcolor: '#166534' } }}
          >
            Transfer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
