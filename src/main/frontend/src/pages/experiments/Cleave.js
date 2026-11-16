import React, { useMemo, useRef, useState } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Cleave.css';

// CLEAVE — 띄어 읽기가 가르는 이야기
//   (말과 글자 × 분기 서사 × 타이포그래피가 인터랙션 × 소리가 반드시 있어야 한다)
//
//   소재: 한국어 띄어쓰기 중의성. 같은 글자열이 띄어 읽기에 따라 전혀 다른 뜻이 된다
//         — "오늘밤나무사온다"는 "오늘 밤나무 사온다"도 "오늘밤 나무 사온다"도 된다.
//         그 "어디서 띄느냐"가 곧 이야기의 갈림길이 된다.
//   형식: 분기 서사 — 메뉴에서 고르는 게 아니라, 글자열을 "어떻게 읽느냐"가 선택이다.
//   기술: 타이포그래피가 인터랙션 — 원고지 칸 사이를 띄우면(∨ 교정부호) 칸이 밀려 움직이고,
//         띄운 모양이 유효한 한 읽기와 정확히 맞으면 그 읽기가 '확정'되며 다음 장면이 열린다.
//         Canvas도 rAF 물리도 아니다. 글자(칸) 자체가 조작 대상이고 CSS 트랜지션으로 움직인다.
//   제약: 소리가 반드시 있어야 한다 — 칸을 띄울 때 톡, 읽기가 확정될 때 두 음의 화음(갈래마다
//         음이 다르다), 결말에서 짧은 아르페지오. Web Audio로 합성한다.
//
//   도전("이게 될까"): 메뉴 없는 분기. "선택지"를 하나도 보여주지 않고, 글자 사이를 띄우는
//         행위만으로 서사가 갈라지게. 띄운 모양이 유효한 읽기와 맞는 순간(짧은 settle 뒤)
//         스스로 확정되어, 내가 고른 게 아니라 "그렇게 읽혀서" 이야기가 흘러가는 느낌을 노린다.

// ── 이야기 트리 ───────────────────────────────────────────────
//   각 노드: 한 줄의 띄어쓰기 없는 글자열 + 유효한 두 읽기(parse).
//   parse.spaces = 띄어쓰기가 들어가는 '틈'의 인덱스 집합(틈 i = 음절 i 와 i+1 사이).
//   띄운 틈 집합이 한 parse 의 spaces 와 '정확히' 같으면 그 읽기로 확정된다.
const STORY = {
    s1: {
        raw: '오늘밤나무사온다',
        parses: [
            {
                spaces: [1, 4], chunks: ['오늘', '밤나무', '사온다'],
                gloss: '오늘 · 밤나무(한 그루)', branch: 'L',
                line: '낮에 밤나무 한 그루를 사 와 마당에 심었다.', next: 's2tree',
            },
            {
                spaces: [2, 4], chunks: ['오늘밤', '나무', '사온다'],
                gloss: '오늘 밤 · 나무(장작)', branch: 'R',
                line: '밤이 되자 땔 나무를 한 짐 사 왔다.', next: 's2night',
            },
        ],
    },
    s2tree: {
        raw: '작은아버지가오셨다',
        parses: [
            {
                spaces: [1, 5], chunks: ['작은', '아버지가', '오셨다'],
                gloss: '작은(키 작은) · 아버지', branch: 'L',
                line: '밤나무 아래, 키 작은 아버지가 말없이 서 계셨다.', next: null, ending: '그림자',
            },
            {
                spaces: [5], chunks: ['작은아버지가', '오셨다'],
                gloss: '작은아버지 = 삼촌', branch: 'R',
                line: '작은아버지가 떨어진 밤 한 톨을 주워 주머니에 넣으셨다.', next: null, ending: '손님',
            },
        ],
    },
    s2night: {
        raw: '나물좀다오',
        parses: [
            {
                spaces: [0, 1, 2], chunks: ['나', '물', '좀', '다오'],
                gloss: '나 · 물(을)', branch: 'L',
                line: '불을 피우다 목이 타, 나 물 좀 달라 했다.', next: null, ending: '갈증',
            },
            {
                spaces: [1, 2], chunks: ['나물', '좀', '다오'],
                gloss: '나물(반찬)', branch: 'R',
                line: '장작불에 밥을 안치고, 나물 좀 무쳐 달라 했다.', next: null, ending: '저녁상',
            },
        ],
    },
};

const ENDINGS = {
    그림자: '키와 사람을 가르는 건 한 칸이었다.',
    손님: '한 칸이 가족을 바꾼다.',
    갈증: '붙여 읽으면 반찬, 띄어 읽으면 목마름.',
    저녁상: '띄우지 않았을 뿐인데 상이 차려졌다.',
};

const key = (arr) => [...arr].sort((a, b) => a - b).join(',');

// ── Web Audio: 아주 작은 합성기 (지연 초기화) ─────────────────
let AC = null;
const ctx = () => {
    if (!AC) {
        const ACtor = window.AudioContext || window.webkitAudioContext;
        if (ACtor) AC = new ACtor();
    }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
};
const blip = (freq, dur, type, gain) => {
    const ac = ctx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
};
const sndTick = () => blip(300, 0.05, 'square', 0.05);
const sndLock = (branch) => {
    // 갈래마다 음이 다르다 — L은 밝게(완전5도 위), R은 낮게.
    const root = branch === 'L' ? 523.25 : 392.0; // C5 / G4
    blip(root, 0.36, 'triangle', 0.11);
    setTimeout(() => blip(root * 1.5, 0.42, 'sine', 0.09), 70);
};
const sndEnd = () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        setTimeout(() => blip(f, 0.5, 'sine', 0.09), i * 110),
    );
};

const Cleave = () => {
    const [nodeId, setNodeId] = useState('s1');
    const [spaces, setSpaces] = useState([]);   // 띄운 틈 인덱스 배열
    const [locked, setLocked] = useState(null);  // 확정된 parse
    const [settling, setSettling] = useState(null); // settle 중인 parse (확정 직전)
    const [story, setStory] = useState([]);       // 누적된 서사 줄
    const [ending, setEnding] = useState(null);
    const settleTimer = useRef(null);

    const node = STORY[nodeId];
    const syl = useMemo(() => [...node.raw], [node.raw]);

    // 현재 띄운 모양이 유효한 읽기와 정확히 맞는가?
    const matchParse = (sp) => {
        const k = key(sp);
        return node.parses.find((p) => key(p.spaces) === k) || null;
    };

    const clearSettle = () => {
        if (settleTimer.current) {
            clearTimeout(settleTimer.current);
            settleTimer.current = null;
        }
        setSettling(null);
    };

    const toggleGap = (i) => {
        if (locked || ending) return;
        sndTick();
        setSpaces((prev) => {
            const has = prev.includes(i);
            const nextSp = has ? prev.filter((x) => x !== i) : [...prev, i];
            clearSettle();
            const p = matchParse(nextSp);
            if (p) {
                // 맞았다 — 바로 확정하지 않고 짧게 'settle'(읽는 중)한 뒤 확정.
                // 그 사이 다른 틈을 건드리면 취소되어, 실수로 확정되지 않는다.
                setSettling(p);
                settleTimer.current = setTimeout(() => lockIn(p), 620);
            }
            return nextSp;
        });
    };

    const lockIn = (p) => {
        settleTimer.current = null;
        setSettling(null);
        setLocked(p);
        sndLock(p.branch);
        const nextStory = [...story, { chunks: p.chunks, gloss: p.gloss, line: p.line }];
        setTimeout(() => {
            if (p.next) {
                setStory(nextStory);
                setNodeId(p.next);
                setSpaces([]);
                setLocked(null);
            } else {
                setStory(nextStory);
                setEnding(p.ending);
                sndEnd();
            }
        }, 1150);
    };

    const reset = () => {
        clearSettle();
        setSpaces([]);
        setLocked(null);
    };

    const restart = () => {
        clearSettle();
        setNodeId('s1');
        setSpaces([]);
        setLocked(null);
        setEnding(null);
        setStory([]);
    };

    // 칸 렌더 — 음절 칸과 '틈'을 번갈아. 띄운 틈은 빈 원고지 칸(∨)이 되어 뒤 칸을 민다.
    const cells = [];
    const active = locked || settling;
    syl.forEach((ch, i) => {
        // 이 음절이 속한 chunk 경계 여부 (확정/settle 시 chunk 글로우)
        cells.push(
            <span
                key={`s${i}`}
                className={`cl-cell${active ? ' lit' : ''}`}
            >
                {ch}
            </span>,
        );
        if (i < syl.length - 1) {
            const on = spaces.includes(i);
            cells.push(
                <button
                    key={`g${i}`}
                    type="button"
                    className={`cl-gap${on ? ' spaced' : ''}`}
                    onClick={() => toggleGap(i)}
                    disabled={!!locked || !!ending}
                    aria-label={on ? '붙이기' : '띄우기'}
                >
                    <span className="mark">∨</span>
                </button>,
            );
        }
    });

    return (
        <LabShell
            title="Cleave"
            subtitle="띄어 읽기가 가르는 이야기"
            eyebrow="말과 글자 · 띄어쓰기 중의성"
            path="cleave"
        >
            <div className="cl-wrap" data-phase={ending ? 'end' : locked ? 'lock' : 'play'}>
                {!ending && (
                    <>
                        <p className="cl-hint">
                            {settling
                                ? '…읽는 중'
                                : '글자 사이를 눌러 띄우면, 읽히는 대로 이야기가 흐른다'}
                        </p>

                        <div className={`cl-stage${active ? ' lit' : ''}`}>
                            <div className="cl-paper">{cells}</div>
                        </div>

                        {active && (
                            <div className={`cl-read b-${active.branch}`}>
                                <span className="cl-chunks">
                                    {active.chunks.map((c, i) => (
                                        <span key={i} className="cl-chunk">{c}</span>
                                    ))}
                                </span>
                                <span className="cl-gloss">{active.gloss}</span>
                            </div>
                        )}

                        <div className="cl-tools">
                            <button
                                type="button"
                                className="cl-btn"
                                onClick={reset}
                                disabled={spaces.length === 0 || !!locked}
                            >
                                붙이기 ⌫
                            </button>
                            <span className="cl-step">
                                {nodeId === 's1' ? '첫 줄' : '다음 줄'}
                            </span>
                        </div>
                    </>
                )}

                {/* 지금까지 읽어 내려온 서사 */}
                {story.length > 0 && !ending && (
                    <ol className="cl-trace">
                        {story.map((s, i) => (
                            <li key={i}>{s.line}</li>
                        ))}
                    </ol>
                )}

                {ending && (
                    <div className="cl-ending">
                        <ol className="cl-trace final">
                            {story.map((s, i) => (
                                <li key={i}>{s.line}</li>
                            ))}
                        </ol>
                        <div className="cl-card">
                            <span className="cl-card-kicker">{'― 결말 ―'}</span>
                            <strong className="cl-card-title">{ending}</strong>
                            <span className="cl-card-sub">{ENDINGS[ending]}</span>
                        </div>
                        <button type="button" className="cl-btn big" onClick={restart}>
                            다시 읽기
                        </button>
                    </div>
                )}
            </div>
        </LabShell>
    );
};

export default Cleave;
