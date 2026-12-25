import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  Paper,
  Slide,
  Typography,
} from '@mui/material';
import InstallMobileRoundedIcon from '@mui/icons-material/InstallMobileRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'mdp_pwa_install_dismissed_at';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const checkStandalone = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true;
      setIsInstalled(standalone);
    };
    checkStandalone();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstalled(true);
      return true;
    }
    return false;
  };

  return {
    canInstall: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    installApp,
  };
}

export const PwaInstallPrompt: React.FC = () => {
  const { canInstall, isInstalled, installApp } = usePwaInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      const ts = localStorage.getItem(DISMISS_KEY);
      if (!ts) return false;
      // Re-show after 24 hours
      return Date.now() - Number(ts) < 24 * 60 * 60 * 1000;
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    const ok = await installApp();
    if (ok) {
      setDismissed(true);
    }
  };

  if (!canInstall || isInstalled || dismissed) return null;

  return (
    <Slide direction="up" in mountOnEnter unmountOnExit>
      <Paper
        elevation={6}
        sx={{
          position: 'fixed',
          bottom: { xs: 14, sm: 20 },
          right: { xs: 14, sm: 20 },
          left: { xs: 14, sm: 'auto' },
          zIndex: (theme) => theme.zIndex.snackbar + 2,
          maxWidth: { xs: 'none', sm: 360 },
          p: 1.5,
          borderRadius: '12px',
          border: '1px solid #BBF7D0',
          backgroundColor: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          boxShadow: '0 14px 36px rgba(20, 83, 45, 0.16)',
        }}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '10px',
            backgroundColor: '#ECFDF5',
            color: '#14532D',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <InstallMobileRoundedIcon fontSize="small" />
        </Box>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }}>
            Install MDP Aroma App
          </Typography>
          <Typography variant="caption" sx={{ color: '#64748B', display: 'block' }}>
            Quick access on desktop & mobile
          </Typography>
        </Box>
        <Button
          size="small"
          variant="contained"
          onClick={handleInstall}
          sx={{
            bgcolor: '#14532D',
            textTransform: 'none',
            fontWeight: 700,
            px: 1.6,
            borderRadius: '8px',
            whiteSpace: 'nowrap',
            '&:hover': { bgcolor: '#166534' },
          }}
        >
          Install
        </Button>
        <IconButton size="small" onClick={handleDismiss} sx={{ color: '#94A3B8' }}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Paper>
    </Slide>
  );
};
