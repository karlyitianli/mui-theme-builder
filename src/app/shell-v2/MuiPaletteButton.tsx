import { useEffect, useState } from 'react';
import { ClickAwayListener, IconButton, Paper, Popper, Tooltip } from '@mui/material';

import type { PreviewMode } from '../../state/editor-state.types';
import { MuiLogomark } from './MuiLogomark';
import { PaletteBrowser } from './PaletteBrowser';
import { shellBorderForMode } from './shell-border';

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
//
// The button reads as an outlined button (Karl, Dec 4, 2026): the
// shell's border and button radius, transparent background, the
// shell's standard hover gray, with the logomark inside; its hover
// tooltip reads 'MUI colors' while the descriptive aria-label
// ('Browse MUI palette for <label>') stays for accessibility. The
// button is 32 by 32 (Karl, Dec 5, 2026), matching the color value
// inputs' height, reached through padding alone: the 18px mark
// plus 6px of padding and the 1px border on each side. The
// tooltip opens above the button, not below. Its
// open state lives here, beside the button element that anchors the
// menu, so a row leaving the layout (its section collapsing) takes
// the state with it and the menu can never be orphaned the way the
// color picker could (see ColorRow's unmount cleanup).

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
      <Tooltip placement="top" title="MUI colors">
        <IconButton
          aria-expanded={open}
          aria-haspopup="true"
          aria-label={`Browse MUI palette for ${label}`}
          onClick={(event) => setAnchorEl(event.currentTarget)}
          size="small"
          sx={{
            bgcolor: 'transparent',
            border: shellBorderForMode(mode),
            borderRadius: '6px',
            flexShrink: 0,
            ml: 0.5,
            p: 0.75,
          }}
        >
          <MuiLogomark size={18} />
        </IconButton>
      </Tooltip>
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
