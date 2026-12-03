import NextLink from 'next/link';

// project imports
import { DASHBOARD_PATH } from 'config';
import Logo from 'ui-component/Logo';

// ==============================|| MAIN LOGO ||============================== //

const LogoSection = ({ inverse = false }: { inverse?: boolean }) => (
  <NextLink href={DASHBOARD_PATH} aria-label="theme logo">
    <Logo inverse={inverse} />
  </NextLink>
);

export default LogoSection;
