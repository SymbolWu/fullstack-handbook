import {usePluginData} from '@docusaurus/useGlobalData';

export type Topic = {
  id: string;
  title: string;
  summary: string;
  firstPhase: boolean;
  file?: string;
  docId?: string;
  href?: string;
  difficulty?: string;
  minutes?: number;
  terms?: string[];
  prerequisites?: string[];
  description?: string;
};

export type Chapter = {id: string; title: string; topics: Topic[]};

export function useCurriculum() {
  const chapters = usePluginData('handbook-curriculum') as Chapter[];
  return {chapters, topics: chapters.flatMap(chapter => chapter.topics)};
}
