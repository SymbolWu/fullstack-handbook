import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const {loadCurriculum} = require('./scripts/curriculum.cjs') as typeof import('./scripts/curriculum.cjs');
const chapters = loadCurriculum(__dirname);

const sidebars: SidebarsConfig = {
  handbook: [
    'roadmap', 'intro', 'glossary',
    {
      type: 'category', label: '核心开发', collapsed: false,
      items: chapters.filter(chapter => Number(chapter.id) <= 9 && chapter.topics.some(topic => topic.docId))
        .map(chapter => ({
          type: 'category' as const, label: `${chapter.id} · ${chapter.title}`,
          items: chapter.topics.flatMap(topic => topic.docId ? [topic.docId] : []),
        })),
    },
    {
      type: 'category', label: '部署与实战', collapsed: false,
      items: chapters.filter(chapter => Number(chapter.id) >= 10 && chapter.topics.some(topic => topic.docId))
        .map(chapter => ({
          type: 'category' as const, label: `${chapter.id} · ${chapter.title}`,
          items: chapter.topics.flatMap(topic => topic.docId ? [topic.docId] : []),
        })),
    },
  ],
};

export default sidebars;
