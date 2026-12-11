const fs = require('node:fs');
const path = require('node:path');
const matter = require('gray-matter');

function loadCurriculum(root) {
  const chapters = [];
  const topics = new Map();
  const source = fs.readFileSync(path.join(root, 'CURRICULUM.md'), 'utf8');
  for (const line of source.split(/\r?\n/)) {
    const heading = /^## (\d{2}) · (.+)$/.exec(line);
    if (heading) {
      chapters.push({id: heading[1], title: heading[2], topics: []});
      continue;
    }
    const match = /^- (\d{2}\.\d{2}) (★ )?([^：]+)：(.+)$/.exec(line);
    if (!match) continue;
    const [, id, firstPhase, title, summary] = match;
    const chapter = chapters.at(-1);
    if (topics.has(id) || !id.startsWith(chapter.id + '.')) {
      throw new Error(`课程编号重复或章号不匹配：${id}`);
    }
    const topic = {id, title, summary, firstPhase: Boolean(firstPhase)};
    chapter.topics.push(topic);
    topics.set(id, topic);
  }

  const docs = path.join(root, 'docs');
  const files = fs.readdirSync(docs, {recursive: true}).filter(file => /\.mdx?$/.test(file));
  const routes = new Set();
  for (const file of files) {
    const {data, content} = matter(fs.readFileSync(path.join(docs, file), 'utf8'));
    if (!file.includes(path.sep) && !data.course) continue;
    const topic = topics.get(data.course);
    const dir = path.dirname(file);
    if (!topic || topic.docId || !dir.startsWith(data.course.slice(0, 2) + '-')) {
      throw new Error(`课程缺少有效编号、编号重复或目录不匹配：${file}`);
    }
    if (!/^\/[a-z0-9-]+\/[a-z0-9-]+$/.test(data.slug) || routes.has(data.slug)) {
      throw new Error(`课程 URL 无效或重复：${file}`);
    }
    if (data.sidebar_position !== Number(data.course.split('.')[1]) ||
        !['入门', '进阶'].includes(data.difficulty) ||
        !Number.isInteger(data.minutes) || data.minutes < 1 ||
        !Array.isArray(data.prerequisites) || new Set(data.prerequisites).size !== data.prerequisites.length ||
        !Array.isArray(data.tags) || !data.tags.length || data.tags.some(tag => typeof tag !== 'string' || !/[A-Za-z]/.test(tag)) ||
        !data.title || !data.description ||
        !/\p{Script=Han}/u.test(content) || !content.includes('## 关联阅读')) {
      throw new Error(`课程元数据或正文不完整：${file}`);
    }
    routes.add(data.slug);
    Object.assign(topic, {
      title: data.title, file: file.split(path.sep).join('/'),
      docId: file.replace(/\.mdx?$/, '').split(path.sep).join('/'),
      href: data.slug + '/', difficulty: data.difficulty, minutes: data.minutes,
      prerequisites: data.prerequisites, terms: data.tags, description: data.description,
    });
  }
  for (const topic of topics.values()) {
    for (const id of topic.prerequisites ?? []) {
      if (id === topic.id || !topics.has(id)) throw new Error(`${topic.id} 的先修编号无效：${id}`);
    }
  }
  return chapters;
}

module.exports = {loadCurriculum};
