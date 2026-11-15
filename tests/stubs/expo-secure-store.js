const mem = new Map()
module.exports = {
  getItemAsync: async (k) => (mem.has(k) ? mem.get(k) : null),
  setItemAsync: async (k, v) => { mem.set(k, String(v)) },
  deleteItemAsync: async (k) => { mem.delete(k) }
}
