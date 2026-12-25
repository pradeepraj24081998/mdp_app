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
  Paper,
  Divider,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { apiClient } from '../../api/client';
import { PageHeader } from '../../components/common/PageHeader';
import { Material, Vendor } from '../../types';

interface LineItemForm {
  material: string;
  unit: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax: number;
}

export const PurchaseCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [vendor, setVendor] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [expectedDate, setExpectedDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const [paymentTerms, setPaymentTerms] = useState('Net 30');
  const [freight, setFreight] = useState<number>(0);
  const [notes, setNotes] = useState('');

  const [items, setItems] = useState<LineItemForm[]>([
    { material: '', unit: '', quantity: 1, unit_price: 0, discount: 0, tax: 0 },
  ]);

  const { data: vendors = [] } = useQuery<Vendor[]>({
    queryKey: ['vendors-list'],
    queryFn: async () => {
      const res = await apiClient.get('/vendors/');
      return Array.isArray(res.data.data) ? res.data.data : res.data.data.results || [];
    },
  });

  const { data: materials = [] } = useQuery<Material[]>({
    queryKey: ['materials-list'],
    queryFn: async () => {
      const res = await apiClient.get('/materials/');
      return Array.isArray(res.data.data) ? res.data.data : res.data.data.results || [];
    },
  });

  const unselectedMaterials = materials.filter((m) => !items.some((it) => it.material === m.id));
  const canAddMoreItems = unselectedMaterials.length > 0;

  const handleAddItem = () => {
    if (canAddMoreItems) {
      setItems([...items, { material: '', unit: '', quantity: 1, unit_price: 0, discount: 0, tax: 0 }]);
    }
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== idx));
    } else {
      setItems([{ material: '', unit: '', quantity: 1, unit_price: 0, discount: 0, tax: 0 }]);
    }
  };

  const handleMaterialChange = (idx: number, matId: string) => {
    const mat = materials.find((m) => m.id === matId);
    const updated = [...items];
    updated[idx] = {
      ...updated[idx],
      material: matId,
      unit: mat?.unit || '',
    };
    setItems(updated);
  };

  const handleItemFieldChange = (idx: number, field: keyof LineItemForm, val: number) => {
    const updated = [...items];
    updated[idx] = {
      ...updated[idx],
      [field]: val,
    };
    setItems(updated);
  };

  const subtotal = items.reduce((acc, it) => acc + (it.quantity * it.unit_price) - it.discount, 0);
  const totalTax = items.reduce((acc, it) => acc + Number(it.tax || 0), 0);
  const grandTotal = Math.max(0, subtotal + totalTax + Number(freight || 0));

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        vendor,
        purchase_date: purchaseDate,
        expected_date: expectedDate,
        payment_terms: paymentTerms,
        freight: Number(freight),
        notes,
        items: items.map((it) => ({
          material: it.material,
          unit: it.unit,
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
          discount: Number(it.discount),
          tax: Number(it.tax),
        })),
      };
      const res = await apiClient.post('/purchases/', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      navigate('/purchases');
    },
    onError: (err: any) => {
      const errMsg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        (typeof err?.response?.data === 'object' ? JSON.stringify(err.response.data) : null) ||
        err?.message ||
        'Failed to create purchase order';
      alert(`Error creating purchase order: ${errMsg}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) {
      alert('Please select a vendor');
      return;
    }
    if (items.some((i) => !i.material)) {
      alert('Please select materials for all items');
      return;
    }
    if (items.some((i) => Number(i.quantity) <= 0)) {
      alert('Quantity must be greater than 0');
      return;
    }
    if (items.some((i) => Number(i.unit_price) <= 0)) {
      alert('Unit rate must be greater than ₹0');
      return;
    }
    createMutation.mutate();
  };

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader
        title="New Purchase Order"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate('/purchases')}
            sx={{ textTransform: 'none', borderRadius: '8px' }}
          >
            Back
          </Button>
        }
      />

      <form onSubmit={handleSubmit}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Vendor & Terms */}
          <Card sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, color: '#0F172A' }}>
                Vendor & Terms
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Vendor / Supplier"
                    required
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                  >
                    {vendors.map((v) => (
                      <MenuItem key={v.id} value={v.id}>
                        {v.vendor_name} ({v.vendor_code})
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Payment Terms"
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Purchase Date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Expected Date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Notes"
                    placeholder="Optional purchase notes"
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
                  disabled={!canAddMoreItems}
                  sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px' }}
                >
                  Add Item
                </Button>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {items.map((it, idx) => {
                  const lineTotal = Math.max(0, (it.quantity * it.unit_price) - it.discount + Number(it.tax || 0));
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
                            label={`Material #${idx + 1}`}
                            required
                            value={it.material}
                            onChange={(e) => handleMaterialChange(idx, e.target.value)}
                            sx={{ bgcolor: '#FFFFFF' }}
                          >
                            {materials
                              .filter((m) => m.id === it.material || !items.some((other, i) => i !== idx && other.material === m.id))
                              .map((m) => (
                                <MenuItem key={m.id} value={m.id}>
                                  {m.name} ({m.material_code})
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
                            slotProps={{ htmlInput: { min: 0.01, step: 'any' } }}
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
                            value={it.unit_price}
                            onChange={(e) => handleItemFieldChange(idx, 'unit_price', parseFloat(e.target.value) || 0)}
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
                            disabled={items.length <= 1 && !it.material}
                            sx={{ color: items.length > 1 || it.material ? '#EF4444' : '#CBD5E1' }}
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
                  <Box sx={{ display: 'flex', gap: { xs: 2, sm: 3 }, flexWrap: 'wrap', alignItems: 'center' }}>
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
                        Tax
                      </Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        +₹{totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </Typography>
                    </Box>
                    <TextField
                      size="small"
                      type="number"
                      label="Freight (₹)"
                      sx={{ width: 130 }}
                      slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                      value={freight}
                      onChange={(e) => setFreight(parseFloat(e.target.value) || 0)}
                    />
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
                  <Box sx={{ display: 'flex', gap: 1.5, justifyContent: { xs: 'stretch', md: 'flex-end' } }}>
                    <Button
                      variant="outlined"
                      onClick={() => navigate('/purchases')}
                      sx={{ textTransform: 'none', fontWeight: 600, flex: { xs: 1, md: 'initial' }, px: 3 }}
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
                        flex: { xs: 1, md: 'initial' },
                        px: 4,
                        '&:hover': { bgcolor: '#166534' },
                      }}
                    >
                      {createMutation.isPending ? 'Saving...' : 'Save Purchase Order'}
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
