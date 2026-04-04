const { readHistory } = require("../lib/store");

module.exports = async function handler(req, res) {
  const history = await readHistory();
  res.status(200).json({ ok: true, history });
};
