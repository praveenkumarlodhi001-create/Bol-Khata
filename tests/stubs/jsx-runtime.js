const jsx = (type, props, key) => ({ type, key, props: props || {} })
module.exports = { jsx, jsxs: jsx, Fragment: 'Fragment' }
