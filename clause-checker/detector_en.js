// English arbitration clause rule engine.
// Line-for-line port of detector.py from the arbitration-clause-checker repo.
// Each check mirrors the Python function of the same name.

const KNOWN_INSTITUTIONS = [
  "international chamber of commerce", "icc",
  "london court of international arbitration", "lcia",
  "singapore international arbitration centre", "siac",
  "hong kong international arbitration centre", "hkiac",
  "china international economic and trade arbitration commission", "cietac",
  "stockholm chamber of commerce", "scc",
  "international centre for settlement of investment disputes", "icsid",
  "american arbitration association", "aaa",
  "international centre for dispute resolution", "icdr",
  "jams", "jams international",
  "uncitral",
  "association française d'arbitrage", "afa",
  "association francaise d'arbitrage",
  "german arbitration institute", "dis",
  "japan commercial arbitration association", "jcaa",
  "korean commercial arbitration board", "kcab",
  "dubai international arbitration centre", "diac",
  "vienna international arbitral centre", "viac",
  "australian centre for international commercial arbitration", "acica",
  "milan chamber of arbitration",
  "cairo regional centre for international commercial arbitration", "crcica",
  "beijing arbitration commission", "bac",
  "shanghai international arbitration centre", "shiac",
  "permanent court of arbitration", "pca",
  "icc international court of arbitration", "international court of arbitration",
  "singapore international commercial court",
  "swiss chambers' arbitration institution", "swiss arbitration centre",
  "arbitration institute of the stockholm chamber of commerce",
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const INSTITUTION_ALIASES = {
  "international chamber of commerce": "icc",
  "london court of international arbitration": "lcia",
  "singapore international arbitration centre": "siac",
  "hong kong international arbitration centre": "hkiac",
  "china international economic and trade arbitration commission": "cietac",
  "stockholm chamber of commerce": "scc",
  "american arbitration association": "aaa",
  "international centre for dispute resolution": "icdr",
  "german arbitration institute": "dis",
  "japan commercial arbitration association": "jcaa",
  "korean commercial arbitration board": "kcab",
  "dubai international arbitration centre": "diac",
  "vienna international arbitral centre": "viac",
  "beijing arbitration commission": "bac",
  "shanghai international arbitration centre": "shiac",
  "association française d'arbitrage": "afa",
  "association francaise d'arbitrage": "afa",
};
const alias = (i) => INSTITUTION_ALIASES[i] || i;

// A clause that names a recognised institution has a rule book behind it:
// every major institution's rules fix the seat, language and tribunal size
// when the clause is silent. Silence on those points is therefore advisory
// for institutional clauses and serious only for ad hoc clauses.
const DOMESTIC_INSTITUTIONS = ["american arbitration association", "aaa", "jams"];

const US_JURISDICTIONS = [
  "alabama", "alaska", "arizona", "arkansas", "california", "colorado",
  "connecticut", "delaware", "district of columbia", "florida", "georgia",
  "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky",
  "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota",
  "mississippi", "missouri", "montana", "nebraska", "nevada", "new hampshire",
  "new jersey", "new mexico", "new york", "north carolina", "north dakota",
  "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island",
  "south carolina", "south dakota", "tennessee", "texas", "utah", "vermont",
  "virginia", "washington", "west virginia", "wisconsin", "wyoming",
  "the united states", "united states",
];

const wordRe = (s) => new RegExp("\\b" + esc(s) + "\\b");

function named_institutions(lower) {
  return KNOWN_INSTITUTIONS.filter((i) => i !== "uncitral" && wordRe(i).test(lower));
}

function is_institutional_clause(text) {
  return named_institutions(text.toLowerCase()).length > 0;
}

function governing_law_jurisdiction(lower) {
  const m = lower.match(
    /(?:governed by|governing law[^.]{0,40}?|construed in accordance with)\s+(?:the\s+)?(?:substantive\s+)?(?:laws?\s+of\s+)?(?:the\s+state\s+of\s+)?([a-z][a-z .']{1,40}?)(?:\s+law)?(?:[.,;]|$)/);
  return m ? m[1].trim() : null;
}

function is_us_jurisdiction(name) {
  name = name.toLowerCase().trim().replace(/^the\s+/, "");
  return US_JURISDICTIONS.some((j) => name === j || name.startsWith(j + " ") || name.startsWith(j + ","));
}

function has_international_signal(text) {
  const lower = text.toLowerCase();
  if (/\b(international|cross.border|foreign)\b|\bicdr\b/.test(lower)) return true;
  const law = governing_law_jurisdiction(lower);
  return Boolean(law && !is_us_jurisdiction(law));
}

const flag = (category, severity, message, matched_text = "") => ({ category, severity, message, matched_text });

function check_optional_language(text) {
  const re = /\b(may|might|could)(?:,?\s+(?:in|at)\s+(?:its|their|his|her)\s+(?:sole\s+|own\s+)?(?:discretion|option|election),?)?(?:,?\s+but\s+(?:is|are)\s+not\s+(?:obligated|obliged|required)\s+to,?)?\s+(submit|refer|commence|elect to (?:refer|submit|commence)|choose to (?:submit|refer)|agree to (?:refer|submit)|be referred|be submitted)\b/gi;
  for (const m of text.matchAll(re)) {
    // "No party may commence ..." restricts arbitration rather than making it optional.
    if (/\b(no|neither|nor)\s+(\w+\s+){0,2}$/i.test(text.slice(0, m.index))) continue;
    return [flag(
      "Consent & Jurisdiction Conflict — ambiguous 'may' instead of 'shall'", "high",
      `Use of '${m[1]}' instead of 'shall'/'will' creates ambiguity about ` +
      "whether arbitration is mandatory. Courts in several jurisdictions " +
      "have held such clauses to be a mere option to arbitrate rather than " +
      "a binding agreement, undermining enforceability.",
      m[0])];
  }
  return [];
}

function check_agreement_to_agree(text) {
  const m = text.match(/\b(?:only if|provided that|subject to)\b[^.]{0,30}\b(?:both|the|all) parties\b[^.]{0,20}\b(?:consent|agree)\b/i);
  if (!(m && /\barbitrat/i.test(text))) return [];
  return [flag(
    "Consent & Jurisdiction Conflict — no present agreement to arbitrate", "high",
    "Arbitration depends on both parties agreeing again once a dispute " +
    "arises. That is an agreement to agree, not a binding arbitration " +
    "agreement: either party can refuse and go to court.",
    m[0])];
}

const MAINLAND_CHINA_PLACES = [
  "shanghai", "beijing", "shenzhen", "guangzhou", "tianjin", "wuhan", "chengdu", "chongqing",
  "hangzhou", "nanjing", "xiamen", "qingdao", "dalian", "suzhou", "harbin", "xi'an",
  "mainland china", "the prc", "people's republic of china",
];

function check_prc_seat_without_institution(text) {
  const lower = text.toLowerCase();
  if (!/\barbitrat/.test(lower)) return [];
  const place = MAINLAND_CHINA_PLACES.find((p) => wordRe(p).test(lower));
  if (!place || lower.includes("hong kong")) return [];
  const namesInstitution = /(administered by|before|submitted to|referred to|by) (the )?(icc|international chamber of commerce|icc international court of arbitration|siac|singapore international|hkiac|hong kong international|cietac|china international economic|beijing arbitration|bac|shiac|shanghai international|shenzhen court|scia|[a-z ]+arbitration commission)/.test(lower);
  if (namesInstitution || !/\brules\b/.test(lower)) return [];
  return [flag(
    "Institutional Designation — PRC seat but no institution named", "high",
    `The clause appears to place the arbitration in mainland China (${place}) ` +
    "but only adopts a set of rules without naming an institution. " +
    "Article 16 of the PRC Arbitration Law requires a chosen arbitration " +
    "commission, and the Supreme People's Court held a clause reading " +
    "'Arbitration: ICC Rules, Shanghai shall apply' invalid (Zueblin, " +
    "[2003] Min Si Ta Zi No. 23). Name the institution expressly, e.g. " +
    "'administered by the ICC International Court of Arbitration'.")];
}

function check_multi_tier_conflict(text) {
  const hasArb = /\barbitrat/i.test(text);
  const lit = text.match(/\b(litigation|litigated|court of competent jurisdiction|sue|lawsuit|civil action|(?:bring|commence|initiate|institute|file|pursue)\s+(?:legal\s+|any\s+)?(?:proceedings|an action|a claim|any claim|claims|suit|a lawsuit)\s+(?:before|in)\s+(?:the\s+|any\s+)?courts?)\b/i);
  const excl = /\b(exclusively|solely|finally|exclusive jurisdiction)\b/i.test(text);
  const eitherMaySue = /\b(either|any) party may (also |instead )?(bring|commence|initiate|institute|pursue|file)\b.{0,60}\bcourts?\b|\breserves? the right to (bring|commence|initiate|pursue|file)\b.{0,40}\bcourts?\b/i.test(text);
  if (hasArb && lit && (!excl || eitherMaySue)) {
    return [flag(
      "Consent & Jurisdiction Conflict — arbitration and litigation both permitted", "high",
      "The clause references both arbitration and court litigation without " +
      "clearly establishing which mechanism is exclusive or which takes " +
      "precedence. This is a classic 'multi-tier' pathology that can lead to " +
      "parallel proceedings or a party arguing arbitration was never " +
      "mandatory.",
      lit[0])];
  }
  return [];
}

function check_institution_rules_mismatch(text) {
  const lower = text.toLowerCase();
  const iccRules = lower.match(/\bicc rules\b|\bicc rules of arbitration\b|rules of arbitration of the international chamber of commerce/);
  const iccAdministers = /(administered by|before|submitted to|referred to) (the )?(icc|international chamber of commerce)\b/.test(lower);
  const named = named_institutions(lower);
  const others = named.filter((i) => !["icc", "icc international court of arbitration", "international court of arbitration"].includes(alias(i)));
  if (iccRules && others.length && !iccAdministers) {
    return [flag(
      "Institutional Designation — named institution and cited rules conflict", "high",
      `The clause names '${others[0]}' but adopts the ICC Rules. Under article 1(2) ` +
      "of the ICC Rules, only the ICC International Court of Arbitration " +
      "administers arbitrations under those Rules, so the clause points to " +
      "two institutions at once. Courts have had to decide which one the " +
      "parties meant (e.g. Insigma v Alstom, Singapore). Pair the " +
      "institution with its own rules.",
      iccRules[0])];
  }
  if (!lower.includes("uncitral")) return [];
  if (/appointing authority|procedures for the administration|guidelines on administering|administration of arbitration under the uncitral|as modified by/.test(lower)) return [];
  if (named.some((i) => i === "pca" || i === "permanent court of arbitration")) return [];
  const flags = [];
  const seen = new Set();
  for (const raw of named) {
    const inst = alias(raw);
    if (seen.has(inst)) continue;
    seen.add(inst);
    const m = lower.match(wordRe(raw));
    const I = inst.toUpperCase();
    if (inst === "icc") {
      flags.push(flag(
        "Institutional Designation — named institution and cited rules conflict", "high",
        "The clause names the ICC as administering institution but adopts " +
        "the UNCITRAL Arbitration Rules. The ICC Court administers " +
        "arbitrations only under the ICC Rules (it can act as appointing " +
        "authority in UNCITRAL cases, but not as administrator), so it is " +
        "unclear what the parties agreed. Choose either the ICC Rules or an " +
        "ad hoc UNCITRAL arbitration with the ICC as appointing authority.",
        m[0]));
    } else {
      flags.push(flag(
        "Institutional Designation — named institution and cited rules conflict", "medium",
        `The clause pairs '${I}' with the UNCITRAL Arbitration Rules. Several ` +
        "institutions administer UNCITRAL cases under their own procedures, " +
        "but the clause does not say so, which leaves room to argue whether " +
        `the arbitration is institutional or ad hoc. Confirm that ${I} offers ` +
        "this service and refer to its procedures, e.g. '... under the " +
        `UNCITRAL Arbitration Rules as administered by ${I}.'`,
        m[0]));
    }
  }
  return flags;
}

function check_garbled_institution_name(text) {
  const flags = [];
  const re = /\b(?:administered by|under the auspices of|submitted to|referred to|before)\s+(the\s+)?((?:[A-Z][a-zA-Z&']*\s+|&\s+){0,5}(?:Arbitration|Arbitral|Dispute(?:\s+Resolution)?|Mediation)\s+(?:&\s+[A-Z][a-z]+\s+)?(?:Commission|Centre|Center|Court|Association|Institute|Chamber|Bureau|Tribunal|Authority|Office|Council|Board|Services|Organi[sz]ation|Federation|Panel|Institution|Society|Union|League|Agency|Forum))/g;
  for (const m of text.matchAll(re)) {
    const raw = m[2].trim();
    const name = raw.toLowerCase().replace(/\s+/g, " ");
    const recognized = KNOWN_INSTITUTIONS.includes(name) || KNOWN_INSTITUTIONS.some((k) =>
      k.length > 5 && (name === k || k.includes(name) || (name.includes(k) && name.length - k.length <= 4)));
    if (!recognized) {
      flags.push(flag(
        "Institutional Designation — unrecognized institution name", "medium",
        `The referenced institution '${raw}' does not match any widely ` +
        "recognized arbitration institution. Verify the exact legal name " +
        "and registered seat of the institution -- misnamed or " +
        "non-existent institutions are a leading cause of pathological " +
        "clauses and can render the arbitration agreement inoperable.",
        raw));
    }
  }
  return flags;
}

function check_missing_seat(text) {
  const hasArb = /\barbitrat/i.test(text);
  let hasSeat = /\b(seat of (the )?arbitration|place of arbitration|arbitration shall (be )?(held|take place|be seated) in|seated in|the seat shall be|seat, or legal place|legal place of arbitration)\b/i.test(text);
  if (!hasSeat) hasSeat = /\barbitration (?:shall be conducted |held )?in (?:[A-Z][a-z]+)(?:\s+[A-Z][a-z]+)?\b/.test(text);
  if (!(hasArb && !hasSeat)) return [];
  const category = "Missing Procedural Elements — no seat of arbitration specified";
  if (is_institutional_clause(text)) {
    return [flag(category, "low",
      "No seat (legal place) of arbitration is specified. Because the " +
      "clause names an arbitral institution, its rules let the institution " +
      "or the tribunal fix the seat, so the clause remains workable. " +
      "Stating it expressly is still best practice, especially in a " +
      "cross-border contract: the seat determines the procedural law and " +
      "which courts supervise the arbitration.")];
  }
  return [flag(category, "high",
    "No seat (legal place) of arbitration is specified and no institution " +
    "is named whose rules could fix one. The seat determines the " +
    "procedural (lex arbitri) law governing the arbitration and which " +
    "national courts have supervisory jurisdiction; without it, a court " +
    "may have to be asked to supply one, adding cost, delay and " +
    "uncertainty.")];
}

function check_missing_governing_law(text) {
  if (/\b(governed by|governing law|laws of|substantive law|construed in accordance with)\b/i.test(text)) return [];
  return [flag(
    "Missing Procedural Elements — governing law not specified", "low",
    "No governing law of the underlying contract is specified in this " +
    "clause. Contracts usually state it in a separate governing law " +
    "clause; check that the contract has one. Without it, the tribunal " +
    "must decide which substantive law applies, which is a separate " +
    "question from the law governing the arbitration agreement itself.")];
}

function check_vague_scope(text) {
  if (!/\b(any dispute|all disputes|any controversy|any claim).{0,40}(arising (out of|from)|in connection with|relating to)/i.test(text)) {
    return [flag(
      "Missing Procedural Elements — vague or narrow scope of disputes", "low",
      "The clause does not use a standard broad-scope formulation (e.g. " +
      "'any dispute arising out of or in connection with this Agreement'). " +
      "Narrowly or vaguely drafted scope language can allow a party to " +
      "argue that a particular claim falls outside the arbitration " +
      "agreement, fragmenting proceedings between arbitration and " +
      "litigation.")];
  }
  return [];
}

function check_number_of_arbitrators(text) {
  const hasArb = /\barbitrat/i.test(text);
  const hasNumber = /\b(one|two|three|sole|single|panel of \d+|\d+\s+arbitrators?)\b/i.test(text);
  if (hasArb && !hasNumber) {
    return [flag(
      "Missing Procedural Elements — number of arbitrators not specified", "low",
      "The clause does not specify the number of arbitrators. Most " +
      "institutional rules provide a default (often one, sometimes " +
      "three), but leaving this unspecified can still generate " +
      "disagreement between the parties at the outset of a dispute.")];
  }
  return [];
}

function check_jams_international_rule_set(text) {
  const lower = text.toLowerCase();
  if (!lower.includes("jams")) return [];
  const hasExplicitRules = /\b(jams\s+comprehensive|jams\s+international|comprehensive\s+arbitration\s+rules|jams\s+arbitration\s+rules|jams\s+rules|international\s+arbitration\s+rules)\b/.test(lower);
  const hasIntl = has_international_signal(text);
  if (!hasExplicitRules) {
    return [flag(
      // For a US domestic contract JAMS applies its default rules, so this is advisory.
      "Defective Rule Selection — institutional rules not specified", hasIntl ? "medium" : "low",
      "The clause names JAMS as the administering institution but does " +
      "not specify which JAMS rule set applies. JAMS operates two " +
      "distinct rule sets: the JAMS Comprehensive Arbitration Rules & " +
      "Procedures (US domestic default, applies automatically to claims " +
      "over $250,000 when no rules are specified) and the JAMS " +
      "International Arbitration Rules (designed for cross-border " +
      "disputes). For international contracts, specify explicitly: " +
      "'...administered by JAMS in accordance with the JAMS " +
      "International Arbitration Rules.' Relying on the Comprehensive " +
      "Rules default in a cross-border context can produce unexpected " +
      "procedural results, particularly on discovery scope and " +
      "arbitrator appointment process.")];
  } else if (hasIntl && /jams\s+comprehensive|comprehensive\s+arbitration\s+rules/.test(lower)) {
    return [flag(
      "Defective Rule Selection — domestic rules incorrectly applied", "medium",
      "The clause specifies the JAMS Comprehensive Arbitration Rules " +
      "in what appears to be an international contract. The JAMS " +
      "Comprehensive Rules were designed primarily for US domestic " +
      "disputes. For cross-border contracts, JAMS recommends its " +
      "International Arbitration Rules, which follow international " +
      "norms on discovery, confidentiality, and arbitrator appointment. " +
      "Consider substituting 'JAMS International Arbitration Rules' " +
      "unless the Comprehensive Rules are intentionally preferred.")];
  }
  return [];
}

function check_aaa_rule_set(text) {
  const lower = text.toLowerCase();
  const hasAaa = lower.includes("american arbitration association") ||
    (/\baaa\b/.test(lower) && lower.includes("arbitrat"));
  if (!hasAaa) return [];
  const hasIntl = has_international_signal(text);
  const commercial = /\b(commercial arbitration rules|aaa commercial)\b/.test(lower);
  const international = /\b(international arbitration rules|icdr rules|aaa international)\b/.test(lower);
  if (hasIntl && commercial && !international) {
    return [flag(
      "Defective Rule Selection — domestic rules incorrectly applied", "medium",
      "The clause specifies the AAA Commercial Arbitration Rules in " +
      "what appears to be an international contract. For cross-border " +
      "disputes, the AAA's international arm (ICDR -- International " +
      "Centre for Dispute Resolution) administers proceedings under the " +
      "ICDR International Arbitration Rules, which are better suited to " +
      "multinational disputes. Consider replacing 'AAA Commercial " +
      "Arbitration Rules' with 'ICDR International Arbitration Rules' " +
      "or 'AAA International Arbitration Rules' for cross-border " +
      "contracts.")];
  }
  return [];
}

function check_missing_language(text) {
  const lower = text.toLowerCase();
  if (!/\barbitrat/.test(lower)) return [];
  const L = "(english|french|chinese|spanish|german|arabic|japanese|korean)";
  const hasLanguage = new RegExp(
    "language of (the )?(arbitration|proceedings)" +
    "|(the )?language (of .{0,25})?shall be " + L +
    "|(arbitration|proceedings?) shall be (conducted|held) in " + L +
    "|conducted in " + L +
    "|proceedings shall be in " + L).test(lower);
  if (has_international_signal(text) && !hasLanguage) {
    return [flag(
      "Missing Procedural Elements — language of arbitration not specified", "low",
      "The clause does not specify the language of arbitration. In " +
      "international contracts this omission is a common source of " +
      "procedural delay: the tribunal must determine the language " +
      "before substantive proceedings can begin, generating translation " +
      "costs and potentially months of preliminary dispute. Best " +
      "practice is to state explicitly, e.g. 'The language of the " +
      "arbitration shall be English.'")];
  }
  return [];
}

function check_unilateral_option_clause(text) {
  const lower = text.toLowerCase();
  const patterns = [
    /\bonly (the )?(lender|bank|company|seller|licensor|franchisor)\b.{0,60}\b(may elect|may submit|may choose|may opt|at (its|their) option)\b/,
    /\b(lender|bank|company|seller|licensor|franchisor).{0,40}\b(may elect|at (its|their) (sole )?option|may choose)\b.{0,60}\b(arbitrat|litigat|court)/,
    /\b(borrower|customer|counterparty|buyer|licensee).{0,60}\b(exclusive(ly)?|sole(ly)?|only|shall not have the right)\b.{0,40}\b(arbitrat|court|litigat)/,
    /\b(lender|bank|company|seller|licensor|franchisor|supplier)\b.{0,10}\balone shall have the right\b.{0,40}\b(court|litigat|elect)/,
    /\b(lender|bank|company|seller|licensor|franchisor|supplier)\b.{0,15}\breserves? the right\b.{0,40}\b(court|litigat|relief|proceedings)/,
    /\b(lender|bank|company|seller|licensor|franchisor|supplier)\b.{0,15}\bmay at (its|their) sole discretion\b.{0,40}\b(court|proceedings|litigat)/,
  ];
  for (const p of patterns) {
    const m = lower.match(p);
    if (m) {
      return [flag(
        "Structural Defects — unilateral option clause", "medium",
        "The clause appears to grant only one party the right to " +
        "elect between arbitration and litigation, while the other " +
        "party is bound to a single forum. Such asymmetric clauses " +
        "are void or voidable in several jurisdictions (including " +
        "France post-Rothschild 2012, PRC, and certain EU member " +
        "states) on grounds of inequality or lack of mutuality. " +
        "Even where enforceable, they create a strategic imbalance " +
        "that may be challenged at the enforcement stage.",
        m[0].slice(0, 80))];
    }
  }
  return [];
}

function check_multi_tier_no_trigger(text) {
  const lower = text.toLowerCase().replace(/arbitration rules and mediation procedures|mediation procedures/g, "");
  let pre = /\b(amicable(ly)?|friendly negotiation|good faith|senior management|negotiat\w*|mediat\w*|conciliat\w*)\b.{0,200}\barbitrat/.test(lower);
  if (!pre) pre = /\b(shall first|first be referred|first attempt|prior to (initiating |commencing )?arbitrat)\b/.test(lower);
  if (!pre) return [];
  const trigger = /\b\d+\s+(?:calendar\s+|business\s+)?(?:days?|weeks?|months?)\b|\b(?:thirty|sixty|ninety|fourteen|twenty|one|two|three|six)\s+(?:\(\d+\)\s+)?(?:days?|weeks?|months?)\b|such (longer )?period.{0,20}agree.{0,20}writing|failing (resolution|agreement|settlement)|no agreement is reached|upon (expiry|expiration)|written notice.{0,30}(fail|unsuccess)|within\s+\d+\s+days?|mediator.{0,20}certif/.test(lower);
  if (!trigger) {
    return [flag(
      "Structural Defects — multi-tier clause without defined trigger", "medium",
      "The clause requires a pre-arbitral step (negotiation or " +
      "mediation) before arbitration may be commenced, but does not " +
      "define an objective trigger for when that step has failed — " +
      "e.g. a specific number of days, a written declaration of " +
      "impasse, or a mediator's certificate. Without a defined failure " +
      "point, a respondent can object to jurisdiction on the basis " +
      "that the condition precedent to arbitration has not been " +
      "satisfied, potentially generating a preliminary jurisdictional " +
      "challenge before substantive proceedings even begin.")];
  }
  return [];
}

function check_unworkable_tribunal_size(text) {
  const lower = text.toLowerCase();
  if (!/\barbitrat/.test(lower)) return [];
  const m = lower.match(/\b(two|2)\s+arbitrators?\b|\btribunal shall (be composed of|consist of)\s+(two|2)\b|\b(four|4)\s+arbitrators?\b|\beach party shall appoint (one|1).{0,30}two arbitrators\b/);
  if (m) {
    return [flag(
      "Missing Procedural Elements — unworkable tribunal composition (even number)", "medium",
      "The clause specifies an even number of arbitrators. " +
      "Even-numbered tribunals create deadlock risk because there " +
      "is no casting vote: if the two (or four) arbitrators cannot " +
      "agree, no award can be rendered. No major institutional rules " +
      "recognise two-arbitrator tribunals — under ICC, LCIA, SIAC and " +
      "HKIAC rules, an even-numbered panel triggers automatic " +
      "appointment of a presiding arbitrator, which may not reflect " +
      "the parties' intentions and adds cost. Specify one or three " +
      "arbitrators.",
      m[0])];
  }
  return [];
}

function check_arbitration_not_stated(text) {
  const lower = text.toLowerCase();
  if (/\barbitra/.test(lower) || !is_institutional_clause(text)) return [];
  return [flag(
    "Consent & Jurisdiction Conflict — arbitration not expressly agreed", "medium",
    "The clause names an institution but never states that disputes will " +
    "be resolved by arbitration. Most institutions also administer " +
    "mediation, so a party could argue there is no agreement to arbitrate. " +
    "Say expressly: '... shall be finally resolved by arbitration " +
    "administered by ...'.")];
}

function check_carve_outs(text) {
  const lower = text.toLowerCase();
  if (!/\barbitrat/.test(lower)) return [];
  const m = lower.match(/\b(?:except|excluding|other than|save for)\b[^.]{0,120}\bcourts?\b|\bshall be (?:resolved|determined|heard|decided|submitted) (?:in|by|before|to) (?:the )?courts?\b/);
  if (!m) return [];
  return [flag(
    "Consent & Jurisdiction Conflict — disputes carved out to the courts", "medium",
    "Some disputes are sent to the courts rather than to arbitration. " +
    "Carve-outs are lawful, but when a claim touches both categories the " +
    "parties can end up arguing about the forum first, or litigating in " +
    "parallel. Define the carve-out narrowly and say which forum decides " +
    "a mixed dispute.",
    m[0].slice(0, 80))];
}

function check_procedural_constraints(text) {
  const lower = text.toLowerCase();
  const flags = [];
  if (!/\barbitrat/.test(lower)) return flags;
  let m = lower.match(/\b(?:the\s+)?(respondent|claimant|buyer|seller|lender|borrower|company|licensor|licensee|supplier|employer|contractor|one party)\s+shall\s+(?:alone\s+)?(?:appoint|nominate|select)\s+(?:all|each|both|the\s+(?:sole|presiding))/);
  if (m) flags.push(flag(
    "Structural Defects — one party controls the tribunal", "high",
    "One party alone appoints the arbitrators. Equal treatment of the " +
    "parties in constituting the tribunal is mandatory under most " +
    "arbitration laws and article V(1)(d) of the New York Convention, " +
    "so an award made by such a tribunal is exposed to being set aside " +
    "or refused enforcement.",
    m[0]));
  m = lower.match(/\bappeal\b[^.]{0,80}\b(court|question of (law|fact)|merits)\b|\b(?:court|courts)\b[^.]{0,40}\b(?:review|re-?hear|reconsider)\b[^.]{0,30}\b(merits|award)\b|\breview (?:of the award )?on the merits\b|\bmerits review\b/);
  if (m) flags.push(flag(
    "Structural Defects — award open to appeal on the merits", "medium",
    "The clause allows the award to be appealed to a court. Most seats " +
    "do not permit appeals on questions of fact, and many limit or " +
    "exclude appeals on law, so the provision may be unenforceable and " +
    "invites satellite litigation that undermines finality.",
    m[0].slice(0, 80)));
  m = lower.match(/\baward\b[^.]{0,40}\b(?:shall not be|is not)\s+(?:enforceable|binding|final)\b[^.]{0,40}\b(?:until|unless)\b|\baward\b[^.]{0,40}\bsubject to (?:the )?(?:approval|confirmation|ratification)\b|\baward\b[^.]{0,40}\b(?:binding|final|effective|enforceable) only (?:once|after|when|if|upon)\b/);
  if (m) flags.push(flag(
    "Structural Defects — finality of the award made conditional", "medium",
    "The award only takes effect after a further approval or " +
    "confirmation step. This conflicts with the final and binding " +
    "character of an arbitral award and gives the losing party a " +
    "ground to delay or resist enforcement.",
    m[0].slice(0, 80)));
  m = lower.match(/\b(?:unanimous|unanimity|unanimously)\b/);
  if (m) flags.push(flag(
    "Structural Defects — unanimity required", "medium",
    "Requiring unanimous decisions removes the presiding arbitrator's " +
    "casting role. A single dissenting arbitrator can then block the " +
    "award, creating deadlock.",
    m[0]));
  m = lower.match(/\b(?:render|issue|make|deliver)\w*\s+(?:its|the|a)?\s*(?:final\s+)?award\s+within\s+(\d+)\s+days\b|\baward\b[^.]{0,30}\bwithin\s+(\d+)\s+days\b/);
  if (m && parseInt(m[1] || m[2], 10) <= 90) flags.push(flag(
    "Structural Defects — unrealistic deadline for the award", "medium",
    "The clause sets a very short deadline for the award. If the " +
    "tribunal cannot meet it, its mandate may expire and an award " +
    "made out of time can be challenged. Use the institution's " +
    "timetable or allow the deadline to be extended.",
    m[0]));
  m = lower.match(/\bno claim may be (?:submitted|brought|commenced)\b[^.]{0,40}\bmore than\b|\b(?:must|shall) be (?:submitted|brought|commenced) (?:to arbitration )?within\s+\w+\s+(?:\(\d+\)\s+)?(?:days|months)\b/);
  if (m) flags.push(flag(
    "Structural Defects — contractual time bar on claims", "medium",
    "The clause shortens the time for starting a claim. Whether the bar " +
    "has been met is often disputed and gets argued as a preliminary " +
    "issue before the merits, and some laws do not allow limitation " +
    "periods to be shortened this far.",
    m[0].slice(0, 80)));
  m = lower.match(/\bno (?:power|authority)\b[^.]{0,30}\binterim\b/);
  if (m) flags.push(flag(
    "Missing Procedural Elements — interim relief excluded", "low",
    "The tribunal is denied the power to order interim measures. This " +
    "is a permissible choice, but the parties will then have to go to " +
    "court for urgent relief. Make sure that is intended.",
    m[0]));
  return flags;
}

const ALL_CHECKS = [
  check_optional_language,
  check_agreement_to_agree,
  check_prc_seat_without_institution,
  check_multi_tier_conflict,
  check_institution_rules_mismatch,
  check_garbled_institution_name,
  check_missing_seat,
  check_missing_governing_law,
  check_vague_scope,
  check_number_of_arbitrators,
  check_jams_international_rule_set,
  check_aaa_rule_set,
  check_missing_language,
  check_unilateral_option_clause,
  check_multi_tier_no_trigger,
  check_unworkable_tribunal_size,
  check_arbitration_not_stated,
  check_carve_outs,
  check_procedural_constraints,
];

const WEIGHTS = { high: 3, medium: 2, low: 1 };

export function analyzeClause(text) {
  const flags = ALL_CHECKS.flatMap((check) => check(text));
  const score = flags.reduce((s, f) => s + WEIGHTS[f.severity], 0);
  // Overall level follows the most serious issue found.
  const sev = new Set(flags.map((f) => f.severity));
  const level = sev.has("high") ? "High risk" : sev.has("medium") ? "Moderate risk" : "Low risk";
  return { flags, score, level };
}
