import { defineConfig } from '@umijs/max';
import defaultSettings from './defaultSettings';
import routes from './routes';

export default defineConfig({
  hash: true,
  routes,
  theme: {
    'root-entry-name': 'variable',
  },
  ignoreMomentLocale: true,
  fastRefresh: true,
  model: {},
  initialState: {},
  title: '云原生交付平台',
  metas: [
    {
      name: 'viewport',
      content: 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover',
    },
  ],
  layout: {
    locale: false,
    ...defaultSettings,
  },
  antd: {
    configProvider: {},
    appConfig: {},
  },
  request: {},
  access: {},
  headScripts: [],
  mfsu: false,
  esbuildMinifyIIFE: true,
  jsMinifier: 'esbuild',
  cssMinifier: 'esbuild',
});
