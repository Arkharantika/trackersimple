'use client';
import { createContext, ReactNode, startTransition } from 'react';

// project import
import defaultConfig from 'config';
import useLocalStorage from 'hooks/useLocalStorage';

// types
import { CustomizationProps, FontFamily, I18n, MenuOrientation, PresetColor, ThemeDirection, ThemeMode } from 'types/config';

// initial state
const initialState: CustomizationProps = {
  ...defaultConfig,
  onChangeMenuOrientation: () => {},
  onChangeMiniDrawer: () => {},
  onChangeMode: () => {},
  onChangePresetColor: () => {},
  onChangeLocale: () => {},
  onChangeDirection: () => {},
  onChangeContainer: () => {},
  onChangeFontFamily: () => {},
  onChangeBorderRadius: () => {},
  onChangeOutlinedField: () => {},
  onReset: () => {}
};

// ==============================|| CONFIG CONTEXT & PROVIDER ||============================== //

const ConfigContext = createContext(initialState);

// dipanggil ThemeCustomization setelah tema MUI terpasang; melepas View Transition yang menunggu (lihat onChangeMode)
let resolveTema: (() => void) | null = null;
export const temaTerpasang = () => {
  resolveTema?.();
  resolveTema = null;
};

type ConfigProviderProps = {
  children: ReactNode;
};

function ConfigProvider({ children }: ConfigProviderProps) {
  const [config, setConfig] = useLocalStorage('lippoland-config-next-ts', {
    menuOrientation: initialState.menuOrientation,
    miniDrawer: initialState.miniDrawer,
    fontFamily: initialState.fontFamily,
    borderRadius: initialState.borderRadius,
    outlinedFilled: initialState.outlinedFilled,
    mode: initialState.mode,
    presetColor: initialState.presetColor,
    i18n: initialState.i18n,
    themeDirection: initialState.themeDirection,
    container: initialState.container
  });

  const onChangeMenuOrientation = (menuOrientation: MenuOrientation) => {
    setConfig({
      ...config,
      menuOrientation
    });
  };

  const onChangeMiniDrawer = (miniDrawer: boolean) => {
    setConfig({
      ...config,
      miniDrawer
    });
  };

  const onChangeMode = (mode: ThemeMode) => {
    // Token CSS (lippoland-tokens/dark) mengikuti <html data-theme>: dipasang SEKETIKA agar warna langsung berganti, tidak menunggu render ulang
    // seluruh pohon MUI (theme baru, emotion menghitung ulang sx ribuan elemen; di halaman berat seperti form panjang + DataGrid ini terasa lama).
    // State tema React dipindah ke transition supaya klik tidak memblokir; palet MUI menyusul setelahnya.
    // Selama pergantian, `html.theme-switching` mematikan transition CSS per elemen (ratusan elemen beranimasi warna 200ms = patah-patah);
    // kelas dilepas ThemeCustomization setelah tema MUI selesai dirender. Lihat lippoland-dark.css.
    // Token CSS dan palet MUI berganti di waktu berbeda (CSS seketika, MUI setelah render): layar sempat setengah-berganti (header/sidebar lama, isi baru).
    // Browser dengan View Transitions menahan tampilan lama selama kedua sisi diperbarui, lalu crossfade singkat ke tampilan baru yang utuh;
    // `temaTerpasang()` (dipanggil ThemeCustomization setelah tema MUI terpasang) memberi tahu snapshot baru boleh diambil. Tanpa dukungan: berganti langsung.
    if (typeof document === 'undefined') {
      setConfig({ ...config, mode });
      return;
    }
    if (mode === config.mode) return;
    const root = document.documentElement;
    const terapkan = () => {
      root.dataset.theme = mode;
      startTransition(() => {
        setConfig({
          ...config,
          mode
        });
      });
    };
    root.classList.add('theme-switching');
    window.setTimeout(() => root.classList.remove('theme-switching'), 2000); // pengaman bila render tertunda/dibatalkan
    const mulaiTransisi = (document as any).startViewTransition?.bind(document);
    if (mulaiTransisi && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      mulaiTransisi(
        () =>
          new Promise<void>((selesai) => {
            resolveTema = selesai;
            window.setTimeout(selesai, 1500); // pengaman: jangan menahan layar lebih dari 1,5 detik
            terapkan();
          })
      );
    } else {
      terapkan();
    }
  };

  const onChangePresetColor = (presetColor: PresetColor) => {
    setConfig({
      ...config,
      presetColor
    });
  };

  const onChangeLocale = (i18n: I18n) => {
    setConfig({
      ...config,
      i18n
    });
  };

  const onChangeDirection = (themeDirection: ThemeDirection) => {
    setConfig({
      ...config,
      themeDirection
    });
  };

  const onChangeContainer = (container: boolean) => {
    setConfig({
      ...config,
      container
    });
  };

  const onChangeFontFamily = (fontFamily: FontFamily) => {
    setConfig({
      ...config,
      fontFamily
    });
  };

  const onChangeBorderRadius = (event: Event, newValue: number | number[]) => {
    setConfig({
      ...config,
      borderRadius: newValue as number
    });
  };

  const onChangeOutlinedField = (outlinedFilled: boolean) => {
    setConfig({
      ...config,
      outlinedFilled
    });
  };

  const onReset = () => {
    setConfig({ ...defaultConfig });
  };

  return (
    <ConfigContext.Provider
      value={{
        // config tersimpan melengkapi default (kunci yang hilang tidak membuat tema jatuh ke nilai bawaan MUI),
        // dan font selalu dari kode: Inter saja (keputusan tim). Nilai font tersimpan bisa usang (nama kelas hash berubah antar build)
        // atau hilang, dan akibatnya teks jatuh ke Roboto.
        ...initialState,
        ...config,
        fontFamily: initialState.fontFamily,
        onChangeMenuOrientation,
        onChangeMiniDrawer,
        onChangeMode,
        onChangePresetColor,
        onChangeLocale,
        onChangeDirection,
        onChangeContainer,
        onChangeFontFamily,
        onChangeBorderRadius,
        onChangeOutlinedField,
        onReset
      }}
    >
      {children}
    </ConfigContext.Provider>
  );
}

export { ConfigProvider, ConfigContext };
