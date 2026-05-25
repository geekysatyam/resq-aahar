/** Map Mongo `_id` to `id` for JSON API responses. */
function withId(doc) {
  if (doc == null) return doc;
  const { _id, __v, ...rest } = doc;
  return { id: _id, ...rest };
}

function withIdMany(arr) {
  return Array.isArray(arr) ? arr.map(withId) : [];
}

module.exports = { withId, withIdMany };
