import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Divider,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import CurrencyRupeeRoundedIcon from '@mui/icons-material/CurrencyRupeeRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { apiClient } from '../../api/client';
import { StatCard } from '../../components/common/StatCard';
import { LoadingState } from '../../components/common/LoadingState';
import { ExportActions } from '../../components/common/ExportActions';
import { exportToExcel, exportToPdf } from '../../utils/exportUtils';
import type { InventoryCatalogItem } from '../../types';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: async () => {
      const res = await apiClient.get('/dashboard/metrics/');
      return res.data?.data ?? res.data ?? {};
    },
    refetchInterval: 15000,
  });

  const { data: allItems = [] } = useQuery<InventoryCatalogItem[]>({
    queryKey: ['inventory-all-items'],
    queryFn: async () => {
      const res = await apiClient.get('/inventory/balances/all_items/');
      return Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.results || [];
    },
    refetchInterval: 20000,
  });

  if (isLoading || !data) {
    return (
      <Box sx={{ py: 2, width: '100%' }}>
        <LoadingState variant="cards" />
        <LoadingState variant="table" rows={5} />
      </Box>
    );
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};

  const revenueTrendData = (charts?.revenue_trend || []).map((m: any) => ({
    month: m.month,
    Sales: Number(m.sales || 0),
    Purchases: Number(m.purchases || 0),
  }));

  const lowStockList = allItems.filter(
    (it) => it.status === 'LOW_STOCK' || it.status === 'OUT_OF_STOCK'
  );

  const inStockCount = allItems.filter((it) => it.status === 'IN_STOCK').length;
  const totalSalesVal = Number(kpis.total_sales_revenue ?? kpis.sales_revenue ?? 0);
  const totalPurchaseVal = Number(kpis.total_purchase_value ?? kpis.purchase_spend ?? 0);
  const activeOrders = Number(kpis.pending_sales_orders ?? kpis.active_orders ?? 0);

  const handleExportSummary = (type: 'excel' | 'pdf') => {
    const rows = [
      { metric: 'Total Sales (Rs)', value: totalSalesVal.toFixed(2) },
      { metric: 'Total Purchases (Rs)', value: totalPurchaseVal.toFixed(2) },
      { metric: 'Total Items', value: allItems.length },
      { metric: 'In Stock Items', value: inStockCount },
      { metric: 'Low / Out of Stock Items', value: lowStockList.length },
      { metric: 'Active Orders', value: activeOrders },
    ];
    const cols = [
      { header: 'Metric', key: 'metric' },
      { header: 'Value', key: 'value' },
    ];
    if (type === 'excel') {
      exportToExcel('Dashboard_Summary', 'MDP Aroma Dashboard Summary', cols, rows);
    } else {
      exportToPdf('Dashboard_Summary', 'MDP Aroma Dashboard Summary', cols, rows, 'portrait');
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, width: '100%' }}>
      {/* Header + Quick Actions */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', md: 'center' },
          flexDirection: { xs: 'column', md: 'row' },
          gap: 1.5,
        }}
      >
        <Typography variant="h1" sx={{ fontSize: { xs: '1.35rem', sm: '1.55rem' }, fontWeight: 700, color: '#0F172A' }}>
          Dashboard
        </Typography>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            size="small"
            variant="contained"
            startIcon={<AddRoundedIcon />}
            onClick={() => navigate('/inventory')}
            sx={{ bgcolor: '#14532D', textTransform: 'none', fontWeight: 600, '&:hover': { bgcolor: '#166534' } }}
          >
            Add Stock
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ReceiptLongOutlinedIcon />}
            onClick={() => navigate('/sales/new')}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            New Sale
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ShoppingBagOutlinedIcon />}
            onClick={() => navigate('/purchases/new')}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            Purchase
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CalendarMonthOutlinedIcon />}
            onClick={() => navigate('/planning/new')}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            Plan
          </Button>
          <ExportActions
            onExportExcel={() => handleExportSummary('excel')}
            onExportPdf={() => handleExportSummary('pdf')}
          />
        </Stack>
      </Box>

      {/* KPI Cards Grid */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(1, 1fr)',
            sm: 'repeat(2, 1fr)',
            lg: 'repeat(4, 1fr)',
          },
          gap: 2,
        }}
      >
        <StatCard
          title="Sales"
          value={`₹${totalSalesVal.toLocaleString('en-IN')}`}
          icon={<CurrencyRupeeRoundedIcon />}
          iconColor="#16A34A"
          iconBg="#F0FDF4"
          onClick={() => navigate('/sales')}
        />
        <StatCard
          title="Purchases"
          value={`₹${totalPurchaseVal.toLocaleString('en-IN')}`}
          icon={<ShoppingBagOutlinedIcon />}
          iconColor="#D97706"
          iconBg="#FFFBEB"
          onClick={() => navigate('/purchases')}
        />
        <StatCard
          title="In Stock"
          value={inStockCount}
          icon={<CheckCircleOutlineRoundedIcon />}
          iconColor="#2563EB"
          iconBg="#EFF6FF"
          onClick={() => navigate('/inventory')}
        />
        <StatCard
          title="Low Stock Alerts"
          value={lowStockList.length}
          icon={<WarningAmberOutlinedIcon />}
          iconColor={lowStockList.length > 0 ? '#DC2626' : '#059669'}
          iconBg={lowStockList.length > 0 ? '#FEF2F2' : '#ECFDF5'}
          onClick={() => navigate('/inventory')}
        />
      </Box>

      {/* Chart & Low Stock Alert Panel */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '7fr 5fr' },
          gap: 2,
        }}
      >
        {/* Sales vs Purchases Chart */}
        <Card sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none' }}>
          <CardContent>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0F172A', mb: 2 }}>
              Sales vs Purchases
            </Typography>
            <Box sx={{ width: '100%', height: 290 }}>
              {revenueTrendData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                    <Tooltip
                      formatter={(val: any) => `₹${Number(val || 0).toLocaleString('en-IN')}`}
                    />
                    <Legend />
                    <Bar dataKey="Sales" fill="#16A34A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Purchases" fill="#D97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                  <Typography variant="body2">No data yet</Typography>
                </Box>
              )}
            </Box>
          </CardContent>
        </Card>

        {/* Low Stock Alert List */}
        <Card sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none', display: 'flex', flexDirection: 'column' }}>
          <CardContent sx={{ pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WarningAmberOutlinedIcon sx={{ color: '#DC2626', fontSize: 20 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0F172A' }}>
                Low Stock
              </Typography>
              <Chip
                label={lowStockList.length}
                size="small"
                color={lowStockList.length > 0 ? 'error' : 'success'}
                sx={{ fontWeight: 700, height: 22 }}
              />
            </Box>
            <Button
              size="small"
              endIcon={<ArrowForwardRoundedIcon fontSize="small" />}
              onClick={() => navigate('/inventory')}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Stock
            </Button>
          </CardContent>
          <Divider />
          <TableContainer sx={{ maxHeight: 280 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Item</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Stock</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Min</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {lowStockList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center" sx={{ py: 5, color: '#64748B' }}>
                      <Inventory2OutlinedIcon sx={{ fontSize: 30, color: '#CBD5E1', mb: 0.5, display: 'block', mx: 'auto' }} />
                      All stock levels OK
                    </TableCell>
                  </TableRow>
                ) : (
                  lowStockList.slice(0, 8).map((item) => (
                    <TableRow
                      key={item.id}
                      hover
                      onClick={() => navigate('/inventory')}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#0F172A' }}>
                          {item.item_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#64748B' }}>
                          {item.item_type === 'PRODUCT' ? 'Product' : 'Material'}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Chip
                          size="small"
                          label={`${item.usable_quantity} ${item.unit_code}`}
                          color={item.usable_quantity <= 0 ? 'error' : 'warning'}
                          sx={{ fontWeight: 700, height: 22 }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ color: '#64748B', fontSize: '0.8rem' }}>
                        {item.minimum_stock}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    </Box>
  );
};
