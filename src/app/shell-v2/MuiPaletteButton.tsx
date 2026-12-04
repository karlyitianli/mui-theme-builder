import { useEffect, useState } from 'react';
import { ClickAwayListener, IconButton, Paper, Popper } from '@mui/material';

import type { PreviewMode } from '../../state/editor-state.types';
import { MuiLogomark } from './MuiLogomark';
import { PaletteBrowser } from './PaletteBrowser';

// The per-row MUI palette button (task 3.8): a small icon button
// carrying the MUI logomark, sitting to the right of a color row's
// value input. Clicking it opens a palette menu for that row, the
// same searchable PaletteBrowser the color picker's own toggle
// carries (task 3.3), in a popover of its own; the button never opens
// the color picker. Picking a swatch hands the hex to the row, whose
// commit stores it as one undoable edit exactly like a picker commit,
// and closes the menu. The button and menu are builder chrome: they
// render in the shell theme, and only the picked hex enters the
// edited theme.

interface MuiPaletteButtonProps {
  label: string;
  mode: PreviewMode;
  onPick: (hex: string) => void;
}

export function MuiPaletteButton({ label, mode, onPick }: MuiPaletteButtonProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = anchorEl !== null;

  const close = () => setAnchorEl(null);

  // Popper has no built-in Esc handling, so listen for it directly,
  // the ColorPicker pattern.
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open ]);

  const handlePick = (hex: string) => {
    onPick(hex);
    close();
  };

  return (
    <>
      <IconButton
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Browse MUI palette for ${label}`}
        onClick={(event) => setAnchorEl(event.currentTarget)}
        size="small"
        sx={{ flexShrink: 0, ml: 0.5, p: 0.5 }}
        title={`Browse MUI palette for ${label}`}
      >
        <MuiLogomark size={18} />
      </IconButton>
      {open && anchorEl && (
        <Popper
          anchorEl={anchorEl}
          modifiers={[{ name: 'offset', options: { offset: [0, 8] } }]}
          open
          placement="bottom-end"
          sx={{ zIndex: 1300 }}
        >
          <ClickAwayListener onClickAway={close}>
            <Paper elevation={8} sx={{ borderRadius: '8px', p: 1.5, width: 288 }}>
              <PaletteBrowser label={label} mode={mode} onPick={handlePick} topMargin={false} />
            </Paper>
          </ClickAwayListener>
        </Popper>
      )}
    </>
  );
}
