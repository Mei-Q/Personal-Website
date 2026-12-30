declare module "@citation-js/core" {
  export class Cite {
    constructor(source: string);
    data: Array<{
      title: string;
      DOI?: string;
      author?: { given?: string; family?: string }[];
    }>;
  }
}
declare module "@citation-js/plugin-bibtex";
