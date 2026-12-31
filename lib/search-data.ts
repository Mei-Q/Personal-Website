import { getReaderFiles } from "@/lib/reader";
import { getAllContent, getSearchIndex } from "@/lib/content";
import { pinyin } from "pinyin-pro";
export function searchData() {
  return getSearchIndex().map((item, i) => {
    const name = [item.title, ...item.tags, ...item.categories].join(" ");
    return {
      ...item,
      documents: getReaderFiles(getAllContent()[i]).map((f) => ({
        key: f.key,
        id: f.preview?.id
      })),
      phonetic: [
        pinyin(name, { toneType: "none" }),
        pinyin(name, { pattern: "first", toneType: "none" })
      ]
        .map((v) => v.replace(/\s/g, ""))
        .join(" ")
    };
  });
}
