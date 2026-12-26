import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
  TextField,
  Button,
  MenuItem,
  IconButton,
  Divider,
  Paper,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import { apiClient } from '../../api/client';
import { PageHeader } from '../../components/common/PageHeader';
import { Customer, Product } from '../../types';
import { generateQuotationPdf } from '../../utils/exportUtils';
import { generateInvoicePdf } from '../../utils/generateInvoicePdf';

interface SalesItemForm {
  product: string;
  quantity: number;
  rate: number;
  discount: number;
  tax: number;
}

export const SalesOrderCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [customer, setCustomer] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [deliveryDate, setDeliveryDate] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]
  );
  const [paymentType, setPaymentType] = useState('CREDIT');
  const [notes, setNotes] = useState('');

  const [items, setItems] = useState<SalesItemForm[]>([
    { product: '', quantity: 1, rate: 0, discount: 0, tax: 0 },
  ]);

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ['customers-list'],
    queryFn: async () => {
      const res = await apiClient.get('/customers/');
      return Array.isArray(res.data.data) ? res.data.data : res.data.data.results || [];
    },
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['products-list'],
    queryFn: async () => {
      const res = await apiClient.get('/products/');
      return Array.isArray(res.data.data) ? res.data.data : res.data.data.results || [];
    },
  });

  const handleAddItem = () => {
    setItems([...items, { product: '', quantity: 1, rate: 0, discount: 0, tax: 0 }]);
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== idx));
    }
  };

  const handleProductChange = (idx: number, prodId: string) => {
    const prod = products.find((p) => p.id === prodId);
    const updated = [...items];
    updated[idx] = {
      ...updated[idx],
      product: prodId,
      rate: Number(prod?.selling_price || 0),
    };
    setItems(updated);
  };

  const handleItemFieldChange = (idx: number, field: keyof SalesItemForm, val: number) => {
    const updated = [...items];
    updated[idx] = {
      ...updated[idx],
      [field]: val,
    };
    setItems(updated);
  };

  const subtotal = items.reduce((acc, it) => acc + (it.quantity * it.rate) - it.discount, 0);
  const totalTax = items.reduce((acc, it) => acc + Number(it.tax || 0), 0);
  const grandTotal = Math.max(0, subtotal + totalTax);

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        customer,
        order_date: orderDate,
        delivery_date: deliveryDate,
        payment_type: paymentType,
        notes,
        items: items.map((it) => ({
          product: it.product,
          quantity: Number(it.quantity),
          rate: Number(it.rate),
          discount: Number(it.discount),
          tax: Number(it.tax),
        })),
      };
      const res = await apiClient.post('/sales/orders/', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-orders'] });
      navigate('/sales');
    },
    onError: (err: any) => {
      const errMsg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        (typeof err?.response?.data === 'object' ? JSON.stringify(err.response.data) : null) ||
        err?.message ||
        'Failed to create sales order';
      alert(`Error creating sales order: ${errMsg}`);
    },
  });

  const handleBuildPreviewData = () => {
    const cust = customers.find((c) => c.id === customer);
    return {
      id: 'preview',
      sales_order_number: 'DRAFT',
      customer,
      customer_name: cust?.name || 'Customer',
      customer_code: cust?.customer_code || '',
      order_date: orderDate,
      delivery_date: deliveryDate,
      payment_type: paymentType,
      status: 'DRAFT',
      subtotal,
      discount: 0,
      tax: totalTax,
      grand_total: grandTotal,
      notes,
      items: items.map((it) => {
        const p = products.find((x) => x.id === it.product);
        return {
          product: it.product,
          product_name: p?.product_name || 'Product',
          product_code: p?.product_code || '',
          quantity: it.quantity,
          rate: it.rate,
          discount: it.discount,
          tax: it.tax,
          total: Math.max(0, (it.quantity * it.rate) - it.discount + Number(it.tax || 0)),
        };
      }),
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) {
      alert('Please select a customer');
      return;
    }
    if (items.some((i) => !i.product)) {
      alert('Please select a product for every row');
      return;
    }
    createMutation.mutate();
  };

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader
        title="New Sales Order"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate('/sales')}
            sx={{ textTransform: 'none', borderRadius: '8px' }}
          >
            Back
          </Button>
        }
      />

      <form onSubmit={handleSubmit}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Customer & Order Info */}
          <Card sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, color: '#0F172A' }}>
                Customer & Terms
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Customer / Dealer"
                    required
                    value={customer}
                    onChange={(e) => setCustomer(e.target.value)}
                  >
                    {customers.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name} ({c.customer_code})
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Payment Terms"
                    value={paymentType}
                    onChange={(e) => setPaymentType(e.target.value)}
                  >
                    <MenuItem value="ADVANCE">Advance Full Payment</MenuItem>
                    <MenuItem value="PARTIAL_ADVANCE">Partial Advance</MenuItem>
                    <MenuItem value="CREDIT">Dealer Credit Term</MenuItem>
                    <MenuItem value="CASH_ON_DELIVERY">Cash on Delivery (COD)</MenuItem>
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Order Date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Delivery Date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Notes"
                    placeholder="Optional dispatch notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          {/* Full-Width Responsive Order Items */}
          <Card sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0F172A' }}>
                  Order Items ({items.length})
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={handleAddItem}
                  sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px' }}
                >
                  Add Product
                </Button>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {items.map((it, idx) => {
                  const lineTotal = Math.max(0, (it.quantity * it.rate) - it.discount + Number(it.tax || 0));
                  return (
                    <Paper
                      key={idx}
                      elevation={0}
                      sx={{
                        p: { xs: 1.5, sm: 2 },
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        bgcolor: '#F8FAFC',
                      }}
                    >
                      <Grid container spacing={1.5} alignItems="center">
                        <Grid size={{ xs: 12, md: 4 }}>
                          <TextField
                            select
                            fullWidth
                            size="small"
                            label={`Product #${idx + 1}`}
                            required
                            value={it.product}
                            onChange={(e) => handleProductChange(idx, e.target.value)}
                            sx={{ bgcolor: '#FFFFFF' }}
                          >
                            {products.map((p) => (
                              <MenuItem key={p.id} value={p.id}>
                                {p.product_name} ({p.product_code})
                              </MenuItem>
                            ))}
                          </TextField>
                        </Grid>

                        <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
                          <TextField
                            fullWidth
                            type="number"
                            size="small"
                            label="Qty"
                            slotProps={{ htmlInput: { min: 1, step: 'any' } }}
                            value={it.quantity}
                            onChange={(e) => handleItemFieldChange(idx, 'quantity', parseFloat(e.target.value) || 0)}
                            sx={{ bgcolor: '#FFFFFF' }}
                          />
                        </Grid>

                        <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
                          <TextField
                            fullWidth
                            type="number"
                            size="small"
                            label="Rate (₹)"
                            slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                            value={it.rate}
                            onChange={(e) => handleItemFieldChange(idx, 'rate', parseFloat(e.target.value) || 0)}
                            sx={{ bgcolor: '#FFFFFF' }}
                          />
                        </Grid>

                        <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
                          <TextField
                            fullWidth
                            type="number"
                            size="small"
                            label="Discount (₹)"
                            slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                            value={it.discount}
                            onChange={(e) => handleItemFieldChange(idx, 'discount', parseFloat(e.target.value) || 0)}
                            sx={{ bgcolor: '#FFFFFF' }}
                          />
                        </Grid>

                        <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
                          <TextField
                            fullWidth
                            type="number"
                            size="small"
                            label="GST / Tax (₹)"
                            slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                            value={it.tax}
                            onChange={(e) => handleItemFieldChange(idx, 'tax', parseFloat(e.target.value) || 0)}
                            sx={{ bgcolor: '#FFFFFF' }}
                          />
                        </Grid>

                        <Grid size={{ xs: 10, md: 1.5 }}>
                          <Box sx={{ textAlign: { xs: 'left', md: 'right' } }}>
                            <Typography variant="caption" sx={{ color: '#64748B', display: 'block', lineHeight: 1 }}>
                              Total
                            </Typography>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: '#0F172A', mt: 0.4 }}>
                              ₹{lineTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </Typography>
                          </Box>
                        </Grid>

                        <Grid size={{ xs: 2, md: 0.5 }} sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <IconButton
                            size="small"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={items.length <= 1}
                            sx={{ color: items.length > 1 ? '#EF4444' : '#CBD5E1' }}
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Grid>
                      </Grid>
                    </Paper>
                  );
                })}
              </Box>
            </CardContent>
          </Card>

          {/* Summary & Submit Bar */}
          <Card sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, md: 7 }}>
                  <Box sx={{ display: 'flex', gap: { xs: 2, sm: 4 }, flexWrap: 'wrap' }}>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#64748B', display: 'block' }}>
                        Subtotal
                      </Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        ₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#64748B', display: 'block' }}>
                        GST / Tax
                      </Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        +₹{totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </Typography>
                    </Box>
                    <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', sm: 'block' } }} />
                    <Box>
                      <Typography variant="caption" sx={{ color: '#64748B', display: 'block' }}>
                        Grand Total
                      </Typography>
                      <Typography variant="h5" sx={{ fontWeight: 800, color: '#14532D' }}>
                        ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </Typography>
                    </Box>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, md: 5 }}>
                  <Box sx={{ display: 'flex', gap: 1, justifyContent: { xs: 'stretch', md: 'flex-end' }, flexWrap: 'wrap' }}>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<DescriptionOutlinedIcon />}
                      disabled={!customer || items.some((i) => !i.product)}
                      onClick={() => generateQuotationPdf(handleBuildPreviewData())}
                      sx={{ textTransform: 'none', fontWeight: 600, color: '#1E40AF', borderColor: '#93C5FD', bgcolor: '#EFF6FF' }}
                    >
                      Quotation
                    </Button>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<PictureAsPdfOutlinedIcon />}
                      disabled={!customer || items.some((i) => !i.product)}
                      onClick={() => generateInvoicePdf(handleBuildPreviewData())}
                      sx={{ textTransform: 'none', fontWeight: 600, color: '#92400E', borderColor: '#FCD34D', bgcolor: '#FFFBEB' }}
                    >
                      Invoice
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => navigate('/sales')}
                      sx={{ textTransform: 'none', fontWeight: 600, px: 2 }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="contained"
                      disabled={createMutation.isPending}
                      sx={{
                        bgcolor: '#14532D',
                        textTransform: 'none',
                        fontWeight: 700,
                        px: 3,
                        '&:hover': { bgcolor: '#166534' },
                      }}
                    >
                      {createMutation.isPending ? 'Saving...' : 'Save Order'}
                    </Button>
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Box>
      </form>
    </Box>
  );
};
