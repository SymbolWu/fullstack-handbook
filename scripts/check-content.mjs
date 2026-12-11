import {readFileSync, writeFileSync} from 'node:fs';
import {loadCurriculum} from './curriculum.cjs';

const chapters = loadCurriculum(process.cwd());
const topics = chapters.flatMap(chapter => chapter.topics);
const missing = topics.filter(topic => topic.firstPhase && !topic.docId);
if (missing.length) throw new Error(`首期课程缺失：${missing.map(topic => topic.id).join('、')}`);
const published = topics.filter(topic => topic.docId);
const table = [
  '<!-- courses:start -->',
  `已发布 ${published.length} 篇，规划 ${topics.length - published.length} 篇。未来独立 AI 专题未计入。`,
  '',
  '| 篇章 | 已发布 | 规划 |',
  '| --- | --- | ---: |',
  ...chapters.map(chapter => {
    const available = chapter.topics.filter(topic => topic.docId);
    const links = available.map(topic => `[${topic.id} ${topic.title}](./docs/${topic.file})`);
    return `| ${chapter.id} ${chapter.title} | ${links.join('、') || '—'} | ${chapter.topics.length - available.length} |`;
  }),
  '<!-- courses:end -->',
].join('\n');
const status = readFileSync('CONTENT_STATUS.md', 'utf8');
const region = /<!-- courses:start -->[\s\S]*?<!-- courses:end -->/;
if (!region.test(status)) throw new Error('CONTENT_STATUS.md 缺少课程状态区块');
if (process.argv.includes('--write')) {
  writeFileSync('CONTENT_STATUS.md', status.replace(region, () => table));
} else if (status.match(region)[0] !== table) {
  throw new Error('课程状态需要同步：npm run check:content -- --write');
}
console.log(`${chapters.length} 篇章，${published.length} 篇已发布课程，${topics.length - published.length} 篇规划课程`);
