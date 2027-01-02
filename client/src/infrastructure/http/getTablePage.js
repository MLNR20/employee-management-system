/**
 * One page of a list from the server: { ...body, items, total }. `listKey` names the list in the answer.
 * Empty values (no search text, no sort column) are left off the query string.
 */
export async function getTablePage(client, path, params, { fromApi = (row) => row, listKey = "data" } = {}) {
  const query = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  );
  const { data } = await client.get(path, { params: query });
  return { ...data, items: data[listKey].map(fromApi), total: data.count };
}
