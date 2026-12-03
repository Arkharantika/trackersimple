import { memo, useMemo, useState } from 'react';

// material-ui
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';

// project imports
import NavItem from './NavItem';
import NavGroup from './NavGroup';
import useConfig from 'hooks/useConfig';
import { useTracker } from 'contexts/TrackerContext';

import menuItem from 'menu-items';
import { HORIZONTAL_MAX_ITEM } from 'config';

// types
import { NavItemType } from 'types';
import { MenuOrientation } from 'types/config';

// ==============================|| SIDEBAR MENU LIST ||============================== //

function filterByRole(items: NavItemType[], isAdmin: boolean): NavItemType[] {
  return items
    .filter((item) => !item.adminOnly || isAdmin)
    .map((item) => ({
      ...item,
      ...(item.children ? { children: filterByRole(item.children, isAdmin) } : {})
    }));
}

const MenuList = () => {
  const theme = useTheme();
  const downMD = useMediaQuery(theme.breakpoints.down('md'));
  const { currentUser } = useTracker();

  const { menuOrientation } = useConfig();

  const isHorizontal = menuOrientation === MenuOrientation.HORIZONTAL && !downMD;
  const [selectedID, setSelectedID] = useState<string | undefined>('');

  const visibleItems = useMemo(
    () => filterByRole(menuItem.items, Boolean(currentUser?.isAdmin)),
    [currentUser?.isAdmin]
  );

  // last menu-item to show in horizontal menu bar
  const lastItem = isHorizontal ? HORIZONTAL_MAX_ITEM : null;

  let lastItemIndex = visibleItems.length - 1;
  let remItems: NavItemType[] = [];
  let lastItemId: string;

  if (lastItem && lastItem < visibleItems.length) {
    lastItemId = visibleItems[lastItem - 1].id!;
    lastItemIndex = lastItem - 1;
    remItems = visibleItems.slice(lastItem - 1, visibleItems.length).map((item) => ({
      title: item.title,
      elements: item.children,
      icon: item.icon,
      ...(item.url && {
        url: item.url
      })
    }));
  }

  const navItems = visibleItems.slice(0, lastItemIndex + 1).map((item) => {
    switch (item.type) {
      case 'group':
        if (item.url && item.id !== lastItemId) {
          return (
            <List key={item.id} disablePadding component="div">
              <NavItem item={item} level={1} isParents setSelectedID={() => setSelectedID('')} />
            </List>
          );
        }
        return (
          <NavGroup
            key={item.id}
            setSelectedID={setSelectedID}
            selectedID={selectedID}
            item={item}
            lastItem={lastItem!}
            remItems={remItems}
            lastItemId={lastItemId}
          />
        );
      default:
        return (
          <Typography key={item.id} variant="h6" color="error" align="center">
            Menu Items Error
          </Typography>
        );
    }
  });

  // Figma Side Menu: padding 16 di atas daftar item
  return !isHorizontal ? <Box sx={{ mt: '16px' }}>{navItems}</Box> : <>{navItems}</>;
};

export default memo(MenuList);
