import React, { useCallback, useEffect, useRef, useState } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Dwindle.css';

// DWINDLE — 마지막 한 톨을 피하는 돌 가져가기 대결 (규칙과 게임 × 대결 × 시드 기반 난수 × 화면에 숫자가 하나도 안 보인다).
//   소재: 미제르(misère) 님 게임 — 여러 줄의 돌을 번갈아 거둬가되, "마지막 한 톨"을 쥐는 쪽이 진다.
//   형식: 대결 — 나 vs 컴퓨터. 컴퓨터는 미제르 님의 최적수를 둔다(이기는 자리에서는 절대 안 진다).
//   기술: 시드 기반 난수 — 초기 돌 배치는 하나의 seed에서 결정된다. 같은 seed면 같은 판.
//         배치는 늘 "선수(나)가 이길 수 있는 자리(N-position)"가 되도록 seed를 굴려 고른다.
//   제약: 화면에 숫자가 하나도 안 보인다 — 돌 개수도, 전적도, 차례도 전부 돌·빛·표식으로만 말한다.
//
//   도전("이게 될까"): 눈금도 숫자도 없이 "돌 더미만 보고" 미제르 님을 두게 하는 것. 사람은
//     개수는 눈으로 세도 XOR(님섬)은 머리로 못 돌린다 — 그래서 "분명 이길 수 있다는데 자꾸 진다".
//     그 체감을 만들려면 컴퓨터가 정말로 미제르 최적수를 둬야 한다(일반 님과 끝내기가 다르다).

// ── 시드 난수(mulberry32): 같은 seed면 같은 수열. ──
const mulberry32 = (a) => () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const todaySeed = () => {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
};

// ── 미제르 님 최적수 — 이기는 수가 있으면 반환, 없으면(지는 자리) null. ──
//   정리(Bouton, misère): 둘 자리는
//     · 모든 줄이 ≤1 이고 1인 줄의 수가 홀수   → 지는 자리(P)
//     · 어떤 줄이 ≥2 이고 님섬(XOR)이 0         → 지는 자리(P)
//   그 외는 이기는 자리(N)이고, 아래가 그 이기는 수다.
const winningMove = (counts) => {
    const nz = [];
    for (let i = 0; i < counts.length; i += 1) if (counts[i] > 0) nz.push({ c: counts[i], i });
    const big = nz.filter((x) => x.c >= 2);

    if (big.length === 0) {
        // 전부 1(또는 0). 1인 줄 수가 짝수면 하나 집어 홀수로 넘긴다.
        if (nz.length > 0 && nz.length % 2 === 0) return { row: nz[0].i, take: 1 };
        return null; // 홀수 = 지는 자리
    }

    const nim = counts.reduce((a, b) => a ^ b, 0);

    if (big.length >= 2) {
        if (nim === 0) return null; // 지는 자리
        // 일반 님 수: 어떤 줄을 (줄 ^ 님섬)으로 줄여 님섬을 0으로. ≥2 큰 줄이 둘 이상이라
        //            이 수는 절대 "전부 ≤1"로 떨어지지 않아 미제르 특수처리가 필요 없다.
        for (const { c, i } of nz) {
            const t = c ^ nim;
            if (t < c) return { row: i, take: c - t };
        }
        return null; // 이론상 도달 안 함
    }

    // big.length === 1 — 큰 줄 하나, 나머지는 1. 큰 줄을 0 또는 1로 줄여 "1인 줄 수"를 홀수로.
    const ones = nz.filter((x) => x.c === 1).length;
    const bg = big[0];
    const targetBig = ones % 2 === 0 ? 1 : 0; // 짝수면 1 남겨 ones+1(홀), 홀수면 0 남겨 ones(홀)
    return { row: bg.i, take: bg.c - targetBig };
};

// 컴퓨터 수 — 이기는 자리면 최적수, 지는 자리면 가장 큰 줄에서 한 톨만 집어 판을 끌며 사람의 실수를 노린다.
const cpuMove = (counts) => {
    const w = winningMove(counts);
    if (w) return w;
    let row = -1; let best = 0;
    for (let i = 0; i < counts.length; i += 1) if (counts[i] > best) { best = counts[i]; row = i; }
    if (row < 0) return null;
    return { row, take: 1 };
};

// 초기 배치 — seed에서 3줄(각 1~6)을 뽑되, "선수(나)가 이길 수 있는 자리"만 받는다.
const genPosition = (seed) => {
    const r = mulberry32(seed >>> 0);
    for (let k = 0; k < 400; k += 1) {
        const counts = [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)];
        const total = counts[0] + counts[1] + counts[2];
        if (total < 5 || total > 15) continue;       // 너무 싱겁거나 장황하지 않게
        if (!counts.some((c) => c >= 3)) continue;    // 적어도 한 줄은 제법 길게
        if (winningMove(counts)) return counts;       // N-position(선수가 이길 수 있음)
    }
    return [3, 4, 5]; // 안전한 N-position 폴백
};

// ── 전적 마크(숫자 금지 → 점으로만) ──
const loadHistory = () => {
    try {
        const raw = window.localStorage.getItem('dwindle.history');
        if (raw) return JSON.parse(raw).slice(-12);
    } catch { /* 무시 */ }
    return [];
};
const saveHistory = (h) => { try { window.localStorage.setItem('dwindle.history', JSON.stringify(h.slice(-12))); } catch { /* 무시 */ } };

const Dwindle = () => {
    const [seed, setSeed] = useState(todaySeed);
    const [counts, setCounts] = useState(() => genPosition(todaySeed()));
    const [turn, setTurn] = useState('you');     // you | cpu | over
    const [result, setResult] = useState(null);  // 'win' | 'loss'
    const [hover, setHover] = useState(null);     // { r, i }
    const [ghosts, setGhosts] = useState([]);     // { id, r, dir } — 거둬가는 돌 잔상
    const [history, setHistory] = useState(loadHistory);

    const gid = useRef(0);
    const audioRef = useRef(null);
    const timers = useRef([]);

    const clearTimers = useCallback(() => { timers.current.forEach((t) => clearTimeout(t)); timers.current = []; }, []);
    useEffect(() => () => { clearTimers(); if (audioRef.current) { try { audioRef.current.close(); } catch { /* 무시 */ } } }, [clearTimers]);

    // 아주 짧은 돌 소리(있으면 좋고 없어도 그만).
    const clink = useCallback((hz, dur, gain) => {
        try {
            if (!audioRef.current) audioRef.current = new (window.AudioContext || window.webkitAudioContext)();
            const ac = audioRef.current;
            const o = ac.createOscillator();
            const g = ac.createGain();
            o.type = 'triangle';
            o.frequency.value = hz;
            g.gain.setValueAtTime(0.0001, ac.currentTime);
            g.gain.exponentialRampToValueAtTime(gain, ac.currentTime + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
            o.connect(g); g.connect(ac.destination);
            o.start(); o.stop(ac.currentTime + dur + 0.02);
        } catch { /* 무시 */ }
    }, []);

    // 한 수 적용 — row 를 newCount 로 줄이고, 사라지는 돌을 잔상으로 날린다.
    const applyTake = useCallback((prev, row, newCount, by) => {
        const n = [...prev];
        n[row] = newCount;
        const dir = by === 'you' ? 'down' : 'up';
        const made = [];
        const removed = prev[row] - newCount;
        for (let k = 0; k < removed; k += 1) { gid.current += 1; made.push({ id: gid.current, r: row, dir }); }
        setGhosts((gs) => [...gs, ...made]);
        const ids = made.map((m) => m.id);
        const t = setTimeout(() => setGhosts((gs) => gs.filter((g) => !ids.includes(g.id))), 480);
        timers.current.push(t);
        return n;
    }, []);

    const finish = useCallback((youWin) => {
        setTurn('over');
        setResult(youWin ? 'win' : 'loss');
        setHistory((h) => { const nh = [...h, youWin ? 'w' : 'l'].slice(-12); saveHistory(nh); return nh; });
        if (youWin) { clink(660, 0.1, 0.09); const t = setTimeout(() => clink(990, 0.16, 0.08), 110); timers.current.push(t); }
        else clink(150, 0.42, 0.1);
    }, [clink]);

    // 컴퓨터 차례 진행.
    const runCpu = useCallback((afterYou) => {
        const think = setTimeout(() => {
            const mv = cpuMove(afterYou);
            if (!mv) { setTurn('you'); return; }
            const newCount = afterYou[mv.row] - mv.take;
            clink(300 + Math.random() * 60, 0.09, 0.07);
            setCounts((prev) => applyTake(prev, mv.row, newCount, 'cpu'));
            const next = [...afterYou]; next[mv.row] = newCount;
            if (next.every((c) => c === 0)) { const t = setTimeout(() => finish(true), 220); timers.current.push(t); }
            else setTurn('you');
        }, 560 + Math.random() * 320);
        timers.current.push(think);
    }, [applyTake, clink, finish]);

    // 내가 (row, i) 를 누르면 그 돌부터 끝까지 가져간다 → row 는 i 톨만 남는다.
    const take = useCallback((row, i) => {
        if (turn !== 'you') return;
        setHover(null);
        clink(380 + Math.random() * 60, 0.08, 0.08);
        setCounts((prev) => applyTake(prev, row, i, 'you'));
        const after = [...counts]; after[row] = i;
        if (after.every((c) => c === 0)) { finish(false); return; } // 마지막 톨을 내가 쥠 → 패
        setTurn('cpu');
        runCpu(after);
    }, [turn, counts, applyTake, clink, finish, runCpu]);

    const newBoard = useCallback((s) => {
        clearTimers();
        setGhosts([]);
        setSeed(s);
        setCounts(genPosition(s));
        setResult(null);
        setHover(null);
        setTurn('you');
    }, [clearTimers]);

    const onNext = useCallback(() => { clink(520, 0.07, 0.06); newBoard((seed + 1) >>> 0); }, [seed, newBoard, clink]);
    const onRetry = useCallback(() => { clink(440, 0.07, 0.06); newBoard(seed); }, [seed, newBoard, clink]);

    const totalLeft = counts.reduce((a, b) => a + b, 0);
    const lastStone = turn !== 'over' && totalLeft === 1; // 딱 한 톨 남음 = 쥐면 지는 톨

    return (
        <LabShell
            title="DWINDLE"
            eyebrow="take stones, but never the last"
            subtitle={'// 번갈아 돌을 거둬가되 마지막 한 톨을 쥐면 지는 돌 가져가기 대결 — 돌을 눌러 그 자리부터 줄 끝까지 가져간다'}
            path="dwindle"
        >
            <section className="dw-wrap" aria-label="돌 가져가기 대결">
                {/* 전적: 이긴 판은 채운 돌(朱), 진 판은 빈 돌 — 숫자 없이 점으로만 */}
                <div className="dw-hud" aria-hidden="true">
                    <span className="dw-side cpu" data-on={turn === 'cpu'}>컴퓨터</span>
                    <span className="dw-marks">
                        {history.length === 0
                            ? <span className="dw-empty">— 첫 판 —</span>
                            : history.map((m, idx) => <i key={idx} className={`dw-mark ${m === 'w' ? 'win' : 'loss'}`} />)}
                    </span>
                    <span className="dw-side you" data-on={turn === 'you'}>나</span>
                </div>

                {/* 바둑판 — 위=컴퓨터 통, 아래=나의 통. 차례인 쪽이 朱로 깨어난다. */}
                <div className={`dw-board turn-${turn} ${result ? `res-${result}` : ''}`}>
                    <div className="dw-tray top" data-on={turn === 'cpu'} aria-hidden="true" />

                    <div className="dw-rows">
                        {counts.map((c, r) => (
                            <div className="dw-row" key={r}>
                                {Array.from({ length: c }).map((_, i) => {
                                    const targeted = turn === 'you' && hover && hover.r === r && i >= hover.i;
                                    const doomed = lastStone && c === 1 && i === 0;
                                    return (
                                        <button
                                            type="button"
                                            key={i}
                                            className={`dw-stone${targeted ? ' target' : ''}${doomed ? ' doomed' : ''}`}
                                            disabled={turn !== 'you'}
                                            onMouseEnter={() => turn === 'you' && setHover({ r, i })}
                                            onMouseLeave={() => setHover(null)}
                                            onFocus={() => turn === 'you' && setHover({ r, i })}
                                            onBlur={() => setHover(null)}
                                            onClick={() => take(r, i)}
                                            aria-label={`${r + 1}번째 줄에서 여기부터 끝까지 가져가기`}
                                        />
                                    );
                                })}
                                {ghosts.filter((g) => g.r === r).map((g) => (
                                    <span key={g.id} className={`dw-stone ghost ${g.dir}`} aria-hidden="true" />
                                ))}
                            </div>
                        ))}
                    </div>

                    <div className="dw-tray bottom" data-on={turn === 'you'} aria-hidden="true" />

                    {turn === 'you' && !result && (
                        <p className="dw-hint" aria-live="polite">
                            {lastStone ? '이 한 톨은 쥐면 진다' : '돌을 눌러 그 자리부터 줄 끝까지 가져간다'}
                        </p>
                    )}
                </div>

                {result && (
                    <div className={`dw-verdict dw-${result}`} role="status">
                        <span className="dw-vtag">{result === 'win' ? 'computer took the last' : 'you took the last'}</span>
                        <h2 className="dw-vhead">{result === 'win' ? '이겼다' : '졌다'}</h2>
                        <p className="dw-vsub">
                            {result === 'win'
                                ? '컴퓨터가 마지막 한 톨을 쥐었다 — 끝내기를 먼저 읽었다.'
                                : '마지막 한 톨을 당신이 쥐었다 — 이 판은 당신이 이길 수 있던 자리였다.'}
                        </p>
                        <div className="dw-btns">
                            <button type="button" className="dw-btn ghost" onClick={onRetry}>같은 판 다시</button>
                            <button type="button" className="dw-btn" onClick={onNext}>새 판</button>
                        </div>
                    </div>
                )}

                <p className="dw-legend" aria-hidden="true">
                    돌을 눌러 그 자리부터 줄 끝까지 가져간다 · 번갈아 거둔다 · 마지막 한 톨을 쥔 쪽이 진다
                </p>

                <ReadBlock />
            </section>
        </LabShell>
    );
};

// 본문 — 미제르 님, 숫자 없는 끝내기, seed 결정론.
const ReadBlock = () => (
    <section className="dw-read">
        <h3>마지막 한 톨을 쥐면 지는, 거꾸로 된 돌 가져가기</h3>
        <p>
            여러 줄로 돌이 놓여 있다. 두 사람이 번갈아, <b>한 줄을 골라 원하는 만큼</b> 거둬간다 —
            한 톨이든 그 줄 전부든. 단 규칙이 뒤집혀 있다. 많이 가져간 사람이 이기는 게 아니라,
            <b>마지막 남은 한 톨을 쥐는 사람이 진다.</b> 그래서 끝으로 갈수록 서로 그 마지막 톨을
            상대에게 떠넘기려 한다. 이게 ‘미제르(misère) 님 게임’이다.
        </p>
        <p>
            보통 님 게임은 각 줄의 돌 수를 이진수로 바꿔 모두 <b>XOR(배타적 논리합)</b> 한 값,
            이른바 ‘님섬’을 0으로 만드는 쪽이 이긴다. 그런데 미제르는 끝내기가 다르다. 줄이 전부
            한 톨짜리만 남는 순간부터는 규칙이 뒤집혀, <b>한 톨짜리 줄의 수가 홀수면 지금 둘 사람이
            진다.</b> 그래서 컴퓨터는 거의 끝까지는 보통 님처럼 님섬을 0으로 맞추다가, 마지막
            한 톨짜리들만 남기 직전에 ‘홀수로 떨궈두는’ 수로 갈아탄다. 그 전환을 정확히 두도록 짜
            두어서, <b>이길 수 있는 자리에서 컴퓨터는 절대 지지 않는다.</b>
        </p>
        <p>
            여기엔 눈금도 숫자도 없다. 돌 개수는 눈으로 셀 수 있어도, 그걸 이진수로 바꿔 머릿속에서
            XOR 하는 건 사람 손에 잘 안 잡힌다. 그래서 이 판은 늘 <b>당신이 먼저 두면 이길 수 있는
            자리</b>로 깔리는데도, 한 수만 어긋나면 컴퓨터가 그 틈을 물고 끝까지 놓지 않는다.
            “분명 이길 수 있다는데 왜 자꾸 지지” — 그 감각을 숫자 없이 돌로만 겪어 보라고 만든 판이다.
        </p>
        <p className="dw-disc">
            * 초기 돌 배치는 그날의 <b>seed</b> 하나에서 결정된다 — 같은 날 열면 같은 판이다.
            ‘새 판’은 seed를 하나 올려 다른 배치를 깔고(역시 당신이 이길 수 있는 자리만 고른다),
            ‘같은 판 다시’는 방금 그 배치를 그대로 다시 세운다. 전적은 위쪽에 이긴 판은 채운 돌,
            진 판은 빈 돌로만 남고 이 브라우저에만 저장된다.
        </p>
    </section>
);

export default Dwindle;
