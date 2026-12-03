// Nama akun untuk tampilan. Sumber bisa "Nama Lengkap", "domain\nama.belakang" atau "nama_belakang".

const kataNama = (nama?: string | null): string[] => {
  const bersih = (nama ?? '').trim();
  if (!bersih) return [];
  const tanpaDomain = bersih.includes('\\') ? (bersih.split('\\').pop() ?? bersih) : bersih;
  return tanpaDomain.split(/[\s._-]+/).filter(Boolean);
};

/** Inisial avatar: huruf pertama dua kata pertama (satu kata: dua huruf pertama). `karawacinet\nicholas.suryatama` -> NS. */
export const accountInitials = (nama?: string | null): string => {
  const kata = kataNama(nama);
  if (!kata.length) return 'U';
  if (kata.length >= 2) return (kata[0][0] + kata[1][0]).toUpperCase();
  return kata[0].slice(0, 2).toUpperCase();
};

/**
 * Nama tampil di header/panel akun (Figma Layout: nama orang, bukan login mentah): domain dibuang dan tiap kata berhuruf besar di depan.
 * `karawacinet\dian.eryanto` -> "Dian Eryanto". Nama yang sudah berspasi dan berhuruf campur (mis. "Jeanny Anggraeni") dibiarkan.
 */
export const accountDisplayName = (nama?: string | null): string => {
  const bersih = (nama ?? '').trim();
  if (!bersih) return 'User';
  if (!bersih.includes('\\') && /\s/.test(bersih)) return bersih;
  const kata = kataNama(bersih);
  if (!kata.length) return bersih;
  return kata.map((k) => k.charAt(0).toUpperCase() + k.slice(1).toLowerCase()).join(' ');
};
