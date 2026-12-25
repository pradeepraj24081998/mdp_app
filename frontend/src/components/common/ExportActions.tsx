import React from 'react';
import { Button, Box } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';

interface ExportActionsProps {
  onExportExcel?: () => void;
  onExportPdf?: () => void;
  onExportInvoice?: () => void;
  onExportQuotation?: () => void;
  disabled?: boolean;
  size?: 'small' | 'medium';
}

export const ExportActions: React.FC<ExportActionsProps> = ({
  onExportExcel,
  onExportPdf,
  onExportInvoice,
  onExportQuotation,
  disabled = false,
  size = 'small',
}) => {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      {onExportExcel && (
        <Button
          size={size}
          variant="outlined"
          disabled={disabled}
          startIcon={<FileDownloadOutlinedIcon fontSize="small" />}
          onClick={onExportExcel}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            borderColor: '#CBD5E1',
            color: '#166534',
            bgcolor: '#F0FDF4',
            '&:hover': { bgcolor: '#DCFCE7', borderColor: '#86EFAC' },
          }}
        >
          Excel
        </Button>
      )}
      {onExportPdf && (
        <Button
          size={size}
          variant="outlined"
          disabled={disabled}
          startIcon={<PictureAsPdfOutlinedIcon fontSize="small" />}
          onClick={onExportPdf}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            borderColor: '#CBD5E1',
            color: '#991B1B',
            bgcolor: '#FEF2F2',
            '&:hover': { bgcolor: '#FEE2E2', borderColor: '#FCA5A5' },
          }}
        >
          PDF
        </Button>
      )}
      {onExportQuotation && (
        <Button
          size={size}
          variant="outlined"
          disabled={disabled}
          startIcon={<DescriptionOutlinedIcon fontSize="small" />}
          onClick={onExportQuotation}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            borderColor: '#CBD5E1',
            color: '#1E40AF',
            bgcolor: '#EFF6FF',
            '&:hover': { bgcolor: '#DBEAFE', borderColor: '#93C5FD' },
          }}
        >
          Quotation
        </Button>
      )}
      {onExportInvoice && (
        <Button
          size={size}
          variant="outlined"
          disabled={disabled}
          startIcon={<ReceiptLongOutlinedIcon fontSize="small" />}
          onClick={onExportInvoice}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            borderColor: '#CBD5E1',
            color: '#92400E',
            bgcolor: '#FFFBEB',
            '&:hover': { bgcolor: '#FEF3C7', borderColor: '#FCD34D' },
          }}
        >
          Invoice
        </Button>
      )}
    </Box>
  );
};
