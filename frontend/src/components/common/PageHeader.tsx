import React from 'react';
import { Box, Typography } from '@mui/material';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  action,
}) => {
  return (
    <Box
      sx={{
        mb: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 1.5,
      }}
    >
      <Typography
        variant="h1"
        sx={{
          fontSize: { xs: '1.25rem', sm: '1.45rem' },
          fontWeight: 700,
          color: '#0F172A',
          letterSpacing: '-0.02em',
        }}
      >
        {title}
      </Typography>
      {action && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {action}
        </Box>
      )}
    </Box>
  );
};
