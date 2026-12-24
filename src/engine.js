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
