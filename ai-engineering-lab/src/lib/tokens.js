// A toy tokenizer: greedy longest match over a small fixed vocabulary.
// Real tokenizers learn their pieces from data (BPE); this one only shows the idea.

const WORDS = `
the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an
will my one all would there their what so up out if about who get which go me when make can like time no just him
know take person into year your good some could them see other than then now look only come its over think also back
after use two how our work first well way even new want because any these give day most us is are was were been has
had did may should must before between under again more very still here where why much many few each same right left
big small long short old high low last next early late hello please thank sorry help need ask tell call send pay
paid price cost money refund return order plan data phone number account message offer balance bill recharge card
bank arrive wait today tomorrow yesterday week month hour minute second start stop open close change cancel check
update buy sell free full empty cold hot fast slow easy hard true false yes model word text token answer question
read write learn train test code file page search find list name line point part place home school city country
world water food book car train house door room table chair student teacher class college exam interview job team
project report review result problem solution system service customer support agent user network internet signal
speed limit error fail success love happy sad red blue green white black
believ friend nation act form port press view write move play turn run walk talk
`.trim().split(/\s+/);

const PARTS = `
un re in im dis pre non over under mis de ex con pro com
ing ed er est ly s es ies able ably ible ness ment tion ation ion al ful less ous ive ize ise ity ary ant ent ance ence
th ch sh qu ck ng st tr pl gr br cr dr fr sp sl sm sn sw
`.trim().split(/\s+/);

/** The vocabulary, in id order. */
export const VOCAB = [...new Set([...WORDS, ...PARTS])];
const IDS = new Map(VOCAB.map((entry, i) => [entry, 100 + i]));
const LONGEST = Math.max(...VOCAB.map((entry) => entry.length));

/**
 * Text -> [{text, id, kind}]. kind is "word" (in the vocabulary), "char" (one ASCII character)
 * or "byte" (a non-ASCII character, which costs two tokens). A space stays with the piece
 * after it, so the pieces join back into the original text.
 */
export function tokenize(input) {
  const tokens = [];
  for (const chunk of String(input).match(/\s*\S+|\s+$/g) || []) {
    let lead = /^\s*/.exec(chunk)[0];
    const word = chunk.slice(lead.length);
    const push = (text, id, kind) => {
      tokens.push({ text: lead + text, id, kind });
      lead = "";
    };
    if (!word) {
      push("", 32, "char");
      continue;
    }
    let at = 0;
    while (at < word.length) {
      let length = Math.min(LONGEST, word.length - at);
      while (length > 1 && !IDS.has(word.slice(at, at + length).toLowerCase())) length--;
      const piece = word.slice(at, at + length);
      const id = IDS.get(piece.toLowerCase());
      if (id !== undefined) {
        push(piece, id, "word");
        at += length;
        continue;
      }
      const code = word.codePointAt(at);
      const char = String.fromCodePoint(code);
      if (code < 128) push(char, code, "char");
      else {
        push(char, 1000 + code * 2, "byte");
        push("", 1001 + code * 2, "byte");
      }
      at += char.length;
    }
  }
  return tokens;
}
