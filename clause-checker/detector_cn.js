// 中文仲裁条款瑕疵检测引擎
// Port of detector_cn.py from the arbitration-clause-checker repo; each check
// mirrors the Python function of the same name. Rules follow the PRC
// Arbitration Law and the 2006 Supreme People's Court Judicial Interpretation
// (法释〔2006〕7号).

const KNOWN_INSTITUTIONS_CN = ["中国国际经济贸易仲裁委员会", "贸仲", "贸仲委", "cietac", "中国国际经济贸易仲裁委员会上海分会", "中国国际经济贸易仲裁委员会华南分会", "中国国际经济贸易仲裁委员会南中国海仲裁中心", "中国国际经济贸易仲裁委员会西南分会", "中国国际经济贸易仲裁委员会香港仲裁中心", "贸仲香港仲裁中心", "中国国际经济贸易仲裁委员会浙江分会", "中国国际经济贸易仲裁委员会湖北分会", "中国国际经济贸易仲裁委员会福建分会", "中国国际经济贸易仲裁委员会天津国际经济金融仲裁中心", "北京仲裁委员会", "北京国际仲裁中心", "北京国际仲裁院", "北仲", "上海国际仲裁中心", "上海国际经济贸易仲裁委员会", "上海仲裁委员会", "深圳国际仲裁院", "华南国际经济贸易仲裁委员会", "深国仲", "深圳仲裁委员会", "粤港澳大湾区国际仲裁中心", "广州仲裁委员会", "广仲", "海南国际仲裁院", "海仲", "中国海事仲裁委员会", "海仲委", "香港国际仲裁中心", "hkiac", "新加坡国际仲裁中心", "siac", "国际商会", "国际商会仲裁院", "国际商会国际仲裁院", "icc", "伦敦国际仲裁院", "lcia", "武汉仲裁委员会", "武汉", "成都仲裁委员会", "成都", "西安仲裁委员会", "西安", "杭州仲裁委员会", "杭州", "南京仲裁委员会", "南京", "重庆仲裁委员会", "重庆", "天津仲裁委员会", "天津", "济南仲裁委员会", "济南", "郑州仲裁委员会", "郑州", "长沙仲裁委员会", "长沙", "沈阳仲裁委员会", "沈阳", "宁波仲裁委员会", "宁波", "青岛仲裁委员会", "青岛", "苏州仲裁委员会", "苏州", "厦门仲裁委员会", "厦门", "福州仲裁委员会", "福州", "合肥仲裁委员会", "合肥", "石家庄仲裁委员会", "石家庄", "南昌仲裁委员会", "南昌", "哈尔滨仲裁委员会", "哈尔滨", "长春仲裁委员会", "长春", "太原仲裁委员会", "太原", "南宁仲裁委员会", "南宁", "贵阳仲裁委员会", "贵阳", "昆明仲裁委员会", "昆明", "乌鲁木齐仲裁委员会", "乌鲁木齐", "兰州仲裁委员会", "兰州", "银川仲裁委员会", "银川", "西宁仲裁委员会", "西宁", "呼和浩特仲裁委员会", "呼和浩特", "拉萨仲裁委员会", "拉萨", "海口仲裁委员会", "海口", "无锡仲裁委员会", "无锡", "大连仲裁委员会", "大连", "温州仲裁委员会", "温州", "东莞仲裁委员会", "东莞", "珠海仲裁委员会", "珠海", "佛山仲裁委员会", "佛山"];

const MULTI_INSTITUTION_CITIES = {
  "北京": ["北京仲裁委员会", "中国国际经济贸易仲裁委员会"],
  "上海": ["上海仲裁委员会", "上海国际经济贸易仲裁委员会", "上海国际仲裁中心"],
};

const flag = (category, severity, message, matched_text = "") => ({ category, severity, message, matched_text });

function check_arbitration_litigation_both(text) {
  if (!/仲裁/.test(text)) return [];
  const patterns = [
    /(可以|可)向?[^。，]{0,12}(仲裁机构|仲裁委员会)?申请仲裁.{0,20}也可(以)?向(人民法院|法院)起诉/,
    /(可以|可)向(人民法院|法院)起诉.{0,20}也可(以)?(向仲裁机构|向仲裁委员会|申请)?仲裁/,
    /既可(以)?(提交)?[^。，]{0,10}仲裁.{0,15}也可(以)?(向.{0,10})?(诉讼|起诉)/,
    /既可(以)?(诉讼|起诉).{0,15}也可(以)?仲裁/,
    /仲裁或(者)?(诉讼|起诉|向.{0,6}法院)/,
    /(诉讼|起诉|向.{0,6}法院)或(者)?仲裁/,
    /申请仲裁或(者)?向.{0,15}(人民法院|法院)起诉/,
    /(交由|提交|交).{0,10}(人民法院|法院).{0,5}或.{0,15}(仲裁委|仲裁院|仲裁机构|仲裁中心)/,
    /(交由|提交|交).{0,10}(仲裁委|仲裁院|仲裁机构|仲裁中心).{0,5}或.{0,15}(人民法院|法院)/,
    /仲裁.{0,30}或(者)?(向.{0,6})?(人民法院|法院)(起诉|提起诉讼|管辖)/,
    /(仲裁|仲裁委|仲裁院).{0,10}或(者)?.{0,10}(人民法院|法院).{0,10}(起诉|诉讼|提起)/,
    /仲裁.{0,25}亦可(以)?向?[^。]{0,20}(人民法院|法院)(提起诉讼|起诉)/,
    /仲裁.{0,25}亦可(以)?(以)?诉讼(方式)?(解决)?/,
    /仲裁.{0,30}也可(以)?向[^。]{0,20}(人民法院|法院)(提起)?(诉讼|起诉)/,
    /仲裁[^。]{0,40}(均有权|有权|可以|可)[^。]{0,4}向[^。]{0,20}(人民法院|法院)(提起)?(诉讼|起诉)/,
    /仲裁.{0,25}亦可(以)?由[^。]{0,15}提起诉讼/,
    /仲裁.{0,40}保留向?(人民法院|法院)?(提起诉讼|起诉)(的权利)?/,
    /仲裁.{0,40}同时同意[^。]{0,15}(人民法院|法院)[^。]{0,10}管辖/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      return [flag("或裁或诉", "high",
    "条款同时约定了仲裁和诉讼。依司法解释第七条，此类约定的仲裁协议无效，除非一方申请仲裁后，另一方未在首次开庭前提出异议。建议删除诉讼选项，只保留仲裁。",
        m[0])];
    }
  }
  return [];
}

function check_only_rules_no_institution(text) {
  if (!/仲裁/.test(text)) return [];
  if (/该(会|院|中心|委员会)(现行有效的)?仲裁规则/.test(text)) return [];
  if (/(提交|提请|由)[^。，,]{0,15}(仲裁委员会|仲裁院|仲裁中心|仲裁庭)[^。]{0,15}(仲裁|管理|受理|按照|依照)/.test(text)) return [];
  const m = text.match(/(根据|依照|依据|按照|适用).{0,20}仲裁规则|(根据|依照|依据|按照|适用)[^。，]{0,20}规则[^。，]{0,6}仲裁/);
  if (!m) return [];
  const deeming = text.match(/(贸仲|中国国际经济贸易仲裁委员会|北仲|北京仲裁委员会|上海国际仲裁中心|深圳国际仲裁院)[^。，]{0,6}(仲裁)?规则/);
  if (deeming) {
    return [flag("仅约定仲裁规则未约定机构", "medium",
    `条款只约定了“${deeming[0]}”，没有写明由该机构仲裁。该机构的规则规定，约定适用其规则即视为提交该机构仲裁，依司法解释第四条一般可以确定机构，但仍可能引发管辖异议。建议写明“提交××仲裁委员会，按照其仲裁规则仲裁”。`,
      m[0])];
  }
  return [flag("仅约定仲裁规则未约定机构", "high",
    `条款只约定了仲裁规则（“${m[0]}”），没有约定仲裁机构。依司法解释第四条，仅约定规则的视为未约定机构，除非能据此确定机构或另行达成补充协议。最高人民法院曾认定“ICC Rules, Shanghai shall apply”无效（旭普林案）。建议写明具体仲裁机构。`,
    m[0])];
}

function check_vague_institution_by_location(text) {
  const flags = [];
  const cond = text.match(/(违约方|守约方|被告|原告|对方)(所在地|住所地)?.{0,6}(当地)?仲裁(委员会|机构)/);
  if (cond) {
    flags.push(flag("条件性约定仲裁机构", "high",
    `条款以“${cond[0]}”确定仲裁机构。谁是违约方或守约方要等案件审理后才能确定，因此签约时和申请仲裁时都无法确定具体机构，属于约定不明确，存在仲裁协议无效的风险。建议直接写明机构名称。`,
      cond[0]));
  }
  for (const [city, insts] of Object.entries(MULTI_INSTITUTION_CITIES)) {
    const m = text.match(new RegExp(`由${city}(市)?(的)?仲裁(委员会|机构)(仲裁|解决|管辖)`));
    const specific = insts.some((i) => text.includes(i));
    if (m && !specific) {
      flags.push(flag("地名+仲裁机构表述不明确", "medium",
    `条款约定由“${city}”的仲裁机构仲裁，但${city}有两家以上仲裁机构（如${insts.slice(0, 2).join("、")}）。依司法解释第六条，当事人需协议选择其中一家，不能达成一致的，仲裁协议无效。建议写明机构全称。`,
        m[0]));
    }
  }
  return flags;
}

const CANONICAL_GROUPS = {
  "贸仲": ["中国国际经济贸易仲裁委员会", "贸仲", "贸仲委", "cietac"],
  "北仲": ["北京仲裁委员会", "北京国际仲裁中心", "北京国际仲裁院", "北仲"],
  "上仲": ["上海仲裁委员会"],
  "上国仲": ["上海国际经济贸易仲裁委员会", "上海国际仲裁中心"],
  "深国仲": ["深圳国际仲裁院", "华南国际经济贸易仲裁委员会", "深国仲", "深圳仲裁委员会", "粤港澳大湾区国际仲裁中心"],
  "广仲": ["广州仲裁委员会", "广仲"],
  "海仲院": ["海南国际仲裁院", "海仲"],
  "hkiac": ["香港国际仲裁中心", "hkiac"],
  "siac": ["新加坡国际仲裁中心", "siac"],
  "icc": ["国际商会", "国际商会仲裁院", "国际商会国际仲裁院", "icc"],
  "lcia": ["伦敦国际仲裁院", "lcia"],
};

function check_multiple_institutions(text) {
  // 简称可能是其他机构全称的一部分（"上海仲裁委员会"含"海仲"），匹配简称前先去掉全称。
  let stripped = text;
  const fulls = [...new Set(Object.values(CANONICAL_GROUPS).flat().filter((a) => a.length > 3))]
    .sort((a, b) => b.length - a.length);
  for (const full of fulls) stripped = stripped.split(full).join(`〔${full}〕`);
  stripped = stripped.replace(/[一-龥]+仲裁委员会/g, "〔〕");
  // Full names for display; listed in a fixed order.
  const DISPLAY = {
    "贸仲": "中国国际经济贸易仲裁委员会", "北仲": "北京仲裁委员会", "上仲": "上海仲裁委员会",
    "上国仲": "上海国际仲裁中心", "深国仲": "深圳国际仲裁院", "广仲": "广州仲裁委员会",
    "海仲院": "海南国际仲裁院", "hkiac": "香港国际仲裁中心", "siac": "新加坡国际仲裁中心",
    "icc": "国际商会国际仲裁院", "lcia": "伦敦国际仲裁院",
  };
  let distinct = Object.entries(CANONICAL_GROUPS)
    .filter(([, aliases]) => aliases.some((a) => (a.length > 3 ? text.includes(a) : stripped.includes(a))))
    .map(([canonical]) => DISPLAY[canonical]);
  // Names outside the list above still count: "甲仲裁委员会或乙仲裁委员会".
  const joined = text.match(/([\u4e00-\u9fa5]{2,20}?(?:仲裁委员会|仲裁中心|仲裁院))(?:或者|或|、)([\u4e00-\u9fa5]{2,20}?(?:仲裁委员会|仲裁中心|仲裁院))/);
  if (joined && distinct.length < 2) {
    const names = [joined[1], joined[2]].map((n) => n.replace(/^(均应|均可|可以|应当|均|应|可)?(提交给|提交|提请|交由|递交|由|向)/, ""));
    if (names[0] !== names[1]) distinct = [...new Set([...distinct, ...names])];
  }
  if (distinct.length >= 2 && !/(协议选择|由申请人选择|由提起仲裁一方选择|任择其一)/.test(text)) {
    return [flag("约定两个以上仲裁机构", "high",
    `条款出现了${distinct.length}个仲裁机构（${distinct.join("、")}），没有约定如何选择。依司法解释第五条，当事人不能就选择哪一家达成一致的，仲裁协议无效。建议只保留一家。`)];
  }
  return [];
}

function nameOverlap(a, b) {
  const A = new Set(Array.from(a)), B = new Set(Array.from(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const ch of A) if (B.has(ch)) inter++;
  return inter / new Set([...A, ...B]).size;
}

function check_institution_name_typo(text) {
  const flags = [];
  const re = /([一-龥]{2,20}(仲裁委员会|仲裁中心|仲裁院|仲裁庭|仲裁局|仲裁联合会|仲裁协会|仲裁总会|仲裁机构))/g;
  const skipPrefixes = ["当地", "对方", "守约方", "违约方", "原告", "被告", "具体", "届时"];
  // 以区域、行业或"国际/全国"等词命名的"仲裁委员会"并非依法以设区的市命名的仲裁委员会
  const nonCityWords = ["华中", "华东", "华北", "华南", "华西", "西南", "西北", "东北", "中部", "长三角",
    "珠三角", "经贸", "商事", "贸易", "中华", "全国", "亚太", "环球", "国际", "联合"];
  // 境外并无名为"XX仲裁委员会"的常设机构
  const foreignPlaces = ["香港", "新加坡", "伦敦", "纽约", "巴黎", "日内瓦", "斯德哥尔摩", "首尔", "东京", "澳门"];
  const standardSuffixes = ["仲裁委员会", "仲裁中心", "仲裁院"];
  const suspiciousSuffixes = ["仲裁联合会", "仲裁协会", "仲裁总会", "仲裁局"];
  const standardKnown = KNOWN_INSTITUTIONS_CN.filter((k) => standardSuffixes.some((s) => k.includes(s)));

  for (const m of text.matchAll(re)) {
    // "甲仲裁委员会或乙仲裁委员会" is two names; judge the last one here
    // (two institutions are handled by check_multiple_institutions).
    const name = m[1].split(/或者|或|和|及|与|、/).pop()
      .replace(/^(均应|均可|可以|应当|均|应|可)?(提交给|提交|提请|交由|递交|由|向|将争议提交)/, "");
    const suffix = m[2];
    if (name.length <= suffix.length) continue;
    if (skipPrefixes.some((p) => name.startsWith(p)) || name.includes("当地")) continue;
    // "由武汉市仲裁机构仲裁"：单一机构城市依司法解释第六条视为约定了该机构
    if (suffix === "仲裁机构" && /^(由|提交|向)?[一-龥]{2,4}?(市)?(的)?仲裁机构$/.test(name)) continue;
    if (suspiciousSuffixes.includes(suffix)) {
      flags.push(flag("仲裁机构名称无法识别", "medium",
    `“${name}”的名称（“${suffix}”）不是中国仲裁机构通常使用的名称，中国仲裁机构一般称“仲裁委员会”“仲裁中心”或“仲裁院”。建议核实该机构是否依法登记，并写明准确全称。`,
        name));
      continue;
    }
    let recognized = standardKnown.some((k) => k.includes(name) || name.includes(k) || nameOverlap(name, k) >= 0.5);
    const prefix = name.slice(0, -suffix.length);
    if (foreignPlaces.some((fp) => prefix.startsWith(fp)) && suffix === "仲裁委员会") {
      flags.push(flag("仲裁机构名称不准确", "medium",
    `境外没有名为“${name}”的常设仲裁机构，通常的名称是“国际仲裁中心”，如香港国际仲裁中心。依司法解释第三条，名称不准确但能确定具体机构的仍然有效，能否确定由法院判断。建议改为准确全称。`,
        name));
      continue;
    }
    if (recognized && nonCityWords.some((w) => prefix.includes(w)) &&
        !KNOWN_INSTITUTIONS_CN.some((k) => name === k || k.includes(name))) {
      recognized = false; // 字面相似不足以确定具体机构
    }
    if (!recognized && suffix === "仲裁委员会" && !nonCityWords.some((w) => prefix.includes(w))) {
      recognized = true; // 按司法解释第3条容错原则，能确定城市即视为可识别
    }
    if (!recognized) {
      flags.push(flag("仲裁机构名称无法识别", "medium",
    `“${name}”与已知仲裁机构的名称都不匹配。依司法解释第三条，名称不准确但能确定具体机构的仍然有效；无法确定的，仲裁协议可能无效。建议核实并写明准确全称。`,
        name));
    }
  }
  return flags;
}

function check_missing_seat_or_language(text) {
  const hasArb = /仲裁/.test(text);
  const hasSeat = /(仲裁地(点)?(为|是|应为|应在|设在))|(在[一-龥]{2,8}(进行)?仲裁)|(仲裁地点在)/.test(text);
  if (!(hasArb && !hasSeat)) return [];
  let namesSpecific = KNOWN_INSTITUTIONS_CN
    .filter((i) => ["仲裁委员会", "仲裁中心", "仲裁院"].some((s) => i.includes(s)))
    .some((i) => text.includes(i));
  // "由厦门市仲裁机构仲裁"：该地只有一家机构时视为约定了该机构（司法解释第六条）
  const city = text.match(/(?:由|提交|向|交由)([一-龥]{2,4}?)市?的?仲裁(机构|委员会)/);
  if (city && !(city[1] in MULTI_INSTITUTION_CITIES) && KNOWN_INSTITUTIONS_CN.includes(city[1])) namesSpecific = true;
  if (namesSpecific) {
    return [flag("未约定仲裁地", "low",
    "条款没有约定仲裁地。条款已指定具体仲裁机构，因此仍可执行：国内仲裁通常以机构所在地为仲裁地；涉外仲裁依《仲裁法》第八十一条，按仲裁规则确定，规则没有规定的由仲裁庭确定。涉外合同建议写明，如“仲裁地为北京”。")];
  }
  return [flag("未约定仲裁地", "medium",
    "条款没有约定仲裁地，也没有指定可以据以确定仲裁地的仲裁机构。仲裁地决定适用的程序法和由哪个法院监督仲裁。建议写明，如“仲裁地为北京”。")];
}

function check_scope_ambiguity(text) {
  if (!/(因|与|凡因)([一-龥]{0,4})?(本合同|本协议)[^。]{0,25}(引起|发生|产生)(的)?[^。]{0,15}(一切|任何|所有)(争议|纠纷)/.test(text)) {
    return [flag("争议范围表述模糊", "low",
    "条款没有使用常见的概括性表述，如“因本合同引起的或与本合同有关的任何争议”。范围不清时，一方可能主张某项争议不在仲裁范围内。")];
  }
  return [];
}

function check_institution_left_open(text) {
  const m = text.match(/(仲裁机构|仲裁委员会)[^。]{0,15}(另行|届时|再行|事后)[^。]{0,4}(协商|约定|签订|确定|商定)|(具体|届时)[^。]{0,4}仲裁机构[^。]{0,10}(另行|协商|约定|确定)/);
  if (!m) return [];
  return [flag("未约定仲裁机构", "high",
    "条款同意仲裁，但仲裁机构留待以后约定。依《仲裁法》第二十七条、第二十九条，仲裁协议应当有选定的仲裁机构，达不成补充协议的，仲裁协议无效。建议签约时写明机构。",
    m[0])];
}

function check_narrow_scope(text) {
  const m = text.match(/关于[^。，]{0,12}(价款|货款|付款|支付|质量|交货|交付|工期|保修|结算)[^。，]{0,8}(争议|纠纷|异议)|(如|若)?对[^。，]{0,10}(质量|价款|货款|交货|结算)[^。，]{0,6}(异议|争议|纠纷)|(价款|货款|付款|质量|交货|结算)(支付)?(争议|纠纷)/);
  if (!m) return [];
  return [flag("争议范围过窄", "medium",
    `条款只把“${m[0]}”交付仲裁。其他争议，如合同效力、解除和违约赔偿，不在仲裁范围内，可能要另行诉讼。建议改为“因本合同引起的或与本合同有关的任何争议”。`,
    m[0])];
}

function check_award_and_tribunal_terms(text) {
  const flags = [];
  if (!/仲裁/.test(text)) return flags;
  let m = text.match(/(上诉|重新审理|再审|复议)/);
  if (m && /裁决/.test(text)) flags.push(flag("违反一裁终局", "high",
    "条款允许对裁决上诉、复议或重新审理。《仲裁法》第十条规定仲裁实行一裁终局，此类约定无效。法院对裁决的监督仅限于撤销和不予执行程序。",
    m[0]));
  m = text.match(/裁决[^。]{0,20}(须|需|应|应当)?经[^。]{0,20}(核准|批准|审核|确认|同意)[^。]{0,8}(后|方)/);
  if (m) flags.push(flag("裁决生效附加条件", "high",
    "条款要求裁决经第三方核准后才生效。依《仲裁法》第七十条，裁决书自作出之日起发生法律效力，此类约定与法律规定不符，可能引发裁决效力争议。",
    m[0]));
  m = text.match(/仲裁员[^。]{0,8}(由|经)[^。]{0,10}(政府|主管部门|行政机关|主管机关)[^。]{0,6}(指定|任命|选定)/);
  if (m) flags.push(flag("仲裁庭组成违反法定程序", "high",
    "条款约定仲裁员由行政机关指定。《仲裁法》第九条规定仲裁不受行政机关干涉；按此组成的仲裁庭作出的裁决，可能依第七十一条以仲裁庭组成违反法定程序被撤销。",
    m[0]));
  m = text.match(/(两|二|2|四|4)\s*名仲裁员/);
  if (m) flags.push(flag("仲裁庭人数为偶数", "medium",
    "条款约定偶数名仲裁员。《仲裁法》第四十二条规定仲裁庭由三名或一名仲裁员组成，偶数仲裁庭还可能因意见相持无法作出裁决。建议约定一名或三名。",
    m[0]));
  m = text.match(/(\d+)\s*(日|天)内[^。]{0,6}(作出|做出)?裁决|裁决[^。]{0,10}(\d+)\s*(日|天)内/);
  if (m) {
    const days = parseInt(m[1] || m[4], 10);
    if (days <= 90) flags.push(flag("裁决期限过短", "medium",
    `条款要求在${days}日内作出裁决，短于主要仲裁机构规则通常的审理期限。超期作出的裁决可能被以违反约定程序为由申请撤销。建议适用仲裁规则规定的期限。`,
      m[0]));
  }
  m = text.match(/(除|但)[^。]{0,25}(纠纷|争议)[^。]{0,4}(外|除外|应|须|由)[^。]{0,15}(法院|诉讼)?/);
  if (m && (m[0].includes("法院") || m[0].includes("外"))) {
    if (/仲裁协议(的)?效力/.test(m[0])) {
      flags.push(flag("仲裁协议效力争议交由法院", "low",
    "条款约定仲裁协议效力争议由法院决定。《仲裁法》第三十一条允许当事人请求法院裁定，此约定有效，但效力问题须先经法院程序，可能延缓仲裁。",
        m[0]));
    } else {
      flags.push(flag("部分争议排除在仲裁之外", "medium",
    "条款把部分争议排除在仲裁之外。此类约定有效，但一项纠纷同时涉及两类事项时，容易先就管辖发生争议，甚至仲裁和诉讼并行。建议明确排除范围及混合争议的处理方式。",
        m[0]));
    }
  }
  return flags;
}

const ALL_CHECKS_CN = [
  check_arbitration_litigation_both,
  check_only_rules_no_institution,
  check_vague_institution_by_location,
  check_multiple_institutions,
  check_institution_name_typo,
  check_missing_seat_or_language,
  check_scope_ambiguity,
  check_institution_left_open,
  check_narrow_scope,
  check_award_and_tribunal_terms,
];

const WEIGHTS = { high: 3, medium: 2, low: 1 };

export function analyzeClauseCn(text) {
  const flags = ALL_CHECKS_CN.flatMap((check) => check(text));
  const score = flags.reduce((s, f) => s + WEIGHTS[f.severity], 0);
  const sev = new Set(flags.map((f) => f.severity));
  const level = sev.has("high") ? "高风险" : sev.has("medium") ? "中等风险" : "低风险";
  return { flags, score, level };
}
