import type {Config, PluginModule} from '@docusaurus/types';
import type {Options, ThemeConfig} from '@docusaurus/preset-classic';
import {themes as prism} from 'prism-react-renderer';
import path from 'node:path';

const handbook: PluginModule = () => ({
  name: 'handbook-curriculum',
  getPathsToWatch() {
    return ['./CURRICULUM.md', './docs/**/*.{md,mdx}'];
  },
  async loadContent() {
    const {loadCurriculum} = await import('./scripts/curriculum.cjs');
    return loadCurriculum(__dirname);
  },
  async contentLoaded({content, actions}) {
    actions.setGlobalData(content);
  },
});

const config: Config = {
  title: '从前端到全栈：软件工程知识小书',
  tagline: '从一次请求开始，读懂后端、数据库和部署。',
  favicon: 'img/book.svg',
  url: process.env.SITE_URL || 'http://localhost:3000',
  baseUrl: process.env.SITE_BASE_URL || '/',
  trailingSlash: true,
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  i18n: {defaultLocale: 'zh-CN', locales: ['zh-CN']},
  markdown: {mermaid: true, hooks: {onBrokenMarkdownLinks: 'throw'}},
  plugins: [handbook],
  themes: [
    '@docusaurus/theme-mermaid',
    ['@easyops-cn/docusaurus-search-local', {
      docsRouteBasePath: '/',
      indexBlog: false,
      language: ['zh', 'en'],
      hashed: 'filename',
      zhUserDictPath: path.resolve(__dirname, 'src/search-dict.txt'),
      ignoreCssSelectors: ['.lesson-prerequisites', '.lab', '.reading-progress'],
    }],
  ],
  presets: [
    ['classic', {
      docs: {routeBasePath: '/', sidebarPath: './sidebars.ts', breadcrumbs: true, numberPrefixParser: false},
      blog: false,
      pages: false,
      theme: {customCss: './src/css/custom.css'},
    } satisfies Options],
  ],
  themeConfig: {
    colorMode: {defaultMode: 'light', respectPrefersColorScheme: true},
    navbar: {
      title: '全栈知识小书',
      logo: {alt: '', src: 'img/book.svg', width: 30, height: 30},
      items: [
        {type: 'doc', docId: 'roadmap', label: '知识地图', position: 'left'},
        {type: 'doc', docId: 'glossary', label: '术语索引', position: 'left'},
        {type: 'search', position: 'right'},
      ],
    },
    docs: {sidebar: {autoCollapseCategories: true}},
    prism: {theme: prism.github, darkTheme: prism.dracula, additionalLanguages: ['bash', 'sql', 'docker', 'yaml']},
    mermaid: {theme: {light: 'neutral', dark: 'dark'}},
  } satisfies ThemeConfig,
};

export default config;
