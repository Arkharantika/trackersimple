'use client';
import {
  CaretRight as IconCaretRight,
  House as IconHouse,
  LineVertical as IconLineVertical,
  TreeStructure as IconTreeStructure
} from '@phosphor-icons/react';
import { CSSProperties, ReactElement, useEffect, useState } from 'react';

// next
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// material-ui
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import MuiBreadcrumbs from '@mui/material/Breadcrumbs';

// project import
import navigation from 'menu-items';
import { DASHBOARD_PATH } from 'config';
import { findTrail, landingUrl } from './breadcrumbTrail';

// assets

// types
import { NavItemType, OverrideIcon } from 'types';

interface BreadcrumbLinkProps {
  title: string;
  to?: string;
  icon?: string | OverrideIcon;
}

// ==============================|| BREADCRUMBS TITLE ||============================== //

const BTitle = ({ title }: { title: string }) => {
  return (
    <Grid item>
      <Typography variant="h3" sx={{ fontWeight: 500 }}>
        {title}
      </Typography>
    </Grid>
  );
};

// ==============================|| BREADCRUMBS ||============================== //

export interface BreadCrumbSxProps extends CSSProperties {
  mb?: string;
  bgcolor?: string;
}

interface Props {
  card?: boolean;
  custom?: boolean;
  divider?: boolean;
  heading?: string;
  icon?: boolean;
  icons?: boolean;
  links?: BreadcrumbLinkProps[];
  maxItems?: number;
  rightAlign?: boolean;
  separator?: OverrideIcon;
  title?: boolean;
  titleBottom?: boolean;
  sx?: BreadCrumbSxProps;
}

const Breadcrumbs = ({
  card,
  custom = false,
  divider = false,
  heading,
  icon = false,
  icons,
  links,
  maxItems,
  rightAlign = true,
  separator = IconCaretRight,
  title = false,
  titleBottom,
  sx,
  ...others
}: Props) => {
  const theme = useTheme();
  const pathname = usePathname();
  const [main, setMain] = useState<NavItemType | undefined>();
  const [item, setItem] = useState<NavItemType>();

  const iconSX = {
    marginRight: 6,
    marginTop: -2,
    width: '1rem',
    height: '1rem',
    color: theme.palette.secondary.main
  };

  // Figma Breadcrumb (58:9192): teks 14/20 Regular Black/700 (#6C7583), semua level sama; tinggi 22 (py 1), gap 8, caret 12
  const linkSX = {
    display: 'flex',
    color: 'var(--color-text-secondary)',
    fontSize: '0.875rem',
    lineHeight: '20px',
    py: '1px',
    fontWeight: 400,
    textDecoration: 'none',
    alignContent: 'center',
    alignItems: 'center',
    // leluhur = link (Figma Breadcrumb: default, hover, pressed, fokus terlihat)
    '&:hover': { color: 'var(--color-mahogany-700)' },
    '&:focus-visible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: 2, borderRadius: '4px' }
  };

  let customLocation = pathname;

  useEffect(() => {
    navigation?.items?.map((menu: NavItemType) => {
      if (menu.type && menu.type === 'group') {
        if (menu?.url && menu.url === customLocation) {
          setMain(menu);
          setItem(menu);
        } else {
          getCollapse(menu as { children: NavItemType[]; type?: string });
        }
      }
      return false;
    });
  });

  // set active item state
  const getCollapse = (menu: NavItemType) => {
    if (!custom && menu.children) {
      menu.children.filter((collapse: NavItemType) => {
        if (collapse.type && collapse.type === 'collapse') {
          getCollapse(collapse as { children: NavItemType[]; type?: string });
          if (collapse.url === customLocation) {
            setMain(collapse);
            setItem(collapse);
          }
        } else if (collapse.type && collapse.type === 'item') {
          if (
            customLocation === collapse.url ||
            (collapse.url && collapse.url !== '/' && customLocation.startsWith(`${collapse.url}/`))
          ) {
            setMain(menu);
            setItem(collapse);
          }
        }
        return false;
      });
    }
  };

  // item separator
  const SeparatorIcon = separator!;
  const separatorIcon = separator ? <SeparatorIcon size="12px" color="var(--color-black-800)" /> /* v2.0 (58:9196): caret sewarna teks #6C7583 (Dark #C4C4C4) */ : <IconLineVertical size="16px" />;

  // Semua leluhur (collapse) dari menu-items, masing-masing link ke halamannya atau halaman pertama di bawahnya.
  const trail = findTrail(navigation?.items, pathname);
  const ancestorLinks = (trail ?? []).slice(0, -1).map((node) => {
    const href = landingUrl(node);
    return (
      <Typography key={node.id} {...(href && { component: Link, href })} variant="subtitle1" sx={linkSX} color="text.secondary">
        {node.title}
      </Typography>
    );
  });

  let mainContent;
  let itemContent;
  let breadcrumbContent: ReactElement = <Typography />;
  let itemTitle: NavItemType['title'] = '';
  let CollapseIcon;
  let ItemIcon;

  // collapse item
  if (main && main.type === 'collapse') {
    CollapseIcon = main.icon ? main.icon : IconTreeStructure;
    mainContent = (
      <Typography
        {...(main.url && { component: Link, href: main.url })}
        variant="subtitle1"
        sx={linkSX}
        color={window.location.pathname === main.url ? 'text.primary' : 'text.secondary'}
      >
        {icons && <CollapseIcon style={iconSX} />}
        {main.title}
      </Typography>
    );
  }

  if (!custom && main && main.type === 'collapse' && main.breadcrumbs === true) {
    breadcrumbContent = (
      <Card sx={{ mb: '20px', bgcolor: 'transparent', boxShadow: 'none', ...sx }} {...others}>
        <Box sx={{ p: 0 }}>
          <Grid
            container
            direction={rightAlign ? 'row' : 'column'}
            justifyContent={rightAlign ? 'space-between' : 'flex-start'}
            alignItems={rightAlign ? 'center' : 'flex-start'}
            spacing={1}
          >
            {title && !titleBottom && <BTitle title={main.title as string} />}
            <Grid item>
              <MuiBreadcrumbs
                aria-label="breadcrumb"
                maxItems={maxItems || 8}
                separator={separatorIcon}
                sx={{ '& .MuiBreadcrumbs-separator': { width: 12, ml: 1, mr: 1 }, '& .MuiBreadcrumbs-ol': { flexWrap: 'nowrap' }, '& .MuiBreadcrumbs-li': { whiteSpace: 'nowrap' } }}
              >
                <Typography component={Link} href={DASHBOARD_PATH} color="textSecondary" variant="subtitle1" sx={linkSX}>
                  {icons && <IconHouse style={iconSX} />}
                  {icon && !icons && <IconHouse style={{ ...iconSX, marginRight: 0 }} />}
                  {(!icon || icons) && 'ParadisaLand'}
                </Typography>
                {mainContent}
              </MuiBreadcrumbs>
            </Grid>
            {title && titleBottom && <BTitle title={main.title as string} />}
          </Grid>
        </Box>
        {card === false && divider !== false && <Divider sx={{ mt: 2 }} />}
      </Card>
    );
  }

  // items
  if ((item && item.type === 'item') || (item?.type === 'group' && item?.url) || custom) {
    itemTitle = item?.title;
    const isSubRoute = Boolean(item?.url && item.url !== '/' && pathname.startsWith(`${item.url}/`));

    ItemIcon = item?.icon ? item.icon : IconTreeStructure;
    itemContent = isSubRoute ? (
      <Typography component={Link} href={item!.url!} variant="subtitle1" sx={linkSX} color="text.secondary">
        {icons && <ItemIcon style={iconSX} />}
        {itemTitle}
      </Typography>
    ) : (
      <Typography variant="subtitle1" aria-current="page" sx={{ ...linkSX }}>
        {icons && <ItemIcon style={iconSX} />}
        {itemTitle}
      </Typography>
    );

    let tempContent = (
      <MuiBreadcrumbs
        aria-label="breadcrumb"
        maxItems={maxItems || 8}
        separator={separatorIcon}
        sx={{ '& .MuiBreadcrumbs-separator': { width: 12, ml: 1, mr: 1 }, '& .MuiBreadcrumbs-ol': { flexWrap: 'nowrap' }, '& .MuiBreadcrumbs-li': { whiteSpace: 'nowrap' } }}
      >
        <Typography component={Link} href={DASHBOARD_PATH} color="textSecondary" variant="subtitle1" sx={linkSX}>
          {icons && <IconHouse style={iconSX} />}
          {icon && !icons && <IconHouse style={{ ...iconSX, marginRight: 0 }} />}
          {(!icon || icons) && 'ParadisaLand'}
        </Typography>
        {ancestorLinks.length > 0 ? ancestorLinks : mainContent}
        {itemContent}
        {isSubRoute && (
          <Typography variant="subtitle1" aria-current="page" sx={{ ...linkSX, color: 'var(--color-text-primary)', fontWeight: 500 }}>
            Detail
          </Typography>
        )}
      </MuiBreadcrumbs>
    );

    if (custom && links && links?.length > 0) {
      tempContent = (
        <MuiBreadcrumbs
          aria-label="breadcrumb"
          maxItems={maxItems || 8}
          separator={separatorIcon}
          sx={{ '& .MuiBreadcrumbs-separator': { width: 12, ml: 1, mr: 1 }, '& .MuiBreadcrumbs-ol': { flexWrap: 'nowrap' }, '& .MuiBreadcrumbs-li': { whiteSpace: 'nowrap' } }}
        >
          {links?.map((link: BreadcrumbLinkProps, index: number) => {
            CollapseIcon = link.icon ? link.icon : IconTreeStructure;

            return (
              <Typography
                key={index}
                {...(!link.to && { 'aria-current': 'page' as const })}
                {...(link.to && { component: Link, href: link.to })}
                variant="subtitle1"
                sx={linkSX}
                color={!link.to ? 'text.primary' : 'text.secondary'}
              >
                {link.icon && <CollapseIcon style={iconSX} />}
                {link.title}
              </Typography>
            );
          })}
        </MuiBreadcrumbs>
      );
    }

    // main
    if (item?.breadcrumbs !== false || custom) {
      breadcrumbContent = (
        <Card sx={{ mb: '20px', bgcolor: 'transparent', boxShadow: 'none', ...sx }} {...others}>
          <Box sx={{ p: 0 }}>
            <Grid
              container
              direction={rightAlign ? 'row' : 'column'}
              justifyContent={rightAlign ? 'space-between' : 'flex-start'}
              alignItems={rightAlign ? 'center' : 'flex-start'}
              spacing={1}
            >
              {title && !titleBottom && <BTitle title={custom ? (heading as string) : (item?.title as string)} />}
              <Grid item>{tempContent}</Grid>
              {title && titleBottom && <BTitle title={custom ? (heading as string) : (item?.title as string)} />}
            </Grid>
          </Box>
          {card === false && divider !== false && <Divider sx={{ mt: 2 }} />}
        </Card>
      );
    }
  }

  return breadcrumbContent;
};

export default Breadcrumbs;
