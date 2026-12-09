import React, { useState, useEffect, useCallback } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Trapdoor.css';

// TRAPDOOR — 격자 비밀문 (양자내성 암호의 바탕, 2차원 장난감판).
//   같은 격자(점들의 모눈)를 두 벌의 기저로 만든다.
//   비밀키 = 짧고 반듯한 기저, 공개키 = 같은 격자를 만드는 길고 비뚤어진 기저.
//   암호문 = 격자점 하나 + 작은 잡음. 해독 = 암호문에서 가장 가까운 격자점 찾기(CVP).
//   반듯한 기저로는 "좌표 반올림"(Babai) 한 번이면 풀리고, 비뚤어진 기저로는 대부분 빗나간다.
//   node 검증(잡음 반경 2.2, 5000회): 비밀키 반올림 100% 성공 / 공개키 반올림 약 25% 성공, 평균 11칸 빗나감.

const GOOD = [[6, 1], [1, 5]];   // 비밀키 기저 b1, b2
const BAD = [[27, 19], [7, 6]];  // 공개키 기저 = [[4,3],[1,1]] · GOOD (행렬식 1 → 같은 격자)
const NOISE = 2.2;               // 암호문 잡음 반경 — 격자점 사이 절반보다 작다
const VX = 44;
const VY = 30;

const comb = (b, a, c) => [a * b[0][0] + c * b[1][0], a * b[0][1] + c * b[1][1]];
const coords = (b, t) => {
    const det = b[0][0] * b[1][1] - b[1][0] * b[0][1];
    return [(t[0] * b[1][1] - t[1] * b[1][0]) / det, (b[0][0] * t[1] - b[0][1] * t[0]) / det];
};
const babai = (b, t) => {
    const [a, c] = coords(b, t);
    return comb(b, Math.round(a), Math.round(c));
};
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const same = (p, q) => p[0] === q[0] && p[1] === q[1];

// 2차원이라 전수 탐색으로 진짜 최근접 격자점을 구한다 (실제 암호는 수백 차원이라 불가능).
const nearest = (t) => {
    const [a0, c0] = coords(GOOD, t).map(Math.round);
    let best = null;
    for (let a = a0 - 3; a <= a0 + 3; a++) {
        for (let c = c0 - 3; c <= c0 + 3; c++) {
            const p = comb(GOOD, a, c);
            if (!best || dist(p, t) < dist(best, t)) best = p;
        }
    }
    return best;
};

const LATTICE = [];
for (let a = -14; a <= 14; a++) {
    for (let c = -14; c <= 14; c++) {
        const p = comb(GOOD, a, c);
        if (Math.abs(p[0]) <= VX && Math.abs(p[1]) <= VY) LATTICE.push(p);
    }
}

const makeTarget = () => {
    for (;;) {
        const v = comb(GOOD, Math.floor(Math.random() * 7) - 3, Math.floor(Math.random() * 7) - 3);
        if (Math.abs(v[0]) > 32 || Math.abs(v[1]) > 20) continue;
        const th = Math.random() * Math.PI * 2;
        const r = NOISE * Math.sqrt(Math.random());
        const t = [v[0] + r * Math.cos(th), v[1] + r * Math.sin(th)];
        if (same(nearest(t), v)) return { t, v };
    }
};

// 이 기저로 v까지 가는 최소 누르기 수 = 기저 좌표 절댓값의 합
const minPresses = (b, v) => coords(b, v).reduce((s, x) => s + Math.abs(Math.round(x)), 0);

const KEYS = {
    bad: { label: '공개키', desc: '길고 비뚤어진 기저', basis: BAD },
    good: { label: '비밀키', desc: '짧고 반듯한 기저', basis: GOOD },
};
const EMPTY = { n: 0, ok: 0, presses: 0 };
const sv = (p) => `${p[0]},${-p[1]}`;

const Trapdoor = () => {
    const [key, setKey] = useState('bad');
    const [target, setTarget] = useState(makeTarget);
    const [trail, setTrail] = useState([[0, 0]]);
    const [usedRound, setUsedRound] = useState(false);
    const [result, setResult] = useState(null);
    const [stats, setStats] = useState({ bad: EMPTY, good: EMPTY });

    const basis = KEYS[key].basis;
    const cursor = trail[trail.length - 1];
    const presses = trail.length - 1;

    const reset = () => { setTrail([[0, 0]]); setUsedRound(false); setResult(null); };

    const move = useCallback((p, viaRound) => {
        if (result) return;
        setTrail((tr) => [...tr, p]);
        if (viaRound) setUsedRound(true);
    }, [result]);

    const step = useCallback((i, s) => {
        move([cursor[0] + s * basis[i][0], cursor[1] + s * basis[i][1]]);
    }, [cursor, basis, move]);

    const roundOff = useCallback(() => move(babai(basis, target.t), true), [basis, target, move]);

    const submit = useCallback(() => {
        if (result) return;
        const ok = same(cursor, target.v);
        setResult({ ok, miss: dist(cursor, target.t), best: minPresses(basis, target.v) });
        setStats((s) => ({
            ...s,
            [key]: { n: s[key].n + 1, ok: s[key].ok + (ok ? 1 : 0), presses: s[key].presses + presses },
        }));
    }, [result, cursor, target, basis, key, presses]);

    const next = useCallback(() => {
        setTarget(makeTarget());
        setTrail([[0, 0]]);
        setUsedRound(false);
        setResult(null);
    }, []);

    // 키를 바꾸면 같은 암호문으로 처음부터 다시 — 두 키를 같은 문제에서 비교하게 한다.
    const switchKey = (k) => { if (k !== key) { setKey(k); reset(); } };

    useEffect(() => {
        const onKey = (e) => {
            const k = e.key.toLowerCase();
            if (k === 'd') step(0, 1);
            else if (k === 'a') step(0, -1);
            else if (k === 'w') step(1, 1);
            else if (k === 's') step(1, -1);
            else if (k === 'r') roundOff();
            else if (k === 'enter') (result ? next : submit)();
            else return;
            e.preventDefault();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [step, roundOff, submit, next, result]);

    const offscreen = Math.abs(cursor[0]) > VX || Math.abs(cursor[1]) > VY;
    const cell = [[0, 0], basis[0], [basis[0][0] + basis[1][0], basis[0][1] + basis[1][1]], basis[1]];
    const tip = (i) => [cursor[0] + basis[i][0], cursor[1] + basis[i][1]];

    return (
        <LabShell
            title="TRAPDOOR"
            eyebrow="lattice trapdoor, the toy version"
            subtitle={'// 같은 격자, 두 개의 열쇠 — 반듯한 비밀키로는 한 번에, 비뚤어진 공개키로는 헤매게 되는 양자내성 암호의 비밀문'}
            path="trapdoor"
        >
            <section className="td-wrap" aria-label="격자 비밀문 실험">
                <div className="td-keys" role="group" aria-label="열쇠 고르기">
                    {Object.entries(KEYS).map(([k, v]) => (
                        <button
                            key={k}
                            type="button"
                            className={`td-key ${key === k ? 'on' : ''}`}
                            onClick={() => switchKey(k)}
                        >
                            <b>{v.label}</b>
                            <span className="k-mono">{v.desc}</span>
                            <span className="k-mono vec">b1=({v.basis[0].join(',')}) b2=({v.basis[1].join(',')})</span>
                        </button>
                    ))}
                </div>

                <div className="td-stage">
                    <svg
                        className="td-svg"
                        viewBox={`${-VX} ${-VY} ${VX * 2} ${VY * 2}`}
                        role="img"
                        aria-label="격자점과 암호문, 현재 위치"
                    >
                        <defs>
                            <marker id="td-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                                <path d="M0,0 L10,5 L0,10 z" className="td-head" />
                            </marker>
                        </defs>
                        <polygon className="td-cell" points={cell.map(sv).join(' ')} />
                        {LATTICE.map((p) => (
                            <circle key={sv(p)} cx={p[0]} cy={-p[1]} r={0.42} className="td-dot" />
                        ))}
                        <polyline className="td-trail" points={trail.map(sv).join(' ')} />
                        {[0, 1].map((i) => (
                            <g key={i}>
                                <line
                                    x1={cursor[0]} y1={-cursor[1]} x2={tip(i)[0]} y2={-tip(i)[1]}
                                    className="td-arrow" markerEnd="url(#td-head)"
                                />
                                <text x={tip(i)[0] + 0.8} y={-tip(i)[1] - 0.8} className="td-lbl">b{i + 1}</text>
                            </g>
                        ))}
                        {result && (
                            <circle cx={target.v[0]} cy={-target.v[1]} r={1.6} className="td-answer" />
                        )}
                        <g className="td-target" transform={`translate(${target.t[0]} ${-target.t[1]})`}>
                            <path d="M-1.3,-1.3 L1.3,1.3 M-1.3,1.3 L1.3,-1.3" />
                        </g>
                        <rect x={cursor[0] - 0.9} y={-cursor[1] - 0.9} width={1.8} height={1.8} className="td-cursor" />
                    </svg>
                    {offscreen && <p className="td-off k-mono">현재 위치가 화면 밖 ({cursor.join(', ')})</p>}
                </div>

                <div className="td-pad">
                    <div className="td-btns">
                        <button type="button" onClick={() => step(0, -1)} disabled={!!result}>− b1 <kbd>A</kbd></button>
                        <button type="button" onClick={() => step(0, 1)} disabled={!!result}>+ b1 <kbd>D</kbd></button>
                        <button type="button" onClick={() => step(1, -1)} disabled={!!result}>− b2 <kbd>S</kbd></button>
                        <button type="button" onClick={() => step(1, 1)} disabled={!!result}>+ b2 <kbd>W</kbd></button>
                    </div>
                    <div className="td-btns">
                        <button type="button" className="alt" onClick={roundOff} disabled={!!result}>좌표 반올림 한 방 <kbd>R</kbd></button>
                        {result
                            ? <button type="button" className="go" onClick={next}>다음 암호문 <kbd>Enter</kbd></button>
                            : <button type="button" className="go" onClick={submit}>여기서 해독 <kbd>Enter</kbd></button>}
                    </div>
                    <p className="td-count k-mono">누른 횟수 {presses}{usedRound ? ' · 반올림 사용' : ''}</p>
                </div>

                {result && (
                    <div className={`td-verdict ${result.ok ? 'ok' : 'no'}`}>
                        <h2>{result.ok ? '해독 성공' : '엉뚱한 격자점'}</h2>
                        <p>
                            {result.ok
                                ? `암호문 바로 옆 격자점에 도착했습니다. ${KEYS[key].label}으로 최단 ${result.best}번이면 되는 자리였어요.`
                                : `암호문에서 ${result.miss.toFixed(1)}칸 떨어진 점입니다. 동그라미가 정답 — ${KEYS[key].label}으로는 최단 ${result.best}번을 눌러야 닿는 자리였어요.`}
                        </p>
                    </div>
                )}

                <div className="td-stats k-mono">
                    {Object.entries(KEYS).map(([k, v]) => {
                        const s = stats[k];
                        return (
                            <div key={k} className={`td-stat ${k}`}>
                                <span className="h">{v.label}</span>
                                <span>해독 {s.ok}/{s.n}</span>
                                <span>평균 누르기 {s.n ? (s.presses / s.n).toFixed(1) : '–'}</span>
                            </div>
                        );
                    })}
                </div>

                <div className="td-notes">
                    <h3>무엇을 보고 있나</h3>
                    <ul>
                        <li><b>점들(격자)은 두 열쇠에서 완전히 같습니다.</b> 회색 칸은 각 기저가 만드는 한 칸인데, 모양은 달라도 넓이는 둘 다 29로 같습니다.</li>
                        <li><b>×는 암호문</b> — 격자점 하나(메시지)에 작은 잡음을 섞은 것. 해독은 ‘가장 가까운 격자점 찾기’입니다.</li>
                        <li><b>좌표 반올림</b>은 암호문을 기저 좌표로 나타낸 뒤 정수로 반올림하는 방법(Babai). 비밀키로는 늘 맞고, 공개키로는 네 번에 세 번꼴로 빗나갑니다.</li>
                        <li>2차원은 손으로도 풀리지만, 실제 격자 암호는 수백 차원이라 비뚤어진 기저만 가진 쪽은 길을 잃습니다. 양자컴퓨터가 깨는 소인수분해와 달리, 이 문제를 빠르게 푸는 양자 알고리즘은 아직 알려져 있지 않습니다.</li>
                    </ul>
                </div>
            </section>
        </LabShell>
    );
};

export default Trapdoor;
