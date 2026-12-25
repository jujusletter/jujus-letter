/* 주주스 레터 – 만세력 엔진 (lunar-javascript 기반, 한국식 보정) */
(function (root) {
  var L = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('lunar-javascript') : root;
  var Solar = L.Solar, Lunar = L.Lunar;

  var GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  var GAN_KO = '갑을병정무기경신임계', ZHI_KO = '자축인묘진사오미신유술해';
  var EL = ['목', '화', '토', '금', '수'];
  var EL_HANJA = ['木', '火', '土', '金', '水'];
  var ZHI_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var ZHI_YANG = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]; // 체 기준 (자 양)
  // 용(用) 기준 음양: 자·오·사·해는 체용이 바뀜 → 십성 계산은 본기 지장간으로 함
  var HIDE = { '子': '壬癸', '丑': '癸辛己', '寅': '戊丙甲', '卯': '甲乙', '辰': '乙癸戊', '巳': '戊庚丙', '午': '丙己丁', '未': '丁乙己', '申': '戊壬庚', '酉': '庚辛', '戌': '辛丁戊', '亥': '戊甲壬' };
  var ZHI_ANIMAL = '쥐소호랑이토끼용뱀말양원숭이닭개돼지';
  var ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var DISHI = { '长生': '장생', '沐浴': '목욕', '冠带': '관대', '临官': '건록', '帝旺': '제왕', '衰': '쇠', '病': '병', '死': '사', '墓': '묘', '绝': '절', '胎': '태', '养': '양' };
  var UNSEONG = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  var UNSEONG_START = { '甲': 11, '丙': 2, '戊': 2, '庚': 5, '壬': 8, '乙': 6, '丁': 9, '己': 9, '辛': 0, '癸': 3 }; // 장생 지지 index

  function gi(c) { return GAN.indexOf(c); }
  function zi(c) { return ZHI.indexOf(c); }
  function ganEl(c) { return Math.floor(gi(c) / 2); }
  function ganYang(c) { return gi(c) % 2 === 0; }
  function ko(gz) { return gz.split('').map(function (c) { var g = gi(c); return g >= 0 ? GAN_KO[g] : ZHI_KO[zi(c)]; }).join(''); }

  function tenGod(dayGan, otherGan) {
    var a = ganEl(dayGan), b = ganEl(otherGan), same = ganYang(dayGan) === ganYang(otherGan);
    var d = (b - a + 5) % 5;
    return [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']][d][same ? 0 : 1];
  }
  function zhiMain(z) { var h = HIDE[z]; return h[h.length - 1]; }
  function unseong(dayGan, z) {
    var s = UNSEONG_START[dayGan], idx = zi(z);
    var step = ganYang(dayGan) ? (idx - s + 12) % 12 : (s - idx + 12) % 12;
    return UNSEONG[step];
  }
  var SINSAL12 = ['지살', '년살', '월살', '망신살', '장성살', '반안살', '역마살', '육해살', '화개살', '겁살', '재살', '천살'];
  function sinsal12(baseZhi, z) {
    var b = zi(baseZhi), start = [8, 5, 2, 11][b % 4]; // 申子辰→申, 巳酉丑→巳, 寅午戌→寅, 亥卯未→亥
    // b%4: 子0 辰4 申8 → 0 ; 丑1 巳5 酉9 →1 ; 寅2 午6 戌10 →2 ; 卯3 未7 亥11 →3
    return SINSAL12[(zi(z) - start + 12) % 12];
  }

  // ===== 한국 시간 보정 =====
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isKoreaDST(y, m, d) {
    var t = y * 10000 + m * 100 + d;
    var ranges = [[19480601, 19480913], [19490403, 19490911], [19500401, 19500910], [19510506, 19510909],
      [19550505, 19550909], [19560520, 19560930], [19570505, 19570922], [19580504, 19580921], [19590503, 19590920],
      [19600501, 19600918], [19870510, 19871011], [19880508, 19881009]];
    for (var i = 0; i < ranges.length; i++) if (t >= ranges[i][0] && t < ranges[i][1]) return true;
    return false;
  }
  function shift(y, m, d, h, mi, deltaMin) {
    var dt = new Date(Date.UTC(y, m - 1, d, h, mi) + deltaMin * 60000);
    return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), dt.getUTCHours(), dt.getUTCMinutes()];
  }

  // ===== 해외 출생지 =====
  // tz: IANA 이름(예 'America/New_York'). 브라우저 Intl의 시간대 자료로 그 시각의 UTC 차이(서머타임 포함)를 구한다.
  function tzOffsetMin(tz, utcMs) {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    var q = {}; f.formatToParts(new Date(utcMs)).forEach(function (x) { q[x.type] = x.value; });
    var asUtc = Date.UTC(+q.year, +q.month - 1, +q.day, +q.hour % 24, +q.minute, +q.second);
    return Math.round((asUtc - utcMs) / 60000);
  }
  // 그 지역 벽시계 시각 → UTC(ms). 서머타임 경계 근처도 두 번 맞춰 본다.
  function wallToUtc(tz, y, m, d, h, mi) {
    var guess = Date.UTC(y, m - 1, d, h, mi);
    var o1 = tzOffsetMin(tz, guess - 0), u = guess - o1 * 60000;
    var o2 = tzOffsetMin(tz, u); if (o2 !== o1) u = guess - o2 * 60000;
    return u;
  }
  function stdOffsetMin(tz, y) { return Math.min(tzOffsetMin(tz, Date.UTC(y, 0, 15)), tzOffsetMin(tz, Date.UTC(y, 6, 15))); }
  function fromUtc(ms, addMin) { var dt = new Date(ms + addMin * 60000); return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), dt.getUTCHours(), dt.getUTCMinutes()]; }
  function isKoreaTz(tz) { return !tz || tz === 'Asia/Seoul'; }

  /**
   * p: {name, gender:'F'|'M', calendar:'solar'|'lunar', leap:bool, y,m,d, h,mi (null=시간모름),
   *     opts:{localCorrection:true(-30분), yajasi:false},
   *     tz:'Asia/Seoul'(기본) | IANA 시간대, lon: 출생지 경도(동경 +, 서경 -). 해외 출생이면 tz와 lon을 같이 넣는다}
   */
  function compute(p) {
    var o = Object.assign({ localCorrection: true, yajasi: false }, p.opts || {});
    var y = +p.y, m = +p.m, d = +p.d;
    var noTime = (p.h === null || p.h === undefined || p.h === '');
    var h = noTime ? 12 : +p.h, mi = noTime ? 0 : +(p.mi || 0);
    var solarInput;
    if (p.calendar === 'lunar') {
      var lu = Lunar.fromYmdHms(y, p.leap ? -m : m, d, h, mi, 0);
      var so = lu.getSolar();
      solarInput = [so.getYear(), so.getMonth(), so.getDay()];
    } else solarInput = [y, m, d];
    var notes = [];
    if (!isKoreaTz(p.tz)) {
      // 해외: 벽시계 → UTC → 절기는 베이징시(UTC+8), 일·시주는 출생지 지방시(경도 1°=4분) 또는 표준시
      var u = wallToUtc(p.tz, solarInput[0], solarInput[1], solarInput[2], h, mi);
      var off = tzOffsetMin(p.tz, u), std = stdOffsetMin(p.tz, solarInput[0]);
      if (off !== std && !noTime) notes.push('서머타임 기간 출생 → ' + ((off - std) / 60) + '시간 빼서 계산');
      var lon = (p.lon === 0 || p.lon) ? +p.lon : std / 4;
      var bjX = fromUtc(u, 480);
      var locX = o.localCorrection ? fromUtc(u, Math.round(lon * 4)) : fromUtc(u, std);
      if (o.localCorrection && !noTime) notes.push('출생지 지방시 보정 (경도 ' + lon + '°, 실제 계산 시각 ' + pad(locX[3]) + ':' + pad(locX[4]) + ')');
      return finish(p, o, solarInput, noTime, notes, bjX, locX);
    }
    var dst = isKoreaDST(solarInput[0], solarInput[1], solarInput[2]);
    var dstShift = (dst && !noTime) ? -60 : 0;
    if (dstShift) notes.push('서머타임 기간 출생 → 1시간 빼서 계산');
    // 절기 판정용: 베이징시(UTC+8)로 환산 → KST-60분
    var bj = shift(solarInput[0], solarInput[1], solarInput[2], h, mi, dstShift - 60);
    // 일주·시주용: 지방시(동경 127.5°) → KST-30분
    var loc = shift(solarInput[0], solarInput[1], solarInput[2], h, mi, dstShift + (o.localCorrection ? -30 : 0));
    if (o.localCorrection && !noTime) notes.push('한국 지방시 보정 -30분 적용 (실제 계산 시각 ' + pad(loc[3]) + ':' + pad(loc[4]) + ')');
    return finish(p, o, solarInput, noTime, notes, bj, loc);
  }
  function finish(p, o, solarInput, noTime, notes, bj, loc) {

    var ecA = Solar.fromYmdHms(bj[0], bj[1], bj[2], bj[3], bj[4], 0).getLunar().getEightChar();
    var dayDate = noTime ? [solarInput[0], solarInput[1], solarInput[2], 12, 0] : loc;
    var ecB = Solar.fromYmdHms(dayDate[0], dayDate[1], dayDate[2], dayDate[3], dayDate[4], 0).getLunar().getEightChar();
    ecB.setSect(o.yajasi ? 2 : 1);
    if (!noTime && loc[3] === 23) notes.push(o.yajasi ? '야자시 적용: 23시대는 당일 일주 유지' : '23시 이후 출생 → 다음날 일주로 계산 (조자시 기준)');

    var pillars = [
      { key: 'hour', label: '시주', gz: noTime ? null : ecB.getTime() },
      { key: 'day', label: '일주', gz: ecB.getDay() },
      { key: 'month', label: '월주', gz: ecA.getMonth() },
      { key: 'year', label: '년주', gz: ecA.getYear() }
    ];
    var dayGan = pillars[1].gz[0];
    var yearZhi = pillars[3].gz[1], dayZhi = pillars[1].gz[1];
    pillars.forEach(function (pl) {
      if (!pl.gz) return;
      var g = pl.gz[0], z = pl.gz[1];
      pl.gan = g; pl.zhi = z; pl.ko = ko(pl.gz);
      pl.ganKo = GAN_KO[gi(g)]; pl.zhiKo = ZHI_KO[zi(z)];
      pl.ganEl = EL[ganEl(g)]; pl.zhiEl = EL[ZHI_EL[zi(z)]];
      pl.ganYang = ganYang(g); pl.zhiYang = !!ZHI_YANG[zi(z)];
      pl.ganTen = pl.key === 'day' ? '일간(나)' : tenGod(dayGan, g);
      pl.zhiTen = tenGod(dayGan, zhiMain(z));
      pl.hide = HIDE[z].split('').map(function (c) { return { c: c, ko: GAN_KO[gi(c)], ten: tenGod(dayGan, c) }; });
      pl.unseong = unseong(dayGan, z);
      pl.unseongSelf = unseong(g, z); // 자좌(봉) 12운성
      pl.sinsalYear = sinsal12(yearZhi, z);
      pl.sinsalDay = sinsal12(dayZhi, z);
    });
    var P = pillars.filter(function (x) { return x.gz; });

    // 오행 분포 (천간+지지 본기 기준 8글자)
    var cnt = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    P.forEach(function (pl) { cnt[pl.ganEl]++; cnt[pl.zhiEl]++; });

    // 신살·귀인
    var stars = findStars(P, dayGan, pillars[3].gz[0], pillars[2].gz[1]);
    var rels = findRelations(P);

    // 대운
    var genderNum = p.gender === 'M' ? 1 : 0;
    var yun = ecA.getYun(genderNum);
    var birthYear = solarInput[0];
    var daeun = yun.getDaYun().slice(1, 11).map(function (dy) {
      var gz = dy.getGanZhi();
      return { gz: gz, ko: ko(gz), startYear: dy.getStartYear(), endYear: dy.getEndYear(), startAge: dy.getStartAge() /* 한국나이 */,
        ganTen: tenGod(dayGan, gz[0]), zhiTen: tenGod(dayGan, zhiMain(gz[1])), unseong: unseong(dayGan, gz[1]),
        ganEl: EL[ganEl(gz[0])], zhiEl: EL[ZHI_EL[zi(gz[1])]] };
    });
    var forward = yun.isForward();

    var lunarOfBirth = Solar.fromYmd(solarInput[0], solarInput[1], solarInput[2]).getLunar();
    return {
      input: p, solar: solarInput, noTime: noTime, notes: notes,
      lunarStr: lunarOfBirth.getYear() + '.' + Math.abs(lunarOfBirth.getMonth()) + '.' + lunarOfBirth.getDay() + (lunarOfBirth.getMonth() < 0 ? ' (윤달)' : ''),
      animal: ANIMALS[zi(yearZhi)], pillars: pillars, dayGan: dayGan, dayGanKo: GAN_KO[gi(dayGan)], dayEl: EL[ganEl(dayGan)],
      elements: cnt, stars: stars, relations: rels,
      daeun: daeun, daeunSu: yun.getStartYear(), daeunMonths: yun.getStartMonth(), forward: forward,
      gongmang: ko(ecB.getDayXunKong())
    };
  }

  function findStars(P, dayGan, yearGan, monthZhi) {
    var out = [];
    function add(name, where, basis, desc, good) { out.push({ name: name, where: where, basis: basis, desc: desc, good: good }); }
    function zhiHits(list) { return P.filter(function (pl) { return list.indexOf(pl.zhi) >= 0; }).map(function (pl) { return pl.label; }); }
    function ganHits(list) { return P.filter(function (pl) { return list.indexOf(pl.gan) >= 0; }).map(function (pl) { return pl.label; }); }

    var CHEONEUL = { '甲': '丑未', '戊': '丑未', '庚': '丑未', '乙': '子申', '己': '子申', '丙': '亥酉', '丁': '亥酉', '辛': '寅午', '壬': '巳卯', '癸': '巳卯' };
    var cDay = zhiHits(CHEONEUL[dayGan]), cYear = zhiHits(CHEONEUL[yearGan]);
    var ceDesc = '가장 강력한 길신. 위기 때 도와주는 사람·뜻밖의 구원이 붙는 별. 사람 덕, 윗사람 덕으로 해석.';
    if (cDay.length) add('천을귀인', cDay, '일간 ' + GAN_KO[gi(dayGan)] + ' 기준 (' + CHEONEUL[dayGan].split('').map(function (z) { return ZHI_KO[zi(z)]; }).join('·') + ')', ceDesc, true);
    if (cYear.length) add('천을귀인', cYear, '년간 ' + GAN_KO[gi(yearGan)] + ' 기준 (' + CHEONEUL[yearGan].split('').map(function (z) { return ZHI_KO[zi(z)]; }).join('·') + ')', ceDesc, true);

    var MUNCHANG = { '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申', '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯' };
    var w = zhiHits(MUNCHANG[dayGan]); if (w.length) add('문창귀인', w, '일간 기준', '글·공부·표현력의 별. 시험, 문서, 기획, 콘텐츠에 유리.', true);
    var HAKDANG = { '甲': '亥', '乙': '午', '丙': '寅', '丁': '酉', '戊': '寅', '己': '酉', '庚': '巳', '辛': '子', '壬': '申', '癸': '卯' };
    w = zhiHits(HAKDANG[dayGan]); if (w.length) add('학당귀인', w, '일간 기준', '배움의 별. 공부·자격·학위 운이 붙음.', true);
    var LOK = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
    w = zhiHits(LOK[dayGan]); if (w.length) add('건록(록)', w, '일간 기준', '자기 힘으로 먹고사는 기반. 직업·월급·자립심.', true);
    var GEUMYEO = { '甲': '辰', '乙': '巳', '丙': '未', '丁': '申', '戊': '未', '己': '申', '庚': '戌', '辛': '亥', '壬': '丑', '癸': '寅' };
    w = zhiHits(GEUMYEO[dayGan]); if (w.length) add('금여록', w, '일간 기준', '품위·좋은 배우자·물질적 여유를 상징.', true);
    var CHEONDEOK = { '寅': '丁', '卯': '申', '辰': '壬', '巳': '辛', '午': '亥', '未': '甲', '申': '癸', '酉': '寅', '戌': '丙', '亥': '乙', '子': '巳', '丑': '庚' };
    var t = CHEONDEOK[monthZhi]; w = gi(t) >= 0 ? ganHits(t) : zhiHits(t); if (w.length) add('천덕귀인', w, '월지 기준', '하늘의 덕. 큰 화를 작게 줄여주는 보호막.', true);
    var WOLDEOK = { '寅': '丙', '午': '丙', '戌': '丙', '申': '壬', '子': '壬', '辰': '壬', '亥': '甲', '卯': '甲', '未': '甲', '巳': '庚', '酉': '庚', '丑': '庚' };
    w = ganHits(WOLDEOK[monthZhi]); if (w.length) add('월덕귀인', w, '월지 기준', '덕망·인복. 흉을 누그러뜨림.', true);
    var YANGIN = { '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子' };
    if (YANGIN[dayGan]) { w = zhiHits(YANGIN[dayGan]); if (w.length) add('양인살', w, '일간 기준', '칼날 같은 강한 기운. 추진력·승부욕, 과하면 다툼·수술수.', false); }
    var HONGYEOM = { '甲': '午', '乙': '午', '丙': '寅', '丁': '未', '戊': '辰', '己': '辰', '庚': '戌', '辛': '酉', '壬': '子', '癸': '申' };
    w = zhiHits(HONGYEOM[dayGan]); if (w.length) add('홍염살', w, '일간 기준', '이성을 끄는 색기·매력. 연예·뷰티·대중 노출에 유리.', null);
    // 도화·역마·화개 (년지/일지 삼합 기준)
    var yZ = P.filter(function (x) { return x.key === 'year'; })[0].zhi, dZ = P.filter(function (x) { return x.key === 'day'; })[0].zhi;
    [['도화살', '년살', '인기·매력·끼. 사람들의 시선을 끄는 힘.'], ['역마살', '역마살', '이동·변화·해외·출장. 한 자리에 오래 못 있음.'], ['화개살', '화개살', '예술·종교·학문·고독. 혼자 파고드는 힘.']].forEach(function (s) {
      var hits = P.filter(function (pl) { return (sinsal12(yZ, pl.zhi) === s[1] && pl.key !== 'year') || (sinsal12(dZ, pl.zhi) === s[1] && pl.key !== 'day'); }).map(function (pl) { return pl.label; });
      if (hits.length) add(s[0], hits, '년지·일지 삼합 기준', s[2], null);
    });
    var BAEKHO = ['甲辰', '乙未', '丙戌', '丁丑', '戊辰', '壬戌', '癸丑'];
    w = P.filter(function (pl) { return BAEKHO.indexOf(pl.gz) >= 0; }).map(function (pl) { return pl.label; }); if (w.length) add('백호살', w, '간지', '강한 에너지·사고수·수술수. 전문직으로 쓰면 큰 힘.', false);
    var GOEGANG = ['庚辰', '庚戌', '壬辰', '壬戌', '戊戌'];
    w = P.filter(function (pl) { return GOEGANG.indexOf(pl.gz) >= 0; }).map(function (pl) { return pl.label; }); if (w.length) add('괴강살', w, '간지', '극단적인 강함·리더십. 기복이 큼.', null);
    var GORAN = ['甲寅', '乙巳', '丙午', '丁巳', '戊午', '戊申', '辛亥', '壬子'];
    var dp = P.filter(function (x) { return x.key === 'day'; })[0];
    if (GORAN.indexOf(dp.gz) >= 0) add('고란살', ['일주'], '일주', '배우자 자리에 외로움이 깃든 별. 독립심 강하고 연애에서 "혼자서도 잘함"이 독이 될 수 있음.', false);
    var HYEONCHIM = '甲申卯午辛';
    var hc = 0; P.forEach(function (pl) { if (HYEONCHIM.indexOf(pl.gan) >= 0) hc++; if (HYEONCHIM.indexOf(pl.zhi) >= 0) hc++; });
    if (hc >= 2) add('현침살', ['원국 ' + hc + '글자'], '글자 모양', '바늘처럼 예리함. 정밀한 손기술·말솜씨·분석력, 날카로운 말투 주의.', null);
    // 원진·귀문
    var WONJIN = ['子未', '丑午', '寅酉', '卯辰', '巳戌', '亥申'], GWIMUN = ['子酉', '丑午', '寅未', '卯申', '辰亥', '巳戌'];
    var wj = pairScan(P, WONJIN); if (wj.length) add('원진살', wj.map(function (h) { return h.join('-'); }), '지지 쌍', '서로 미워하면서도 끌리는 관계. 예민함·애증.', false);
    var gm = pairScan(P, GWIMUN); if (gm.length) add('귀문관살', gm.map(function (h) { return h.join('-'); }), '지지 쌍', '직관·영감이 뛰어나지만 신경이 예민. 수면·불안 관리 필요.', null);
    return out;
  }
  function pairScan(P, pairs) {
    var res = [];
    for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
      var a = P[i].zhi, b = P[j].zhi;
      if (pairs.indexOf(a + b) >= 0 || pairs.indexOf(b + a) >= 0) res.push([P[i].label, P[j].label]);
    }
    return res;
  }
  function findRelations(P) {
    var out = [];
    var GH = { '甲己': '토', '乙庚': '금', '丙辛': '수', '丁壬': '목', '戊癸': '화' }, GC = ['甲庚', '乙辛', '丙壬', '丁癸'];
    var ZH = { '子丑': '토', '寅亥': '목', '卯戌': '화', '辰酉': '금', '巳申': '수', '午未': '화' };
    var CH = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'], PA = ['子酉', '午卯', '申巳', '寅亥', '辰丑', '戌未'], HAE = ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'];
    var HYEONG = ['寅巳', '巳申', '寅申', '丑戌', '戌未', '丑未', '子卯'];
    function has(list, a, b) { return list.indexOf(a + b) >= 0 || list.indexOf(b + a) >= 0; }
    function getMap(map, a, b) { return map[a + b] || map[b + a]; }
    for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
      var A = P[i], B = P[j], where = A.label + '-' + B.label;
      var g = getMap(GH, A.gan, B.gan); if (g) out.push({ type: '천간합', text: A.ganKo + B.ganKo + '합(' + g + ')', where: where });
      if (has(GC, A.gan, B.gan)) out.push({ type: '천간충', text: A.ganKo + B.ganKo + '충', where: where });
      var z = getMap(ZH, A.zhi, B.zhi); if (z) out.push({ type: '육합', text: A.zhiKo + B.zhiKo + '합(' + z + ')', where: where });
      if (has(CH, A.zhi, B.zhi)) out.push({ type: '충', text: A.zhiKo + B.zhiKo + '충', where: where });
      if (has(HYEONG, A.zhi, B.zhi)) out.push({ type: '형', text: A.zhiKo + B.zhiKo + '형', where: where });
      if (A.zhi === B.zhi && '辰午酉亥'.indexOf(A.zhi) >= 0) out.push({ type: '형', text: A.zhiKo + A.zhiKo + '자형', where: where });
      if (has(PA, A.zhi, B.zhi)) out.push({ type: '파', text: A.zhiKo + B.zhiKo + '파', where: where });
      if (has(HAE, A.zhi, B.zhi)) out.push({ type: '해', text: A.zhiKo + B.zhiKo + '해', where: where });
    }
    // 삼합/반합
    var SAM = [['申子辰', '수'], ['寅午戌', '화'], ['巳酉丑', '금'], ['亥卯未', '목']];
    var zs = P.map(function (x) { return x.zhi; });
    SAM.forEach(function (s) {
      var present = s[0].split('').filter(function (c) { return zs.indexOf(c) >= 0; });
      if (present.length === 3) out.push({ type: '삼합', text: present.map(function (c) { return ZHI_KO[zi(c)]; }).join('') + ' 삼합(' + s[1] + '국)', where: '원국' });
      else if (present.length === 2 && present.indexOf(s[0][1]) >= 0) out.push({ type: '반합', text: present.map(function (c) { return ZHI_KO[zi(c)]; }).join('') + ' 반합(' + s[1] + ')', where: '원국' });
    });
    return out;
  }


  var CHEONEUL_T = { '甲': '丑未', '戊': '丑未', '庚': '丑未', '乙': '子申', '己': '子申', '丙': '亥酉', '丁': '亥酉', '辛': '寅午', '壬': '巳卯', '癸': '巳卯' };
  function pairIn(list, a, b) { return list.indexOf(a + b) >= 0 || list.indexOf(b + a) >= 0; }
  /* 궁합 점수 (규칙 기반, 100점 만점 근사) */
  function compat(A, B) {
    /* v2: 배우자성(성별) · 용신 보완 · 원국 전체 합을 먼저 보고, 충·형·원진은 '조율 포인트'로 작게 감점 */
    var s = 60, why = [];
    function add(n, t) { s += n; why.push({ n: n, t: t }); }
    var ga = A.dayGan, gb = B.dayGan, ea = ganEl(ga), eb = ganEl(gb);
    var tAB = tenGod(ga, gb), tBA = tenGod(gb, ga);
    var gA = A.input && A.input.gender, gB = B.input && B.input.gender, spouse = 0;
    function spouseStar(g, t) { return g === 'F' ? (t === '정관' ? 12 : t === '편관' ? 7 : 0) : g === 'M' ? (t === '정재' ? 12 : t === '편재' ? 7 : 0) : 0; }
    if (gA && gB && gA !== gB) {
      var x = spouseStar(gA, tAB), y = spouseStar(gB, tBA);
      if (x) add(x, 'B 일간이 A에게 ' + tAB + ' — A 사주에서 배우자 별에 해당');
      if (y) add(y, 'A 일간이 B에게 ' + tBA + ' — B 사주에서 배우자 별에 해당');
      spouse = x + y;
    }
    var GH = ['甲己', '乙庚', '丙辛', '丁壬', '戊癸'];
    if (pairIn(GH, ga, gb)) add(16, '일간 ' + GAN_KO[gi(ga)] + GAN_KO[gi(gb)] + '합 — 서로 끌어당기는 짝');
    else if ((ea + 1) % 5 === eb || (eb + 1) % 5 === ea) add(8, '일간 상생 — 한쪽이 다른 쪽을 키워줌');
    else if (ea === eb) add(5, '일간 같은 오행 — 친구 같은 편안함');
    else if (!spouse) add(-3, '일간 상극 — 기질 차이, 조율 필요');
    if (pairIn(['甲庚', '乙辛', '丙壬', '丁癸'], ga, gb)) add(-4, '일간 ' + GAN_KO[gi(ga)] + GAN_KO[gi(gb)] + '충 — 끌리는 만큼 정면으로 부딪힘 (조율 포인트)');
    var za = A.pillars[1].zhi, zb = B.pillars[1].zhi;
    var LH = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'], CH = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'], HY = ['寅巳', '巳申', '寅申', '丑戌', '戌未', '丑未', '子卯'], WJ = ['子未', '丑午', '寅酉', '卯辰', '巳戌', '亥申'], HAE = ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'];
    var SAM = ['申子辰', '寅午戌', '巳酉丑', '亥卯未'];
    function sam(a, b) { return a !== b && SAM.some(function (g) { return g.indexOf(a) >= 0 && g.indexOf(b) >= 0; }); }
    var zk = ZHI_KO[zi(za)] + ZHI_KO[zi(zb)];
    if (pairIn(LH, za, zb)) add(12, '일지(배우자 자리) ' + zk + ' 육합 — 생활 궁합 좋음');
    else if (sam(za, zb)) add(8, '일지 ' + zk + ' 삼합 기운 — 같은 방향을 봄');
    else if (za === zb) add(3, '일지 같음 — 생활 리듬 비슷');
    if (pairIn(CH, za, zb)) add(-8, '일지 ' + zk + ' 충 — 생활 방식 차이 (조율 포인트)');
    if (pairIn(HY, za, zb)) add(-4, '일지 ' + zk + ' 형 — 사소한 마찰 (조율 포인트)');
    if (pairIn(WJ, za, zb)) add(-5, '일지 ' + zk + ' 원진 — 서운함이 쌓이기 쉬움 (조율 포인트)');
    else if (pairIn(HAE, za, zb)) add(-3, '일지 ' + zk + ' 해 — 은근한 신경전 (조율 포인트)');
    var ya = A.pillars[3].zhi, yb = B.pillars[3].zhi, yk = ZHI_KO[zi(ya)] + ZHI_KO[zi(yb)];
    if (pairIn(LH, ya, yb) || sam(ya, yb)) add(4, '띠 ' + yk + ' 합 — 집안·배경 분위기 맞음');
    if (pairIn(CH, ya, yb)) add(-3, '띠 ' + yk + ' 충');
    // 원국 전체 교차 합·충 (일주끼리는 위에서 봤으니 제외)
    var hap = 0, chung = 0, hapT = [];
    A.pillars.forEach(function (pa, i) { if (!pa || !pa.gz) return; B.pillars.forEach(function (pb, j) {
      if (!pb || !pb.gz || (i === 1 && j === 1)) return;
      if (pairIn(GH, pa.gan, pb.gan)) { hap++; hapT.push(GAN_KO[gi(pa.gan)] + GAN_KO[gi(pb.gan)] + '합'); }
      if (pairIn(LH, pa.zhi, pb.zhi) || sam(pa.zhi, pb.zhi)) { hap++; hapT.push(ZHI_KO[zi(pa.zhi)] + ZHI_KO[zi(pb.zhi)] + '합'); }
      if (pairIn(CH, pa.zhi, pb.zhi)) chung++;
    }); });
    if (hap) add(Math.min(hap * 3, 12), '두 원국 사이 합 ' + hap + '개 — ' + hapT.slice(0, 4).join(', ') + (hapT.length > 4 ? ' 외' : '') + ' (자꾸 엮이는 인연)');
    if (chung) add(-Math.min(chung * 2, 6), '두 원국 사이 충 ' + chung + '개 — 부딪히는 지점 (조율 포인트)');
    var EL5 = ['목', '화', '토', '금', '수'], comp = 0, compT = [];
    EL5.forEach(function (k) {
      if (A.elements[k] === 0 && B.elements[k] >= 2) { comp += 4; compT.push('B가 A의 ' + k + ' 채움'); }
      if (B.elements[k] === 0 && A.elements[k] >= 2) { comp += 4; compT.push('A가 B의 ' + k + ' 채움'); }
    });
    if (comp) add(Math.min(comp, 12), '오행 보완 — ' + compT.join(', '));
    // 용신 보완: 상대가 내게 필요한 기운을 갖고 있는지
    try {
      var uA = gaeun(A).main, uB = gaeun(B).main;
      if (uA && B.elements[uA] >= 2) add(8, 'B가 A에게 필요한 ' + uA + ' 기운을 넉넉히 가짐 — 같이 있으면 A가 편해짐');
      else if (uA && B.elements[uA] >= 1) add(4, 'B가 A에게 필요한 ' + uA + ' 기운을 가짐');
      if (uB && A.elements[uB] >= 2) add(8, 'A가 B에게 필요한 ' + uB + ' 기운을 넉넉히 가짐 — 같이 있으면 B가 편해짐');
      else if (uB && A.elements[uB] >= 1) add(4, 'A가 B에게 필요한 ' + uB + ' 기운을 가짐');
    } catch (e) {}
    var ceA = CHEONEUL_T[ga], ceB = CHEONEUL_T[gb];
    function hasZ(C, list) { return C.pillars.some(function (pl) { return pl && pl.gz && list.indexOf(pl.zhi) >= 0; }); }
    if (hasZ(B, ceA)) add(5, 'B가 A의 천을귀인 글자를 가짐 — A에게 귀인');
    if (hasZ(A, ceB)) add(5, 'A가 B의 천을귀인 글자를 가짐 — B에게 귀인');
    var score = Math.max(52, Math.min(97, Math.round(78 + (s - 96) * 0.75)));  // 보정: 무작위 상대 기준 중앙값 ~78, 하위10% ~64, 상위10% ~92
    return { score: score, raw: s, why: why, tenAB: tAB, tenBA: tBA };
  }
  /* 연간 월운 (절기 기준 월주) */
  function months(chart, year) {
    var res = [];
    for (var m = 1; m <= 12; m++) {
      var lu = Solar.fromYmd(year, m, 20).getLunar(), gz = lu.getMonthInGanZhiExact();
      res.push({ m: m, gz: gz, ko: ko(gz), ganTen: tenGod(chart.dayGan, gz[0]), zhiTen: tenGod(chart.dayGan, zhiMain(gz[1])), unseong: unseong(chart.dayGan, gz[1]) });
    }
    return res;
  }

  /* 개운 오행 추정: 신강/신약 → 도움 오행 중 가장 적은 것 */
  function gaeun(chart) {
    var d = ganEl(chart.dayGan), EL5 = ['목', '화', '토', '금', '수'];
    var w = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    chart.pillars.forEach(function (pl) {
      if (!pl.gz) return;
      w[pl.ganEl] += 1; w[pl.zhiEl] += (pl.key === 'month' ? 3 : 1.2);
    });
    var me = EL5[d], mother = EL5[(d + 4) % 5];
    var support = w[me] + w[mother], total = 0; EL5.forEach(function (k) { total += w[k]; });
    var strong = support >= total / 2;
    var helpful = strong ? [EL5[(d + 1) % 5], EL5[(d + 2) % 5], EL5[(d + 3) % 5]] : [mother, me];
    var main = helpful.slice().sort(function (a, b) { return chart.elements[a] - chart.elements[b] || w[a] - w[b]; })[0];
    var excess = EL5.slice().sort(function (a, b) { return chart.elements[b] - chart.elements[a]; })[0];
    if (helpful.indexOf(excess) >= 0) excess = null;
    var missing = EL5.filter(function (k) { return chart.elements[k] === 0; });
    return { strong: strong, ratio: Math.round(support / total * 100), helpful: helpful, main: main, excess: excess, missing: missing };
  }
  function yearGz(year) { return Solar.fromYmd(year, 6, 1).getLunar().getYearInGanZhiExact(); }
  function seun(chart, fromYear, toYear) {
    var res = [];
    for (var y = fromYear; y <= toYear; y++) {
      var gz = yearGz(y);
      res.push({ year: y, gz: gz, ko: ko(gz), age: y - chart.solar[0] + 1, ganTen: tenGod(chart.dayGan, gz[0]), zhiTen: tenGod(chart.dayGan, zhiMain(gz[1])), unseong: unseong(chart.dayGan, gz[1]) });
    }
    return res;
  }
  function today(chart, date) {
    var dt = date || new Date();
    var so = Solar.fromYmdHms(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), 12, 0, 0);
    var lu = so.getLunar();
    var dgz = lu.getDayInGanZhi(), mgz = lu.getMonthInGanZhiExact(), ygz = lu.getYearInGanZhiExact();
    return { dayGz: dgz, dayKo: ko(dgz), monthKo: ko(mgz), yearKo: ko(ygz), ganTen: tenGod(chart.dayGan, dgz[0]), zhiTen: tenGod(chart.dayGan, zhiMain(dgz[1])), unseong: unseong(chart.dayGan, dgz[1]),
      sinsal: sinsal12(chart.pillars[3].zhi, dgz[1]), lunar: Math.abs(lu.getMonth()) + '.' + lu.getDay() };
  }

  // AI에 넘길 텍스트 요약
  function toText(c) {
    var p = c.input, L2 = [];
    L2.push('이름: ' + (p.name || '') + ' / 성별: ' + (p.gender === 'M' ? '남' : '여'));
    L2.push('생년월일시: 양력 ' + c.solar.join('.') + (c.noTime ? ' (시간 모름)' : ' ' + pad(+p.h) + ':' + pad(+(p.mi || 0))) + ' / 음력 ' + c.lunarStr + ' / ' + c.animal + '띠');
    if (c.notes.length) L2.push('보정: ' + c.notes.join('; '));
    L2.push('');
    L2.push('[원국] (시주·일주·월주·년주)');
    c.pillars.forEach(function (pl) {
      if (!pl.gz) { L2.push(pl.label + ': 시간 모름'); return; }
      L2.push(pl.label + ': ' + pl.gz + '(' + pl.ko + ') | 천간 ' + pl.ganKo + '(' + pl.ganEl + ', ' + pl.ganTen + ') / 지지 ' + pl.zhiKo + '(' + pl.zhiEl + ', ' + pl.zhiTen + ') | 지장간 ' + pl.hide.map(function (h) { return h.ko + '(' + h.ten + ')'; }).join(' ') + ' | 12운성 ' + pl.unseong + ' | 12신살(년지기준) ' + pl.sinsalYear);
    });
    L2.push('오행 분포(8글자 본기): ' + Object.keys(c.elements).map(function (k) { return k + ' ' + c.elements[k]; }).join(', '));
    L2.push('합충형파해: ' + (c.relations.length ? c.relations.map(function (r) { return r.text + '[' + r.where + ']'; }).join(', ') : '없음'));
    L2.push('신살·귀인: ' + (c.stars.length ? c.stars.map(function (s) { return s.name + '(' + [].concat(s.where).join('/') + ', ' + s.basis + ')'; }).join(', ') : '없음'));
    L2.push('공망(일주 기준): ' + c.gongmang);
    L2.push('대운: ' + (c.forward ? '순행' : '역행') + ', 대운수 ' + c.daeunSu + ' / ' + c.daeun.map(function (d) { return d.startAge + '세(' + d.startYear + '~' + d.endYear + ') ' + d.ko + '[' + d.ganTen + '/' + d.zhiTen + ', ' + d.unseong + ']'; }).join(' → '));
    return L2.join('\n');
  }


  function balance(c){
    var els=c.elements, keys=['목','화','토','금','수'], n=0;
    keys.forEach(function(k){ n+=els[k]||0; });
    var ideal=n/5, dev=0, miss=0;
    keys.forEach(function(k){ dev+=Math.abs((els[k]||0)-ideal); if(!(els[k]||0)) miss++; });
    var maxDev=2*(n-ideal);
    var g=gaeun(c), even=1-dev/maxDev, sb=1-Math.abs(g.ratio-50)/50;
    var score=Math.round(60*even+40*sb-5*miss);
    return {score:Math.max(0,Math.min(100,score)), even:Math.round(even*100), strength:g.ratio, missing:miss};
  }
  var api = { balance: balance, gaeun: gaeun, compat: compat, months: months, compute: compute, seun: seun, today: today, toText: toText, ko: ko, tenGod: tenGod, EL: EL, EL_HANJA: EL_HANJA, GAN_KO: GAN_KO, ZHI_KO: ZHI_KO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SajuEngine = api;
})(this);

/* 주주스 레터 '바로 편지': AI를 기다리지 않고 만세력(engine.js) 계산만으로 그 자리에서 쓰는 편지.
   전역 window.JujuQuick.
   - letter(kind, chart, opts) → 앱 편지 형식(@@ 요약, ## 접는 단락, ### 카드, > 한 줄, 근거:, !! 쪽지) 글
   - kinds: c1~c11(평생 편지), new(신년), left(남은 올해), month, fact, money, reunion, match
   - opts: {now:Date, tone:'soft'|'fact', status:'solo|some|dating|after', job:'study|seek|work|free', other:chart, rel:{who,status,broke,met}}
   문장은 전부 여기 표에 있는 것을 사주 구조에 맞춰 골라 붙인다. 숫자(희귀도 %)는 STAR_PCT처럼 실제로 세어 본 값만 쓴다. */
(function (root) {
  var E = root.SajuEngine;
  var GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥', GAN_KO = '갑을병정무기경신임계', ZHI_KO = '자축인묘진사오미신유술해';
  var EL = ['목', '화', '토', '금', '수'], ZHI_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var EL_NAT = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
  var LH = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'], CH = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];
  var CHEONEUL = { '甲': '丑未', '戊': '丑未', '庚': '丑未', '乙': '子申', '己': '子申', '丙': '亥酉', '丁': '亥酉', '辛': '寅午', '壬': '巳卯', '癸': '巳卯' };
  var DAYS = '일월화수목금토';
  function pairIn(list, a, b) { return list.indexOf(a + b) >= 0 || list.indexOf(b + a) >= 0; }
  function ganElOf(g) { return EL[Math.floor(GAN.indexOf(g) / 2)]; }
  function zhiElOf(z) { return EL[ZHI_EL[ZHI.indexOf(z)]]; }
  function grp(t) { return ({ 비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성', 정재: '재성', 편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성' })[t] || ''; }
  function jong(w) { var ch = String(w).charCodeAt(String(w).length - 1); return ch >= 0xAC00 && ch <= 0xD7A3 ? (ch - 0xAC00) % 28 !== 0 : false; }
  function jo(w, a, b) { return w + (jong(w) ? a : b); }
  function half(v) { return Math.max(1.5, Math.min(5, Math.round(v * 2) / 2)); }
  function sc(label, v) { return '@@ ' + label + ': ' + half(v) + '/5'; }
  function card(title) { return ['### ' + title].concat([].slice.call(arguments, 1).filter(Boolean)).join('\n'); }
  function cap(x) { return x; }
  function sec(title, snipe) { return ['## ' + title].concat(snipe ? ['> ' + snipe] : []).concat([].slice.call(arguments, 2).filter(Boolean)).join('\n'); }
  function why(t) { return '근거: ' + t; }

  /* ---------- 문장 표 ---------- */
  var G = {
    갑: { img: '큰 나무', snipe: '부탁은 다 들어주고 집 가서 혼자 현타 오는 사람', love: '좋아하면 숨기지 않고 직진하는데, 주도권은 끝까지 네가 쥐고 싶어 해.', scene: '데이트 코스는 네가 다 짜 놓고, 상대가 "아무거나" 하면 속으로 살짝 식어.', type: '기댈 수 있는데 나를 꺾으려 들지는 않는 사람', trap: '져주는 걸 지는 거라고 느껴서 사과 타이밍을 놓쳐', stop: '사과를 미루는 버릇', fix: '먼저 "내가 좀 셌지" 한마디 하기', work: '방향을 정하고 앞에서 끌고 가는 일', money: '크게 벌 생각에 작은 돈 관리는 미루는 편이야', stress: '어깨랑 목이 굳고 말수가 확 줄어', fact: '도와달라는 말을 자존심 때문에 못 해', good: '한번 정하면 끝까지 가는 추진력' },
    을: { img: '꽃 덩굴', snipe: '"괜찮아" 해놓고 집 가서 서운한 거 정리하는 사람', love: '상대한테 맞춰주면서 천천히 감아 올라가는 연애를 해.', scene: '싫어도 "괜찮아" 해놓고 혼자 서운해하는 장면, 익숙하지.', type: '든든하게 기댈 기둥이 돼 주는 사람', trap: '맞춰주다가 한 번에 정리해 버려서 상대는 이유를 몰라', stop: '말없이 정리해 버리는 버릇', fix: '서운한 건 그날 안에 한 문장으로 말하기', work: '사람 사이를 잇고 조율하는 일', money: '티 안 나게 잘 모으는데 사람한테 쓰는 돈이 커', stress: '눈이 피곤하고 잠이 얕아져', fact: '착한 게 아니라 미움받기 싫은 거일 때가 있어', good: '어디서든 살아남는 적응력' },
    병: { img: '태양', snipe: '썸 타는 거 친구들이 본인보다 먼저 아는 사람', love: '좋아하는 게 얼굴에 다 써 있어서 밀당이 안 돼.', scene: '답장이 10분만 늦어도 폰을 세 번은 확인해.', type: '내 리액션을 받아주고 같이 웃어주는 사람', trap: '확 타올랐다가 반응이 느리면 혼자 식어', stop: '반응이 느리다고 혼자 식는 버릇', fix: '식은 건지 심심한 건지 하루만 더 보기', work: '사람 앞에 서서 분위기를 만드는 일', money: '기분 좋으면 쏘는 타입이라 월말에 놀라', stress: '얼굴에 열이 오르고 잠드는 시간이 늦어져', fact: '관심을 못 받으면 시무룩해지는 거 본인만 몰라', good: '사람을 끌어당기는 밝은 에너지' },
    정: { img: '촛불', snipe: '상대가 흘린 말 기억했다가 챙겨주고 티는 안 내는 사람', love: '천천히 데워지는데 한 번 마음을 주면 오래 가.', scene: '상대가 지나가듯 한 말을 기억했다가 챙겨주는 쪽은 늘 너야.', type: '말투가 다정하고 연락이 꾸준한 사람', trap: '말 안 하고 서운함을 쌓다가 한꺼번에 터져', stop: '서운함을 쌓아두는 버릇', fix: '"나 이거 서운했어"를 작을 때 말하기', work: '디테일을 다듬고 한 사람씩 깊게 챙기는 일', money: '나한텐 아끼고 좋아하는 사람한텐 후해', stress: '생각이 많아져서 새벽에 깨', fact: '챙겨준 만큼 돌려받고 싶은 마음이 있어', good: '작은 걸 알아채는 섬세함' },
    무: { img: '큰 산', snipe: '좋아한다는 말 대신 데리러 가는 사람', love: '표현은 느린데 한 번 정하면 잘 안 흔들려.', scene: '좋아한다는 말 대신 데리러 가고 밥 사주는 걸로 표현해.', type: '밝게 먼저 다가와서 굳은 표정을 풀어주는 사람', trap: '속을 안 보여줘서 상대가 "나 좋아하긴 해?" 하게 돼', stop: '속마음을 숨기는 버릇', fix: '하루에 한 번은 마음을 말로 하기', work: '중심을 잡고 오래 버티는 운영·관리 일', money: '잘 안 쓰는데 한 번 쓸 때 통이 커', stress: '소화가 안 되고 몸이 무거워져', fact: '바뀌는 게 귀찮아서 참는 걸 듬직함이라고 착각해', good: '쉽게 안 흔들리는 중심' },
    기: { img: '정원 흙', snipe: '남의 일정까지 챙기다가 내 밥때 놓치는 사람', love: '챙겨주는 걸로 사랑을 표현하는 살림꾼 연애를 해.', scene: '상대 일정, 밥, 컨디션까지 네가 먼저 챙기고 있어.', type: '고맙다는 말을 잘하고 약속을 지키는 사람', trap: '다 해주고 나서 혼자 지쳐. 상대는 편해지기만 하고', stop: '다 해주고 혼자 지치는 버릇', fix: '해주기 전에 "나도 이거 받고 싶어" 먼저 말하기', work: '꼼꼼하게 길러내고 관리하는 일', money: '가계부형인데 내 사람 일엔 지갑이 열려', stress: '걱정이 꼬리를 물고 속이 더부룩해', fact: '거절 못 하는 걸 배려라고 부르고 있어', good: '사람을 길러내는 꼼꼼함' },
    경: { img: '원석', snipe: '애매한 썸 2주 넘으면 "우리 뭐야?" 먼저 묻는 사람', love: '좋으면 좋다, 아니면 아니다가 분명해.', scene: '애매한 썸이 길어지면 "우리 뭐야?" 먼저 묻는 쪽이 너야.', type: '말이 통하고 약속에 칼같은 사람', trap: '맞는 말을 너무 맞게 해서 상대가 상처받아', stop: '맞는 말로 찌르는 버릇', fix: '팩트 전에 "네 마음은 알겠어" 한 줄 붙이기', work: '빠르게 판단하고 정리하는 일', money: '필요하면 바로 지르고 후회는 안 해', stress: '피부나 호흡기로 먼저 티가 나', fact: '차가운 게 아니라 다칠까 봐 먼저 선을 긋는 거야', good: '망설이지 않는 결단력' },
    신: { img: '보석', snipe: '이모티콘 하나에 의미 세 개 읽어내는 사람', love: '기준이 높아서 아무나 안 만나고, 만나면 섬세하게 맞춰.', scene: '상대 말투 하나, 이모티콘 하나에서 의미를 읽고 있어.', type: '센스 있고 깔끔하게 표현하는 사람', trap: '작은 말에 상처받고 티 안 내다가 조용히 마음을 닫아', stop: '티 안 내고 마음을 닫는 버릇', fix: '추측하지 말고 "그 말 무슨 뜻이었어?" 물어보기', work: '감각과 정확함이 필요한 일', money: '싼 거 여러 개보다 좋은 거 하나를 사', stress: '피부가 뒤집히고 예민해져', fact: '남 평가가 무서워서 완벽한 척하는 거야', good: '뭘 해도 결과물이 예쁜 감각' },
    임: { img: '바다', snipe: '연락 잘하다가 갑자기 혼자 있고 싶어지는 사람', love: '금방 친해지고 마음도 넓은데, 묶이는 느낌이 들면 숨이 막혀.', scene: '연락 잘하다가 갑자기 혼자 있고 싶어지는 날이 있어.', type: '내 자유를 믿어주고 대화가 넓은 사람', trap: '진지한 얘기를 피해서 상대가 불안해져', stop: '진지한 얘기를 피하는 버릇', fix: '사라지기 전에 "나 오늘은 혼자 있을게" 말하기', work: '판을 크게 보고 흐름을 타는 일', money: '들어오면 흘러 나가. 통장을 쪼개야 모여', stress: '밤낮이 바뀌고 몸이 차가워져', fact: '쿨한 게 아니라 책임지는 게 부담스러운 거야', good: '큰 그림을 보는 눈' },
    계: { img: '비', snipe: '혼자 상상으로 결론까지 내놓고 말은 안 하는 사람', love: '조용히 스며들고, 상대 기분을 먼저 알아채.', scene: '상대가 말 안 해도 표정만 보고 "무슨 일 있어?" 하는 사람이야.', type: '말하지 않아도 알아주고 안정감 있는 사람', trap: '혼자 상상으로 결론까지 내고 상대한텐 말을 안 해', stop: '혼자 결론 내는 버릇', fix: '머릿속 시나리오 말고 실제로 물어보기', work: '관찰하고 분석해서 조용히 완성하는 일', money: '불안해서 모으는 편인데 가끔 감정 소비가 나와', stress: '체력이 훅 꺼지고 걱정이 늘어', fact: '배려가 아니라 부딪히기 싫어서 피하는 거야', good: '말 안 해도 알아채는 직감' }
  };
  var GRP = {
    비겁: { nm: '내 편 기운', many: { self: '내 방식이 분명하고 남 밑에 있는 걸 못 견뎌', love: '연애해도 내 시간, 내 친구는 그대로여야 숨을 쉬어', money: '벌 줄은 아는데 사람 때문에 돈이 새', jobs: '1인 브랜드·프리랜서, 영업, 트레이너·코치', people: '의리는 최고인데 경쟁심도 같이 와', fact: '남 말 안 듣는 거, 주변은 다 알아' }, none: '혼자 밀고 나가는 힘이 약해서 옆에 같은 편이 있어야 속도가 나' },
    식상: { nm: '표현하는 기운', many: { self: '표현하고 만들어내야 사는 사람이야', love: '말로 꼬시고 말로 싸워. 재미없으면 금방 식어', money: '재능이 돈이 되는 구조라 콘텐츠·부업 체질이야', jobs: '콘텐츠 기획·크리에이터, 마케터·카피라이터, 디자인·요리·강의처럼 결과물이 남는 일', people: '분위기 메이커인데 말실수도 네 몫이야', fact: '입이 생각보다 빨라' }, none: '할 말을 삼켜서 속병이 돼. 글이든 말이든 내보내는 연습이 약이야' },
    재성: { nm: '현실 감각 기운', many: { self: '현실 감각이 좋고 결과가 눈에 보여야 움직여', love: '조건과 현실도 같이 보는 연애를 해. 인기는 있는데 마음은 늦게 줘', money: '돈 냄새를 잘 맡아. 벌이는 일이 많아서 관리가 관건이야', jobs: 'MD·바이어, 재무·회계·자산관리, 사업 운영·세일즈', people: '사람도 가성비로 재다가 정 없다는 말을 들어', fact: '손해 보는 걸 못 참아' }, none: '돈 욕심이 없는 게 아니라 돈을 쥐는 감각이 약해. 자동이체가 답이야' },
    관성: { nm: '책임지는 기운', many: { self: '책임감이 무겁고 남 시선에 예민해', love: '연애에서도 "이래도 되나"를 먼저 따져서 시작이 늦어', money: '꼬박꼬박 들어오는 월급형이 맞아', jobs: '공공기관·대기업 같은 큰 조직, 법무·인사·품질관리, 의료·교육처럼 규칙이 분명한 일', people: '윗사람한테 인정받는데 스스로를 너무 조여', fact: '쉬는 것도 허락받아야 하는 사람처럼 살아' }, none: '틀에 묶이는 걸 싫어해서 규칙 빡빡한 조직은 오래 못 버텨. 자유로운 판이 맞아' },
    인성: { nm: '받아들이는 기운', many: { self: '생각이 깊고 배우는 걸 좋아해', love: '머리로 연애해. 확신이 서야 움직여서 타이밍을 놓쳐', money: '자격과 전문성으로 버는 구조야', jobs: '연구·분석·데이터, 교육·상담, 기획·에디터', people: '받는 복이 있는데 기대는 습관이 생기기 쉬워', fact: '준비만 하다가 시작을 안 해' }, none: '기댈 데 없이 혼자 부딪히며 배웠을 거야. 멘토 한 명이 인생 난이도를 낮춰' }
  };
  var T = {
    비견: { kw: '내 편 · 자립', year: '내 뜻대로 밀고 가고 싶어지는 때야. 독립, 이사, 새 판 짜기에 힘이 실려.', love: '연애보다 내 일이 먼저 보여. 친구 같은 인연이 들어와.', work: '혼자 해내는 일에 강해. 동업이나 공동 명의는 조심.', money: '버는 만큼 사람한테 나가.', doo: '혼자 끝내는 프로젝트 하나', dont: '친구랑 돈 섞기' },
    겁재: { kw: '경쟁 · 지출', year: '경쟁자가 보이고 지갑이 얇아지기 쉬운 때야. 대신 승부욕이 실력을 끌어올려.', love: '질투나 삼각 구도 이슈를 조심해. 상대 단속보다 내 마음 단속.', work: '라이벌 덕에 성장해. 성과 가로채기만 조심.', money: '보증, 투자 권유, 충동구매로 새기 쉬워.', doo: '운동이나 시험처럼 승부가 분명한 일', dont: '빌려주기 · 보증 · 내기' },
    식신: { kw: '여유 · 표현', year: '먹고 놀고 만드는 게 다 운이 되는 때야. 표정이 펴지고 사람이 붙어.', love: '편안한 매력이 올라가. 자연스럽게 만나는 인연이 좋아.', work: '꾸준히 만든 결과물이 쌓여서 평판이 돼.', money: '재능이 돈으로 이어지기 시작해.', doo: '취미를 결과물로 남기기', dont: '미루기 · 늘어지기' },
    상관: { kw: '말발 · 변화', year: '참던 말이 나오고 판을 바꾸고 싶어지는 때야. 이직이나 퇴사 충동이 세.', love: '매력은 터지는데 말로 싸우기 쉬워. 서운함을 농담처럼 던지지 마.', work: '아이디어와 기획은 최고야. 윗사람과 부딪히기 쉬워.', money: '재주로 벌지만 계약서는 꼭 확인해.', doo: '글 · 영상 · 발표로 내보내기', dont: '홧김에 퇴사 · 폭로' },
    편재: { kw: '기회 · 활동', year: '사람, 기회, 돈이 밖에서 들어오는 때야. 가만있으면 손해야.', love: '모임이나 소개에서 인연이 생겨. 발을 넓힐수록 좋아.', work: '영업, 부업, 새 프로젝트 확장에 좋아.', money: '큰돈이 오가. 들어온 만큼 나가기도 쉬워.', doo: '발 넓히기 · 제안에 답하기', dont: '한 번에 크게 걸기' },
    정재: { kw: '안정 · 저축', year: '성실하게 쌓은 게 통장에 찍히는 때야. 생활이 안정돼.', love: '미래나 돈 같은 현실적인 얘기를 나누게 돼. 진지해지는 흐름.', work: '맡은 일을 꾸준히 하면 보상이 와.', money: '적금, 내 집 준비, 고정 수입에 좋아.', doo: '자동이체 · 가계부', dont: '무리한 대출' },
    편관: { kw: '압박 · 도전', year: '숙제가 몰려오는 때야. 버거운데 지나고 나면 급이 달라져 있어.', love: '강하게 끌리는 사람이 나타나기 쉬워. 설레는 만큼 기복도 커.', work: '책임 큰 자리, 시험, 경쟁이 와. 해내면 한 단계 올라가.', money: '세금, 수리, 병원처럼 나갈 돈이 생겨. 비상금 필수.', doo: '미뤄둔 숙제 · 체력 관리', dont: '무리한 약속 · 밤샘' },
    정관: { kw: '인정 · 자리', year: '자리가 잡히고 이름이 올라가는 때야. 취업, 승진, 합격에 좋아.', love: '관계가 공식적으로 정리돼. 반듯한 인연이 들어와.', work: '조직에서 인정받아. 규칙 지키는 사람이 이겨.', money: '고정 수입이 안정돼.', doo: '자격 · 면접 · 공식 발표', dont: '꼼수 · 지각' },
    편인: { kw: '전환 · 공부', year: '생각이 많아지고 방향을 다시 잡는 때야. 혼자 파고드는 공부에 좋아.', love: '혼자가 편해져서 연애는 살짝 뒤로 밀려.', work: '새 기술, 자격, 다른 분야 탐색에 좋아.', money: '수입이 들쭉날쭉해. 고정비를 줄여.', doo: '자격증 · 새 기술 하나', dont: '의심하다 기회 놓치기' },
    정인: { kw: '도움 · 문서', year: '도와주는 사람과 문서 운이 들어오는 때야. 공부, 계약, 합격에 좋아.', love: '챙김받는 연애를 해. 어른 소개도 괜찮아.', work: '배운 게 인정받고 결재가 잘 나.', money: '계약, 자격 같은 문서로 돈이 돼.', doo: '공부 · 계약 · 부탁하기', dont: '받기만 하고 안 움직이기' }
  };
  var UNS = { 장생: ['새로 시작하는 기운', 2], 목욕: ['설레고 흔들리는 기운', 1], 관대: ['자신감이 붙는 기운', 2], 건록: ['내 힘으로 서는 기운', 3], 제왕: ['정점까지 차오른 기운', 3], 쇠: ['속도를 줄이는 기운', 1], 병: ['쉬어가야 하는 기운', 0], 사: ['하나를 끝내는 기운', 0], 묘: ['안으로 모으는 기운', 0], 절: ['끊고 다시 시작하는 기운', -1], 태: ['씨앗을 품는 기운', 1], 양: ['준비하며 자라는 기운', 1] };
  var DZ = { 자: '속을 잘 안 보여주고 밤에 생각이 많아. 조용히 옆에 있어 주는 사람이 맞아.', 축: '느리지만 한결같아. 말보다 행동이 꾸준한 사람이 맞아.', 인: '시작이 빠르고 추진력이 좋아. 같이 뭔가를 벌일 수 있는 사람이 맞아.', 묘: '다정하고 예민해. 말투가 부드러운 사람이 맞아.', 진: '꿈이 크고 변덕이 좀 있어. 그릇이 넓어서 다 받아주는 사람이 맞아.', 사: '머리 회전이 빠르고 눈이 높아. 배울 점이 있는 사람이 맞아.', 오: '뜨겁고 솔직해. 감정 표현에 인색하지 않은 사람이 맞아.', 미: '정이 많고 은근히 고집이 있어. 내 편이라는 걸 자주 확인해 주는 사람이 맞아.', 신: '눈치가 빠르고 늘 바빠. 각자 할 일 하다가 만나는 사람이 맞아.', 유: '깔끔하고 기준이 분명해. 약속과 말조심이 되는 사람이 맞아.', 술: '의리 있고 속정이 깊어. 한 번 믿으면 끝까지 가는 사람이 맞아.', 해: '생각이 자유롭고 정이 많아. 간섭 안 하고 넓게 품어주는 사람이 맞아.' };
  var STAR = { 도화살: '가만히 있어도 시선이 모이는 매력', 홍염살: '눈이 마주치면 분위기가 생기는 매력', 화개살: '혼자 있을 때 더 깊어 보이는 분위기', 역마살: '이동하는 길에서 생기는 인연', 천을귀인: '꼬일 때마다 누가 풀어주는 사람 복', 고란살: '혼자서도 잘해서 연애가 늦게 오는 독립심', 원진살: '밉다가도 끌리는 애증 버튼', 귀문관살: '상대 마음을 읽어버리는 촉', 양인살: '한번 꽂히면 끝까지 가는 승부욕', 괴강살: '리드해야 편한 센 캐 매력', 백호살: '기 세고 화끈한 에너지', 현침살: '말 한마디가 정확하게 꽂히는 예리함', 문창귀인: '글이나 카톡 말투에서 나오는 매력', 금여록: '좋은 짝을 만나는 복', 학당귀인: '배우는 속도가 빠른 머리', 천덕귀인: '큰일이 작게 지나가는 보호막', 월덕귀인: '주변에서 먼저 챙겨주는 덕', '건록(록)': '내 힘으로 밥벌이를 해내는 자립심' };
  /* 희귀도: 1980~2010년 무작위 생일 40,000개(시간 아는 사주)를 이 엔진으로 계산해 센 비율(%). 다시 세려면 node scripts/quick_check.cjs stats */
  var STAR_PCT = { 천을귀인: 67, 도화살: 38, 화개살: 38, 역마살: 37, 홍염살: 32, 문창귀인: 31, 괴강살: 28, 양인살: 15, 고란살: 14 };
  var CHARM_PCT = [23.6, 47.5, 25.5, 3.4]; // 매력살(도화·홍염·화개)이 0개/1개/2개/3개인 사람 비율
  var ELX = {
    목: { stop: '벌여 놓고 마무리 미루기', body: '눈, 어깨와 목, 근육 뭉침', habit: '아침 스트레칭과 걷기', many: '일을 벌이기만 하고 마무리가 밀려', none: '시작 버튼이 뻑뻑해. 계획만 세우다 지나가', color: '초록', place: '나무 많은 공원' },
    화: { stop: '감정대로 먼저 말하기', body: '잠드는 시간, 얼굴 열감, 두근거림', habit: '자기 전 폰 내려놓기', many: '감정과 말이 먼저 나가고 금방 방전돼', none: '표현이 쿨해서 오해를 자주 받아', color: '코랄 · 레드', place: '햇빛 드는 자리' },
    토: { stop: '걱정을 혼자 쌓아두기', body: '소화, 위장, 단 음식 당김', habit: '제때 먹는 세 끼', many: '걱정과 고집이 쌓여서 몸이 무거워', none: '중심 잡기가 어렵고 돈이 스쳐 지나가', color: '베이지 · 브라운', place: '정돈된 내 방' },
    금: { stop: '나와 남을 다그치기', body: '피부, 호흡기, 환절기 컨디션', habit: '방 정리와 환기', many: '기준이 칼 같아서 나도 남도 다그쳐', none: '거절과 결단이 약해서 손해를 봐', color: '화이트 · 실버', place: '깔끔하게 정리된 공간' },
    수: { stop: '밤에 생각 굴리기', body: '몸이 차가워지는 것, 붓기, 수면 리듬', habit: '물 자주 마시기와 일찍 눕기', many: '생각이 넘쳐서 밤에 감성이 폭발해', none: '쉬는 법을 몰라. 생각 정리할 틈이 없어', color: '네이비 · 블랙', place: '물가 산책길' }
  };
  var ROLE = { 비견: '친구 같은 동지', 겁재: '자극을 주는 라이벌', 식신: '내가 챙겨주고 싶은 사람', 상관: '내 끼를 꺼내는 사람', 편재: '설레고 재밌는데 내가 주도하게 되는 사람', 정재: '편하고 현실적인 내 편', 편관: '긴장되는데 자꾸 끌리는 사람', 정관: '나를 반듯하게 만드는 사람', 편인: '남들과 다르게 나를 이해해 주는 사람', 정인: '나를 품어주는 사람' };
  var STATUS = {
    solo: function (f, x) { return ['지금은 혼자인 시간이지. 급하게 채우지 말고 ' + (x.bestM ? x.bestM + '에 맞춰 ' : '') + '준비하자.', '**사람 있는 자리에 한 달 두 번은 나가기**, 그리고 **' + f.G.fix + '** 연습을 미리 해둬.']; },
    some: function (f, x) { return ['썸이라면 속도는 네가 정해도 돼. 다만 **' + f.G.trap + '**, 이 패턴만 조심하자.', (x.day ? '**' + x.day + '에 먼저 약속 잡기**, ' : '') + '그리고 떠보는 말 대신 **만나서 물어보기**.']; },
    dating: function (f, x) { return ['연애 중이면 새 인연보다 지금 사람이랑 반복되는 한 가지가 숙제야.', '**' + f.G.fix + '**, 이거 하나만 이번 달에 지켜봐. ' + (x.day ? '진지한 얘기는 **' + x.day + '**이 좋아.' : '')]; },
    after: function (f, x) { return ['이별 직후엔 연락보다 회복이 먼저야. 지금 보내는 카톡은 마음이 아니라 불안이 쓰는 거거든.', '**2주는 먼저 연락 안 하기**. 다시 만날 수 있을지는 재회운 편지에서 달까지 짚어줄게.']; }
  };

  /* ---------- 사주에서 뽑아 쓰는 값 ---------- */
  function facts(c, o) {
    o = o || {};
    var now = o.now || new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
    var p = c.input || {}, F = p.gender !== 'M', dp = c.pillars[1], dg = c.dayGanKo;
    var g = E.gaeun(c), tens = {}, groups = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 }, n = 0;
    c.pillars.forEach(function (pl) {
      if (!pl.gz) return;
      [pl.key === 'day' ? null : pl.ganTen, pl.zhiTen].forEach(function (t) { if (!t || !grp(t)) return; tens[t] = (tens[t] || 0) + 1; groups[grp(t)]++; n++; });
    });
    var order = Object.keys(groups).sort(function (a, b) { return groups[b] - groups[a]; });
    var stars = {}; c.stars.forEach(function (s) { stars[s.name] = s; });
    var spK = F ? '관성' : '재성', spN = groups[spK];
    var spTen = F ? ['정관', '편관'] : ['정재', '편재'];
    var du = null, duNext = null;
    c.daeun.forEach(function (d, i) { if (y >= d.startYear && y <= d.endYear) { du = d; duNext = c.daeun[i + 1] || null; } });
    return { c: c, p: p, F: F, name: p.name || '', now: now, y: y, m: m, dg: dg, G: G[dg], el: c.dayEl, dz: dp.zhiKo, dzh: dp.zhi, day: dp, g: g,
      tens: tens, groups: groups, top: order[0], topN: groups[order[0]], none: order.filter(function (k) { return !groups[k]; }), n: n,
      stars: stars, spK: spK, spN: spN, spTen: spTen, spMix: !!(tens[spTen[0]] && tens[spTen[1]]), spSeat: spTen.indexOf(dp.zhiTen) >= 0,
      du: du, duNext: duNext, se: E.seun(c, y, y)[0], se1: E.seun(c, y + 1, y + 1)[0], age: y - c.solar[0] + 1, tone: o.tone || 'soft', status: o.status || '', job: o.job || '' };
  }
  function isSp(f, t) { return f.spTen.indexOf(t) >= 0; }
  function spName(f) { return f.F ? '관성' : '재성'; }
  /* 한 달/한 해가 나한테 얼마나 순한지: 개운 오행, 일지 합·충, 12운성, 귀인 */
  function flow(f, gz, uns) {
    var pts = 0, tags = [], ge = ganElOf(gz[0]), ze = zhiElOf(gz[1]);
    if (f.g.helpful.indexOf(ge) >= 0) { pts += 2; } if (f.g.helpful.indexOf(ze) >= 0) { pts += 2; }
    if (pts >= 2) tags.push('나를 살리는 ' + (f.g.helpful.indexOf(ze) >= 0 ? ze : ge) + ' 기운');
    if (pairIn(LH, gz[1], f.dzh)) { pts += 2; tags.push('일지와 합'); }
    if (pairIn(CH, gz[1], f.dzh)) { pts -= 3; tags.push('일지와 충'); }
    if (f.c.pillars[2].gz && pairIn(CH, gz[1], f.c.pillars[2].zhi)) { pts -= 1; tags.push('월지와 충'); }
    if (CHEONEUL[f.c.dayGan].indexOf(gz[1]) >= 0) { pts += 2; tags.push('귀인 글자'); }
    var u = (UNS[uns] || ['', 0])[1]; pts += u >= 2 ? 1 : u <= 0 ? -1 : 0;
    return { pts: pts, tags: tags };
  }
  function loveFlow(f, x, otherZhi) {
    var pts = 0, tags = [];
    if (isSp(f, x.ganTen)) { pts += 2; tags.push('연애의 별 ' + x.ganTen); }
    if (isSp(f, x.zhiTen)) { pts += 2; if (!isSp(f, x.ganTen)) tags.push('연애의 별 ' + x.zhiTen); }
    if (pairIn(LH, x.gz[1], f.dzh)) { pts += 2; tags.push('내 일지와 합'); }
    if (otherZhi && pairIn(LH, x.gz[1], otherZhi)) { pts += 2; tags.push('상대 일지와 합'); }
    if (pairIn(CH, x.gz[1], f.dzh)) { pts -= 2; tags.push('내 일지와 충'); }
    return { pts: pts, tags: tags };
  }
  function next12(f) {
    var a = E.months(f.c, f.y).concat(E.months(f.c, f.y + 1)).map(function (x, i) { x.year = i < 12 ? f.y : f.y + 1; return x; });
    return a.filter(function (x) { return x.year > f.y || x.m >= f.m; }).slice(0, 12);
  }
  function ym(x, f) { return (x.year !== f.y ? x.year + '년 ' : '') + x.m + '월'; }
  function loveMonths(f, otherZhi) {
    return next12(f).map(function (x) { var r = loveFlow(f, x, otherZhi); return { x: x, label: ym(x, f), pts: r.pts, tags: r.tags }; });
  }
  function goodDays(f, n, love) {
    var out = [], d0 = new Date(f.now.getFullYear(), f.now.getMonth(), f.now.getDate());
    for (var i = 1; i <= 30; i++) {
      var d = new Date(d0.getTime()); d.setDate(d0.getDate() + i);
      var t = E.today(f.c, d), x = { gz: t.dayGz, ganTen: t.ganTen, zhiTen: t.zhiTen }, r = love ? loveFlow(f, x) : flow(f, t.dayGz, t.unseong);
      if (love && CHEONEUL[f.c.dayGan].indexOf(t.dayGz[1]) >= 0) r.pts += 1;
      out.push({ d: d, pts: r.pts, tags: r.tags, label: (d.getMonth() + 1) + '/' + d.getDate() + '(' + DAYS[d.getDay()] + ')' });
    }
    return out.filter(function (x) { return x.pts >= 2; }).sort(function (a, b) { return b.pts - a.pts || a.d - b.d; }).slice(0, n).sort(function (a, b) { return a.d - b.d; });
  }
  function charm(f) {
    var has = ['도화살', '홍염살', '화개살'].filter(function (k) { return f.stars[k]; });
    var rarer = 0; for (var i = has.length; i < CHARM_PCT.length; i++) rarer += CHARM_PCT[i];
    return { has: has, top: Math.max(1, Math.round(rarer)) };
  }
  function vocative(f) { var n = f.name; if (!n || !/[가-힣]$/.test(n)) return ''; return n + (jong(n) ? '아' : '야'); }
  function unsTxt(u) { return (UNS[u] || [''])[0]; }
  function tone(f, soft, fact) { return f.tone === 'fact' ? fact : soft; }
  function seunLine(f, s, facet) { return (T[s.ganTen] || T['비견'])[facet]; }
  function spCountTxt(f) {
    var nm = spName(f) + '(연애의 별)';
    if (!f.spN) return ['원국에 연애의 별이 안 보여. 인연이 없다는 뜻이 아니라, 운에서 들어올 때 확 체감하는 타입이야.', '평소엔 연애가 인생 1순위가 아니다가, 들어오는 해에 갑자기 진지해져.', nm + ' 0개'];
    if (f.spN === 1) return ['연애의 별이 딱 하나라 한 사람한테 깊게 집중하는 구조야.', '여러 명을 동시에 재는 연애는 체질이 아니야. 대신 한번 끝나면 회복이 오래 걸려.', nm + ' 1개'];
    if (f.spN === 2) return ['연애의 별이 둘이라 인연은 꾸준히 들어오는 편이야.', (f.spMix ? '설레는 사람과 편한 사람 사이에서 고민하는 장면이 반복돼.' : '비슷한 타입한테 계속 끌리는 걸 본인도 알고 있을 거야.'), nm + ' 2개' + (f.spMix ? ' · 정·편이 섞임' : '')];
    return ['연애의 별이 ' + f.spN + '개나 돼. 다가오는 사람은 많은데 고르기가 어려운 구조야.', '인기가 없는 게 아니라 선택이 숙제인 사람이야. 기준 세 개를 먼저 적어둬.', nm + ' ' + f.spN + '개' + (f.spMix ? ' · 정·편이 섞임' : '')];
  }
  function spYears(f, n) {
    return E.seun(f.c, f.y, f.y + 12).map(function (s) {
      var pts = (isSp(f, s.ganTen) ? 2 : 0) + (isSp(f, s.zhiTen) ? 2 : 0) + (pairIn(LH, s.gz[1], f.dzh) ? 2 : 0);
      var d = f.c.daeun.filter(function (d) { return s.year >= d.startYear && s.year <= d.endYear; })[0];
      if (d && (isSp(f, d.ganTen) || isSp(f, d.zhiTen))) pts += 1;
      return { s: s, pts: pts };
    }).filter(function (x) { return x.pts >= 2; }).sort(function (a, b) { return b.pts - a.pts || a.s.year - b.s.year; }).slice(0, n).sort(function (a, b) { return a.s.year - b.s.year; });
  }
  function yearsBy(f, tensList, n, from) {
    return E.seun(f.c, from || f.y, (from || f.y) + 12).filter(function (s) { return tensList.indexOf(s.ganTen) >= 0 || tensList.indexOf(s.zhiTen) >= 0; }).slice(0, n);
  }
  function yl(list) { return list.map(function (s) { return (s.s || s).year + '년(' + (s.s || s).ko + ')'; }).join(', '); }
  function hello(f, body) { var v = vocative(f); return (v ? v + ', ' : '') + body; }

  /* ---------- 편지들 ---------- */
  function love(f) {
    var sp = spCountTxt(f), ch = charm(f), lm = loveMonths(f), best = lm.slice().sort(function (a, b) { return b.pts - a.pts; }).filter(function (x) { return x.pts >= 2; }).slice(0, 3).sort(function (a, b) { return lm.indexOf(a) - lm.indexOf(b); });
    var days = goodDays(f, 3, true), seSp = isSp(f, f.se.ganTen) || isSp(f, f.se.zhiTen), se1Sp = isSp(f, f.se1.ganTen) || isSp(f, f.se1.zhiTen);
    var gl = GRP[f.top].many.love, st = STATUS[f.status || 'solo'](f, { bestM: best[0] ? best[0].label : '', day: days[0] ? days[0].label : '' });
    var vLove = 3 + (f.spN === 1 || f.spN === 2 ? 0.5 : f.spN ? 0 : -0.5) + (f.spSeat ? 0.5 : 0) - (f.c.relations.some(function (r) { return r.type === '충' && /일주/.test(r.where); }) ? 0.5 : 0);
    var vCharm = 2.5 + ch.has.length * 0.75 + (f.stars['천을귀인'] ? 0.25 : 0), vNow = 2.5 + (seSp ? 1 : 0) + (se1Sp ? 0.5 : 0) + (best.length >= 2 ? 0.5 : 0);
    var out = [];
    out.push('@@ **' + f.G.img + '** 일간: ' + f.G.love.replace(/\.$/, ''));
    out.push('@@ 연애의 별 **' + f.spN + '개**' + (f.spSeat ? ', 배우자 자리에 딱 앉아 있어' : ''));
    out.push('@@ 가까운 설렘 달: **' + (best.length ? best.map(function (b) { return b.label; }).join(', ') : '조용한 편, 내 준비 기간') + '**');
    out.push(sc('연애 체력', vLove), sc('매력 지수', vCharm), sc('지금 인연운', vNow));
    out.push(sec('연애할 때 너 이래', f.dg + f.el + ' 일간 특: ' + f.G.snipe + '. 너 맞지?',
      card('사랑하는 방식', f.G.love, f.G.scene, why('일간 ' + f.dg + f.el + ' · ' + f.G.img)),
      card('끌리는 사람', '**' + f.G.type + '**한테 약해.', DZ[f.dz], why('일지 ' + f.dz + ' · 배우자 자리')),
      card('반복되는 패턴', '보통은 싸우고 푸는데, 너는 **' + f.G.trap + '**.', gl + '.', why(f.top + ' ' + f.topN + '개 · ' + GRP[f.top].nm + '이 제일 강함'))));
    out.push(sec('네 연애의 별, 지금 상태', '인기 없는 게 아니라 구조가 이런 거야',
      card('연애의 별 ' + f.spN + '개', sp[0], sp[1], why(sp[2] + (f.spSeat ? ' · 일지(배우자 자리)에 있음' : ''))),
      ch.has.length ? card('매력살 ' + ch.has.length + '개', ch.has.length === 1 ? '매력살 셋 중 **' + ch.has[0] + '** 하나를 갖고 있어. 이 별은 100명 중 ' + STAR_PCT[ch.has[0]] + '명쯤 가진 별이야.' : '매력살 셋 중 **' + ch.has.length + '개**를 갖고 있어. 이만큼 가진 사람은 **100명 중 ' + ch.top + '명**쯤이야.', ch.has.map(function (k) { return k.replace('살', '') + ': ' + STAR[k]; }).join(' / ') + '.', why(ch.has.map(function (k) { return k + '(' + [].concat(f.stars[k].where).join('·') + ')'; }).join(', ')))
        : card('매력살 0개', '도화·홍염·화개 같은 매력살은 없어. 첫눈에 꽂히는 타입이 아니라 **알수록 빠지는 타입**이야.', '네 무기는 ' + f.G.good + '. 세 번째 만남부터 진가가 나와.', why('매력살 없음 · 100명 중 24명쯤이 이 구조')),
      f.stars['고란살'] ? card('혼자서도 잘해서', '연애가 늦게 오는 편이야. 못 하는 게 아니라 **혼자가 너무 편한 것**.', '"없어도 괜찮은데?" 싶을 때 들어오는 인연이 오래 가.', why('일주 ' + f.day.ko + ' · 고란살')) : ''));
    out.push(sec('그래서 언제 들어와', '사주는 날짜가 아니라 기운이 열리는 때를 봐',
      card(f.y + '년 · ' + (f.y + 1) + '년', f.y + '년은 ' + seunLine(f, f.se, 'love') + (seSp ? ' **연애의 별이 들어온 해**라 체감이 커.' : ''), (f.y + 1) + '년은 ' + seunLine(f, f.se1, 'love') + (se1Sp ? ' **연애의 별이 들어오는 해**야.' : ''), why(f.y + ' ' + f.se.ko + '년(' + f.se.ganTen + ') · ' + (f.y + 1) + ' ' + f.se1.ko + '년(' + f.se1.ganTen + ')')),
      best.length ? card('설렘 달 ' + best.length + '개', '앞으로 열두 달 중 **' + best.map(function (b) { return b.label; }).join(', ') + '**에 마음이 열리기 쉬워.', '이 달엔 약속을 거절하지 말고 나가. 집에 있으면 운도 집에 있어.', why(best.map(function (b) { return b.label + ' ' + b.x.ko + '(' + b.tags.join(', ') + ')'; }).join(' / ')))
        : card('앞으로 열두 달', '연애의 별이 크게 들어오는 달은 안 보여. **나를 가꾸는 구간**이야.', '이 시기에 만든 내 생활이 다음 인연의 기준이 돼.', why('열두 달 월운에 연애의 별·일지 합 없음')),
      days.length ? card('좋은 날 ' + days.length + '개', '앞으로 30일 중엔 **' + days.map(function (d) { return d.label; }).join(', ') + '**이 좋아.', '고백, 첫 약속, 먼저 하는 연락은 이날로 잡아봐.', why(days.map(function (d) { return d.label + ' ' + (d.tags[0] || '귀인 글자'); }).join(' / '))) : ''));
    out.push(sec('지금 네가 할 일', '', card(({ solo: '솔로라면', some: '썸 타는 중이라면', dating: '연애 중이라면', after: '이별 직후라면' })[f.status || 'solo'], st[0], st[1]),
      f.tone === 'fact' ? card('팩폭 한 줄', f.G.fact + '.', '이거 인정하는 순간부터 연애 난이도가 내려가.') : ''));
    out.push('!! ' + tone(f, hello(f, '너는 사랑받을 구조를 이미 갖고 있어. 타이밍만 맞추면 돼.'), '연락 기다리는 시간에 너랑 데이트해. 그게 제일 빠른 길이야.'));
    return out.join('\n');
  }

  function monthRow(f, x) { var t = T[x.ganTen] || T['비견']; return '| ' + x.m + '월 | ' + x.ko + ' | ' + t.kw + ' | ' + t.doo + ' | ' + t.dont + ' |'; }
  function yearLetter(f, Y, mode) {
    var s = E.seun(f.c, Y, Y)[0], t = T[s.ganTen] || T['비견'], tz = T[s.zhiTen] || t, ms = E.months(f.c, Y), from = mode === 'left' ? f.m : 1;
    var sco = ms.filter(function (x) { return x.m >= from; }).map(function (x) { var r = flow(f, x.gz, x.unseong); return { x: x, pts: r.pts, tags: r.tags }; });
    var good = sco.slice().sort(function (a, b) { return b.pts - a.pts; }).slice(0, Math.min(2, sco.length)).filter(function (a) { return a.pts > 0; }), bad = sco.slice().sort(function (a, b) { return a.pts - b.pts; }).slice(0, Math.min(2, Math.max(0, sco.length - 2))).filter(function (a) { return a.pts < 1 && good.indexOf(a) < 0; });
    var fl = flow(f, s.gz, s.unseong), sp = isSp(f, s.ganTen) || isSp(f, s.zhiTen), rel = [];
    var duY = (f.c.daeun || []).filter(function (d) { return Y >= d.startYear && Y <= d.endYear; })[0] || f.du;
    if (pairIn(CH, s.gz[1], f.dzh)) rel.push('일지와 충이라 사는 곳, 관계, 생활 패턴 중 하나는 크게 바뀌어');
    if (pairIn(LH, s.gz[1], f.dzh)) rel.push('일지와 합이라 사람과 묶이는 일이 생겨');
    if (f.c.pillars[2].gz && pairIn(CH, s.gz[1], f.c.pillars[2].zhi)) rel.push('월지와 충이라 일하는 환경이 흔들려');
    var el = f.g.main, X = ELX[el], out = [];
    out.push('@@ ' + Y + ' ' + s.ko + '년 = **' + t.kw + '**의 해');
    out.push('@@ ' + (fl.pts >= 3 ? '바람이 **등 뒤에서** 부는 해' : fl.pts >= 0 ? '**쓰는 만큼** 돌아오는 해' : '**버티면 급이 오르는** 해'));
    out.push('@@ ' + (good.length ? '밀어붙일 달 **' + good.map(function (a) { return a.x.m + '월'; }).join(', ') + '**' : '큰 굴곡 없이 고른 달들'));
    out.push(sc('일 · 공부', 3 + fl.pts * 0.25 + (grp(s.ganTen) === '관성' || grp(s.ganTen) === '인성' ? 0.5 : 0)), sc('돈', 3 + fl.pts * 0.2 + (grp(s.ganTen) === '재성' ? 0.75 : s.ganTen === '겁재' ? -0.75 : 0)), sc('연애', 2.75 + (sp ? 1 : 0) + fl.pts * 0.15), sc('컨디션', 3 + (UNS[s.unseong] || ['', 0])[1] * 0.5));
    out.push(sec(mode === 'left' ? '남은 ' + Y + '년, 한 줄로' : Y + '년, 한 줄로', f.dg + f.el + '한테 ' + s.ko + '년 특: ' + t.kw + '. ' + (fl.pts >= 0 ? '올라타면 돼.' : '피하지 말고 통과해.'),
      card('올해의 색깔', t.year, tz !== t ? '하반기로 갈수록 ' + tz.kw + ' 쪽 일이 같이 와. ' + tz.year : '', why(s.ko + '년 · 천간 ' + s.ganTen + ' / 지지 ' + s.zhiTen + ' · ' + s.unseong + '(' + unsTxt(s.unseong) + ')')),
      rel.length ? card('크게 움직이는 것', rel.join('. ') + '.', '바뀌는 걸 막으려 하지 말고 먼저 정해. 네가 고르면 변화고, 떠밀리면 사고야.', why(s.ko + '년 지지와 원국 ' + f.day.ko + '일주')) : '',
      duY ? card('10년 흐름 위에서 보면', (Y === duY.startYear ? Y + '년부터 **' + duY.ko + ' 대운**(' + duY.startYear + '~' + duY.endYear + ')이 새로 시작돼. ' : Y + '년은 ' + duY.ko + ' 대운(' + duY.startYear + '~' + duY.endYear + ') 안이야. ') + '큰 주제는 **' + (T[duY.ganTen] || t).kw + '**.', (Y === duY.startYear ? '10년짜리 판이 바뀌는 첫해라, 올해 고른 방향이 오래 가.' : Y >= duY.endYear ? '대운이 바뀌는 길목이라 올해 정리한 게 다음 10년의 출발선이 돼.' : '올해 일은 이 10년 주제 안에서 일어나는 한 장면이야.'), why('대운 ' + duY.ko + ' · ' + duY.ganTen + '/' + duY.zhiTen)) : ''));
    out.push(sec('분야별로 보면', '',
      card('일 · 공부', t.work, f.job === 'seek' ? '취업 준비 중이면 ' + (grp(s.ganTen) === '관성' || grp(s.ganTen) === '인성' ? '**서류와 면접에 힘이 실리는 해**야. 지원 수를 늘려.' : '**포트폴리오처럼 보여줄 결과물**부터 만들어.') : f.job === 'study' ? '학생이면 ' + (grp(s.ganTen) === '인성' ? '공부 운이 받쳐줘. 자격증 하나 걸어.' : '시험보다 경험 쌓기가 남는 해야.') : '', why('천간 ' + s.ganTen)),
      card('돈', t.money, '올해 돈 습관 하나만 고르면 **' + (grp(s.ganTen) === '재성' ? '들어온 돈 30% 먼저 떼기' : s.ganTen === '겁재' || s.ganTen === '비견' ? '빌려주지 않기' : '고정비 한 번 줄이기') + '**.', why('천간 ' + s.ganTen + ' · 지지 ' + s.zhiTen)),
      card('연애 · 사람', t.love + (sp ? ' **연애의 별이 들어온 해**라 인연 체감이 커.' : ''), '', why((f.F ? '여자는 관성' : '남자는 재성') + '을 연애의 별로 봄'))));
    var rows = ms.filter(function (x) { return x.m >= from; });
    out.push(sec((mode === 'left' ? '남은 달' : '열두 달') + ' 사용법', '달마다 할 일과 참을 일이 달라',
      '| 월 | 월주 | 키워드 | 할 일 | 참을 일 |\n|---|---|---|---|---|\n' + rows.map(function (x) { return monthRow(f, x); }).join('\n'),
      good.length ? card('밀어붙일 달', '**' + good.map(function (a) { return a.x.m + '월'; }).join(', ') + '**. 중요한 결정, 지원, 고백은 이 달에 몰아.', good.map(function (a) { return a.x.m + '월엔 ' + (T[a.x.ganTen] || t).doo; }).join(', ') + '.', why(good.map(function (a) { return a.x.m + '월 ' + a.x.ko + '(' + (a.tags.join(', ') || a.x.unseong) + ')'; }).join(' / '))) : '',
      bad.length ? card('조심할 달', '**' + bad.map(function (a) { return a.x.m + '월'; }).join(', ') + '**. 새로 벌이지 말고 하던 걸 지켜.', bad.map(function (a) { return a.x.m + '월엔 ' + (T[a.x.ganTen] || t).dont + ' 금지'; }).join(', ') + '.', why(bad.map(function (a) { return a.x.m + '월 ' + a.x.ko + '(' + (a.tags.join(', ') || a.x.unseong) + ')'; }).join(' / '))) : ''));
    out.push(sec('올해의 개운 한 가지', '', card(el + ' 기운 채우기', '네 사주에 제일 필요한 건 **' + el + '(' + EL_NAT[el] + ')** 기운이야.', '**' + X.habit + '**를 올해 습관으로. 색은 ' + X.color + ', 장소는 ' + X.place + '.', why((f.g.strong ? '힘이 센 사주라 덜어내는' : '힘이 약한 사주라 받쳐주는') + ' 오행 1순위'))));
    out.push('!! ' + tone(f, good.length ? good[0].x.m + '월 달력에 지금 별표 하나 쳐 둬. 그 달의 너는 생각보다 세.' : '올해는 크게 안 흔들려. 꾸준한 사람이 이기는 해야.', '운이 좋아도 안 움직이면 0이야. ' + (good.length ? good[0].x.m + '월에 뭐 할지 지금 적어.' : '오늘 하나부터 해.')));
    return out.join('\n');
  }

  function monthLetter(f) {
    var x = E.months(f.c, f.y)[f.m - 1], t = T[x.ganTen] || T['비견'], tz = T[x.zhiTen] || t, r = flow(f, x.gz, x.unseong), days = goodDays(f, 3, false), ld = goodDays(f, 2, true), out = [];
    out.push('@@ ' + f.m + '월 = **' + t.kw + '**의 달');
    out.push('@@ ' + (r.pts >= 3 ? '**밀어붙여도 되는** 달' : r.pts >= 0 ? '**평소대로**가 정답인 달' : '**지키는 게 이기는** 달'));
    out.push('@@ 좋은 날 **' + (days.length ? days.map(function (d) { return d.label; }).join(', ') : '따로 없이 고른 편') + '**');
    out.push(sc('일 · 공부', 3 + r.pts * 0.3), sc('돈', 3 + r.pts * 0.2 + (grp(x.ganTen) === '재성' ? 0.75 : x.ganTen === '겁재' ? -0.75 : 0)), sc('연애', 2.75 + (isSp(f, x.ganTen) || isSp(f, x.zhiTen) ? 1 : 0)), sc('컨디션', 3 + (UNS[x.unseong] || ['', 0])[1] * 0.5));
    out.push(sec(f.m + '월의 너', f.dg + f.el + '의 ' + x.ko + '월 특: ' + t.kw + '. ' + unsTxt(x.unseong) + '이 같이 와.',
      card('이번 달 색깔', t.year, tz !== t ? '달 후반엔 ' + tz.kw + ' 쪽 일이 섞여.' : '', why(x.ko + '월 · ' + x.ganTen + '/' + x.zhiTen + ' · ' + x.unseong)),
      card('밀어붙일 것 2개', '**' + t.doo + '**, 그리고 **' + tz.doo + '**.', t.work, ''),
      card('미룰 것 2개', '**' + t.dont + '**, 그리고 **' + tz.dont + '**.', t.money, ''),
      card('사람 · 연애', t.love, ld.length ? '마음 전하기 좋은 날은 **' + ld.map(function (d) { return d.label; }).join(', ') + '**.' : '', why(r.tags.join(', ') || '월운 ' + x.ganTen))));
    if (days.length) out.push(sec('날짜로 고르면', '', card('좋은 날 ' + days.length + '개', '**' + days.map(function (d) { return d.label; }).join(', ') + '**. 중요한 약속, 결제, 발표는 이날로.', '', why(days.map(function (d) { return d.label + ' ' + (d.tags[0] || '기운이 순한 날'); }).join(' / ')))));
    out.push('!! ' + tone(f, '이번 달은 ' + t.doo + ' 하나만 해도 잘 보낸 거야.', t.dont + ', 이번 달엔 진짜 하지 마. 알면서 하잖아.'));
    return out.join('\n');
  }

  function wonguk(f) {
    var c = f.c, g = f.g, els = c.elements, big = Object.keys(els).sort(function (a, b) { return els[b] - els[a]; })[0], out = [];
    var st = c.stars.slice(0, 5), rel = c.relations.slice(0, 4);
    out.push('@@ **' + f.G.img + '** 같은 ' + f.dg + f.el + ' 일간, ' + f.day.ko + '일주');
    out.push('@@ 힘은 **' + (g.strong ? '센 편' : '약한 편') + '**, 나를 돕는 기운 ' + g.ratio + '%');
    out.push('@@ 제일 필요한 기운은 **' + g.main + '(' + EL_NAT[g.main] + ')**');
    out.push(sc('자기 확신', 2 + g.ratio / 25), sc('표현력', 2 + f.groups['식상'] * 0.75), sc('현실 감각', 2 + f.groups['재성'] * 0.75), sc('책임감', 2 + f.groups['관성'] * 0.75));
    out.push(sec('여덟 글자 한눈에', f.dg + f.el + ' 일간 특: ' + f.G.snipe + '.',
      '| 자리 | 글자 | 뜻 |\n|---|---|---|\n' + c.pillars.map(function (pl) { return pl.gz ? '| ' + pl.label + ' | ' + pl.ko + ' | ' + (pl.key === 'day' ? '나' : pl.ganTen) + ' / ' + pl.zhiTen + ' · ' + pl.unseong + ' |' : '| ' + pl.label + ' | 시간 모름 | - |'; }).join('\n'),
      card('나라는 사람', '너는 **' + f.G.img + '**야. ' + f.G.good + '이 타고난 무기야.', f.G.scene, why('일간 ' + f.dg + f.el)),
      card(g.strong ? '힘이 센 사주' : '힘이 약한 사주', g.strong ? '보통 사람보다 내 기운이 확실히 세. **쓰고 내보내야** 풀려.' : '보통 사람보다 내 기운이 여린 편이야. **받쳐주는 환경**에서 실력이 나와.', g.strong ? '참고 있으면 병나. 일이든 운동이든 밖으로 써.' : '혼자 버티지 말고 내 편, 공부, 쉬는 시간을 먼저 깔아.', why('나를 돕는 기운 ' + g.ratio + '% · 태어난 달 ' + c.pillars[2].zhiKo + '월'))));
    out.push(sec('기운의 쏠림', '많은 건 무기, 없는 건 숙제',
      card('제일 많은 ' + big, '**' + big + '(' + EL_NAT[big] + ')**' + (jong(EL_NAT[big]) ? '이 ' : '가 ') + els[big] + '개로 제일 많아. ' + ELX[big].many + '.', '', why('오행 분포 목' + els['목'] + ' 화' + els['화'] + ' 토' + els['토'] + ' 금' + els['금'] + ' 수' + els['수'])),
      g.missing.length ? card('없는 ' + g.missing.join('·'), g.missing.map(function (k) { return '**' + k + '** 기운이 없어. ' + cap(ELX[k].none); }).join('. ') + '.', '없는 기운은 운에서 들어올 때 체감이 커. 그 해에 인생이 한 번씩 바뀌어.', why('8글자 중 ' + g.missing.join(', ') + ' 0개')) : card('다섯 기운 다 있음', '다섯 오행이 하나도 안 빠졌어. 어떤 운이 와도 받아낼 그릇이 있어.', '', why('오행 0개인 칸 없음')),
      card('제일 강한 ' + f.top, GRP[f.top].many.self + '.', GRP[f.top].many.people + '.', why(f.top + ' ' + f.topN + '개 · ' + GRP[f.top].nm)),
      f.none.length ? card('비어 있는 ' + f.none.join('·'), f.none.map(function (k) { return GRP[k].none + '.'; }).join(' '), '', why(f.none.join(', ') + ' 0개')) : ''));
    if (st.length || rel.length) out.push(sec('별과 합·충', '',
      st.length ? card('붙어 있는 별', st.map(function (s) { return '**' + s.name + '**: ' + (STAR[s.name] || s.desc.split('.')[0]); }).join(' / ') + '.', '', why(st.map(function (s) { return s.name + '(' + [].concat(s.where).join('·') + ')'; }).join(', '))) : '',
      rel.length ? card('글자끼리 관계', rel.map(function (r) { return r.text; }).join(', ') + '이 있어.', rel.some(function (r) { return r.type === '충'; }) ? '충이 있는 자리는 평생 한두 번 크게 바뀌는 자리야. 나쁜 게 아니라 변화가 숙명인 곳.' : '합이 있는 자리는 사람과 일이 묶이는 자리야.', why(rel.map(function (r) { return r.text + '[' + r.where + ']'; }).join(', '))) : ''));
    out.push('!! ' + tone(f, hello(f, '네 사주의 핵심은 ' + f.G.img + '답게 사는 거야. 남의 모양 따라갈 필요 없어.'), f.G.fact + '. 여기서부터 시작이야.'));
    return out.join('\n');
  }

  function daeunRow(f, d) { var r = flow(f, d.gz, d.unseong), t = T[d.ganTen] || T['비견']; return { d: d, r: r, t: t, cur: f.y >= d.startYear && f.y <= d.endYear }; }
  var STAGE = [
    { nm: '초년', when: '스무 살 무렵까지', 비겁: '형제나 친구 사이에서 일찍 자립을 배웠어. 내 몫은 내가 챙기는 버릇이 이때 생겼어.', 식상: '하고 싶은 게 많고 표현이 자유로운 아이였어. 끼를 어른들이 먼저 알아봤을 거야.', 재성: '일찍부터 현실을 알았어. 용돈이든 집안 사정이든 돈 감각이 빨리 생겼어.', 관성: '규칙과 기대 속에서 자랐어. 착한 아이 역할을 오래 했을 확률이 높아.', 인성: '보살핌과 공부 운이 따랐어. 어른들 사랑을 받는 쪽이었어.' },
    { nm: '청년', when: '20대와 30대', 비겁: '내 힘으로 길을 내는 때야. 경쟁도 세지만 그만큼 내 편도 생겨.', 식상: '재능을 밖으로 꺼내는 때야. 만들고 보여주는 만큼 자리가 생겨.', 재성: '돈과 일의 감각을 익히는 때야. 일찍 벌기 시작하고 현실적인 선택을 해.', 관성: '자리와 이름표를 얻는 때야. 조직, 시험, 자격이 인생을 끌고 가.', 인성: '배우고 쌓는 때야. 남들보다 준비 기간이 길어도 그게 무기가 돼.' },
    { nm: '중년', when: '40대와 50대', 비겁: '내 방식대로 사는 때야. 동업이나 내 사업 얘기가 나와.', 식상: '하고 싶은 걸 하면서 사는 때야. 표현하는 일이 생업이 되기 쉬워.', 재성: '살림과 자산이 커지는 때야. 현실적인 짝을 만나는 복이 있어.', 관성: '책임과 명예가 커지는 때야. 기댈 수 있는 짝을 만나기 쉬워.', 인성: '안정과 보호 속에 있는 때야. 문서와 집, 배움이 나를 지켜.' },
    { nm: '말년', when: '60대부터', 비겁: '내 일을 끝까지 놓지 않아. 친구와 동료가 노후 자산이야.', 식상: '여유롭고 즐거워. 취미가 일이 되고 아랫사람 복이 있어.', 재성: '손에 쥐는 게 있어. 늦게까지 벌고 굴리는 힘이 남아.', 관성: '직함과 역할이 따라와. 자식이나 후배가 반듯하게 서.', 인성: '공부와 정신적인 것이 깊어져. 조용하고 편안한 말년이야.' }
  ];
  /* 평생 총운: 네 기둥을 인생 네 구간(초년·청년·중년·말년)으로 읽는다 */
  function lifeStages(f) {
    var P = f.c.pillars, order = [P[3], P[2], P[1], f.c.noTime ? null : P[0]], out = [];
    var rows = f.c.daeun.map(function (d) { return daeunRow(f, d); }), best = rows.filter(function (x) { return x.d.startAge < 70; }).sort(function (a, b) { return b.r.pts - a.r.pts; })[0] || rows[0];
    var cur = rows.filter(function (x) { return x.cur; })[0] || rows[0], nx = rows[rows.indexOf(cur) + 1];
    var nowI = f.age < 20 ? 0 : f.age < 40 ? 1 : f.age < 60 ? 2 : 3;
    function ages(d) { return d.startAge + '~' + (d.startAge + 9) + '세'; }
    function tenOf(p, i) { return i === 2 ? p.zhiTen : p.ganTen; } // 일주 천간은 나 자신이라 지지로 본다
    var st = order.map(function (p, i) { if (!p || !p.gz) return null; var ten = tenOf(p, i), g = grp(ten); return { S: STAGE[i], p: p, ten: ten, g: g, lv: (UNS[p.unseong] || ['', 1])[1] }; });
    out.push('@@ 지금은 **' + STAGE[nowI].nm + '** 구간' + (st[nowI] ? ', 주제는 ' + GRP[st[nowI].g].nm : ''));
    out.push('@@ 제일 크게 피는 때 **' + ages(best.d) + '**');
    out.push('@@ ' + (nx ? '다음 전환점 **' + nx.d.startYear + '년**' : '큰 전환은 지나왔어'));
    st.forEach(function (x) { if (x) out.push(sc(x.S.nm, 2 + x.lv * 0.75 + (f.g && f.g.helpful && f.g.helpful.indexOf(x.p.ganEl) >= 0 ? 0.5 : 0))); });
    out.push(sec('인생 네 구간', '사주 네 기둥은 인생의 네 계절이야. 년주가 봄, 시주가 겨울.',
      st.map(function (x, i) {
        if (!x) return card('말년 · 60대부터', '태어난 시간을 알면 말년 구간까지 볼 수 있어.', '', why('시주 모름'));
        return card(x.S.nm + ' · ' + x.S.when + (i === nowI ? ' (지금)' : ''), x.S[x.g], unsTxt(x.p.unseong) ? '이 구간엔 **' + unsTxt(x.p.unseong) + '**이 깔려 있어.' : '', why(x.p.label + ' ' + x.p.ko + ' · ' + x.ten + ' · ' + x.p.unseong));
      }).join('\n')));
    out.push(sec('지금 너는 어디쯤', f.age + '세, ' + cur.d.ko + ' 대운을 지나는 중',
      card('지금 10년의 숙제', cur.t.year, '**' + cur.t.doo + '** 쪽은 하고, **' + cur.t.dont + '** 쪽은 피해.', why(cur.d.ko + ' 대운(' + cur.d.startYear + '~' + cur.d.endYear + ') · ' + cur.d.ganTen + '/' + cur.d.zhiTen)),
      nx ? card('다음 전환점 ' + nx.d.startYear + '년', nx.d.ko + ' 대운으로 넘어가면 주제가 **' + nx.t.kw + '**로 바뀌어.', '10년 단위 흐름은 대운 분석 편지에 표로 정리해 뒀어.', why(nx.d.ko + ' 대운 · ' + nx.d.ganTen + '/' + nx.d.zhiTen)) : ''));
    out.push(sec('평생 들고 가는 것', '',
      card('평생 무기', '**' + GRP[f.top].nm + '**. ' + GRP[f.top].many.self + '.', '어느 구간에서든 이걸 쓰는 자리에 있어야 편해.', why(f.top + ' ' + f.topN + '개')),
      card('평생 숙제', f.none.length ? GRP[f.none[0]].none + '.' : f.G.fact + '.', '', why(f.none.length ? f.none[0] + ' 0개' : '일간 ' + f.dg + f.el)),
      card('제일 크게 피는 때', '**' + ages(best.d) + '(' + best.d.ko + ' 대운)**. ' + best.t.year, '', why(best.r.tags.join(', ') || best.d.unseong))));
    out.push('!! ' + tone(f, '인생은 구간마다 주제가 달라. 지금 구간의 숙제만 하면 돼.', '아직 안 온 구간 걱정하느라 지금 구간 숙제를 미루지 마.'));
    return out.join('\n');
  }
  function life(f, mode) {
    var rows = f.c.daeun.map(function (d) { return daeunRow(f, d); }), best = rows.filter(function (x) { return x.d.startAge < 70; }).sort(function (a, b) { return b.r.pts - a.r.pts; })[0] || rows[0], hard = rows.slice().sort(function (a, b) { return a.r.pts - b.r.pts; })[0];
    var cur = rows.filter(function (x) { return x.cur; })[0] || rows[0], nx = rows[rows.indexOf(cur) + 1], out = [];
    function ages(d) { return d.startAge + '~' + (d.startAge + 9) + '세'; }
    out.push('@@ 지금은 **' + cur.d.ko + ' 대운**, 주제는 ' + cur.t.kw);
    out.push('@@ 제일 크게 피는 때 **' + ages(best.d) + '**');
    out.push('@@ ' + (nx ? '다음 전환점 **' + nx.d.startYear + '년**' : '큰 전환은 지나왔어'));
    out.push(sc('지금 10년', 3 + cur.r.pts * 0.3), sc('다음 10년', nx ? 3 + nx.r.pts * 0.3 : 3));
    out.push(sec('10년씩 바뀌는 큰 흐름', '인생은 한 번에 안 바뀌고 10년 단위로 판이 갈려',
      '| 나이 | 대운 | 주제 | 한 줄 |\n|---|---|---|---|\n' + rows.map(function (x) { return '| ' + ages(x.d) + (x.cur ? ' ◀' : '') + ' | ' + x.d.ko + ' | ' + x.t.kw + ' | ' + (x.r.pts >= 3 ? '밀어주는 바람' : x.r.pts >= 0 ? '쓰는 만큼' : '다지는 시기') + ' |'; }).join('\n')));
    out.push(sec('지금 10년: ' + cur.d.ko, f.age + '세의 너는 지금 ' + cur.t.kw + ' 구간을 지나는 중',
      card('이 10년의 숙제', cur.t.year, '앞 5년은 ' + cur.t.kw + ', 뒤 5년은 ' + (T[cur.d.zhiTen] || cur.t).kw + ' 쪽이 세져.', why(cur.d.ko + ' 대운 · ' + cur.d.ganTen + '/' + cur.d.zhiTen + ' · ' + cur.d.unseong)),
      card('일과 돈', cur.t.work, cur.t.money, ''),
      card('사랑과 사람', cur.t.love + (isSp(f, cur.d.ganTen) || isSp(f, cur.d.zhiTen) ? ' **연애의 별이 들어온 10년**이라 큰 인연이 이 안에 있어.' : ''), '', ''),
      card('이렇게 쓰면 이득', '**' + cur.t.doo + '** 쪽은 하고, **' + cur.t.dont + '** 쪽은 피해.', cur.r.pts >= 0 ? '바람이 도와주는 구간이라 시도 횟수가 곧 성과야.' : '버티는 구간이야. 여기서 쌓은 체력이 다음 10년에 터져.', why(cur.r.tags.join(', ') || unsTxt(cur.d.unseong)))));
    if (nx) out.push(sec('다음 10년: ' + nx.d.ko, nx.d.startYear + '년부터 판이 바뀌어',
      card(nx.t.kw, nx.t.year, '바뀌기 1~2년 전부터 예고편이 와. ' + (nx.d.startYear - f.y <= 2 ? '**지금이 그 예고편 구간**이야.' : ''), why(nx.d.ko + ' 대운 · ' + nx.d.ganTen + '/' + nx.d.zhiTen))));
    out.push(sec('인생 그래프의 꼭대기와 바닥', '',
      card('제일 크게 피는 때', '**' + ages(best.d) + '(' + best.d.ko + ' 대운)**. ' + best.t.year, '', why(best.r.tags.join(', ') || best.d.unseong)),
      hard !== best ? card('다지는 때', '**' + ages(hard.d) + '(' + hard.d.ko + ' 대운)**. 성과보다 체력과 기본기를 쌓는 구간이야.', hard.t.dont + '만 피해도 반은 이긴 거야.', why(hard.r.tags.join(', ') || hard.d.unseong)) : ''));
    out.push('!! ' + tone(f, '지금이 인생 전부가 아니야. ' + (best.cur ? '그리고 너 지금 제일 좋은 구간에 있어.' : '제일 좋은 구간은 ' + ages(best.d) + '에 와.'), '10년짜리 숙제를 한 달 만에 끝내려고 하지 마. 대신 매일은 해.'));
    return out.join('\n');
  }

  function seunLetter(f) {
    var list = E.seun(f.c, f.y, f.y + 10).map(function (s) { var r = flow(f, s.gz, s.unseong); return { s: s, r: r, t: T[s.ganTen] || T['비견'] }; });
    var lv = spYears(f, 3), mn = yearsBy(f, ['편재', '정재'], 3), leak = yearsBy(f, ['겁재'], 2), job = yearsBy(f, ['정관', '편관'], 3), mv = list.filter(function (x) { return pairIn(CH, x.s.gz[1], f.dzh); }).slice(0, 2), out = [];
    var top = list.slice().sort(function (a, b) { return b.r.pts - a.r.pts; })[0];
    out.push('@@ 앞으로 10년 중 제일 센 해 **' + top.s.year + '년**');
    out.push('@@ 인연이 들어오는 해 **' + (lv.length ? lv.map(function (x) { return x.s.year; }).join(', ') : '뚜렷하진 않음') + '**');
    out.push('@@ 돈이 커지는 해 **' + (mn.length ? mn.map(function (x) { return x.year; }).join(', ') : '꾸준히 모으는 구조') + '**');
    out.push(sec('앞으로 10년 달력', '해마다 주제가 달라',
      '| 해 | 간지 | 나이 | 주제 | 흐름 |\n|---|---|---|---|---|\n' + list.map(function (x) { return '| ' + x.s.year + ' | ' + x.s.ko + ' | ' + x.s.age + ' | ' + x.t.kw + ' | ' + (x.r.pts >= 3 ? '순풍' : x.r.pts >= 0 ? '보통' : '버티기') + ' |'; }).join('\n')));
    out.push(sec('올해와 내년', '',
      card(f.y + ' ' + f.se.ko + '년', (T[f.se.ganTen] || T['비견']).year, '**' + (T[f.se.ganTen] || T['비견']).doo + '**가 올해 할 일.', why(f.se.ganTen + '/' + f.se.zhiTen + ' · ' + f.se.unseong)),
      card((f.y + 1) + ' ' + f.se1.ko + '년', (T[f.se1.ganTen] || T['비견']).year, '**' + (T[f.se1.ganTen] || T['비견']).doo + '**를 미리 준비해.', why(f.se1.ganTen + '/' + f.se1.zhiTen + ' · ' + f.se1.unseong))));
    out.push(sec('주제별로 뽑으면', '가능성이 열리는 해지, 정해진 날짜가 아니야',
      card('사랑', lv.length ? '**' + yl(lv) + '**에 연애의 별이 들어와. 만나는 사람이 있으면 진지해지고, 없으면 생기기 쉬운 해야.' : '10년 안에 연애의 별이 세게 들어오는 해는 드물어. 일지와 합이 되는 해를 노려.', '', why((f.F ? '관성' : '재성') + '이 들어오는 해 · 일지 합')),
      card('돈', mn.length ? '**' + yl(mn) + '**에 재물의 별이 들어와. 수입을 키우는 시도는 이 해에.' : '재물의 별이 뚜렷한 해는 적어. 월급과 저축으로 쌓는 10년이야.', leak.length ? '**' + yl(leak) + '**은 새는 해. 보증, 동업, 큰 지출은 미뤄.' : '', why('재성이 들어오는 해' + (leak.length ? ' · 겁재가 들어오는 해' : ''))),
      card('일 · 자리', job.length ? '**' + yl(job) + '**에 자리가 바뀌거나 책임이 커져. 이직, 승진, 시험은 이 해가 유리해.' : '자리 변화보다 실력을 쌓는 10년이야.', '', why('관성이 들어오는 해')),
      mv.length ? card('크게 움직이는 해', '**' + yl(mv) + '**은 일지와 충이야. 이사, 이별과 만남, 생활 패턴이 바뀌기 쉬워.', '먼저 계획하면 변화, 미루면 사고가 돼.', why('세운 지지와 일지 ' + f.dz + '의 충')) : ''));
    out.push('!! ' + tone(f, top.s.year + '년 다이어리 첫 장에 "올해 내 해"라고 써 둬.', '좋은 해를 기다리지만 말고, 그 해에 쓸 실력을 지금 만들어.'));
    return out.join('\n');
  }

  function money(f, timing) {
    var j = GRP[f.top].many, mn = yearsBy(f, ['편재', '정재'], 3), leak = yearsBy(f, ['겁재'], 2), ms = next12(f), inM = ms.filter(function (x) { return grp(x.ganTen) === '재성' || grp(x.zhiTen) === '재성'; }).slice(0, 3), outM = ms.filter(function (x) { return x.ganTen === '겁재' || x.zhiTen === '겁재'; }).slice(0, 2), out = [];
    var jae = f.groups['재성'], sik = f.groups['식상'], style = jae >= 3 ? ['사업 · 확장형', '돈이 오가는 판을 여러 개 굴리는 쪽이 맞아'] : sik >= 2 && jae >= 1 ? ['재능 수익형', '만든 걸 파는 구조, 콘텐츠와 부업이 본업만큼 커질 수 있어'] : f.groups['관성'] >= 2 ? ['월급 · 승진형', '조직에서 직급을 올려 연봉을 키우는 쪽이 제일 확실해'] : f.groups['인성'] >= 2 ? ['전문성 · 자격형', '자격과 전문 지식이 몸값이 되는 구조야'] : f.groups['비겁'] >= 3 ? ['독립 · 1인형', '남 밑보다 내 이름으로 버는 쪽이 맞아'] : ['차곡차곡 축적형', '한 방보다 꾸준한 저축과 자동이체가 이기는 구조야'];
    out.push('@@ 돈 버는 방식은 **' + style[0] + '**');
    out.push('@@ 재물의 별 **' + jae + '개**, ' + (jae ? (f.g.strong ? '쥘 힘도 있어' : '벌어도 지키는 게 숙제') : '운에서 들어올 때 벌어'));
    out.push('@@ 돈이 커지는 해 **' + (mn.length ? mn.map(function (x) { return x.year; }).join(', ') : '꾸준형') + '**');
    out.push(sc('버는 힘', 2.5 + jae * 0.5 + sik * 0.25), sc('지키는 힘', 2.5 + (f.g.strong ? 1 : 0) - (f.groups['비겁'] >= 3 ? 0.5 : 0) + (f.tens['정재'] ? 0.5 : 0)), sc('불리는 감각', 2.5 + (f.tens['편재'] ? 1 : 0) + (f.stars['천을귀인'] ? 0.25 : 0)));
    out.push(sec('네 돈은 이렇게 생겼어', f.dg + f.el + ' 일간 돈 특: ' + f.G.money + '.',
      card('맞는 방식: ' + style[0], style[1] + '.', '잘 맞는 일은 ' + j.jobs + '.', why('재성 ' + jae + ' · 식상 ' + sik + ' · 관성 ' + f.groups['관성'] + ' · 인성 ' + f.groups['인성'] + ' · 비겁 ' + f.groups['비겁'])),
      card('돈이 새는 구멍', j.money + '.', f.groups['비겁'] >= 3 ? '친구, 가족, 연인한테 나가는 돈이 제일 커. **빌려줄 돈은 줄 돈**이라고 생각해.' : !jae ? GRP['재성'].none + '.' : '기분으로 쓰는 돈만 따로 통장을 만들어.', why(f.top + '이 제일 강한 구조')),
      card('지키는 힘', f.g.strong ? '기운이 세서 큰돈이 와도 감당해. 다만 **직접 굴리려다** 크게 잃는 타입이야.' : '기운이 여려서 큰돈이 오면 오히려 흔들려. **나눠 받고 자동으로 묶는** 게 맞아.', '', why('나를 돕는 기운 ' + f.g.ratio + '%'))));
    out.push(sec('언제 들어오고 언제 새', '투자 권유가 아니라 기운이 열리는 때',
      card('커지는 해', mn.length ? '**' + yl(mn) + '**. 수입을 늘리는 시도, 연봉 협상, 부업 시작은 이 해가 좋아.' : '앞으로 12년 안에 재물의 별이 크게 오는 해는 적어. 대신 꾸준히 쌓으면 흔들림도 적어.', '', why('세운에 재성(편재·정재)')),
      leak.length ? card('새는 해', '**' + yl(leak) + '**. 보증, 동업, 큰 결제는 한 해 미뤄.', '', why('세운에 겁재')) : '',
      timing ? card('앞으로 열두 달', (inM.length ? '들어오는 달은 **' + inM.map(function (x) { return ym(x, f); }).join(', ') + '**.' : '크게 들어오는 달은 안 보여.') + (outM.length ? ' 나가는 달은 **' + outM.map(function (x) { return ym(x, f); }).join(', ') + '**.' : ''), '들어오는 달에 받을 돈을 독촉하고, 나가는 달엔 장바구니를 비워.', why('월운의 재성 · 겁재')) : ''));
    out.push(sec('축재 전략 한 장', '', card('당장 할 것', '**' + (f.g.strong ? '수입원 하나 더 만들기' : '월급날 자동이체 걸기') + '**, **' + (f.groups['비겁'] >= 3 ? '돈 빌려달라는 말엔 하루 뒤에 답하기' : '고정비 하나 해지하기') + '**.', '피해야 할 건 ' + (f.tens['편재'] ? '한 번에 크게 거는 것' : '남 말 듣고 따라 들어가는 것') + '.', '')));
    out.push('!! ' + tone(f, '부자는 많이 버는 사람이 아니라 안 새는 사람이야. 구멍 하나만 막자.', f.G.money + '. 이번 달 카드 명세서부터 열어.'));
    return out.join('\n');
  }

  function jobNow(f, j, org) {
    var first = j.jobs.split(', ')[0];
    return ({
      study: '학생이면 전공보다 **' + first + ' 쪽 경험 하나**를 먼저 만들어. 대외활동이든 알바든 좋아.',
      seek: '취업 준비 중이면 가장 가까운 해에 맞춰 지원 수를 몰아. 그 전까진 **보여줄 결과물 하나**가 먼저야.',
      work: '직장인이면 ' + (org === '독립형' ? '퇴사보다 **회사 밖 내 프로젝트 하나**가 먼저야.' : '이직은 위에 적힌 해에, 그 전엔 **지금 자리에서 숫자로 남는 성과 하나**를 만들어.'),
      free: '프리랜서면 ' + (f.groups['재성'] >= 2 ? '단가를 올릴 때야. **포트폴리오를 가격표와 같이** 보여줘.' : '일감보다 **고정 수입 하나**를 먼저 깔아.')
    })[f.job] || '';
  }
  function career(f) {
    var j = GRP[f.top].many, sec2 = Object.keys(f.groups).sort(function (a, b) { return f.groups[b] - f.groups[a]; })[1], job = yearsBy(f, ['정관', '편관'], 3), sg = yearsBy(f, ['상관'], 2), ins = yearsBy(f, ['정인', '편인'], 2), out = [];
    var org = f.groups['관성'] >= 2 ? '조직형' : f.groups['비겁'] >= 3 || f.groups['식상'] >= 3 ? '독립형' : '반반형';
    out.push('@@ 일하는 타입은 **' + org + '**');
    out.push('@@ 제일 센 무기는 **' + GRP[f.top].nm + '**');
    out.push('@@ 자리가 바뀌는 해 **' + (job.length ? job.map(function (x) { return x.year; }).join(', ') : '실력 쌓는 구간') + '**');
    out.push(sc('조직 적응', 2 + f.groups['관성'] * 0.75 + f.groups['인성'] * 0.25), sc('독립 체질', 2 + f.groups['비겁'] * 0.5 + f.groups['식상'] * 0.5), sc('전문성', 2 + f.groups['인성'] * 0.75 + (f.stars['문창귀인'] ? 0.5 : 0)));
    out.push(sec('너는 이런 일을 해야 살아', f.dg + f.el + ' 일간 일 특: ' + f.G.work + '을 할 때 눈이 살아.',
      card('지금 너는', '**' + j.jobs.split(', ')[0] + '** 쪽이거나, 그쪽을 기웃거리고 있을 확률이 높아.', j.self + '.', why(f.top + ' ' + f.topN + '개 · 확신도 중간')),
      card('잘 맞는 쪽', '직무로는 **' + j.jobs + '**.', '환경은 ' + (org === '조직형' ? '체계 있는 큰 조직, 평가 기준이 분명한 곳' : org === '독립형' ? '내 재량이 큰 작은 팀이나 1인 체제' : '조직에 있되 내 프로젝트를 따로 굴릴 수 있는 곳') + '이 유리해. 두 번째 무기는 ' + GRP[sec2].nm + '.', why(f.top + ' · ' + sec2 + ' 순으로 강함')),
      card('신경 쓸 부분', '**' + j.fact + '**. 커리어에서 계속 걸리는 지점이야.', (f.none.length ? GRP[f.none[0]].none + '.' : f.G.fact + '.'), why(f.none.length ? f.none[0] + ' 0개' : '일간 ' + f.dg + f.el))));
    out.push(sec('언제 움직여', '가능성이 열리는 해',
      card('자리가 바뀌는 해', job.length ? '**' + yl(job) + '**. 이직, 승진, 합격은 이 해에 걸어.' : '관성이 뚜렷이 오는 해가 드물어. 자리보다 포트폴리오를 쌓아.', jobNow(f, j, org), why('세운에 관성(정관·편관)')),
      sg.length ? card('때려치우고 싶은 해', '**' + yl(sg) + '**. 말이 세지고 퇴사 충동이 와. **다음 자리 정하고** 나와.', '', why('세운에 상관')) : '',
      ins.length ? card('공부가 남는 해', '**' + yl(ins) + '**. 자격증, 학위, 새 기술은 이 해에.', '', why('세운에 인성')) : '',
      f.stars['역마살'] ? card('움직여야 풀리는 사주', '한자리에 오래 있으면 답답해져. 출장, 해외, 이동이 많은 일이 맞아.', '', why('역마살')) : ''));
    out.push('!! ' + tone(f, '잘하는 걸 더 잘하는 게 네 커리어야. 약점 메우는 데 20대를 다 쓰지 마.', j.fact + '. 이번 주 안에 하나만 고쳐 봐.'));
    return out.join('\n');
  }

  function marriage(f) {
    var ys = spYears(f, 3), sp = spCountTxt(f), late = f.stars['고란살'] || f.spN === 0 || f.spN >= 3, out = [];
    var spType = f.F ? (f.tens['정관'] && !f.tens['편관'] ? '반듯하고 안정적인 사람' : f.tens['편관'] && !f.tens['정관'] ? '카리스마 있고 추진력 센 사람' : f.spMix ? '안정감과 설렘을 둘 다 가진 사람' : '배우자 별이 들어오는 해에 만나는 사람') : (f.tens['정재'] && !f.tens['편재'] ? '살림과 현실을 같이 챙기는 사람' : f.tens['편재'] && !f.tens['정재'] ? '활발하고 센스 있는 사람' : f.spMix ? '편안함과 재미를 둘 다 가진 사람' : '배우자 별이 들어오는 해에 만나는 사람');
    out.push('@@ 결혼은 **' + (late ? '늦을수록' : '때 맞춰 가면') + '** 유리한 구조');
    out.push('@@ 배우자 느낌: **' + spType + '**');
    out.push('@@ 인연이 진지해지는 해 **' + (ys.length ? ys.map(function (x) { return x.s.year; }).join(', ') : '뚜렷하진 않음') + '**');
    out.push(sc('배우자 복', 2.75 + (f.spSeat ? 0.75 : 0) + (f.spN === 1 ? 0.5 : 0) + (f.stars['금여록'] ? 0.5 : 0) + (f.stars['천을귀인'] ? 0.25 : 0)), sc('결혼 후 안정', 3 + (f.tens['정관'] || f.tens['정재'] ? 0.5 : 0) - (f.c.relations.some(function (r) { return r.type === '충' && /일주/.test(r.where); }) ? 0.75 : 0)));
    out.push(sec('결혼이라는 판에서의 너', f.day.ko + '일주 특: ' + DZ[f.dz].split('.')[0] + '.',
      card('배우자 자리', DZ[f.dz], f.spSeat ? '배우자 자리에 연애의 별이 직접 앉아 있어서 **배우자 영향이 큰 인생**이야.' : '', why('일지 ' + f.dz + ' · ' + f.day.zhiTen)),
      card('어떤 사람', '**' + spType + '**' + (jong(spType) ? '이' : '가') + ' 인연으로 들어오기 쉬워.', sp[1], why(sp[2])),
      card(late ? '서두르지 마' : '시기를 놓치지 마', late ? '보통은 빨리 가면 안정되는데, 너는 **내 일과 생활이 선 다음**에 가야 편해.' : '연애가 길어지면 흐지부지되기 쉬운 구조야. **들어오는 해에 결정**하는 게 좋아.', '', why(f.stars['고란살'] ? '고란살 · 독립심' : spName(f) + ' ' + f.spN + '개'))));
    out.push(sec('언제쯤', '정해진 날짜가 아니라 문이 열리는 해',
      card('진지해지는 해', ys.length ? '**' + yl(ys) + '**. 이때 만나는 사람은 가볍게 안 끝나.' : '앞으로 12년 안에 뚜렷한 해가 적어. 대운이 바뀔 때를 봐.', ys.length ? '사주가 말할 수 있는 건 인연과 시기와 분위기까지야. 결정은 네가 해.' : '', why('세운의 ' + spName(f) + ' · 일지 합')),
      card('결혼 후 조율할 것', f.G.trap + '. 같이 살면 이게 제일 자주 나와.', '**' + f.G.fix + '**를 둘의 규칙으로 정해 둬.', why('일간 ' + f.dg + f.el))));
    out.push('!! ' + tone(f, '좋은 사람을 찾기 전에 내가 편한 생활부터 만들어. 그게 배우자 복을 부르는 순서야.', '결혼이 인생을 구해주진 않아. 구해진 인생 둘이 만나는 거야.'));
    return out.join('\n');
  }

  function health(f) {
    var g = f.g, els = f.c.elements, big = Object.keys(els).sort(function (a, b) { return els[b] - els[a]; })[0], need = g.main, out = [];
    out.push('@@ 먼저 챙길 곳: **' + ELX[f.el].body.split(',')[0] + '**');
    out.push('@@ 무너질 때 신호: **' + f.G.stress + '**');
    out.push('@@ 약이 되는 습관: **' + ELX[need].habit + '**');
    out.push(sc('기본 체력', 2.5 + g.ratio / 33), sc('회복력', 3 + (f.groups['인성'] ? 0.5 : -0.5) + (UNS[f.se.unseong] || ['', 0])[1] * 0.25), sc('스트레스 관리', 3 - (f.groups['관성'] >= 3 ? 1 : 0) + (f.groups['식상'] ? 0.5 : -0.5)));
    out.push(sec('몸이 보내는 신호', '진단이 아니라 관리 포인트야. 아프면 병원이 먼저',
      card('타고난 약한 고리', f.dg + f.el + ' 일간은 **' + ELX[f.el].body + '** 쪽을 먼저 챙겨야 해.', '스트레스 받으면 ' + f.G.stress + '.', why('일간 오행 ' + f.el)),
      card('넘치는 기운', '**' + big + '**' + (jong(big) ? '이 ' : '가 ') + els[big] + '개로 많아. ' + ELX[big].many + '.', '이럴 때 ' + ELX[big].body + ' 쪽으로 티가 나기 쉬워.', why('오행 분포 · ' + big + ' ' + els[big] + '개')),
      g.missing.length ? card('비어 있는 기운', '**' + g.missing.join('·') + '**' + (jong(g.missing[g.missing.length - 1]) ? '이' : '가') + ' 없어. ' + ELX[g.missing[0]].body + ' 쪽은 평소에 관리해 둬.', '', why(g.missing.join(', ') + ' 0개')) : '',
      card('마음 쪽', f.groups['관성'] >= 3 ? '책임이 많아서 긴장을 못 풀어. 쉬는 시간을 일정에 넣어.' : !f.groups['식상'] ? '속에 쌓아두는 타입이야. 말이든 글이든 운동이든 내보내야 해.' : f.groups['인성'] >= 3 ? '생각이 과해서 잠이 얕아. 몸을 먼저 지치게 해.' : '기복은 있어도 털어내는 힘이 있어.', '', why('관성 ' + f.groups['관성'] + ' · 식상 ' + f.groups['식상'] + ' · 인성 ' + f.groups['인성']))));
    out.push(sec('오래 쓰는 법', '',
      card('약이 되는 습관', '**' + ELX[need].habit + '**. 네 사주에 필요한 ' + need + ' 기운을 채우는 제일 쉬운 방법이야.', '장소는 ' + ELX[need].place + '.', why('개운 오행 ' + need)),
      card('올해 컨디션', f.y + '년은 ' + unsTxt(f.se.unseong) + '이야. ' + ((UNS[f.se.unseong] || ['', 0])[1] >= 2 ? '몸이 따라와 주니까 운동을 시작하기 좋아.' : (UNS[f.se.unseong] || ['', 0])[1] <= 0 ? '무리하면 바로 티가 나. 잠을 먼저 지켜.' : '평소 리듬만 지키면 돼.'), '', why(f.se.ko + '년 12운성 ' + f.se.unseong))));
    out.push('!! ' + tone(f, '오늘 밤은 ' + ELX[need].habit + '부터. 운은 체력 있는 사람한테 붙어.', '몸이 보내는 신호 무시하는 거, 그거 강한 게 아니야.'));
    return out.join('\n');
  }

  function people(f) {
    var yp = f.c.pillars[3], mp = f.c.pillars[2], ce = f.stars['천을귀인'], j = GRP[f.top].many, out = [];
    var cut = f.groups['비겁'] >= 3 ? '돈 얘기만 꺼내는 사람' : f.groups['식상'] >= 3 ? '내 말을 옮기는 사람' : f.groups['관성'] >= 3 ? '죄책감으로 나를 움직이는 사람' : f.groups['인성'] >= 3 ? '해주는 걸 당연하게 아는 사람' : '필요할 때만 연락하는 사람';
    out.push('@@ 사람 복은 **' + (ce ? '귀인이 붙는 구조' : '내가 만든 만큼 남는 구조') + '**');
    out.push('@@ 관계에서 너는 **' + j.people.split('인데')[0].split(',')[0] + '**');
    out.push('@@ 거리 둘 사람: **' + cut + '**');
    out.push(sc('인복', 2.75 + (ce ? 1 : 0) + (f.groups['인성'] ? 0.5 : 0)), sc('의리', 2.5 + f.groups['비겁'] * 0.5), sc('거절력', 3 - (f.dg === '기' || f.dg === '을' ? 0.5 : 0) + (f.groups['비겁'] >= 2 ? 0.5 : -0.5)));
    out.push(sec('사람 사이의 너', f.dg + f.el + ' 일간 특: ' + f.G.snipe + '.',
      card('관계 패턴', j.people + '.', f.G.scene, why(f.top + ' ' + f.topN + '개')),
      card('가족이라는 자리', '어릴 때 환경은 **' + (T[yp.ganTen] || T['비견']).kw + '** 쪽 공기였을 거야. 부모와 사회 자리는 **' + (T[mp.zhiTen] || T['비견']).kw + '**.', f.groups['인성'] >= 2 ? '챙김은 받았는데 그만큼 기대도 무거웠을 거야.' : !f.groups['인성'] ? '일찍부터 혼자 알아서 한 게 많았을 거야.' : '받은 만큼은 돌려주려는 마음이 있어.', why('년주 ' + yp.ko + '(' + yp.ganTen + ') · 월주 ' + mp.ko + '(' + mp.zhiTen + ')')),
      ce ? card('귀인이 붙는 사주', '꼬일 때마다 누가 나타나서 풀어줘. **부탁을 잘하는 게** 네 재능이야.', '귀인은 ' + [].concat(ce.where).join('·') + ' 자리에 있어. ' + (/[년월]주/.test([].concat(ce.where).join('')) ? '윗사람, 선배 쪽에서 와.' : '가까운 사람, 배우자, 후배 쪽에서 와.'), why('천을귀인 · ' + ce.basis)) : card('귀인은 만들어야 와', '타고난 귀인 별은 안 보여. 대신 **먼저 도와준 사람이 나중에 귀인**이 되는 구조야.', '', why('천을귀인 없음')),
      card('손절해야 할 사람', '**' + cut + '**.', j.fact + '. 그래서 이런 사람한테 오래 끌려다녀.', why(f.top + '이 강한 구조'))));
    out.push('!! ' + tone(f, '옆에 남길 사람은 세 명이면 충분해. 그 셋한테 잘하자.', cut + ', 지금 떠오른 그 사람 맞아.'));
    return out.join('\n');
  }

  function advice(f) {
    var j = GRP[f.top].many, need = f.g.main, lv = spYears(f, 1), mn = yearsBy(f, ['편재', '정재'], 1), out = [];
    var turn = []; if (f.duNext) turn.push(f.duNext.startYear + '년 대운이 ' + f.duNext.ko + '로 바뀜'); if (lv.length) turn.push(lv[0].s.year + '년 연애의 별'); if (mn.length) turn.push(mn[0].year + '년 재물의 별');
    out.push('@@ 고칠 것 1순위: **' + f.G.fix + '**');
    out.push('@@ 붙잡을 것 1순위: **' + f.G.good + '**');
    out.push('@@ 다음 변곡점: **' + (turn[0] || '지금 대운 안에서 다지기') + '**');
    out.push(sec('먼저 고칠 것 셋', '아픈 얘기부터 할게',
      card('하나', '**' + f.G.trap + '**.', '고치는 법: ' + f.G.fix + '.', why('일간 ' + f.dg + f.el)),
      card('둘', '**' + j.fact + '**.', j.people + '.', why(f.top + ' ' + f.topN + '개')),
      card('셋', f.none.length ? GRP[f.none[0]].none + '.' : f.g.excess ? ELX[f.g.excess].many + '.' : '잘하는 게 많아서 하나에 못 박는 게 약점이야.', '', why(f.none.length ? f.none[0] + ' 0개' : '오행 쏠림'))));
    out.push(sec('끝까지 붙잡을 것 셋', '',
      card('하나', '**' + f.G.good + '**. 이건 연습으로 안 생기는 거야.', '', why('일간 ' + f.dg + f.el + ' · ' + f.G.img)),
      card('둘', '**' + GRP[f.top].nm + '**. ' + j.self + '.', '일로는 ' + j.jobs.split(', ')[0] + ' 쪽에서 빛나.', why(f.top + '이 제일 강함')),
      card('셋', f.stars['천을귀인'] ? '**사람 복**. 위기 때마다 누가 도와줘.' : Object.keys(f.stars).length ? '**' + Object.keys(f.stars)[0] + '**: ' + (STAR[Object.keys(f.stars)[0]] || '네 사주에 박힌 별이야') + '.' : '**균형**. 치우친 별이 없어서 어느 판에서도 평균 이상은 해.', '', why(Object.keys(f.stars).slice(0, 3).join(', ') || '특별한 신살 없음'))));
    out.push(sec('살아남는 법', '',
      card('돈', f.G.money + '. 그래서 **' + (f.g.strong ? '수입원을 늘리는 쪽' : '자동으로 묶는 쪽') + '**이 답이야.', '', ''),
      card('연애', f.G.love, '**' + f.G.fix + '**.', ''),
      card('몸', '**' + ELX[need].habit + '**. ' + need + ' 기운이 네 배터리야.', '', why('개운 오행 ' + need)),
      turn.length ? card('앞으로의 변곡점', turn.join(' / ') + '.', '이 해들 전에 준비를 끝내 두면 같은 운도 두 배로 써.', why('대운 · 세운')) : ''));
    out.push('!! ' + tone(f, hello(f, '너는 ' + f.G.img + '야. 그 모양 그대로 크게 자라면 돼.'), '아는 것과 하는 것 사이가 네 인생의 전부야. 오늘 하나 해.'));
    return out.join('\n');
  }

  function fact(f) {
    var j = GRP[f.top].many, t = f.du ? (T[f.du.ganTen] || T['비견']) : T[f.se.ganTen], out = [];
    out.push('@@ 인정하기 싫은 것: **' + f.G.fact + '**');
    out.push('@@ 반복하는 실수: **' + f.G.trap + '**');
    out.push('@@ 당장 그만둘 것: **' + t.dont + '**');
    out.push(sec('인정하기 싫은 성격 셋', '울지 않기. 근데 다 맞는 말이야',
      card('하나', '**' + f.G.fact + '**.', f.G.scene, why('일간 ' + f.dg + f.el)),
      card('둘', '**' + j.fact + '**.', j.self + '. 그게 지나쳐서 그래.', why(f.top + ' ' + f.topN + '개')),
      card('셋', f.none.length ? '**' + GRP[f.none[0]].none + '**.' : '**' + ELX[f.g.excess || f.el].many + '**.', '', why(f.none.length ? f.none[0] + ' 0개' : '오행 ' + (f.g.excess || f.el) + ' 쏠림'))));
    out.push(sec('계속 반복한 실수 셋', '',
      card('사람', f.G.trap + '.', '', ''), card('돈', j.money + '.', '', ''), card('일', (f.none.indexOf('관성') >= 0 ? '싫증 나면 바로 접어' : f.none.indexOf('식상') >= 0 ? '해놓고도 티를 안 내서 남이 가져가' : j.fact) + '.', '', '')));
    out.push(sec('이대로 가면', '',
      card('지금 대운에서', f.du ? f.du.ko + ' 대운(' + f.du.endYear + '년까지)은 ' + t.kw + ' 구간이야. **' + t.dont + '** 습관을 그대로 두면 이 10년이 통째로 제자리야.' : '올해 주제는 ' + t.kw + '. **' + t.dont + '** 습관을 그대로 두면 내년에도 같은 고민을 해.', '', why(f.du ? '대운 ' + f.du.ko + ' · ' + f.du.ganTen : '세운 ' + f.se.ko)),
      card('당장 그만둘 것 셋', '**' + t.dont + '** / **' + f.G.stop + '** / **' + (f.g.excess ? ELX[f.g.excess].stop : '준비만 하다 끝내기') + '**', '', ''),
      card('당장 시작할 것 셋', '**' + t.doo + '** / **' + f.G.fix + '** / **' + ELX[f.g.main].habit + '**', '', '')));
    out.push('!! ' + (f.G.fact + '. 그래도 이거 끝까지 읽은 너는 바뀔 사람이야.'));
    return out.join('\n');
  }

  function parseYM(s) { var m = String(s || '').match(/(19|20)\d{2}\D{0,3}(\d{1,2})?/); if (!m) return null; var y = +String(s).match(/(19|20)\d{2}/)[0], mo = m[2] ? Math.max(1, Math.min(12, +m[2])) : null; return { y: y, m: mo }; }
  function reunion(f, o) {
    var rel = o.rel || {}, other = o.other || null, oz = other ? other.pillars[1].zhi : null, lm = loveMonths(f, oz), out = [];
    var best = lm.slice().sort(function (a, b) { return b.pts - a.pts; }).filter(function (x) { return x.pts >= 2; }).slice(0, 2).sort(function (a, b) { return lm.indexOf(a) - lm.indexOf(b); });
    var worst = lm.slice().sort(function (a, b) { return a.pts - b.pts; })[0], open6 = lm.slice(0, 6).filter(function (x) { return x.pts >= 2; }).length;
    var cs = other ? E.compat(f.c, other) : null, br = parseYM(rel.broke), bt = null;
    if (br) { var bs = E.seun(f.c, br.y, br.y)[0], bm = br.m ? E.months(f.c, br.y)[br.m - 1] : null; bt = { s: bs, m: bm, ten: bm ? bm.ganTen : bs.ganTen, clash: bm ? pairIn(CH, bm.gz[1], f.dzh) : pairIn(CH, bs.gz[1], f.dzh) }; }
    var p = 0; p += open6 >= 2 ? 2 : open6 === 1 ? 1 : 0; p += f.spN >= 1 ? 1 : 0; if (cs) p += cs.score >= 85 ? 2 : cs.score >= 72 ? 1 : 0;
    p += ({ '가끔 연락': 1, '친구처럼': 1, '차단': -2, '완전 끊김': -1 })[rel.status] || 0; p += rel.who === '내가' ? 1 : 0;
    var lv = p >= 4 ? '높음' : p >= 2 ? '중간' : '낮음';
    var WHY = { 비견: '서로 자기 방식을 안 굽힌 시기', 겁재: '자존심 싸움이나 제3의 변수가 끼기 쉬운 시기', 식신: '편해져서 긴장이 풀린 시기', 상관: '참던 말이 한꺼번에 나온 시기', 편재: '밖의 일과 사람이 많아져 소홀해진 시기', 정재: '현실 문제(돈, 미래)가 올라온 시기', 편관: '압박과 스트레스로 여유가 없던 시기', 정관: '관계를 공식적으로 정리하게 되는 시기', 편인: '혼자 생각이 깊어져 마음을 닫은 시기', 정인: '주변(가족, 어른) 영향이 컸던 시기' };
    out.push('@@ 다시 이어질 가능성 **' + lv + '**');
    out.push('@@ 연락이 오가기 쉬운 달 **' + (best.length ? best.map(function (b) { return b.label; }).join(', ') : '뚜렷한 달 없음') + '**');
    out.push('@@ 피할 때 **' + (worst && worst.pts < 0 ? worst.label : '감정이 올라온 밤') + '**');
    out.push(sc('인연의 끈', 2.5 + (cs ? (cs.score - 70) / 12 : f.spN ? 0.5 : 0)), sc('타이밍', 2 + open6 * 0.75), sc('내 준비', 3 - (rel.status === '내가 기다리는 중' ? 0.5 : 0) + (rel.who === '내가' ? 0.5 : 0)));
    out.push(sec('왜 그때 끝났을까', '네 잘못 찾기가 아니라 구조를 보는 거야',
      bt ? card('헤어질 때 들어와 있던 운', '그때 너한텐 **' + bt.ten + '** 기운이 들어와 있었어. ' + (WHY[bt.ten] || '') + '였던 거야.', bt.clash ? '거기다 네 일지와 충이 걸려서 감정이 한 번에 터지기 쉬웠어.' : '누가 나빠서가 아니라 그 시기의 공기가 그랬어.', why(br.y + '년 ' + bt.s.ko + (bt.m ? ' · ' + br.m + '월 ' + bt.m.ko + '(' + bt.m.ganTen + ')' : '') + (bt.clash ? ' · 일지 충' : '')))
        : card('헤어진 때를 알려주면', '헤어진 연도와 달을 넣으면 그때 들어와 있던 운까지 짚어줄 수 있어.', '지금은 네 연애 패턴으로만 볼게.', ''),
      card('네 쪽 패턴', '보통은 싸우고 푸는데, 너는 **' + f.G.trap + '**.', '이게 이번 이별에도 한몫했을 거야.', why('일간 ' + f.dg + f.el)),
      cs ? card('둘의 구조', '궁합 점수는 **' + cs.score + '점**. 상대는 너한테 ' + ROLE[cs.tenAB] + '이야.', (cs.why.filter(function (w) { return w.n < 0; })[0] || { t: '' }).t.split(' — ')[0] ? '걸리는 지점은 ' + cs.why.filter(function (w) { return w.n < 0; }).map(function (w) { return w.t.split(' — ')[0]; }).slice(0, 2).join(', ') + '.' : '크게 부딪히는 글자는 없어. 타이밍 문제였을 가능성이 커.', why('상대 일간이 나에게 ' + cs.tenAB)) : card('상대 사주가 없어서', '상대 마음은 단정하지 않을게. 네 연애의 별과 달 흐름으로만 볼 수 있어.', 'Friends에 상대 생일을 넣으면 둘의 구조까지 봐줄게.', '')));
    out.push(sec('다시 이어질까', '희망고문 안 할게. 가능성으로만 말해',
      card('가능성 ' + lv, lv === '높음' ? '끈이 아직 팽팽해. **타이밍만 맞추면** 대화는 다시 열려.' : lv === '중간' ? '반반이야. **어떻게 다가가느냐**에 따라 갈려.' : '지금은 닫혀 있어. **네 회복이 먼저**고, 그다음에 다시 봐도 안 늦어.', '', why('앞으로 여섯 달 중 열리는 달 ' + open6 + '개' + (cs ? ' · 궁합 ' + cs.score + '점' : '') + ' · 연락 상태: ' + (rel.status || '모름'))),
      best.length ? card('연락이 오가기 쉬운 달', '**' + best.map(function (b) { return b.label; }).join(', ') + '**. 먼저 연락할 거면 이 달에 해.', '', why(best.map(function (b) { return b.label + ' ' + b.x.ko + '(' + b.tags.join(', ') + ')'; }).join(' / '))) : card('앞으로 열두 달', '연애의 별이 크게 들어오는 달이 안 보여. 기다리기보다 **내 생활을 다시 세우는 구간**이야.', '', ''),
      worst && worst.pts < 0 ? card('피해야 할 때', '**' + worst.label + '**. 이 달에 보낸 연락은 싸움으로 끝나기 쉬워.', '', why(worst.label + ' ' + worst.x.ko + '(' + worst.tags.join(', ') + ')')) : ''));
    out.push(sec('다가간다면', '',
      card('첫 연락', rel.status === '차단' ? '차단 상태면 지금은 두드리지 마. **풀릴 때까지 내 소식만 잘 가꿔**.' : '길게 쓰지 마. **안부 한 줄, 질문 하나**. 답이 없으면 거기서 멈춰.', '**' + f.G.fix + '**. 이게 안 되면 다시 만나도 같은 자리에서 끝나.', ''),
      card('놓아줘야 한다는 신호 셋', '연락할수록 내가 작아진다 / 미안하다는 말을 나만 한다 / 좋았던 기억보다 불안이 크다.', '이 중 둘 이상이면 재회보다 회복이 답이야.', '')));
    out.push('!! ' + tone(f, '돌아오든 안 돌아오든, 다음 연애는 지금의 네가 만들어. 오늘은 밥부터 챙겨 먹자.', '새벽에 쓴 카톡은 보내지 마. 아침에 보면 네가 먼저 지울 거야.'));
    return out.join('\n');
  }

  function match(f, o) {
    var B = o.other, cs = E.compat(f.c, B), bn = (B.input && B.input.name) || '상대', bG = G[B.dayGanKo], pos = cs.why.filter(function (w) { return w.n > 0; }), neg = cs.why.filter(function (w) { return w.n < 0; }), out = [];
    function nm(t) { return String(t).replace(/\bA(?=[가의에 ])/g, f.name || '너').replace(/\bB(?=[가의에 ])/g, bn); }
    var band = cs.score >= 88 ? '자꾸 엮이는 인연' : cs.score >= 78 ? '맞춰 갈수록 편해지는 사이' : cs.score >= 68 ? '끌리지만 조율이 필요한 사이' : '다른 점이 매력이자 숙제인 사이';
    var fb = { c: B, dzh: B.pillars[1].zhi, g: E.gaeun(B) }, ms = next12(f).map(function (x) { var a = flow(f, x.gz, x.unseong), b = flow(fb, x.gz, x.unseong); return { x: x, pts: a.pts + b.pts }; }), gm = ms.slice().sort(function (a, b) { return b.pts - a.pts; }).slice(0, 2), bm = ms.slice().sort(function (a, b) { return a.pts - b.pts; })[0];
    out.push('@@ 너는 **' + f.G.img + '**, ' + jo(bn, '은', '는') + ' **' + bG.img + '**');
    out.push('@@ 한마디로 **' + band + '**');
    out.push('@@ 궁합 **' + cs.score + '점**');
    out.push(sc('끌림', 2.5 + pos.length * 0.4), sc('편안함', 2.5 + (cs.score - 60) / 15), sc('조율 난이도', 1.5 + neg.length * 0.8));
    out.push(sec('둘은 이런 사이', f.G.img + '랑 ' + bG.img + ' 조합 특: ' + band + '.',
      card('서로에게 어떤 사람', jo(bn, '은', '는') + ' 너한테 **' + ROLE[cs.tenAB] + '**.', '너는 ' + bn + '한테 **' + ROLE[cs.tenBA] + '**.', why('상대 일간이 나에게 ' + cs.tenAB + ' · 내 일간이 상대에게 ' + cs.tenBA)),
      card('끌리는 이유', pos.length ? pos.slice(0, 3).map(function (w) { return nm(w.t.split(' — ')[1] || w.t); }).join('. ') + '.' : '글자끼리 크게 당기는 건 적어. 대신 부딪히는 것도 적은 담백한 조합이야.', '', why(pos.slice(0, 3).map(function (w) { return nm(w.t.split(' — ')[0]); }).join(' / ') || '합 없음')),
      card('조율할 지점', neg.length ? neg.slice(0, 2).map(function (w) { return nm(w.t.split(' — ')[1] || w.t).replace(/\s*\(조율 포인트\)/, ''); }).join('. ') + '.' : '크게 걸리는 글자가 없어. 권태만 조심하면 돼.', neg.length ? '깨지는 이유가 아니라 **미리 정해둘 규칙**이야.' : '', why(neg.slice(0, 2).map(function (w) { return nm(w.t.split(' — ')[0]); }).join(' / ') || '충 없음'))));
    out.push(sec('싸울 때와 풀 때', '',
      card('너의 버튼', f.G.trap + '.', '', why('일간 ' + f.dg + f.el)),
      card(bn + '의 버튼', bG.trap + '.', '', why('일간 ' + B.dayGanKo + B.dayEl)),
      card('오래 가는 규칙 셋', '**' + f.G.fix + '** (너) / **' + bG.fix + '** (' + bn + ') / **서운한 얘기는 만나서, 밤 12시 전에**.', '', '')));
    out.push(sec('앞으로 열두 달', '둘 다 기운이 순한 달에 중요한 얘기를 해',
      card('같이 좋은 달', '**' + gm.map(function (a) { return ym(a.x, f); }).join(', ') + '**. 여행, 인사, 미래 얘기는 이때.', bm.pts < 0 ? '**' + ym(bm.x, f) + '**은 둘 다 예민해. 큰 결정은 피해.' : '', why('두 사람 월운을 같이 봄'))));
    out.push('!! ' + tone(f, '점수보다 중요한 건 조율 포인트를 둘이 같이 읽는 거야. 이 편지 보내줘.', cs.score + '점이든 뭐든, ' + f.G.fix + ' 안 하면 똑같아.'));
    return out.join('\n');
  }

  /* ---------- 뜨끔 포인트: 사주 구조에서 그 사람한테만 나오는 장면 문장 ----------
     일주 60개(IJ) + 월지 십성(MZ) + 시간 십성(HG) + 십성 조합·신살·합충·오행 규칙(hitList).
     규칙마다 근거를 같이 보여 준다. 누구에게나 맞는 말은 넣지 않는다. */
  var IJ = {
    갑자: ['새로 배우는 건 누구보다 빨리 시작해. 사 놓고 앞부분만 본 책과 강의가 쌓여 있지.', '좋아하면 직진하기 전에 밤에 혼자 그 사람 SNS부터 정주행해. 다 알아보고 움직여.'],
    을축: ['겉은 여린데 통장과 계획은 단단해. 조용히 제 몫을 다 챙겨 놓는 사람이야.', '오래 지켜보고 확신이 서야 움직여. 시작이 느린 대신 쉽게 안 떠나.'],
    병인: ['새로운 판만 보면 눈이 반짝여. 시작은 누구보다 빠르고 마무리는 남한테 넘기고 싶어 해.', '좋아하면 바로 티가 나. 숨긴다고 숨겨도 주변이 다 알아.'],
    정묘: ['촉이 좋아서 분위기가 바뀐 걸 제일 먼저 알아채. 그래서 혼자 마음 쓰는 일이 많아.', '말 한마디, 답장 속도 하나에 하루 기분이 왔다 갔다 해.'],
    무진: ['웬만한 일엔 꿈쩍도 안 하는데, 한번 틀어지면 아무도 못 말려.', '표현은 투박한데 행동으로 다 해줘. 말로 해달라고 하면 어색해서 굳어.'],
    기사: ['겉으론 순한데 속으로 계산이 다 끝나 있어. "아무거나"라고 하면서 원하는 건 정해져 있지.', '챙겨주는 걸로 사랑을 말해. 받은 만큼 안 돌아오면 조용히 기록해 둬.'],
    경오: ['반듯해 보이고 싶어서 흐트러진 모습을 안 보여줘. 집에 오면 그대로 뻗어.', '예의 바르고 자기 일 잘하는 사람한테 약해. 밀당은 못 하고 눈빛에 다 나와.'],
    신미: ['말은 부드럽게 하는데 속으로는 칼같이 평가하고 있어. 한번 실망하면 회복이 느려.', '사소한 말을 오래 기억해. 상대는 잊은 그 한마디를 몇 달 뒤에 꺼내.'],
    임신: ['남들이 고민할 때 이미 다음 수를 보고 있어. 그래서 설명하는 게 제일 귀찮아.', '대화가 통하는 게 1순위야. 말이 안 통하면 아무리 잘생기고 예뻐도 식어.'],
    계유: ['깔끔하고 예민해. 남들은 모르는 작은 차이가 너한텐 크게 보여.', '혼자 상상으로 서사를 다 써. 상대는 모르는 이별도 몇 번 했어.'],
    갑술: ['책임감 때문에 맡은 건 끝까지 해. 그런데 속으로는 다 내려놓고 떠나고 싶을 때가 있어.', '내가 돌봐줘야 할 것 같은 사람한테 끌려. 그러다 혼자 지쳐.'],
    을해: ['눈치가 빠르고 배우는 속도가 좋아. 대신 생각이 너무 많아서 시작 전에 지쳐.', '기댈 수 있는 사람한테 마음이 가. 불안하면 연락을 확인하고 또 확인해.'],
    병자: ['밝아 보이는데 혼자 있으면 생각이 깊어져. 겉 텐션과 속 온도가 달라.', '반듯한 사람을 좋아하는데, 막상 만나면 맞추느라 눈치를 봐.'],
    정축: ['조용히 자기 걸 쌓는 사람이야. 말은 적은데 한번 화나면 오래 가.', '티 안 내고 다 해주다가 한계가 오면 말없이 정리해.'],
    무인: ['겉은 듬직한데 속엔 도전하고 싶은 마음이 끓어. 안정과 모험 사이에서 늘 고민해.', '나를 긴장시키는 사람한테 끌려. 편하기만 하면 금방 심심해해.'],
    기묘: ['부드러워 보이지만 속으로 스트레스를 다 받아내. 싫은 소리를 못 해서 혼자 끙끙 앓아.', '상대한테 맞춰주다가 내가 뭘 좋아했는지 잊어.'],
    경진: ['기준이 높고 지는 걸 싫어해. 리더를 안 시켜도 결국 판을 정리하는 사람이야.', '주도권을 쥐어야 편해. 끌려가는 연애는 금방 답답해져.'],
    신사: ['겉은 차분한데 속은 뜨거워. 인정받고 싶은 마음이 커서 평가에 예민해.', '반듯하고 능력 있는 사람한테 약해. 그런데 자존심 때문에 먼저 표현을 못 해.'],
    임오: ['머리는 차가운데 마음은 금방 뜨거워져. 계획을 세워 놓고 충동으로 뒤집은 적 있지.', '끌리면 빠르게 빠져. 조건도 같이 보는데 결국 마음이 이겨.'],
    계미: ['참을성이 좋아 보이는데 속으로 꾹꾹 눌러 담는 거야. 쌓이면 몸이 먼저 아파.', '센 사람, 어려운 사람한테 끌려. 편한 사람은 친구로만 보여.'],
    갑신: ['겉은 당당한데 속으로는 늘 긴장하고 있어. 실수하면 며칠을 혼자 복기해.', '나보다 강한 사람한테 끌려. 그런데 간섭받으면 바로 도망가고 싶어져.'],
    을유: ['날카로운 말 한마디를 오래 품어. 겉으론 웃으면서 속으로 선을 그어.', '강한 사람한테 끌리면서도 상처받을까 봐 먼저 거리를 둬.'],
    병술: ['정이 많고 뭔가 만드는 걸 좋아해. 밖에선 밝은데 혼자만의 아지트가 꼭 필요해.', '챙겨주고 먹여주는 타입이야. 그런데 속얘기는 끝까지 아껴 둬.'],
    정해: ['온화한데 속으로 꿈이 커. 조용히 준비하다가 어느 날 결과로 놀라게 해.', '믿음직한 사람한테 깊게 빠져. 한번 마음을 주면 오래 못 잊어.'],
    무자: ['겉은 무던한데 돈 계산과 현실 감각이 빨라. 손해 보는 일은 조용히 피해 가.', '내 사람한테 잘하고 살림도 잘 챙겨. 대신 내 사람이 되기까지 심사가 길어.'],
    기축: ['묵묵히 버티는 힘이 세. 한번 정한 건 안 바꾸고, 남의 조언은 듣는 척만 해.', '표현은 적은데 한결같아. 변하는 사람을 제일 못 견뎌.'],
    경인: ['일단 부딪혀 보는 사람이야. 가만히 있는 걸 못 견뎌서 일을 만들어서 해.', '재밌고 활발한 사람한테 끌려. 내가 주도하다가 금방 싫증 날 때가 있어.'],
    신묘: ['감각이 좋고 기회에 민감해. 그런데 결정 앞에선 마음이 왔다 갔다 해.', '예쁘게 설레는 연애를 좋아해. 현실 얘기가 나오면 갑자기 마음이 식어.'],
    임진: ['스케일이 크고 승부욕이 세. 속을 안 보여줘서 다들 네 진짜 생각을 몰라.', '쉽게 안 넘어가는데 한번 인정한 사람한텐 다 걸어.'],
    계사: ['조용한데 실속을 잘 챙겨. 겉으론 양보하면서 결국 원하는 걸 얻어내.', '조건도 보고 설렘도 봐. 둘 다 안 맞으면 시작을 안 해.'],
    갑오: ['아이디어와 말이 먼저 나가. 열정적으로 시작하고 금방 방전돼.', '표현이 화끈해. 좋을 땐 다 주고, 서운하면 그 자리에서 말해.'],
    을미: ['부드러운데 고집이 세. 싫은 건 안 하고 버티는 힘이 대단해.', '정이 깊어서 한번 만나면 오래 가. 서운한 걸 쌓아 뒀다가 한 번에 말해.'],
    병신: ['재주가 많고 눈치가 빨라. 여기저기 발을 걸쳐 놓고 제일 되는 걸 골라.', '재밌는 사람한테 끌리고 나도 재밌게 해줘. 지루하면 마음이 먼저 떠.'],
    정유: ['조용히 있는데도 귀여움을 받아. 도와주는 사람이 꼭 생기는 타입이야.', '세심하게 챙겨줘. 기념일, 취향, 지나가듯 한 말까지 기억해.'],
    무술: ['내 편은 끝까지 지키고, 아니다 싶으면 뒤도 안 돌아봐.', '믿음이 깨지면 끝이야. 한번 돌아서면 붙잡아도 안 돌아와.'],
    기해: ['잘 맞춰주는데 속으로는 실속을 챙겨. 걱정이 많아서 최악의 경우를 먼저 그려.', '편하고 다정한 사람을 좋아해. 불안하면 확인받고 싶어서 자꾸 물어봐.'],
    경자: ['틀린 걸 보면 그냥 못 넘어가. 한마디 해야 직성이 풀려.', '말이 통해야 사랑이 돼. 그런데 말로 상대를 이겨 놓고 나중에 후회해.'],
    신축: ['조용히 실력을 쌓는 사람이야. 인정받을 때까지 티 안 내고 버텨.', '마음을 여는 데 오래 걸려. 열고 나면 누구보다 깊어.'],
    임인: ['아이디어가 많고 사람을 잘 챙겨. 베푸는 걸 좋아해서 주변에 사람이 많아.', '잘해주는 게 습관이라 오해를 사. 정작 내 마음은 늦게 알아.'],
    계묘: ['다정하고 센스 있어. 싫은 소리를 못 해서 좋은 사람 역할을 오래 해.', '다정함이 무기야. 그런데 거절을 못 해서 애매한 관계가 길어져.'],
    갑진: ['통이 크고 추진력이 좋아. 큰 그림은 잘 그리는데 잔일은 귀찮아해.', '내가 이끄는 연애가 편해. 상대가 따라와 주지 않으면 답답해해.'],
    을사: ['밝고 말을 잘해. 재주가 많은데 속으로는 늘 불안해서 뭔가를 계속 배워.', '매력으로 시작은 쉬운데, 마음을 다 주는 건 무서워해.'],
    병오: ['존재감이 커. 좋고 싫은 게 분명하고, 화도 뜨겁게 나고 금방 풀려.', '좋아하면 전부를 걸어. 미지근한 반응이 제일 견디기 힘들어.'],
    정미: ['따뜻하고 손이 야무져. 사람들한테 잘하는데 혼자 있을 때 기운이 빠져.', '먹이고 챙기면서 정드는 타입이야. 서운하면 말 대신 표정에 나와.'],
    무신: ['듬직한데 재주도 많아. 혼자 다 해결하려고 해서 도움 청하는 걸 잊어.', '혼자서도 잘 지내서 연애가 늦어. 시작하면 꾸준히 잘해.'],
    기유: ['꼼꼼하고 손끝이 야무져. 맡은 일은 완벽하게 해야 마음이 놓여.', '말보다 챙김으로 표현해. 상대의 작은 변화를 제일 먼저 알아봐.'],
    경술: ['의리가 있고 고집이 세. 옳다고 믿는 건 손해를 봐도 밀고 가.', '겉은 무뚝뚝한데 속정이 깊어. 표현 안 해도 알아주길 바라.'],
    신해: ['머리가 좋고 말이 날카로워. 감수성이 깊어서 혼자 있는 시간이 꼭 필요해.', '혼자서도 잘 지내는데 외로움은 타. 자존심 때문에 먼저 연락을 못 해.'],
    임자: ['속이 깊고 기가 세. 겉으론 유연한데 한번 정하면 절대 안 꺾여.', '빠지면 깊이 빠져. 질투도 깊은데 티는 안 내려고 해.'],
    계축: ['참고 버티는 힘이 세. 조용한데 속에 날이 서 있어서 건드리면 무서워.', '쉽게 마음을 안 줘. 믿기 시작하면 끝까지 가.'],
    갑인: ['자존심과 독립심이 강해. 시키는 대로 하는 걸 제일 못 견뎌.', '내 방식이 분명해서 맞춰주는 게 서툴러. 혼자서도 잘 살아서 연애가 급하지 않아.'],
    을묘: ['부드러운 고집쟁이야. 겉으론 맞춰주는 것 같은데 결국 내 뜻대로 해.', '친구 같은 연애가 편해. 구속받으면 슬그머니 멀어져.'],
    병진: ['밝고 베푸는 걸 좋아해. 일 벌이는 데 선수고, 사람들 사이에서 분위기를 만들어.', '잘 챙겨주고 표현도 잘해. 대신 인정받지 못하면 금방 시들어.'],
    정사: ['겉은 부드러운데 속에 불이 있어. 승부욕이 세고 한번 화나면 말이 뜨거워져.', '좋아하면 집중이 대단해. 그만큼 질투도 뜨거워.'],
    무오: ['속이 뜨겁고 자존심이 세. 믿는 사람한텐 한없이 넓고, 아닌 사람한텐 벽이야.', '내 사람이라고 정하면 든든하게 지켜. 그런데 고집 때문에 사과가 늦어.'],
    기미: ['묵묵하고 주관이 뚜렷해. 남 일을 내 일처럼 챙기다가 정작 내 걸 놓쳐.', '익숙한 사람이 편해. 새로운 사람한테 마음 여는 데 시간이 걸려.'],
    경신: ['결단이 빨라. 맺고 끊는 게 분명해서 차갑다는 말을 들어.', '좋으면 좋다, 아니면 아니다가 분명해. 애매한 관계를 못 견뎌.'],
    신유: ['기준이 높고 예민해. 완벽하게 하고 싶어서 스스로를 제일 많이 혼내.', '아무나 안 만나. 눈이 높다는 말을 듣는데 실은 상처받기 싫은 거야.'],
    임술: ['책임감이 세고 생각이 깊어. 혼자 짊어지는 게 습관이라 힘들다는 말을 안 해.', '무게감 있는 사람한테 끌려. 가볍게 시작하는 연애는 잘 못 해.'],
    계해: ['속을 알 수 없는 깊은 물이야. 직감이 좋고, 조용한데 고집은 누구보다 세.', '감정이 깊어서 한번 사랑하면 오래 가. 끝나고도 혼자 오래 정리해.']
  };
  // 일지(일주의 아래 글자) 십성으로 보는 일·돈·사람 장면. 일주마다 일지 십성이 정해져 있어서 일주 문장과 한 묶음.
  var ZT = {
    비견: ['일은 혼자 맡아야 속도가 나. 같이 하면 남의 속도가 답답해서 결국 네가 다 해.', '내 돈은 내가 관리해야 마음이 놓여. 같이 쓰는 통장이나 돈 섞이는 일을 불편해해.', '친구는 적어도 깊어. 간섭하는 사람하고는 조용히 멀어져.'],
    겁재: ['옆자리가 잘하면 불이 붙어. 경쟁자가 없으면 금방 심심해져.', '사람을 좋아해서 밥값과 선물값이 커. 빌려주고 못 받은 돈이 한 번은 있지.', '사람을 좋아해서 모임이 많아. 그런데 믿었던 사람한테 한 번 크게 데였지.'],
    식신: ['좋아하는 일이면 야근도 괜찮은데, 싫은 일은 5분도 길어. 손에 익은 네 방식이 따로 있어.', '먹는 것과 편한 것엔 안 아껴. 배달 앱 내역이 제일 솔직한 가계부야.', '맛있는 걸 같이 먹으면서 친해져. 불편한 사람은 그냥 안 만나.'],
    상관: ['비효율적인 걸 보면 못 참아. 시키지 않아도 방식을 바꿔 놓고, 그걸로 칭찬도 눈총도 받아.', '꽂히면 바로 결제해. 예쁜 것과 새로운 것에 약해서 택배가 자주 와.', '말이 재밌어서 사람이 모여. 솔직하게 한마디 했다가 사이가 어색해진 적 있어.'],
    편재: ['한 가지만 하면 답답해. 본업 말고 굴리는 게 하나 더 있거나, 지금 구상 중이야.', '돈이 들어오면 다음에 뭘 할지부터 생각해. 모으는 것보다 굴리는 게 재밌어.', '아는 사람이 많고 어디서든 잘 섞여. 그런데 깊은 얘기를 하는 사람은 몇 없어.'],
    정재: ['맡은 건 마감 전에 끝내 놔. 대신 갑자기 바뀌는 계획에 제일 스트레스받아.', '할인, 적립, 고정비를 꼼꼼히 챙겨. 큰돈을 쓸 땐 며칠을 비교해.', '받은 건 꼭 갚아. 주고받는 게 안 맞는 사람은 속으로 정리해.'],
    편관: ['어려운 일이 유독 너한테 몰려. 힘들다고 하면서도 결국 해내서 또 맡게 돼.', '돈을 쓸 때 "이거 써도 되나" 하는 죄책감이 먼저 와. 나한테 쓰는 돈이 제일 아까워.', '센 사람, 어려운 사람이 주변에 꼭 있어. 눈치를 보다가 집에 와서 지쳐.'],
    정관: ['평가와 직함이 신경 쓰여. 대충 해도 되는 일을 혼자 정석대로 해.', '체면이 걸린 자리에선 먼저 계산해. 경조사비는 넉넉하게 넣어.', '예의 없는 사람을 제일 싫어해. 선을 지키는 사람하고만 오래 가.'],
    편인: ['매뉴얼보다 네 감으로 해. 관심 없는 일엔 영혼이 없는 게 티가 나.', '평소엔 안 쓰다가 취미와 관심사엔 과감해. 남들이 이해 못 하는 데 돈을 써.', '낯을 가려서 친해지는 데 오래 걸려. 단체방에선 읽기만 해.'],
    정인: ['배우고 준비하는 시간이 길어. 자격증이나 강의부터 찾아보고 시작해.', '배우는 것, 책, 강의엔 지갑이 쉽게 열려. 가족 일엔 네 통장을 먼저 꺼내.', '챙김받는 자리에 익숙해. 윗사람이나 언니, 오빠들이 유독 예뻐해.']
  };
  var MZ = { 비견: '밖에선 "내가 할게"가 입버릇이야. 부탁하는 것보다 혼자 하는 게 빨라서 그래.', 겁재: '경쟁이 붙으면 갑자기 능률이 올라. 옆 사람이 잘하면 집에 가서 혼자 연습해.', 식신: '밖에서도 먹을 것과 분위기를 챙기는 사람이야. 급한 일도 네 속도로 해.', 상관: '회의에서 "근데 이건 왜 이렇게 해요?"를 참기가 제일 힘들어.', 편재: '일을 여러 개 걸쳐 놓아야 안심이 돼. 한 우물만 파면 불안해져.', 정재: '맡은 일은 티 안 나게 끝내 놔. 월급날과 고정비를 정확히 알고 있어.', 편관: '압박이 있어야 움직여. 편한 환경에선 늘어져서 스스로 마감을 만들어.', 정관: '"성실하다"는 말을 듣는데 그 말이 부담이야. 남들이 보는 네 이미지를 계속 신경 써.', 편인: '남들 다 하는 방식은 재미가 없어. 혼자 다른 길로 가서 답을 찾아와.', 정인: '시키는 걸 잘 해내서 칭찬받아 왔어. 그래서 칭찬이 없으면 불안해져.' };
  var HG = { 비견: '티는 안 내도 속으로 순위를 매기고 있어. 누구한테도 지고 싶지 않아.', 겁재: '속에 한 방을 노리는 마음이 있어. 가끔 통 크게 지르고 싶어져.', 식신: '속마음은 그냥 편하게 살고 싶어. 야망보다 맛있는 저녁이 중요해.', 상관: '속으로는 다 뒤집고 내 걸 하고 싶어. 언젠가 내 이름으로 뭔가를 낼 생각을 품고 있어.', 편재: '속으로는 크게 벌어서 자유롭게 살고 싶어. 사업 구상을 메모장에 적어 둔 적 있지.', 정재: '속으로는 안정이 제일이야. 통장 잔액이 줄면 잠이 안 와.', 편관: '속으로 스스로를 몰아붙여. 쉬고 있어도 "이래도 되나" 하는 소리가 들려.', 정관: '속으로는 떳떳한 이름표를 원해. 어디 소속인지, 뭐 하는 사람인지가 중요해.', 편인: '아무한테도 말 안 한 관심사가 하나 있지. 혼자만의 세계가 따로 있어.', 정인: '속으로는 누가 다 알아서 챙겨줬으면 해. 기대고 싶은데 말을 못 해.' };
  var EL_MANY = { 목: '일을 다섯 개 벌여 놓고 여섯 번째를 구상 중이야.', 화: '기분이 얼굴에 생중계돼. 숨기려고 해도 다 보여.', 토: '한번 정한 건 잘 안 바꿔. 식당에 가면 늘 먹던 걸 시켜.', 금: '정리 안 된 책상을 보면 머리가 아파. 맺고 끊는 게 분명해야 편해.', 수: '새벽 2시에 인생 고민이 시작돼. 생각이 생각을 불러.' };
  var EL_ZERO = { 목: ['시작 버튼', 'work', '시작이 제일 어려워. 계획만 3주째일 때가 있어.'], 화: ['표현', 'love', '좋아해도 티가 잘 안 나서 상대가 몰라.'], 토: ['마음 둘 곳', 'self', '마음 둘 곳이 자주 바뀌어. 이사나 이직 생각을 달고 살아.'], 금: ['거절', 'people', '거절을 못 해서 일정이 남의 부탁으로 차.'], 수: ['쉬는 법', 'self', '쉬는 법을 몰라서 방전될 때까지 달려.'] };
  function hitList(f) {
    if (f._hits) return f._hits;
    var H = [], G = f.groups, T10 = f.tens, S = f.stars, c = f.c, P = c.pillars, els = c.elements, weak = !f.g.strong, R = c.relations || [];
    function add(w, fac, h, t, y, src) { H.push({ w: w, fac: fac, h: h, t: t, y: y, src: src || 'mix' }); }
    function n(k) { return T10[k] || 0; }
    function rel(type, a, b) { return R.filter(function (r) { return r.type === type && (b ? r.where === a + '-' + b : r.where.indexOf(a) >= 0); })[0]; }
    var ij = IJ[f.day.ko];
    if (ij) {
      add(10, ['self'], f.day.ko + '일주인 너', ij[0], f.day.ko + '일주 · 일지 ' + f.day.zhiTen + ' · ' + f.day.unseong + ' · 60개 일주 중 하나', 'ij');
      add(10, ['love'], '좋아하면 이래', ij[1], f.day.ko + '일주 · 배우자 자리 ' + f.day.zhiTen + ' · 60개 일주 중 하나', 'ij');
    }
    var zt = ZT[f.day.zhiTen];
    if (zt) {
      add(9, ['work'], '일할 때 너', zt[0], f.day.ko + '일주 · 일지 ' + f.day.zhiTen, 'ij');
      add(9, ['money'], '지갑을 열 때', zt[1], f.day.ko + '일주 · 일지 ' + f.day.zhiTen, 'ij');
      add(9, ['people'], '사람 사이에서', zt[2], f.day.ko + '일주 · 일지 ' + f.day.zhiTen, 'ij');
    }
    if (P[2] && MZ[P[2].zhiTen]) add(6, ['work', 'self'], '밖에서의 너', MZ[P[2].zhiTen], '월지 ' + P[2].zhiKo + ' · ' + P[2].zhiTen + ' · 사회에서 쓰는 얼굴', 'mz');
    if (!c.noTime && P[0] && HG[P[0].ganTen]) add(6, ['self', 'money'], '남들은 모르는 속마음', HG[P[0].ganTen], '시간 ' + P[0].ganKo + ' · ' + P[0].ganTen + ' · 속에 품은 마음', 'hg');
    // 십성 조합
    if (weak && G['재성'] >= 3) add(8, ['self', 'money'], '벌여 놓은 것들', '하고 싶은 것도 벌여 둔 것도 많은데 체력이 먼저 바닥나. 약속을 잡아 놓고 당일에 취소하고 싶어지는 사람이야.', '재성 ' + G['재성'] + '개 · 힘이 약한 사주');
    if (G['비겁'] >= 3 && G['재성'] <= 1) add(8, ['money', 'people'], '돈 앞에서', '계산은 네가 하고 생색은 못 내. 내 돈인데 자꾸 남 좋은 일을 시켜.', '비겁 ' + G['비겁'] + '개 · 재성 ' + G['재성'] + '개');
    if (G['식상'] >= 3 && !G['관성']) add(8, ['work', 'people'], '윗사람 앞에서', '틀린 말을 들으면 표정 관리가 안 돼. 말은 참아도 얼굴에 다 써 있어.', '식상 ' + G['식상'] + '개 · 관성 0개');
    if (n('상관') && n('정관')) add(8, ['work', 'self'], '규칙 앞에서', '규칙은 지키는데 속으로는 "이걸 왜 해" 하고 있어. 삼킨 말이 엉뚱한 데서 터져.', '상관과 정관이 같이 있음');
    if (G['관성'] >= 3 && weak) add(8, ['self', 'people', 'work'], '눈치 레이더', '아무도 뭐라 안 했는데 혼자 혼난 기분이 들 때가 많아. 눈치 레이더가 하루 종일 켜져 있어.', '관성 ' + G['관성'] + '개 · 힘이 약한 사주');
    if (f.F && n('정관') && n('편관')) add(8, ['love'], '끌리는 두 타입', '편하고 안정적인 사람과 위험한데 끌리는 사람 사이에서 늘 마음이 갈려.', '정관과 편관이 같이 있음');
    if (!f.F && n('정재') && n('편재')) add(8, ['love'], '끌리는 두 타입', '편한 사람과 설레는 사람 사이에서 마음이 갈려. 한 사람한테 정착하기까지 시간이 걸려.', '정재와 편재가 같이 있음');
    if (!f.F && n('정관') && n('편관')) add(7, ['work'], '두 개의 숙제', '해야 하는 일과 하고 싶은 일이 늘 둘이야. 둘 다 놓지 못해서 늘 바빠.', '정관과 편관이 같이 있음');
    if (G['인성'] >= 3 && !G['식상']) add(8, ['self', 'work'], '실행 버튼', '머릿속에선 이미 다 해봤어. 실행 버튼만 안 눌렀을 뿐이야.', '인성 ' + G['인성'] + '개 · 식상 0개');
    else if (G['인성'] >= 3) add(6, ['self', 'work'], '계획표', '계획표 짜는 게 제일 재밌고, 다 짜고 나면 끝난 기분이 들어.', '인성 ' + G['인성'] + '개');
    if (G['식상'] >= 2 && G['재성'] >= 2) add(8, ['money', 'work'], '취미가 돈으로', '취미가 자꾸 돈 얘기로 이어져. "이거 팔면 되겠다"가 입버릇이야.', '식상 ' + G['식상'] + '개 · 재성 ' + G['재성'] + '개');
    if (!G['식상'] && G['재성']) add(6, ['money', 'work'], '월급날', '돈 버는 길을 새로 만드는 것보다 정해진 날 들어오는 돈이 편해. 수입이 들쭉날쭉하면 잠을 못 자.', '식상 0개 · 재성 ' + G['재성'] + '개');
    if (G['관성'] >= 2 && G['재성'] >= 1) add(6, ['money'], '보이는 데 쓰는 돈', '돈이 생기면 자격증, 학원, 옷처럼 남한테 보이는 데 먼저 써. 통장보다 이력서가 먼저 두꺼워져.', '재성 ' + G['재성'] + '개 · 관성 ' + G['관성'] + '개');
    if (n('겁재') && n('편재')) add(7, ['money'], '통장 그래프', '한 번에 크게 벌고 크게 쓴 기억이 있어. 통장 그래프가 롤러코스터야.', '겁재와 편재가 같이 있음');
    if (S['역마살'] && G['재성'] >= 2) add(7, ['money', 'work'], '움직여야 버는 돈', '돈이 밖에서 들어와. 움직인 만큼 벌어서, 집에만 있으면 통장도 조용해.', '역마살 · 재성 ' + G['재성'] + '개');
    if (!G['재성']) add(7, ['money'], '돈 얘기', '돈 얘기 꺼내는 게 민망해서 받을 돈도 말을 못 해.', '재성 0개');
    if (!f.spN) add(7, ['love'], '이상형', '이상형을 물으면 대답이 바로 안 나와. 만나 보고 나서야 "이런 사람은 안 맞는구나"를 알아.', f.spK + '(연애의 별) 0개');
    if (!G['비겁']) add(7, ['self', 'people'], '결정 앞에서', '메뉴는 잘 고르는데 인생 결정은 누구한테 물어보고 싶어. 혼자 정하는 게 제일 어려워.', '비겁 0개');
    if (!G['식상']) add(7, ['love', 'people'], '서운할 때', '서운한 걸 말로 못 하고 행동으로 티 내. 답장이 짧아지는 게 신호야.', '식상 0개');
    if (!G['인성']) add(7, ['self'], '쉬는 날', '쉬는 날에도 뭘 해야 쉰 것 같아. 그냥 누워 있으면 죄책감이 들어.', '인성 0개');
    if (weak && G['인성'] >= 2) add(5, ['self', 'people'], '기댈 곳', '컨디션이 옆에 있는 사람에 따라 크게 달라져. 편한 사람 옆에서만 실력이 나와.', '힘이 약한 사주 · 인성 ' + G['인성'] + '개');
    // 십성 하나가 겹칠 때
    if (n('편인') >= 2) add(6, ['self'], '관심사', '관심사가 석 달마다 바뀌어. 장비는 다 사 놨는데 말이야.', '편인 ' + n('편인') + '개');
    if (n('겁재') >= 2) add(6, ['people'], '친구가 잘될 때', '친구가 잘되면 진심으로 축하하면서, 속으로는 살짝 조급해져.', '겁재 ' + n('겁재') + '개');
    if (n('편재') >= 2) add(6, ['money'], '지갑', '기분 좋으면 일단 쏘고 봐. 지갑 사정보다 통이 커.', '편재 ' + n('편재') + '개');
    if (n('정재') >= 2) add(6, ['money'], '통장', '가계부는 안 써도 통장 잔액은 거의 정확히 알아.', '정재 ' + n('정재') + '개');
    if (n('식신') >= 2) add(6, ['self'], '기분 푸는 법', '기분은 먹는 걸로 풀어. 폰에 맛집 리스트가 따로 있지.', '식신 ' + n('식신') + '개');
    if (n('상관') >= 2) add(6, ['people', 'work'], '한마디 더', '말 잘한다는 얘기를 듣는데, 한마디 더 해서 분위기가 싸해진 적 있지.', '상관 ' + n('상관') + '개');
    if (n('정인') >= 2) add(6, ['self'], '머릿속 목소리', '엄마나 엄마 같은 어른의 말이 아직도 머릿속에서 재생돼. 결정할 때마다 그 목소리가 먼저 나와.', '정인 ' + n('정인') + '개');
    if (n('편관') >= 2) add(6, ['work'], '마감', '마감이 코앞이어야 집중이 돼. 미루다가 막판에 초인이 되는 사람이야.', '편관 ' + n('편관') + '개');
    if (n('정관') >= 2) add(6, ['people', 'self'], '약속 시간', '약속 시간 10분 전에 도착해 있어. 늦는 사람은 속으로 감점이야.', '정관 ' + n('정관') + '개');
    if (n('비견') >= 2) add(6, ['people', 'self'], '도움받을 때', '"내가 알아서 할게"를 제일 많이 말해. 도움을 받으면 빚진 기분이 들어.', '비견 ' + n('비견') + '개');
    // 신살
    if (S['도화살'] && S['역마살']) add(8, ['love'], '밖에 나가면', '동네에선 조용한데 여행지나 새 모임에선 인기가 많아. 인연은 이동하는 길에서 생겨.', '도화살 + 역마살');
    else if (S['역마살']) add(5, ['work', 'self'], '한곳에 오래', '한곳에 오래 있으면 답답해져. 이사, 이직, 여행 중 하나는 늘 검색하고 있어.', '역마살');
    if (S['도화살'] && [].concat(S['도화살'].where).indexOf('일주') >= 0) add(6, ['love', 'people'], '첫인상', '처음 본 사람이 먼저 말을 걸어와. 가만히 있어도 눈에 띄는 편이야.', '도화살(일주)');
    if (S['화개살'] && (S['귀문관살'] || n('편인'))) add(7, ['self'], '혼자 있는 시간', '사람 많은 약속 다음 날은 무조건 집이야. 혼자 있어야 충전돼.', '화개살 + ' + (S['귀문관살'] ? '귀문관살' : '편인'));
    if (S['귀문관살']) add(7, ['people', 'love'], '촉', '남의 기분을 말 안 해도 읽어버려. 촉이 잘 맞아서 더 피곤해.', '귀문관살');
    if (S['원진살']) add(7, ['love', 'people'], '가까운 사람한테', '제일 좋아하는 사람한테 제일 못되게 굴 때가 있어. 그러고 혼자 후회해.', '원진살');
    if (S['백호살']) add(7, ['people', 'self'], '화났을 때', '평소엔 순한데 선을 넘으면 눈빛이 바뀌어. 진짜 화나면 말이 없어져.', '백호살');
    if (S['괴강살']) add(7, ['work', 'self'], '승부', '지는 걸 못 견뎌. 게임이든 말싸움이든 끝을 봐야 해.', '괴강살');
    if (S['양인살']) add(7, ['work', 'self'], '꽂히면', '한번 꽂히면 밥도 잊어. 중간이 없어서 하거나 안 하거나야.', '양인살');
    if (S['고란살']) add(7, ['love'], '혼자서도', '혼자서도 너무 잘 놀아서 "넌 연애 안 해도 되겠다"는 말을 들어.', '고란살');
    if (S['홍염살']) add(6, ['love'], '오해', '가만히 있는데 "나한테 관심 있나?" 하는 오해를 자주 사.', '홍염살');
    if (S['문창귀인']) add(5, ['people', 'work'], '말보다 글', '말보다 글이 편해. 카톡은 길게 쓰는데 전화는 피하고 싶어.', '문창귀인');
    if (S['현침살']) add(4, ['work'], '디테일', '남의 오타와 틀린 디테일이 먼저 눈에 들어와. 말해 줄지 말지 매번 고민해.', '현침살');
    if (S['천을귀인']) add(3, ['people'], '위기 때', '망했다 싶을 때 꼭 누가 나타났지. 우연이 아니라 네 사주에 있는 복이야.', '천을귀인');
    // 원국 안의 합·충
    var r;
    if ((r = rel('충', '일주', '월주'))) add(8, ['self', 'work'], '집과 밖', '집에서의 너랑 밖에서의 너가 달라. 일과 생활이 서로 방해해서 둘 다 잘하기가 힘들어.', r.text + ' · 일지와 월지가 부딪힘');
    if ((r = rel('충', '시주', '일주'))) add(8, ['love', 'people'], '가까울수록', '밖에선 좋은 사람인데 가까운 사람한텐 예민해져. 가까울수록 부딪혀.', r.text + ' · 일지와 시지가 부딪힘');
    if ((r = rel('형', '일주'))) add(7, ['self'], '스스로한테', '잘해 놓고도 "더 잘할 수 있었는데" 하면서 스스로를 들볶아.', r.text + ' · 일지에 형');
    if ((r = rel('천간합', '일주'))) add(6, ['people', 'love'], '정', '사람한테 정을 쉽게 붙여. 끊어야 할 인연도 쉽게 못 끊어.', r.text + ' · 일간이 합으로 묶임');
    if ((r = rel('육합', '일주'))) add(6, ['people', 'love'], '오래 가는 관계', '한번 맺은 관계는 오래 가. 단골집, 오래된 친구, 몇 년째 쓰는 물건이 있지.', r.text + ' · 일지가 합으로 묶임');
    if ((r = rel('천간충', '일주'))) add(6, ['self', 'work'], '마음과 현실', '하고 싶은 것과 해야 하는 것이 자주 부딪혀. 마음을 정해 놓고도 다시 뒤집어.', r.text + ' · 일간이 충을 받음');
    // 오행 쏠림
    Object.keys(EL_MANY).forEach(function (k) {
      if (els[k] >= 4) add(7, ['self'], k + ' 기운이 넘칠 때', EL_MANY[k], '8글자 중 ' + k + ' ' + els[k] + '개');
      if (!els[k]) add(6, [EL_ZERO[k][1]], EL_ZERO[k][0], EL_ZERO[k][2], '8글자 중 ' + k + ' 0개');
    });
    return (f._hits = H);
  }
  /* 규칙마다 걸리는 사람 비율(%). node scripts/quick_check.cjs hits 로 생일 2만 개를 세어 본 값. 규칙을 고치면 다시 세어서 바꾼다.
     남자만 보는 규칙('두 개의 숙제')은 전체 비율이 뜻이 없어서 뺐다. */
  var HIT_PCT = { '위기 때': 67, '디테일': 55, '가까운 사람한테': 41, '화났을 때': 40, '촉': 40, '스스로한테': 32, '오해': 32, '말보다 글': 31, '보이는 데 쓰는 돈': 30, '승부': 28, '혼자 있는 시간': 28, '정': 27, '한곳에 오래': 25, '통장 그래프': 24, '끌리는 두 타입': 24, '오래 가는 관계': 23, '규칙 앞에서': 23, '쉬는 날': 22, '돈 얘기': 22, '서운할 때': 22, '이상형': 21, '결정 앞에서': 21, '마음과 현실': 21, '시작 버튼': 20, '거절': 20, '표현': 19, '쉬는 법': 19, '월급날': 18, '마감': 17, '기분 푸는 법': 16, '도움받을 때': 16, '관심사': 16, '지갑': 16, '기댈 곳': 16, '꽂히면': 16, '움직여야 버는 돈': 16, '한마디 더': 15, '친구가 잘될 때': 14, '머릿속 목소리': 14, '통장': 14, '혼자서도': 14, '약속 시간': 14, '토 기운이 넘칠 때': 14, '취미가 돈으로': 14, '벌여 놓은 것들': 13, '눈치 레이더': 13, '밖에 나가면': 12, '돈 앞에서': 12, '계획표': 10, '첫인상': 8, '집과 밖': 8, '가까울수록': 8, '마음 둘 곳': 8, '윗사람 앞에서': 5, '금 기운이 넘칠 때': 5, '실행 버튼': 5, '수 기운이 넘칠 때': 5, '목 기운이 넘칠 때': 3, '화 기운이 넘칠 때': 3 };
  /* 그 편지 주제(facets 앞쪽일수록 우선)에 맞는 뜨끔 포인트 n개.
     일주에서 나온 문장(ij)·월지(mz)·시간(hg)은 한 편지에 하나씩만, must에 적은 출처는 꼭 넣는다.
     나머지 자리는 사주 전체에서 걸린 규칙 중 드문 것부터 채운다. 그래서 같은 일주끼리도 묶음이 달라진다. */
  function pickHits(f, facets, n, must) {
    var list = hitList(f).map(function (h, i) {
      var best = -1, rare = HIT_PCT[h.h] ? (40 - Math.min(40, HIT_PCT[h.h])) * 0.5 : 0;
      h.fac.forEach(function (x, own) { var ix = facets.indexOf(x); if (ix >= 0) { var s = h.w * 10 - ix * 4 - own * 3 + rare - i * 0.01; if (s > best) best = s; } });
      return { h: h, s: best };
    }).filter(function (x) { return x.s >= 0; }).sort(function (a, b) { return b.s - a.s; });
    var out = [], seen = {}, used = {};
    function take(x) { if (seen[x.h.h] || (x.h.src !== 'mix' && used[x.h.src])) return; seen[x.h.h] = 1; used[x.h.src] = 1; out.push(x); }
    (must || ['ij']).forEach(function (src) { var x = list.filter(function (x) { return x.h.src === src; })[0]; if (x && out.length < n) take(x); });
    var lead = out.length;
    list.forEach(function (x) { if (out.length < n) take(x); });
    return out.slice(0, lead).concat(out.slice(lead).sort(function (a, b) { return b.s - a.s; })).map(function (x) { return x.h; });
  }
  function hitWhy(h) { var p = HIT_PCT[h.h]; return why(h.y + (p && p <= 25 ? ' · 100명 중 ' + p + '명쯤' : '')); }
  var HIT_FOR = {
    c1: [['self', 'people', 'work', 'money', 'love'], 5, '뜨끔 포인트 다섯', '네 사주에서만 나오는 장면들이야. 몇 개 맞는지 세어 봐', ['ij', 'mz', 'hg']],
    c5: [['love', 'people'], 4, '연애할 때 뜨끔 포인트', '좋아하는 사람 앞에서의 너야. 몇 개 맞는지 세어 봐'],
    c6: [['love', 'people'], 2, '먼저 뜨끔 두 개', ''],
    c4: [['work'], 3, '일할 때 뜨끔 포인트', '일터에서의 너야. 몇 개 맞는지 세어 봐', ['ij', 'mz']],
    c3: [['money'], 3, '돈 앞에서 뜨끔 포인트', ''],
    money: [['money', 'work'], 3, '돈 앞에서 뜨끔 포인트', ''],
    c8: [['people'], 3, '사람 사이에서 뜨끔 포인트', ''],
    c11: [['work', 'people', 'money'], 3, '먼저 뜨끔 셋', ''],
    fact: [['self', 'love', 'people', 'work', 'money'], 4, '뜨끔 포인트 넷', '돌려 말 안 할게. 몇 개 맞는지 세어 봐']
  };
  function hitSec(f, kind) {
    var cfg = HIT_FOR[kind]; if (!cfg) return '';
    var hs = pickHits(f, cfg[0], cfg[1], cfg[4]); if (hs.length < 2) return '';
    return sec.apply(null, [cfg[2], cfg[3]].concat(hs.map(function (h) { return card(h.h, h.t, '', hitWhy(h)); })));
  }
  /* 질문을 누르면 보여주는 한 줄 맛보기({t: 문장, y: 근거}). 성별을 안 묻는 화면에서 쓰니까 성별로 갈리는 계산(연애의 별 등)은 쓰지 않는다.
     topic: love, charm(도화살), reunion, money, fact, home(집에 오면 조용한 이유), alone(혼자가 편한 이유), weapon(타고난 강점), year, luck, marry(배우자 자리), when(인연이 들어오는 해). 모르는 값이면 love. */
  function taste(f, topic) {
    var ij = IJ[f.day.ko], day = f.day.ko + '일주';
    if (topic === 'reunion') {
      var m = next12(f).filter(function (x) { return pairIn(LH, x.gz[1], f.dzh); })[0];
      if (m) return { t: '너는 ' + f.G.trap + '. 다시 가까워지기 쉬운 달은 **' + ym(m, f) + '**이야.', y: '일간 ' + f.dg + ' · 일지 ' + f.dz + ' · ' + m.ko + '월과 합' };
    }
    if (topic === 'money') {
      var my = yearsBy(f, ['편재', '정재'], 1, f.m >= 10 ? f.y + 1 : f.y)[0];
      if (my) return { t: '재물의 별이 먼저 들어오는 해는 **' + my.year + '년**이야. ' + ZT[f.day.zhiTen][1], y: my.ko + '년에 재성 · ' + day };
      return { t: ZT[f.day.zhiTen][1], y: day + ' · 일지 ' + f.day.zhiTen };
    }
    if (topic === 'fact') {
      var h = pickHits(f, ['self'], 9).filter(function (x) { return x.src === 'mix'; })[0];
      return { t: '**' + f.G.fact + '**. ' + (h ? h.t : ij[0]), y: '일간 ' + f.dg + ' · ' + (h ? hitWhy(h).replace('근거: ', '') : day) };
    }
    if (topic === 'year') {
      var Y = f.m >= 10 ? f.y + 1 : f.y, s = E.seun(f.c, Y, Y)[0], t = T[s.ganTen];
      return { t: Y + '년 키워드는 **' + t.kw + '**. ' + t.year, y: s.ko + '년 · 천간 ' + s.ganTen };
    }
    if (topic === 'luck') return { t: '제일 먼저 채울 건 **' + EL_NAT[f.g.main] + '** 기운이야. ' + ELX[f.g.main].habit + ', 이거 하나부터 해 봐.', y: '나한테 필요한 기운 ' + f.g.main };
    if (topic === 'charm') {
      var has = ['도화살', '홍염살', '화개살'].filter(function (k) { return f.stars[k]; });
      if (f.stars['도화살'] && f.stars['홍염살']) return { t: '**둘 다 있어.** ' + STAR['도화살'] + '에, ' + STAR['홍염살'] + '까지.', y: '도화살 + 홍염살 · 생년월일 기준' };
      if (has[0] === '도화살') return { t: '**도화살 있어.** ' + STAR['도화살'] + '이야. 100명 중 ' + STAR_PCT['도화살'] + '명쯤 가진 별.', y: '도화살 · 생년월일 기준' };
      if (has.length) return { t: '도화살은 없는데 **' + has[0] + '**이 있어. ' + STAR[has[0]] + '이야.', y: has[0] + ' · 생년월일 기준' };
      return { t: '도화살은 없어. 대신 **' + f.G.good + '**, 이게 네 매력이야.', y: '일간 ' + f.dg + ' · 생년월일 기준' };
    }
    if (topic === 'home') return { t: MZ[f.c.pillars[2].zhiTen] + ' 그렇게 밖에서 다 쓰고 오면 ' + f.G.stress + '.', y: '월지 ' + f.c.pillars[2].zhiTen + ' · 일간 ' + f.dg };
    if (topic === 'alone') {
      if (f.stars['화개살']) return { t: '**사주 때문 맞아.** 화개살이 있어서 사람 많은 날 다음엔 혼자 있어야 충전돼.', y: '화개살 · 생년월일 기준' };
      return { t: '혼자가 편한 별(화개살)은 없어. 대신 이런 사람이야. ' + ZT[f.day.zhiTen][2], y: day + ' · 일지 ' + f.day.zhiTen };
    }
    if (topic === 'weapon') {
      var gi = ['천을귀인', '문창귀인', '학당귀인', '금여록'].filter(function (k) { return f.stars[k] && STAR[k]; })[0];
      return { t: '**' + f.G.good + '**, 이게 타고난 무기야.' + (gi ? ' ' + gi + '도 있어. ' + STAR[gi] + '이야.' : ''), y: '일간 ' + f.dg + (gi ? ' · ' + gi : '') };
    }
    if (topic === 'when') {
      var w = E.seun(f.c, f.y + 1, f.y + 12).filter(function (x) { return pairIn(LH, x.gz[1], f.dzh); })[0];
      if (w) return { t: '배우자 자리에 인연이 들어오는 해는 **' + w.year + '년**이야. 만나던 사이면 결혼 얘기가 나오기 쉬워.', y: w.ko + '년이 배우자 자리(일지 ' + f.dz + ')와 합' };
    }
    if (topic === 'marry') return { t: DZ[f.dz], y: '배우자 자리 · 일지 ' + f.dz };
    return { t: '**' + f.G.type + '**한테 약해. ' + ij[1], y: '일간 ' + f.dg + ' · ' + day };
  }
  var KINDS = {
    c1: function (f) { return wonguk(f); }, c2: lifeStages, c3: function (f) { return money(f, false); }, c4: career, c5: love, c6: marriage, c7: health, c8: people,
    c9: function (f) { return life(f); }, c10: seunLetter, c11: advice,
    'new': function (f) { return yearLetter(f, f.y + 1, 'new'); }, left: function (f) { return f.m <= 2 ? yearLetter(f, f.y, 'new') : yearLetter(f, f.y, 'left'); },
    month: monthLetter, fact: fact, money: function (f) { return money(f, true); }, reunion: reunion, match: match, love: love
  };
  function letter(kind, chart, opts) {
    opts = opts || {};
    var fn = KINDS[kind]; if (!fn || !G[chart.dayGanKo]) return null;
    var f = facts(chart, opts), text = fn(f, opts), hs = hitSec(f, kind === 'love' ? 'c5' : kind);
    if (hs) { var i = text.indexOf('\n## '); text = i < 0 ? text + '\n' + hs : text.slice(0, i + 1) + hs + text.slice(i); } // 한눈에 보기 바로 아래
    return text;
  }
  /* 앱 편지 id(c5, s_new2027, s_month…) → 바로 편지 종류 */
  function kindOf(id, now) {
    var y = (now || new Date()).getFullYear();
    if (KINDS[id] && /^c\d+$/.test(id)) return id;
    if (id === 's_new' + (y + 1)) return 'new'; if (id === 's_new' + y) return 'left';
    return ({ s_month: 'month', s_fact: 'fact', s_money: 'money', s_reunion: 'reunion' })[id] || null;
  }
  root.JujuQuick = { letter: letter, taste: function (c, topic) { return taste(facts(c), topic); }, hits: function (c, kinds) { var f = facts(c), o = { all: hitList(f) }; (kinds || []).forEach(function (k) { o[k] = HIT_FOR[k] ? pickHits(f, HIT_FOR[k][0], HIT_FOR[k][1], HIT_FOR[k][4]) : []; }); return o; }, kindOf: kindOf, kinds: Object.keys(KINDS), charm: function (c) { return charm(facts(c)); }, goodDays: function (c, n, love, now) { return goodDays(facts(c, { now: now }), n, love); } };
})(typeof window !== 'undefined' ? window : this);
