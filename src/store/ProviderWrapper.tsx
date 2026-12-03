'use client';

import { ReactNode } from 'react';

// third-party
import { Provider } from 'react-redux';

// project-import
import Locales from 'ui-component/Locales';
import NavigationScroll from 'layout/NavigationScroll';
import Snackbar from 'ui-component/extended/Snackbar';

import ThemeCustomization from 'themes';
import { store } from 'store';
import { ConfigProvider } from 'contexts/ConfigContext';
import { TrackerProvider } from 'contexts/TrackerContext';
import PwaRegistrar from 'components/paradisa/PwaRegistrar';

export default function ProviderWrapper({ children }: { children: ReactNode }) {
  return (
    <Provider store={store}>
      <ConfigProvider>
        <ThemeCustomization>
          <Locales>
            <NavigationScroll>
              <TrackerProvider>
                <PwaRegistrar />
                <Snackbar />
                {children}
              </TrackerProvider>
            </NavigationScroll>
          </Locales>
        </ThemeCustomization>
      </ConfigProvider>
    </Provider>
  );
}
