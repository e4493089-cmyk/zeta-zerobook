// Use the real surrounding constants and secret helpers when executing the isolated engine.
module.exports = src => {
  const match = src.match(/^  const RP_SOURCE_GUIDE=.*;$/m);
  if (!match) throw Error("Missing RP_SOURCE_GUIDE");
  const line = a => { const i = src.indexOf("\n  " + a); if (i < 0) throw Error("Missing " + a); return src.slice(i + 1, src.indexOf("\n", i + 1)); };
  const block = a => { const i = src.indexOf("\n  " + a), j = src.indexOf("\n  }", i); if (i < 0) throw Error("Missing " + a); return src.slice(i + 1, j + 4); };
  return [match[0], line("const PLAIN_WORD="), line("const TIME_WORD="), line("const sameWord="), line("const storyWord="), line("function factWords("), block("function noteTerms("), block("function hushStory("), block("async function githubFile("), "function loreParticipantNameSet(room){return new Set(room?.participantNames||[]);}", ""].join("\n");
};
