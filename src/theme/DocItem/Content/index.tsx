import React from 'react';
import Link from '@docusaurus/Link';
import OriginalContent from '@theme-original/DocItem/Content';
import type {Props} from '@theme/DocItem/Content';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {useCurriculum, type Topic} from '@site/src/components/catalogue-data';
import {useProgress} from '@site/src/components/progress';

function LessonMeta({topic, topics}: {topic: Topic; topics: Topic[]}) {
  const {ids, toggle} = useProgress();
  const read = ids.includes(topic.id);
  const prerequisites = (topic.prerequisites ?? []).flatMap(id => topics.filter(item => item.id === id));

  return <div className="lesson-meta">
    <div className="lesson-facts">
      <span>{topic.id}</span><span>{topic.difficulty}</span><span>约 {topic.minutes} 分钟</span>
      <button type="button" className="button button--secondary button--sm" aria-pressed={read} onClick={() => toggle(topic.id)}>
        {read ? '已读 · 点击撤销' : '标记已读'}
      </button>
    </div>
    <p className="lesson-terms">{topic.terms?.join(' · ')}</p>
    {prerequisites.length > 0 && <div className="lesson-prerequisites">
      <strong>先修</strong>
      <ul>{prerequisites.map(item => <li key={item.id}>
        {item.href ? <Link to={item.href}>{item.title}</Link> : <>{item.title}（规划中）</>}
      </li>)}</ul>
    </div>}
  </div>;
}

export default function DocItemContent(props: Props) {
  const {metadata} = useDoc();
  const {topics} = useCurriculum();
  const topic = topics.find(item => item.docId === metadata.id);
  if (!topic) return <OriginalContent {...props} />;

  return <OriginalContent>
    <LessonMeta topic={topic} topics={topics} />
    {props.children}
  </OriginalContent>;
}
