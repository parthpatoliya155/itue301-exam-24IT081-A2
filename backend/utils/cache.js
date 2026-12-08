const NodeCache = require('node-cache');

// 60-second TTL for doctor listing cache
const cache = new NodeCache({ stdTTL: 60 });

module.exports = cache;
