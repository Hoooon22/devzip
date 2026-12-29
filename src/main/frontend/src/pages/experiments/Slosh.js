import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Slosh.css';

// SLOSH — 출렁이는 적도 바다 (엘니뇨 재충전 진동자, 장난감판).
//   T = 동태평양 수온 편차(°C, 엘니뇨 지수), h = 적도 열저장량(따뜻한 물 부피 편차).
//   재충전 진동자(recharge oscillator): 열저장량이 쌓이면 수온이 오르고(dT ∝ +h),
//   수온이 오르면 쌓인 따뜻한 물이 빠져나간다(dh ∝ −T). 그래서 약 4년 주기로 출렁인다.
//   서풍 돌풍(westerly wind burst)은 켈빈파를 일으켜 2~3개월에 걸쳐 동쪽을 데운다.
//   돌풍의 위력은 바다가 재충전돼 있을수록(h > 0) 커진다.
//   node 검증(2000회, 10년): 재충전(h>0.2)·막 데워질 때(T>0)만 불면 91%가 평균 3.6번 만에 슈퍼(+2.0°C),
//   방전된 바다(h<−0.2)에서만 불면 0%. 2개월마다 쉬지 않고 불면 오히려 18%(바다가 방전돼 꺼진다).

const W = (2 * Math.PI) / 48; // 약 48개월 주기
const LAM = 0.02;
const MU = 0.02;
const EPS = 0.012;            // 큰 편차를 누르는 비선형 감쇠
const SIG = 0.12;             // 매달 날씨 잡음
const COOL = 2;               // 돌풍 사이 최소 간격(개월)
const SPAN = 120;             // 타임라인 길이(개월)

const kickOf = (h) => 0.3 + 1.0 * Math.max(0, h);

const makeRng = (seed) => {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
};
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

function advance(s) {
    const rel = s.wave * 0.4;
    s.wave -= rel;
    const dT = -LAM * s.T + W * s.h - EPS * s.T ** 3;
    const dh = -W * s.T - MU * s.h;
    s.T += dT + rel + SIG * gauss(s.rng);
    s.h += dh;
    s.m += 1;
    s.hist.push({ T: s.T, h: s.h });
    if (s.hist.length > SPAN) s.hist.shift();
    s.waves = s.waves.map((w) => ({ ...w, x: w.x + 0.34 })).filter((w) => w.x < 1.1);

    if (s.T < 0) s.n = 0; // 중립 아래로 내려가면 이번 사건 돌풍 수 초기화
    if (s.T >= 2 && !s.inSuper) {
        s.inSuper = true;
        s.records = [{ n: s.n, peak: s.T, m: s.m }, ...s.records].slice(0, 5);
    } else if (s.inSuper) {
        if (s.T > s.records[0].peak) s.records[0] = { ...s.records[0], peak: s.T };
        if (s.T < 1) s.inSuper = false;
    }
}

const fresh = () => {
    const rng = makeRng(Math.floor(Math.random() * 1e9));
    const s = { rng, T: 0, h: 0, wave: 0, m: 0, hist: [], waves: [], last: -99, n: 0, inSuper: false, records: [] };
    for (let i = 0; i < 30; i++) advance(s); // 자연스러운 출렁임 상태에서 시작
    s.hist = [];
    s.records = [];
    s.inSuper = false;
    s.n = 0;
    return s;
};

const stage = (T) => {
    if (T >= 2) return { k: 'super', t: '슈퍼 엘니뇨' };
    if (T >= 1.5) return { k: 'strong', t: '강한 엘니뇨' };
    if (T >= 0.5) return { k: 'nino', t: '엘니뇨' };
    if (T <= -0.5) return { k: 'nina', t: '라니냐' };
    return { k: 'neutral', t: '중립' };
};

const phase = (T, h) => {
    if (h > 0 && T < 0.5) return '재충전 — 서태평양에 따뜻한 물이 쌓여 있다. 지금 부는 돌풍이 가장 멀리 간다.';
    if (h > 0) return '발달 — 쌓인 따뜻한 물이 동쪽으로 쏟아지며 엘니뇨가 자라는 중.';
    if (T >= 0.5) return '방전 — 따뜻한 물이 빠져나가는 중. 곧 꺾인다.';
    return '방전된 바다 — 물이 비어 있어 돌풍을 불어도 금방 꺼진다.';
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const Slosh = () => {
    const sim = useRef(null);
    if (!sim.current) sim.current = fresh();
    const [, setTick] = useState(0);
    const [running, setRunning] = useState(true);
    const [speed, setSpeed] = useState(1);

    useEffect(() => {
        if (!running) return undefined;
        const id = setInterval(() => {
            advance(sim.current);
            setTick((t) => t + 1);
        }, 260 / speed);
        return () => clearInterval(id);
    }, [running, speed]);

    const s = sim.current;
    const ready = s.m - s.last >= COOL;
    const kick = kickOf(s.h);

    const burst = () => {
        if (!ready) return;
        s.wave += kick;
        s.waves.push({ x: 0, amp: kick });
        s.last = s.m;
        s.n += 1;
        setTick((t) => t + 1);
    };
    const reset = () => {
        sim.current = fresh();
        setTick((t) => t + 1);
    };

    const st = stage(s.T);
    const year = Math.floor(s.m / 12);
    const month = (s.m % 12) + 1;

    // 단면도: x 0..600 (서→동), 수면 y=70
    const trade = clamp(1 - 0.4 * s.T, 0.1, 1.6);
    const thermo = (x) => {
        const u = x / 600;
        let d = 120 + s.h * 14 + (0.5 - u) * 90 * clamp(1 - 0.35 * s.T, 0, 1.6);
        s.waves.forEach((w) => {
            d += 26 * w.amp * Math.exp(-((u - w.x) ** 2) / 0.006);
        });
        return clamp(d, 78, 200);
    };
    const xs = Array.from({ length: 31 }, (_, i) => i * 20);
    const warmPath = `M0,70 ${xs.map((x) => `L${x},${thermo(x).toFixed(1)}`).join(' ')} L600,70 Z`;
    const hotW = clamp((s.T - 0.3) / 2.2, 0, 1) * 330;

    // 타임라인
    const ty = (T) => 70 - clamp(T, -2, 3) * 20;
    const line = s.hist.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i * 600) / (SPAN - 1)},${ty(p.T).toFixed(1)}`).join(' ');

    // 위상도 (T, h)
    const px = (T) => 80 + clamp(T, -2.5, 3) * 26;
    const py = (h) => 80 - clamp(h, -2.5, 2.5) * 26;
    const orbit = s.hist.slice(-60).map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.T).toFixed(1)},${py(p.h).toFixed(1)}`).join(' ');

    return (
        <LabShell
            title="SLOSH"
            eyebrow="equatorial recharge oscillator, the toy version"
            subtitle={'// 서풍 한 번이 바다를 데운다 — 단, 바다가 따뜻한 물을 채워 두었을 때만'}
            path="slosh"
        >
            <section className="sl-wrap" aria-label="엘니뇨 재충전 실험">
                <Link to="/" className="sl-back">← 돌아가기</Link>

                <div className="sl-mission">
                    <b>미션</b> 서풍 돌풍을 불어 <em>슈퍼 엘니뇨(+2.0°C)</em>를 일으켜라. 적은 돌풍으로 만들수록 잘한 것이다.
                </div>

                <div className={`sl-board sl-${st.k}`}>
                    <div className="sl-head">
                        <span className="sl-stage">{st.t}</span>
                        <span className="sl-idx">{s.T >= 0 ? '+' : ''}{s.T.toFixed(2)}°C</span>
                        <span className="sl-date">{year}년 {month}월</span>
                    </div>

                    <svg className="sl-ocean" viewBox="0 0 600 220" role="img" aria-label="적도 태평양 단면">
                        <rect x="0" y="0" width="600" height="70" className="sl-sky" />
                        {[0, 1, 2, 3, 4].map((i) => (
                            <g key={i} className="sl-wind" transform={`translate(${470 - i * 100}, ${26 + (i % 2) * 18})`}>
                                <line x1="0" y1="0" x2={-50 * trade} y2="0" />
                                <path d={`M${-50 * trade},0 l8,-5 l0,10 Z`} />
                            </g>
                        ))}
                        <text x="8" y="16" className="sl-lbl">무역풍 ← (동풍)</text>
                        <rect x="0" y="70" width="600" height="150" className="sl-deep" />
                        <path d={warmPath} className="sl-warm" />
                        {hotW > 0 && <rect x={600 - hotW} y="70" width={hotW} height="10" className="sl-hot" />}
                        <polyline
                            points={xs.map((x) => `${x},${thermo(x).toFixed(1)}`).join(' ')}
                            className="sl-thermo"
                        />
                        <line x1="0" y1="70" x2="600" y2="70" className="sl-surface" />
                        <text x="8" y="212" className="sl-lbl">서태평양 (따뜻한 물 웅덩이)</text>
                        <text x="592" y="212" className="sl-lbl" textAnchor="end">동태평양 (남미 연안)</text>
                        <text x="300" y="212" className="sl-lbl sl-mid" textAnchor="middle">— 수온약층 —</text>
                    </svg>

                    <div className="sl-ctrl">
                        <button type="button" className="sl-burst" onClick={burst} disabled={!ready}>
                            {ready ? '서풍 돌풍 불기 →' : '돌풍 재충전 중…'}
                        </button>
                        <div className="sl-meter" title="지금 부는 돌풍이 동쪽을 얼마나 데울지">
                            <span>돌풍 위력</span>
                            <i style={{ width: `${clamp(kick / 2.5, 0, 1) * 100}%` }} />
                        </div>
                        <button type="button" onClick={() => setRunning((r) => !r)}>{running ? '❚❚ 멈춤' : '▶ 재생'}</button>
                        <button type="button" onClick={() => setSpeed((v) => (v === 1 ? 2 : 1))}>속도 ×{speed}</button>
                        <button type="button" onClick={reset}>새 바다</button>
                    </div>
                    <p className="sl-phase">{phase(s.T, s.h)}</p>
                </div>

                <div className="sl-grid">
                    <figure className="sl-panel">
                        <figcaption>엘니뇨 지수 · 최근 10년</figcaption>
                        <svg viewBox="0 0 600 140" role="img" aria-label="엘니뇨 지수 타임라인">
                            <line x1="0" y1={ty(2)} x2="600" y2={ty(2)} className="sl-th sl-th-super" />
                            <line x1="0" y1={ty(0.5)} x2="600" y2={ty(0.5)} className="sl-th" />
                            <line x1="0" y1={ty(0)} x2="600" y2={ty(0)} className="sl-zero" />
                            <line x1="0" y1={ty(-0.5)} x2="600" y2={ty(-0.5)} className="sl-th" />
                            <text x="4" y={ty(2) - 4} className="sl-lbl">+2.0 슈퍼</text>
                            <text x="4" y={ty(0.5) - 4} className="sl-lbl">+0.5</text>
                            <text x="4" y={ty(-0.5) + 12} className="sl-lbl">−0.5 라니냐</text>
                            <path d={line} className="sl-line" />
                        </svg>
                    </figure>

                    <figure className="sl-panel sl-phasefig">
                        <figcaption>출렁임의 궤도 (수온 × 열저장량)</figcaption>
                        <svg viewBox="0 0 160 160" role="img" aria-label="위상 궤도">
                            <line x1="0" y1="80" x2="160" y2="80" className="sl-zero" />
                            <line x1="80" y1="0" x2="80" y2="160" className="sl-zero" />
                            <line x1={px(2)} y1="0" x2={px(2)} y2="160" className="sl-th sl-th-super" />
                            <text x="4" y="12" className="sl-lbl">재충전</text>
                            <text x="156" y="12" className="sl-lbl" textAnchor="end">발달</text>
                            <text x="156" y="154" className="sl-lbl" textAnchor="end">방전</text>
                            <text x="4" y="154" className="sl-lbl">회복</text>
                            <path d={orbit} className="sl-orbit" />
                            <circle cx={px(s.T)} cy={py(s.h)} r="5" className="sl-dot" />
                        </svg>
                    </figure>
                </div>

                <div className="sl-panel sl-log">
                    <b>슈퍼 엘니뇨 기록</b>
                    {s.records.length === 0 ? (
                        <p>아직 없음. 자연적인 출렁임만으로는 +2.0°C에 거의 닿지 않는다.</p>
                    ) : (
                        <ol>
                            {s.records.map((r) => (
                                <li key={r.m}>
                                    {Math.floor(r.m / 12)}년 {(r.m % 12) + 1}월 — 돌풍 <b>{r.n}번</b>, 최고 +{r.peak.toFixed(2)}°C
                                </li>
                            ))}
                        </ol>
                    )}
                </div>

                <div className="sl-note">
                    <p>
                        평소 동풍(무역풍)이 따뜻한 표층수를 서쪽으로 밀어 붙여, 서태평양엔 따뜻한 물이 두껍게 쌓이고
                        동쪽은 차가운 물이 올라온다. 서풍 돌풍이 불면 수온약층을 누르는 파동(켈빈파)이 두세 달에 걸쳐
                        동쪽으로 건너가 바다를 데운다. 데워진 동쪽은 무역풍을 더 약하게 만들고, 그것이 다시 바다를 데운다.
                    </p>
                    <p>
                        하지만 엘니뇨는 쌓아 둔 따뜻한 물을 쓰는 사건이다. 물이 빠져나간 바다(방전)에서는 같은 돌풍도
                        금방 사그라들고, 쉬지 않고 불어대면 오히려 바다만 비어 버린다. 궤도 그림의 왼쪽 위
                        &ldquo;재충전&rdquo; 칸에서 오른쪽으로 넘어가려는 순간을 노려 보자.
                    </p>
                </div>
            </section>
        </LabShell>
    );
};

export default Slosh;
