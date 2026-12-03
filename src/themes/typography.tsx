// material-ui
import { Theme, TypographyVariantsOptions } from '@mui/material/styles';

// types
import { ThemeMode, FontFamily } from 'types/config';

// LippoLand Global Design System - skala mengikuti text style Figma "Inter/*"
// h1=Title 32, h2=Title 24, h3=Title 20, h4=Body 16, h5=Body 14, h6=Body 12 (Semibold/Medium)
const Typography = (theme: Theme, borderRadius: number, fontFamily: FontFamily): TypographyVariantsOptions => ({
  fontFamily,
  h6: {
    fontWeight: 500, // Inter/Body 12/Medium
    color: theme.palette.mode === ThemeMode.DARK ? theme.palette.grey[600] : theme.palette.grey[900],
    fontSize: '0.75rem',
    lineHeight: '16px'
  },
  h5: {
    fontSize: '0.875rem', // Inter/Body 14/Medium
    color: theme.palette.mode === ThemeMode.DARK ? theme.palette.grey[600] : theme.palette.grey[900],
    fontWeight: 500,
    lineHeight: '20px'
  },
  h4: {
    fontSize: '1rem', // Inter/Body 16/Semibold
    color: theme.palette.mode === ThemeMode.DARK ? theme.palette.grey[600] : theme.palette.grey[900],
    fontWeight: 600,
    lineHeight: '24px'
  },
  h3: {
    fontSize: '1.25rem', // Inter/Title 20/Semibold
    color: theme.palette.mode === ThemeMode.DARK ? theme.palette.grey[600] : theme.palette.grey[900],
    fontWeight: 600,
    lineHeight: '28px'
  },
  h2: {
    fontSize: '1.5rem', // Inter/Title 24/Semibold
    color: theme.palette.mode === ThemeMode.DARK ? theme.palette.grey[600] : theme.palette.grey[900],
    fontWeight: 600,
    lineHeight: '34px' // Figma Inter/Title 24: 34px (updated 2026-10-02)
  },
  h1: {
    fontSize: '2rem', // Inter/Title 32/Semibold
    color: theme.palette.mode === ThemeMode.DARK ? theme.palette.grey[600] : theme.palette.grey[900],
    fontWeight: 600,
    lineHeight: '42px'
  },
  subtitle1: {
    fontSize: '0.875rem', // Inter/Body 14/Medium
    fontWeight: 500,
    lineHeight: '20px',
    color: theme.palette.text.dark
  },
  subtitle2: {
    fontSize: '0.75rem', // Inter/Body 12/Regular
    fontWeight: 400,
    lineHeight: '16px',
    color: theme.palette.text.secondary
  },
  caption: {
    fontSize: '0.75rem', // Inter/Body 12/Regular
    color: theme.palette.text.secondary,
    fontWeight: 400,
    lineHeight: '16px'
  },
  body1: {
    fontSize: '0.875rem', // Inter/Body 14/Regular
    fontWeight: 400,
    lineHeight: '20px'
  },
  body2: {
    fontSize: '0.875rem', // Inter/Body 14/Regular
    letterSpacing: '0em',
    fontWeight: 400,
    lineHeight: '20px',
    color: theme.palette.text.primary
  },
  button: {
    fontSize: '0.875rem', // Inter/Body 14/Medium
    fontWeight: 500,
    lineHeight: '20px',
    textTransform: 'capitalize'
  },
  customInput: {
    marginTop: 1,
    marginBottom: 1
  },
  mainContent: {
    backgroundColor: theme.palette.mode === ThemeMode.DARK ? theme.palette.dark[800] : theme.palette.grey[100],
    width: '100%',
    minHeight: 'calc(100vh - 88px)',
    flexGrow: 1,
    padding: '20px',
    marginTop: '88px',
    marginRight: '20px',
    borderRadius: `${borderRadius}px`
  },
  menuCaption: {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: theme.palette.mode === ThemeMode.DARK ? theme.palette.grey[600] : theme.palette.grey[900],
    padding: '6px',
    textTransform: 'capitalize',
    marginTop: '10px'
  },
  subMenuCaption: {
    fontSize: '0.6875rem',
    fontWeight: 500,
    color: theme.palette.text.secondary,
    textTransform: 'capitalize'
  },
  commonAvatar: {
    cursor: 'pointer',
    borderRadius: '8px'
  },
  smallAvatar: {
    width: '22px',
    height: '22px',
    fontSize: '1rem'
  },
  mediumAvatar: {
    width: '34px',
    height: '34px',
    fontSize: '1.2rem'
  },
  largeAvatar: {
    width: '44px',
    height: '44px',
    fontSize: '1.5rem'
  }
});

export default Typography;
