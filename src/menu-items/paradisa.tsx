import {
  Bank,
  ChartBar,
  Folders,
  Handshake,
  House,
  PiggyBank,
  SlidersHorizontal,
  UserCircle,
  UsersThree
} from '@phosphor-icons/react';
import { NavItemType } from 'types';

// ==============================|| MENU ITEMS - PARADISALAND ||============================== //
// Navigasi datar level-1 dengan ikon Phosphor sesuai standar keuangan keluarga modern.

const paradisaMenu: NavItemType = {
  id: 'paradisa',
  type: 'group',
  children: [
    {
      id: 'overview',
      title: 'Ringkasan & Input',
      type: 'item',
      url: '/',
      icon: House,
      breadcrumbs: true
    },
    {
      id: 'dompet-saldo',
      title: 'Saldo & Dompet',
      type: 'item',
      url: '/dompet-saldo',
      icon: Bank,
      breadcrumbs: true
    },
    {
      id: 'tabungan',
      title: 'Saving & Tabungan',
      type: 'item',
      url: '/tabungan',
      icon: PiggyBank,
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
      id: 'hutang-rutin',
      title: 'Hutang & Rutin',
      type: 'item',
      url: '/hutang-rutin',
      icon: Handshake,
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
      id: 'personal',
      title: 'Data Per Person',
      type: 'item',
      url: '/personal',
      icon: UserCircle,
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
