import {
  ChartBar,
  Folders,
  PiggyBank,
  SlidersHorizontal,
  UsersThree,
  Wallet
} from '@phosphor-icons/react';
import { NavItemType } from 'types';

// ==============================|| MENU ITEMS - PARADISALAND ||============================== //
// Level-1 flat menu items dengan ikon Phosphor dan tanpa judul grup.

const paradisaMenu: NavItemType = {
  id: 'paradisa',
  type: 'group',
  children: [
    {
      id: 'overview',
      title: 'Ringkasan & Input',
      type: 'item',
      url: '/',
      icon: Wallet,
      breadcrumbs: true
    },
    {
      id: 'analitik',
      title: 'Analitik & Grafik',
      type: 'item',
      url: '/analitik',
      icon: ChartBar,
      breadcrumbs: true
    },
    {
      id: 'budget-kategori',
      title: 'Budget Kategori',
      type: 'item',
      url: '/budget-kategori',
      icon: SlidersHorizontal,
      breadcrumbs: true
    },
    {
      id: 'rutin-tabungan',
      title: 'Rutin & Tabungan',
      type: 'item',
      url: '/rutin-tabungan',
      icon: PiggyBank,
      breadcrumbs: true
    },
    {
      id: 'master-data',
      title: 'Master Data',
      type: 'item',
      url: '/master-data',
      icon: Folders,
      breadcrumbs: true,
      adminOnly: true
    },
    {
      id: 'users',
      title: 'Manajemen User',
      type: 'item',
      url: '/users',
      icon: UsersThree,
      breadcrumbs: true,
      adminOnly: true
    }
  ]
};

export default paradisaMenu;
