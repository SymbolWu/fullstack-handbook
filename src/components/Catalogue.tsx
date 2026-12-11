import React, {useState} from 'react';
import Link from '@docusaurus/Link';
import Heading from '@theme/Heading';
import {useCurriculum, type Topic} from './catalogue-data';
import {useProgress} from './progress';

const routes = [
  {name: '核心开发', ids: '01 → 02 → 03 → 04 → 05 → 09 → 06 → 07 → 08 → 14', description: '从一次浏览器请求走到订单写入，再理解并发下的数据正确性。', start: '02.01', startLabel: '从一次请求开始'},
  {name: '部署实战', ids: '01 → 02 → 10 → 11 → 12 → 13', description: '补齐资源、进程与网络基础，先部署到单机，再理解容器和集群。', start: '10.01', startLabel: '从登录服务器开始'},
  {name: '系统设计', ids: '基础课程 → 14', description: '以家庭媒体、订单和审批为任务，遇到问题时回查相关知识。', start: '14', startLabel: '查看案例规划'},
];

function TopicLink({topic}: {topic: Topic}) {
  return topic.href ? <Link to={topic.href}>{topic.title}</Link> : <>{topic.title}</>;
}

export function Roadmap() {
  const {chapters, topics} = useCurriculum();
  const progress = useProgress();
  const published = topics.filter(topic => topic.href);
  const completed = published.filter(topic => progress.ids.includes(topic.id)).length;

  return <>
    <header className="book-intro">
      <h1>从前端到全栈<span>软件工程知识小书</span></h1>
      <p>从你熟悉的请求、状态和异步操作出发，理解一套应用如何处理数据、应对并发，以及怎样部署到服务器。</p>
      <Link className="button button--primary" to="/guide/">阅读指南</Link>
      <Link className="book-text-link" to="/glossary/">查术语 <span aria-hidden="true">↗</span></Link>
    </header>
    <section className="reading-progress" aria-labelledby="progress-title">
      <div>
        <strong id="progress-title">学习进度</strong>
        <span role="status">已读 {completed} / {published.length} 篇 · 当前浏览器</span>
      </div>
      <progress aria-label="已读课程" value={completed} max={published.length || 1} />
      <button className="button button--secondary button--sm" disabled={!completed} onClick={progress.reset}>清空进度</button>
    </section>
    <h2>选择阅读路线</h2>
    <div className="route-list">
      {routes.map(route => {
        const href = topics.find(topic => topic.id === route.start)?.href ?? '#chapter-14';
        return <section key={route.name}>
          <h3>{route.name}</h3>
          <p>{route.description}</p>
          <small>{route.ids}</small>
          <Link to={href}>{route.startLabel} <span aria-hidden="true">→</span></Link>
        </section>;
      })}
    </div>
    <h2>完整知识地图</h2>
    <p>已发布 {published.length} 篇，共 {chapters.length} 个篇章。展开每章可查看后续主题。</p>
    {chapters.map(chapter => {
      const available = chapter.topics.filter(topic => topic.href);
      const planned = chapter.topics.filter(topic => !topic.href);
      return <section key={chapter.id} className="chapter-block">
        <Heading as="h3" id={`chapter-${chapter.id}`}><span>{chapter.id}</span> {chapter.title}</Heading>
        {available.length > 0 && <ul className="chapter-lessons">
          {available.map(topic => <li key={topic.id}>
            <span className="course-number">{topic.id}</span>
            <TopicLink topic={topic} />
            {progress.ids.includes(topic.id) && <small>已读</small>}
          </li>)}
        </ul>}
        {planned.length > 0 && <details>
          <summary>规划中 · {planned.length} 篇</summary>
          <ul>{planned.map(topic => <li key={topic.id}><strong>{topic.id} {topic.title}</strong>　{topic.summary}</li>)}</ul>
        </details>}
      </section>;
    })}
    <details className="chapter-block">
      <summary>未来专题 · AI 应用开发知识库</summary>
      <p>独立组织模型与 API 基础、Embedding、RAG、工具调用和评估等课程。</p>
    </details>
  </>;
}

export function Glossary() {
  const {topics} = useCurriculum();
  const [query, setQuery] = useState('');
  const needle = query.trim().normalize('NFKC').toLowerCase();
  const entries = topics.filter(topic => topic.href &&
    [topic.title, topic.id, ...(topic.terms ?? [])].join(' ').normalize('NFKC').toLowerCase().includes(needle));

  return <>
    <p>可按中文主题、英文术语或课程编号筛选。顶栏搜索可查找正文中的词句。</p>
    <label className="glossary-filter">筛选术语
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="例如 幂等、DNS、Docker" />
    </label>
    <p role="status">找到 {entries.length} 篇课程</p>
    <dl className="glossary-list">
      {entries.map(topic => <React.Fragment key={topic.id}>
        <dt><TopicLink topic={topic} /></dt>
        <dd><span>{topic.terms?.join(' · ')}</span><p>{topic.description}</p></dd>
      </React.Fragment>)}
    </dl>
  </>;
}
