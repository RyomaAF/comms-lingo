/* Clutch Lingo — reading helpers
 * kanaToRoma('ひとりいる')   -> 'hitoriiru'
 * kanaToHangul('ひとりいる') -> '히토리이루'
 * hangulToRoma('한 명 있어') -> 'han myeong isseo'
 */
(function () {
  'use strict';

  // kana  romaji  hangul
  const TABLE = `
あ a 아|い i 이|う u 우|え e 에|お o 오|か ka 카|き ki 키|く ku 쿠|け ke 케|こ ko 코
が ga 가|ぎ gi 기|ぐ gu 구|げ ge 게|ご go 고|さ sa 사|し shi 시|す su 스|せ se 세|そ so 소
ざ za 자|じ ji 지|ず zu 즈|ぜ ze 제|ぞ zo 조|た ta 타|ち chi 치|つ tsu 쓰|て te 테|と to 토
だ da 다|ぢ ji 지|づ zu 즈|で de 데|ど do 도|な na 나|に ni 니|ぬ nu 누|ね ne 네|の no 노
は ha 하|ひ hi 히|ふ fu 후|へ he 헤|ほ ho 호|ば ba 바|び bi 비|ぶ bu 부|べ be 베|ぼ bo 보
ぱ pa 파|ぴ pi 피|ぷ pu 푸|ぺ pe 페|ぽ po 포|ま ma 마|み mi 미|む mu 무|め me 메|も mo 모
や ya 야|ゆ yu 유|よ yo 요|ら ra 라|り ri 리|る ru 루|れ re 레|ろ ro 로|わ wa 와|を o 오|ゔ vu 부
ぁ a 아|ぃ i 이|ぅ u 우|ぇ e 에|ぉ o 오|ゃ ya 야|ゅ yu 유|ょ yo 요
きゃ kya 캬|きゅ kyu 큐|きょ kyo 쿄|ぎゃ gya 갸|ぎゅ gyu 규|ぎょ gyo 교
しゃ sha 샤|しゅ shu 슈|しょ sho 쇼|しぇ she 셰|じゃ ja 자|じゅ ju 주|じょ jo 조|じぇ je 제
ちゃ cha 차|ちゅ chu 추|ちょ cho 초|ちぇ che 체|にゃ nya 냐|にゅ nyu 뉴|にょ nyo 뇨
ひゃ hya 햐|ひゅ hyu 휴|ひょ hyo 효|びゃ bya 뱌|びゅ byu 뷰|びょ byo 뵤
ぴゃ pya 퍄|ぴゅ pyu 퓨|ぴょ pyo 표|みゃ mya 먀|みゅ myu 뮤|みょ myo 묘
りゃ rya 랴|りゅ ryu 류|りょ ryo 료|ふぁ fa 파|ふぃ fi 피|ふぇ fe 페|ふぉ fo 포
ゔぁ va 바|ゔぃ vi 비|ゔぇ ve 베|ゔぉ vo 보|てぃ ti 티|でぃ di 디|でゅ dyu 듀|とぅ tu 투|どぅ du 두
うぃ wi 위|うぇ we 웨|うぉ wo 워`;

  const KANA = {};
  TABLE.split(/[|\n]/).forEach((row) => {
    const [k, r, h] = row.trim().split(' ');
    if (k) KANA[k] = [r, h];
  });

  const PUNCT = { '、': ', ', '。': '. ', '？': '?', '！': '!', '・': ' ', '　': ' ', '/': '/' };

  const toHiragana = (s) =>
    s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

  // Split into [kind, value] tokens: kana entries, sokuon, n, long mark, others
  function tokenize(src) {
    const s = toHiragana(src);
    const out = [];
    for (let i = 0; i < s.length; ) {
      const two = s.slice(i, i + 2);
      if (KANA[two]) { out.push(['k', two]); i += 2; continue; }
      const c = s[i];
      if (KANA[c]) out.push(['k', c]);
      else if (c === 'っ') out.push(['tsu']);
      else if (c === 'ん') out.push(['n']);
      else if (c === 'ー') out.push(['long']);
      else out.push(['x', c]);
      i += 1;
    }
    return out;
  }

  function kanaToRoma(src) {
    let out = '';
    let gem = false;
    for (const [kind, v] of tokenize(src)) {
      if (kind === 'k') {
        let r = KANA[v][0];
        if (gem) { r = (r.startsWith('ch') ? 't' : r[0]) + r; gem = false; }
        out += r;
      } else if (kind === 'tsu') {
        gem = true;
      } else if (kind === 'n') {
        out += 'n';
      } else if (kind === 'long') {
        const m = out.match(/[aeiou]$/);
        if (m) out += m[0];
      } else {
        gem = false;
        out += PUNCT[v] !== undefined ? PUNCT[v] : v;
      }
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  const isBareSyllable = (ch) => {
    const c = ch ? ch.charCodeAt(0) - 0xac00 : -1;
    return c >= 0 && c < 11172 && c % 28 === 0;
  };
  const addFinal = (ch, idx) => String.fromCharCode(ch.charCodeAt(0) + idx);

  function kanaToHangul(src) {
    const out = [];
    for (const [kind, v] of tokenize(src)) {
      const last = out[out.length - 1];
      if (kind === 'k') out.push(KANA[v][1]);
      else if (kind === 'tsu') { if (isBareSyllable(last)) out[out.length - 1] = addFinal(last, 19); }
      else if (kind === 'n') { if (isBareSyllable(last)) out[out.length - 1] = addFinal(last, 4); }
      else if (kind === 'long') { /* 한국어 표기에서는 장음을 적지 않음 */ }
      else out.push(PUNCT[v] !== undefined ? PUNCT[v] : v);
    }
    return out.join('').replace(/\s+/g, ' ').trim();
  }

  // Revised Romanization (simplified, with liaison)
  const RI = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  const RV = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  const RF = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  // final index -> [final that stays, consonant moved to next syllable]
  const LIAISON = {
    1: ['', 'g'], 2: ['', 'kk'], 3: ['k', 's'], 4: ['', 'n'], 5: ['n', 'j'], 6: ['n', ''], 7: ['', 'd'],
    8: ['', 'r'], 9: ['l', 'g'], 10: ['l', 'm'], 11: ['l', 'b'], 12: ['l', 's'], 13: ['l', 't'], 14: ['l', 'p'],
    15: ['l', ''], 16: ['', 'm'], 17: ['', 'b'], 18: ['p', 's'], 19: ['', 's'], 20: ['', 'ss'],
    22: ['', 'j'], 23: ['', 'ch'], 24: ['', 'k'], 25: ['', 't'], 26: ['', 'p'], 27: ['', '']
  };

  const decompose = (ch) => {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c >= 11172) return null;
    return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28];
  };

  function hangulToRoma(src) {
    const chars = [...src];
    let out = '';
    let carry = null; // initial consonant carried from previous final
    let prevFinal = '';
    for (let i = 0; i < chars.length; i++) {
      const d = decompose(chars[i]);
      if (!d) { out += chars[i]; carry = null; prevFinal = ''; continue; }
      const [ini, vow, fin] = d;
      let initial = carry !== null ? carry : RI[ini];
      if (carry === null && ini === 5 && prevFinal === 'l') initial = 'l';
      carry = null;
      let final = RF[fin];
      const next = chars[i + 1] ? decompose(chars[i + 1]) : null;
      if (fin && next && next[0] === 11 && LIAISON[fin]) {
        final = LIAISON[fin][0];
        carry = LIAISON[fin][1];
      }
      out += initial + RV[vow] + final;
      prevFinal = final;
    }
    return out;
  }

  window.CL_READING = { kanaToRoma, kanaToHangul, hangulToRoma };
})();
