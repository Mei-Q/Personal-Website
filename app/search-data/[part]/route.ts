import { searchData } from "@/lib/search-data";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return ["catalog", "posts", "tutorials", "projects", "papers"].map(
    (name) => ({ part: name + ".json" })
  );
}
export async function GET(
  _: Request,
  { params }: { params: Promise<{ part: string }> }
) {
  const { part } = await params;
  const all = searchData();
  if (part === "catalog.json")
    return Response.json(
      all.map((i) => ({ ...i, plainText: "", segments: [] }))
    );
  return Response.json(
    all
      .filter((i) => i.collection + ".json" === part)
      .map(({ href, segments, plainText }) => ({ href, segments, plainText }))
  );
}
