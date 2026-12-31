export type Collection = "posts" | "papers" | "projects" | "tutorials";

export type Heading = {
  id: string;
  text: string;
  level: number;
};

export type Attachment = {
  rotation?: number;
  primary?: boolean;
  version?: string;
  label: string;
  href: string;
  type?: string;
  size?: string;
  description?: string;
};

export type ContentItem = {
  slug: string;
  collection: Collection;
  type: "post" | "paper" | "project" | "tutorial";
  title: string;
  description: string;
  date?: string;
  updated?: string;
  tags: string[];
  categories: string[];
  draft: boolean;
  cover?: string;
  ogImage?: string;
  body: string;
  plainText: string;
  readingTime: string;
  readingMinutes: number;
  headings: Heading[];
  featured?: boolean;
  language?: string;
  authors?: string[];
  venue?: string;
  year?: number;
  doi?: string;
  arxiv?: string;
  status?: string;
  techStack?: string[];
  github?: string;
  demo?: string;
  attachments: Attachment[];
  series?: string;
  order?: number;
  paperTitle?: string;
  abstract?: string;
};

export type SearchItem = Pick<
  ContentItem,
  | "slug"
  | "collection"
  | "type"
  | "title"
  | "description"
  | "date"
  | "updated"
  | "tags"
  | "categories"
  | "plainText"
  | "readingTime"
  | "language"
> & {
  href: string;
  hasAttachments: boolean;
  downloadTypes: string[];
  segments: { text: string; file?: string; page?: number; section?: string; block?: number }[];
};

export type ArchiveGroup = {
  year: string;
  months: {
    month: string;
    items: ContentItem[];
  }[];
};


export type Preview = {
  checksum?:string;
  id: string;
  bytes: number;
  kind: "pdf" | "document" | "image" | "table" | "code";
  pages?: [number, number][];
  outline?: {title: string; page: number; depth: number}[];
};
export type ReaderFile = Attachment & { key: string; preview?: Preview; article?: boolean };
export type Layer = {
  runs: [string,number,number,number,number,number][];
  links: {target: string | number; x:number;y:number;w:number;h:number}[];
};
