import { Db, ClientSession } from "mongodb";
export async function categorySlugs(
  db: Db,
  slug: string,
  session?: ClientSession,
) {
  const records = await db
    .collection<{
      _id: string;
      kind: string;
      data: { slug: string; parentId?: string };
    }>("adminRecords")
    .find({ kind: "categories" }, { session })
    .project<{ _id: string; data: { slug: string; parentId?: string } }>({
      _id: 1,
      "data.slug": 1,
      "data.parentId": 1,
    })
    .toArray();
  const slugs = new Set([slug]),
    ids = new Set(
      records.filter((r) => r.data.slug === slug).map((r) => r._id),
    );
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of records)
      if (r.data.parentId && ids.has(r.data.parentId) && !ids.has(r._id)) {
        ids.add(r._id);
        slugs.add(r.data.slug);
        changed = true;
      }
  }
  return [...slugs];
}
