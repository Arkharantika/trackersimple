import { SyntheticEvent } from 'react';

// material-ui
import Box from '@mui/material/Box';
import Fade from '@mui/material/Fade';
import Grow from '@mui/material/Grow';
import Slide, { SlideProps } from '@mui/material/Slide';
import MuiSnackbar from '@mui/material/Snackbar';

// project import
import { dispatch, useSelector } from 'store';
import { closeSnackbar } from 'store/slices/snackbar';
import LippoToast, { LippoToastSeverity } from './LippoToast';

// types
import { KeyedObject } from 'types';

// assets
// animation function
function TransitionSlideLeft(props: SlideProps) {
  return <Slide {...props} direction="left" />;
}

function TransitionSlideUp(props: SlideProps) {
  return <Slide {...props} direction="up" />;
}

function TransitionSlideRight(props: SlideProps) {
  return <Slide {...props} direction="right" />;
}

function TransitionSlideDown(props: SlideProps) {
  return <Slide {...props} direction="down" />;
}

function GrowTransition(props: SlideProps) {
  return <Grow {...props} />;
}

// animation options
const animation: KeyedObject = {
  SlideLeft: TransitionSlideLeft,
  SlideUp: TransitionSlideUp,
  SlideRight: TransitionSlideRight,
  SlideDown: TransitionSlideDown,
  Grow: GrowTransition,
  Fade
};

// ==============================|| SNACKBAR ||============================== //

const Snackbar = () => {
  const snackbar = useSelector((state) => state.snackbar);
  const { actionButton, alert, anchorOrigin, close, description, message, open, size, title, transition, treatment, variant } = snackbar;

  const handleClose = (event: SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') {
      return;
    }
    dispatch(closeSnackbar());
  };

  return (
    <>
      {(variant === 'default' || variant === 'alert') && (
        <MuiSnackbar
          TransitionComponent={animation[transition]}
          anchorOrigin={anchorOrigin}
          open={open}
          // Toast v2.0: tanpa aksi hilang setelah 3–5 s (5 s); dengan aksi (Undo/Coba Lagi) menetap sampai pengguna bertindak
          autoHideDuration={actionButton ? null : 5000}
          onClose={handleClose}
        >
          {/* Transisi Snackbar (Fade/Slide/Grow) butuh anak yang bisa menerima ref; LippoToast komponen fungsi tanpa forwardRef,
              jadi dibungkus Box (meneruskan ref). Tanpa ini Snackbar global crash saat dibuka. */}
          <Box>
          <LippoToast
            actions={actionButton ? [{ label: 'Undo', onClick: () => dispatch(closeSnackbar()) }] : []}
            description={description}
            onClose={close === false ? undefined : () => dispatch(closeSnackbar())}
            severity={(alert.color === 'primary' ? 'info' : alert.color || 'info') as LippoToastSeverity}
            size={size}
            title={title || message}
            treatment={treatment || 'solid'}
          />
          </Box>
        </MuiSnackbar>
      )}
    </>
  );
};

export default Snackbar;
