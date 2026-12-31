import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Toll.css';

// TOLL — 종소리의 맥놀이.
//   종의 테두리를 고리로 보고 가장 낮은 진동(마디선 4개, n=2) 하나만 다룬다.
//   완전한 원이면 45° 어긋난 두 진동(cos2θ, sin2θ)의 음높이가 같다. 쇳덩이(종 무게의 0.1%)를 붙이면
//   두 음이 갈라진다: 차이 Δf = 0.6·|A|·0.001·f0, A = Σ e^(i4θ). 진동의 축은 arg(A)/4.
//   귀에 들리는 크기 = cos·cos(낮은 음) + sin·sin(높은 음) — 친 자리와 듣는 자리가 모두 관여한다.
//   node 검증(정확한 2×2 고유값과 1% 이내 일치): 90° 간격 3개 → 0.36Hz(2.8초), 45° 간격 2개 → 0Hz(상쇄).

const RAD = Math.PI / 180;
const F0 = 200;
const UNIT = 0.001;
const TAU = 7;
const DUR = 16;
const MAX_WEIGHTS = 8;

const C = 190;
const R = 98;
const R_HAMMER = 132;
const R_EAR = 166;
const SLOTS = Array.from({ length: 24 }, (_, i) => i * 15);

const GW = 640;
const GH = 120;

// 각도는 12시에서 시계 방향
const at = (deg, r) => [C + r * Math.sin(deg * RAD), C - r * Math.cos(deg * RAD)];

const solve = (weights) => {
    const x = weights.reduce((s, d) => s + Math.cos(4 * d * RAD), 0);
    const y = weights.reduce((s, d) => s + Math.sin(4 * d * RAD), 0);
    const a = Math.hypot(x, y);
    const even = a < 1e-6;
    return {
        split: even ? 0 : 0.6 * a * UNIT * F0,
        axis: even ? 0 : Math.atan2(y, x) / 4 / RAD,
        mean: F0 * (1 - (weights.length * UNIT) / 2),
    };
};

const envelope = (h, t) => Math.exp(-t / TAU)
    * Math.sqrt(Math.max(0, h.low ** 2 + h.high ** 2 + 2 * h.low * h.high * Math.cos(2 * Math.PI * h.split * t)));

const makeHit = (weights, hammer, ear) => {
    const m = solve(weights);
    const sLow = Math.cos(2 * (hammer - m.axis) * RAD);
    const sHigh = Math.sin(2 * (hammer - m.axis) * RAD);
    const low = sLow * Math.cos(2 * (ear - m.axis) * RAD);
    const high = sHigh * Math.sin(2 * (ear - m.axis) * RAD);
    const total = Math.abs(low) + Math.abs(high);
    // 맥놀이가 없으면(갈라짐 0) 두 진동은 그냥 하나로 더해진다
    const loud = m.split === 0 ? Math.abs(low + high) : total;
    const depth = m.split === 0 || total < 1e-6 ? 0 : 1 - Math.abs(Math.abs(low) - Math.abs(high)) / total;
    const hit = { ...m, sLow, sHigh, low, high, loud, depth, count: weights.length };
    const pts = [];
    for (let i = 0; i <= 320; i += 1) {
        const t = (i / 320) * DUR;
        pts.push(`${((i / 320) * GW).toFixed(1)},${(GH - envelope(hit, t) * (GH - 8)).toFixed(1)}`);
    }
    return { ...hit, points: `0,${GH} ${pts.join(' ')} ${GW},${GH}` };
};

const GOALS = [
    { text: '아무것도 붙이지 않은 종을 쳐서, 맴돌지 않는 소리를 듣는다', ok: (h) => h.count === 0 && h.loud >= 0.5 },
    {
        text: '3초마다 숨 쉬는 종을 만든다 (주기 2.5~3.5초, 깊이 80% 이상)',
        ok: (h) => h.split > 0 && 1 / h.split >= 2.5 && 1 / h.split <= 3.5 && h.depth >= 0.8 && h.loud >= 0.5,
    },
    { text: '쇳덩이를 둘 이상 붙이고도 맥놀이를 완전히 없앤다', ok: (h) => h.count >= 2 && h.split === 0 && h.loud >= 0.5 },
    { text: '맥놀이가 생길 종인데, 치는 자리만 골라 맥놀이를 숨긴다', ok: (h) => h.split >= 0.1 && h.depth <= 0.1 && h.loud >= 0.5 },
];

const verdict = (h) => {
    if (h.loud < 0.1) return '거의 들리지 않는다 — 지금 듣는 자리는 떨리지 않는 마디 위다. 귀를 옮겨 보자.';
    if (h.split === 0) {
        return h.count === 0
            ? '좌우가 완전히 같은 종이라 음이 하나뿐이다. 소리는 맴돌지 않고 곧게 사그라든다.'
            : '쇳덩이가 서로를 지웠다. 무게는 늘었는데 두 음이 다시 하나로 붙었다.';
    }
    const period = (1 / h.split).toFixed(1);
    if (h.depth <= 0.1) return `두 음은 갈라져 있지만 한쪽만 들린다. ${period}초짜리 맥놀이가 숨었다.`;
    return `두 음이 ${h.split.toFixed(2)}Hz 어긋나 ${period}초마다 커졌다 작아진다. 깊이 ${Math.round(h.depth * 100)}%.`;
};

const Toll = () => {
    const [weights, setWeights] = useState([]);
    const [hammer, setHammer] = useState(0);
    const [ear, setEar] = useState(180);
    const [showNodes, setShowNodes] = useState(false);
    const [hit, setHit] = useState(null);
    const [t, setT] = useState(0);
    const [done, setDone] = useState([]);
    const svgRef = useRef(null);
    const audioRef = useRef(null);
    const voiceRef = useRef(null);

    useEffect(() => () => {
        if (audioRef.current) audioRef.current.close();
    }, []);

    useEffect(() => {
        if (!hit) return undefined;
        const start = performance.now();
        let id;
        const tick = (now) => {
            const s = Math.max(0, (now - start) / 1000);
            setT(Math.min(DUR, s));
            if (s < DUR) id = requestAnimationFrame(tick);
        };
        id = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(id);
    }, [hit]);

    const ring = (h) => {
        if (!audioRef.current) audioRef.current = new (window.AudioContext || window.webkitAudioContext)();
        const ctx = audioRef.current;
        ctx.resume();
        const now = ctx.currentTime;
        if (voiceRef.current) voiceRef.current.gain.setTargetAtTime(0, now, 0.03);
        const out = ctx.createGain();
        out.gain.value = 0.5;
        out.connect(ctx.destination);
        voiceRef.current = out;
        const partial = (freq, level, tau, len) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.frequency.value = freq;
            g.gain.setValueAtTime(0, now);
            g.gain.linearRampToValueAtTime(level, now + 0.008);
            g.gain.setTargetAtTime(0, now + 0.008, tau);
            osc.connect(g).connect(out);
            osc.start(now);
            osc.stop(now + len);
        };
        partial(h.mean - h.split / 2, h.low, TAU, DUR);
        partial(h.mean + h.split / 2, h.high, TAU, DUR);
        // 타격 순간에만 스치는 높은 울림(맥놀이 계산과 무관한 음색)
        partial(F0 * 2.63, 0.12, 0.7, 4);
        partial(F0 * 4.7, 0.05, 0.25, 2);
    };

    const strike = () => {
        const h = makeHit(weights, hammer, ear);
        ring(h);
        setT(0);
        setHit(h);
        setDone(GOALS.map((g, i) => Boolean(done[i]) || g.ok(h)));
    };

    const toggle = (d) => setWeights((w) => {
        if (w.includes(d)) return w.filter((x) => x !== d);
        return w.length < MAX_WEIGHTS ? [...w, d] : w;
    });

    const drag = (set) => ({
        onPointerDown: (e) => e.currentTarget.setPointerCapture(e.pointerId),
        onPointerMove: (e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const r = svgRef.current.getBoundingClientRect();
            const deg = Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / RAD;
            set((Math.round(deg / 7.5) * 7.5 + 360) % 360);
        },
    });

    // 테두리의 떨림: 실제 200Hz를 1.2Hz로 늦추되, 두 음의 어긋남은 실제 속도 그대로 둔다
    const rim = [];
    for (let d = 0; d < 360; d += 4) {
        let r = R;
        if (hit && t < DUR) {
            const slow = 2 * Math.PI * 1.2 * t;
            r += 15 * Math.exp(-t / TAU) * (
                hit.sLow * Math.cos(2 * (d - hit.axis) * RAD) * Math.cos(slow)
                + hit.sHigh * Math.sin(2 * (d - hit.axis) * RAD) * Math.cos(slow + 2 * Math.PI * hit.split * t)
            );
        }
        rim.push(at(d, r).map((v) => v.toFixed(1)).join(','));
    }

    const now = solve(weights);
    const [hx, hy] = at(hammer, R_HAMMER);
    const [ex, ey] = at(ear, R_EAR);

    return (
        <LabShell
            title="TOLL"
            eyebrow="a bell breathes because it is not quite round"
            subtitle={'// 완벽한 종은 맴돌지 않는다. 살짝 어긋나야 소리가 숨을 쉰다'}
            path="toll"
        >
            <section className="tol-wrap" aria-label="종소리 맥놀이 실험">
                <Link to="/" className="tol-back">← 돌아가기</Link>

                <p className="tol-mission">
                    위에서 내려다본 종이다. 테두리의 점을 눌러 <b>쇳덩이</b>를 붙이고, <b>당목</b>과 <b>귀</b>를 끌어 옮긴 뒤 종을 친다.
                    소리가 커졌다 작아지며 맴도는 것이 <b>맥놀이</b>다.
                </p>

                <div className="tol-stage">
                    <div className="tol-board">
                        <svg ref={svgRef} viewBox={`0 0 ${C * 2} ${C * 2}`} className="tol-bell" aria-label="위에서 본 종">
                            <circle className="tol-track" cx={C} cy={C} r={R_HAMMER} />
                            <circle className="tol-track" cx={C} cy={C} r={R_EAR} />
                            <polygon className="tol-rim" points={rim.join(' ')} />
                            {showNodes && now.split > 0 && [45, 135].map((d) => {
                                const [x1, y1] = at(now.axis + d, R + 18);
                                const [x2, y2] = at(now.axis + d + 180, R + 18);
                                const [x3, y3] = at(now.axis + d - 45, R + 18);
                                const [x4, y4] = at(now.axis + d + 135, R + 18);
                                return (
                                    <g key={d}>
                                        <line className="tol-node is-low" x1={x1} y1={y1} x2={x2} y2={y2} />
                                        <line className="tol-node is-high" x1={x3} y1={y3} x2={x4} y2={y4} />
                                    </g>
                                );
                            })}
                            {SLOTS.map((d) => {
                                const [x, y] = at(d, R);
                                const on = weights.includes(d);
                                return (
                                    <g
                                        key={d}
                                        className={on ? 'tol-slot is-on' : 'tol-slot'}
                                        role="button"
                                        tabIndex={0}
                                        aria-pressed={on}
                                        aria-label={`${d}도 쇳덩이`}
                                        onClick={() => toggle(d)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                toggle(d);
                                            }
                                        }}
                                    >
                                        <circle className="tol-touch" cx={x} cy={y} r={13} />
                                        {on
                                            ? <rect x={x - 8} y={y - 8} width={16} height={16} transform={`rotate(${d} ${x} ${y})`} />
                                            : <circle className="tol-dot" cx={x} cy={y} r={3} />}
                                    </g>
                                );
                            })}
                            <g className="tol-handle is-hammer" {...drag(setHammer)}>
                                <circle className="tol-touch" cx={hx} cy={hy} r={24} />
                                <rect x={hx - 8} y={hy - 15} width={16} height={30} transform={`rotate(${hammer} ${hx} ${hy})`} />
                            </g>
                            <g className="tol-handle is-ear" {...drag(setEar)}>
                                <circle className="tol-touch" cx={ex} cy={ey} r={24} />
                                <circle cx={ex} cy={ey} r={15} />
                                <text x={ex} y={ey + 5} textAnchor="middle">귀</text>
                            </g>
                            <text className="tol-count" x={C} y={C + 5} textAnchor="middle">쇳덩이 {weights.length}/{MAX_WEIGHTS}</text>
                        </svg>
                    </div>

                    <div className="tol-side">
                        <button type="button" className="tol-btn tol-go" onClick={strike}>종 치기</button>
                        <label className="tol-slider">
                            <span>당목(치는 자리) {hammer}°</span>
                            <input type="range" min="0" max="352.5" step="7.5" value={hammer} onChange={(e) => setHammer(Number(e.target.value))} />
                        </label>
                        <label className="tol-slider">
                            <span>귀(듣는 자리) {ear}°</span>
                            <input type="range" min="0" max="352.5" step="7.5" value={ear} onChange={(e) => setEar(Number(e.target.value))} />
                        </label>
                        <label className="tol-check">
                            <input type="checkbox" checked={showNodes} onChange={(e) => setShowNodes(e.target.checked)} />
                            <span>떨리지 않는 마디선 보기</span>
                        </label>
                        {showNodes && (
                            <p className="tol-hint">
                                {now.split > 0
                                    ? '실선은 낮은 음, 점선은 높은 음의 마디다. 마디 위를 치면 그 음은 울리지 않는다.'
                                    : '두 음이 갈라지지 않아 마디 자리가 정해지지 않았다.'}
                            </p>
                        )}
                        <button type="button" className="tol-btn" onClick={() => setWeights([])} disabled={weights.length === 0}>
                            쇳덩이 모두 떼기
                        </button>
                    </div>
                </div>

                <div className="tol-board">
                    <svg viewBox={`0 0 ${GW} ${GH}`} className="tol-graph" role="img" aria-label="귀에 들리는 소리 크기의 16초 변화">
                        {hit && <polygon className="tol-env" points={hit.points} />}
                        {hit && <line className="tol-play" x1={(t / DUR) * GW} x2={(t / DUR) * GW} y1={0} y2={GH} />}
                    </svg>
                    <div className="tol-axis"><span>0초</span><span>귀에 들리는 크기</span><span>{DUR}초</span></div>
                    <p className="tol-verdict" aria-live="polite">
                        {hit ? verdict(hit) : '아직 울리지 않았다. 종을 치면 소리의 크기가 여기에 그려진다.'}
                    </p>
                </div>

                <ol className="tol-goals">
                    {GOALS.map((g, i) => (
                        <li key={g.text} className={done[i] ? 'is-done' : ''}>
                            <span className="tol-mark">{done[i] ? '이룸' : '도전'}</span>
                            <span>{g.text}</span>
                        </li>
                    ))}
                </ol>

                <div className="tol-note">
                    <h2>왜 어긋나야 맴도나</h2>
                    <p>
                        종을 치면 테두리가 타원으로 찌그러졌다 펴지기를 되풀이한다. 찌그러지는 방향은 두 가지인데, 완전한 원에서는 둘의 음높이가 같아
                        하나로 들린다. 한쪽이 조금만 무거워도 두 음이 갈라지고, 거의 같은 두 음이 겹치며 커졌다 작아진다.
                    </p>
                    <p>
                        이 진동은 90°마다 같은 모양이라 90° 간격으로 붙인 쇳덩이는 힘을 합치고, 45° 간격으로 붙이면 서로를 지운다.
                        오래된 범종의 긴 여운도 무늬와 두께의 미세한 비대칭에서 나온다.
                    </p>
                    <p>
                        여기서는 가장 낮은 진동 하나만 계산한 200Hz짜리 장난감 종을 썼다. 쇳덩이 하나는 종 무게의 0.1%이고,
                        화면의 떨림은 눈에 보이도록 크고 느리게 그렸다.
                    </p>
                </div>
            </section>
        </LabShell>
    );
};

export default Toll;
