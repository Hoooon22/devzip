import React, { useState } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Palp.css';

// PALP — 두 점을 하나로 느끼는 살갗 (몸 × 만질 수 있는 데이터 × CSS만으로 × 스크롤 없이 한 화면).
//   소재: 촉각 2점 식별 한계(two-point discrimination). 살갗에 두 점을 동시에 대도,
//         둘 사이가 그 부위의 한계보다 가까우면 뇌는 '한 점'으로만 느낀다. 그 한계 거리는
//         부위마다 전혀 다르다 — 손끝은 2.5mm면 둘로 갈리지만, 등은 44mm는 벌어져야 한다(약 17배).
//         "닿은 건 분명 둘인데 느껴지는 건 하나"라는 어긋남을 손으로 벌려보며 몸으로 잰다.
//   형식: 만질 수 있는 데이터 — 캘리퍼 간격(슬라이더)을 벌리고 부위를 바꾸면, 두 점이
//         하나로 뭉쳤다 둘로 갈리는 경계가 눈앞에서 옮겨 다닌다.
//   기술: CSS만으로 — JS 상태는 간격(gap)과 부위 인덱스 둘뿐. 나머지(프로브 위치·느낌 뭉침/
//         갈림·판정·눈금)는 --gap/--thr 커스텀 프로퍼티를 받은 CSS가 굴린다(rAF·캔버스 없음).
//         핵심 장치: --lit = clamp(0, (gap - thr)/4 + 0.5, 1) 한 줄이 "하나냐 둘이냐"의
//         경계를 ±2mm 밴드로 만들어, 느낌 레이어와 판정 글자를 그 값으로 교차 페이드한다.
//   제약: 스크롤 없이 한 화면 — 살갗·판정·캘리퍼·부위 선택이 한 화면에 담긴다.
//   도전("이게 될까"): 물리적으로 늘 두 점인데 '느껴지는 것'만 부위 한계에 따라 하나로
//         뭉쳤다 둘로 갈리게 — 그 역설을 rAF 없이 순수 CSS 한 변수로 만들어내기.

const RULER_MAX = 50; // 눈금자 최대(mm)
const TICKS = [0, 10, 20, 30, 40, 50];

// 부위별 2점 식별 한계(mm) — 교과서적 Weber 값 범위. 한계 작은 순으로 둬 막대가 커지며 17배 차가 한눈에.
const REGIONS = [
    { key: '손끝', thr: 2.5 },
    { key: '입술', thr: 5 },
    { key: '손바닥', thr: 11 },
    { key: '이마', thr: 15 },
    { key: '팔뚝', thr: 38 },
    { key: '등', thr: 44 },
];

const Palp = () => {
    const [gap, setGap] = useState(16); // 시작: 손끝에서는 이미 둘로 갈린 간격 — 부위를 내려가며 뒤집힌다.
    const [regionIdx, setRegionIdx] = useState(0);

    const region = REGIONS[regionIdx];
    const thr = region.thr;

    return (
        <LabShell
            title="Palp"
            subtitle="두 점을 하나로 느끼는 살갗 · 닿은 건 둘인데"
            eyebrow="몸 / 만질 수 있는 데이터"
            path="palp"
        >
            <section
                className="palp-wrap"
                style={{ '--gap': gap, '--thr': thr }}
                aria-label="촉각 2점 식별 한계를 손으로 재는 캘리퍼"
            >
                {/* 살갗 — 실제로 닿은 두 점(프로브)과, 그 부위가 '느끼는 것' */}
                <div className="skin" aria-hidden="true">
                    <span className="skin-tag k-mono">{`살갗 · ${region.key}`}</span>
                    <div className="feel-one" />
                    <div className="feel-two">
                        <span className="fg fg-l" />
                        <span className="fg fg-r" />
                    </div>
                    <span className="probe probe-l" />
                    <span className="probe probe-r" />
                    <span className="skin-base" />
                </div>

                {/* 판정 — 하나로 / 둘로 교차 페이드 */}
                <div className="verdict">
                    <div className="vd-stack">
                        <span className="vd vd-one">하나로 느껴진다</span>
                        <span className="vd vd-two">둘로 느껴진다</span>
                    </div>
                    <p className="vd-sub k-mono">
                        닿은 두 점 사이 <b>{gap.toFixed(1)}mm</b>
                        <span className="vd-dot">·</span>
                        {region.key}는 <b>{thr}mm</b>부터 둘로
                    </p>
                </div>

                {/* 캘리퍼(간격 슬라이더) + 눈금자 — 뭉침/갈림의 경계가 어디인지 */}
                <div className="caliper">
                    <div className="ruler" aria-hidden="true">
                        <span className="ruler-one" />
                        {TICKS.map((mm) => (
                            <span
                                key={mm}
                                className={`rt${mm === 0 ? ' rt-s' : ''}${mm === RULER_MAX ? ' rt-e' : ''}`}
                                style={{ left: `${(mm / RULER_MAX) * 100}%` }}
                            >
                                {mm}
                            </span>
                        ))}
                        <span className="ruler-gap" />
                    </div>
                    <input
                        className="cal-input"
                        type="range"
                        min="1"
                        max={RULER_MAX}
                        step="0.5"
                        value={gap}
                        onChange={(e) => setGap(Number(e.target.value))}
                        aria-label="두 점 사이 간격(mm)을 벌리는 캘리퍼"
                        aria-valuetext={`${gap.toFixed(1)}밀리미터, ${region.key}에서 ${gap >= thr ? '둘로' : '하나로'} 느껴짐`}
                    />
                    <div className="cal-ends" aria-hidden="true">
                        <span>좁게</span>
                        <span>넓게</span>
                    </div>
                </div>

                {/* 부위 선택 — 막대 길이가 곧 그 부위의 한계 거리 */}
                <div className="regions" role="group" aria-label="몸의 부위 선택">
                    {REGIONS.map((r, i) => (
                        <button
                            key={r.key}
                            type="button"
                            className={`rg${i === regionIdx ? ' on' : ''}`}
                            onClick={() => setRegionIdx(i)}
                            aria-pressed={i === regionIdx}
                        >
                            <span className="rg-k">{r.key}</span>
                            <span className="rg-bar" style={{ '--w': r.thr / RULER_MAX }} />
                        </button>
                    ))}
                </div>

                <p className="hint k-mono">
                    <span className="chev">◀</span>&nbsp;간격을 벌려보고, 부위를 바꿔보세요&nbsp;<span className="chev">▶</span>
                </p>
            </section>
        </LabShell>
    );
};

export default Palp;
