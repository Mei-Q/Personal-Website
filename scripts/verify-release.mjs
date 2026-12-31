import assert from "node:assert/strict";
const expected = process.argv[2] || process.env.GITHUB_SHA;
const sites = [
  "https://personal-website-sweetlemon.vercel.app",
  "https://mei-q.github.io/Personal-Website"
];
async function read(url) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });
  assert(response.ok, url + " " + response.status);
  return response;
}
async function check(site) {
  const start = performance.now();
  const end = site === sites[1] ? "/" : "";
  const release = await (
    await read(site + "/reader-assets/release.json?ts=" + Date.now())
  ).json();
  assert(release.revision, "Missing build identity on " + site);
  if (expected)
    assert.equal(release.revision, expected, site + " still updating");
  const identityTime = performance.now();
  const index = await (await read(site + "/index-data.json")).json();
  assert(index.length > 0);
  const catalog = await (await read(site + "/search-data/catalog.json")).json();
  assert.deepEqual(
    catalog.map((i) => i.href),
    index.map((i) => i.href),
    "Search catalog mismatch"
  );
  await Promise.all(
    [...new Set(index.map((i) => i.collection))].map(async (group) => {
      const shard = await (
        await read(site + "/search-data/" + group + ".json")
      ).json();
      assert.deepEqual(
        shard.map((i) => i.href),
        index.filter((i) => i.collection === group).map((i) => i.href),
        "Search shard mismatch: " + group
      );
    })
  );
  const topic = await (await read(site + "/research" + end)).text();
  assert(
    topic.includes("<h1") && !topic.includes("__next_error__"),
    "Research page missing"
  );
  // Mixed-format articles render the first document, often Markdown, on load.
  const pdfItems = index.filter((i) => i.downloadTypes.includes("PDF"));
  const sample = pdfItems.find((i) => /\.pdf$/i.test(i.documents[0]?.key));
  if (sample) {
    const html = await (await read(site + sample.href + end)).text();
    const src = html.match(/<img[^>]*src="([^"]*\/first.webp)"/)?.[1];
    assert(
      src &&
        src.startsWith(
          new URL(site).pathname.replace(/\/$/, "") + "/reader-assets/"
        ),
      "Missing first page on " + site
    );
    const image = await read(new URL(src, site));
    assert((await image.arrayBuffer()).byteLength > 0);
  }
  const mixed = pdfItems.find((i) => !/\.pdf$/i.test(i.documents[0]?.key));
  if (mixed) {
    const attachments = mixed.documents.filter((f) => /\.pdf$/i.test(f.key));
    assert(attachments.length, "Missing PDF attachments on " + site);
    for (const file of attachments) {
      assert(file.id, "Missing preview for " + file.key);
      const image = await read(
        site + "/reader-assets/" + file.id + "/first.webp"
      );
      assert((await image.arrayBuffer()).byteLength > 0);
    }
  }
  console.log(
    site,
    release.revision,
    index.length + " items",
    "release " +
      Math.round(identityTime - start) +
      " ms, checks " +
      Math.round(performance.now() - start) +
      " ms"
  );
  return release.revision;
}
for (let attempt = 1; ; attempt++) {
  try {
    const [main, mirror] = await Promise.all(sites.map(check));
    assert.equal(main, mirror);
    break;
  } catch (error) {
    if (attempt >= (expected ? 12 : 1)) throw error;
    console.log(error.message);
    await new Promise((resolve) => setTimeout(resolve, 20000));
  }
}
