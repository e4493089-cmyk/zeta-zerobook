// Use the actual surrounding prompt constant when executing the isolated engine.
module.exports = src => {
  const match = src.match(/^  const RP_SOURCE_GUIDE=.*;$/m);
  if (!match) throw Error("Missing RP_SOURCE_GUIDE");
  return match[0] + "\n";
};
