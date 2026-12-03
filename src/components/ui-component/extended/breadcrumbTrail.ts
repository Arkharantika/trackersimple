import { NavItemType } from 'types';

// Jejak breadcrumb dari `menu-items`: semua leluhur (collapse) sampai halaman aktif. `group` tidak dihitung (judul grup tidak pernah digambar).
// Semua leluhur yang bukan halaman aktif harus bisa diklik (Figma Breadcrumb: leluhur = link): leluhur tanpa `url` mengarah ke halaman
// pertama yang bisa dibuka di bawahnya (`landingUrl`), karena induk menu hanya pembuka grup dan tidak punya halaman sendiri.

const normalisasi = (u?: string): string | undefined => (u && u !== '/' ? u.replace(/\/+$/, '') : u);

export const findTrail = (items: NavItemType[] | undefined, pathname: string, leluhur: NavItemType[] = []): NavItemType[] | null => {
  const target = normalisasi(pathname);
  for (const node of items ?? []) {
    if (node.type === 'item' && node.url && normalisasi(node.url) === target) return [...leluhur, node];
    if (node.children?.length) {
      const hasil = findTrail(node.children, pathname, node.type === 'group' ? leluhur : [...leluhur, node]);
      if (hasil) return hasil;
    }
  }
  return null;
};

/** URL halaman pertama (bukan `hidden`) di bawah `node`, atau url `node` sendiri bila ada. */
export const landingUrl = (node: NavItemType): string | undefined => {
  if (node.url) return node.url;
  for (const anak of node.children ?? []) {
    if (anak.hidden) continue;
    const u = landingUrl(anak);
    if (u) return u;
  }
  return undefined;
};
