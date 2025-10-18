// --- Helpers ---
function $(id) {
    return document.getElementById(id);
}

function createProcessInputs(n) {
    let html = `<table>
        <thead>
            <tr>
                <th>PID</th>
                <th>Burst Time</th>
                <th>Arrival Time</th>
                <th>Priority</th>
            </tr>
        </thead>
        <tbody>`;
    for (let i = 1; i <= n; i++) {
        html += `<tr>
            <td>P${i}</td>
            <td><input type="number" id="bt${i}" min="1" value="${2 + (i % 5)}"></td>
            <td><input type="number" id="at${i}" min="0" value="${i - 1}"></td>
            <td><input type="number" id="pr${i}" min="1" value="${i}"></td>
        </tr>`;
    }
    html += `</tbody></table>`;
    $('processTable').innerHTML = html;
}

function readProcesses(n) {
    const procs = [];
    for (let i = 1; i <= n; i++) {
        procs.push({
            id: `P${i}`,
            bt: parseInt($(`bt${i}`).value, 10) || 0,
            at: parseInt($(`at${i}`).value, 10) || 0,
            pr: parseInt($(`pr${i}`).value, 10) || 0,
            rt: null // remaining time for RR
        });
    }
    return procs;
}

function computeTimes(processes, completionMap) {
    const table = processes.map(p => {
        const ct = completionMap[p.id];
        const tat = ct - p.at;
        const wt = tat - p.bt;
        return { id: p.id, at: p.at, bt: p.bt, pr: p.pr, ct, tat, wt };
    });
    const avgWT = table.reduce((s, t) => s + t.wt, 0) / table.length || 0;
    const avgTAT = table.reduce((s, t) => s + t.tat, 0) / table.length || 0;
    return { table, avgWT, avgTAT };
}

// --- Scheduling Algorithms ---

// FCFS
function simulateFCFS(processes) {
    processes.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    let time = 0;
    const gantt = [];
    const completion = {};
    for (const p of processes) {
        if (time < p.at) {
            gantt.push({ id: 'Idle', start: time, end: p.at });
            time = p.at;
        }
        gantt.push({ id: p.id, start: time, end: time + p.bt });
        time += p.bt;
        completion[p.id] = time;
    }
    return { gantt, completion };
}

// SJF non-preemptive
function simulateSJF(processes) {
    const procs = processes.map(p => ({ ...p }));
    let time = 0;
    const ready = [];
    const gantt = [];
    const completion = {};
    let remaining = procs.length;

    while (remaining > 0) {
        procs.forEach(p => {
            if (p.at <= time && !p.added && !completion[p.id]) {
                ready.push(p);
                p.added = true;
            }
        });

        if (ready.length === 0) {
            const next = procs.filter(p => !p.added && !completion[p.id])
                .reduce((a, b) => a.at < b.at ? a : b);
            if (!next) break;
            gantt.push({ id: 'Idle', start: time, end: next.at });
            time = next.at;
            procs.forEach(p => {
                if (p.at <= time && !p.added && !completion[p.id]) {
                    ready.push(p);
                    p.added = true;
                }
            });
        } else {
            ready.sort((a, b) => a.bt - b.bt || a.at - b.at);
            const p = ready.shift();
            gantt.push({ id: p.id, start: time, end: time + p.bt });
            time += p.bt;
            completion[p.id] = time;
            remaining--;
        }
    }
    return { gantt, completion };
}

// Priority non-preemptive
function simulatePriority(processes) {
    const procs = processes.map(p => ({ ...p }));
    let time = 0;
    const ready = [];
    const gantt = [];
    const completion = {};
    let remaining = procs.length;

    while (remaining > 0) {
        procs.forEach(p => {
            if (p.at <= time && !p.added && !completion[p.id]) {
                ready.push(p);
                p.added = true;
            }
        });

        if (ready.length === 0) {
            const next = procs.filter(p => !p.added && !completion[p.id])
                .reduce((a, b) => a.at < b.at ? a : b);
            if (!next) break;
            gantt.push({ id: 'Idle', start: time, end: next.at });
            time = next.at;
            procs.forEach(p => {
                if (p.at <= time && !p.added && !completion[p.id]) {
                    ready.push(p);
                    p.added = true;
                }
            });
        } else {
            ready.sort((a, b) => a.pr - b.pr || a.at - b.at);
            const p = ready.shift();
            gantt.push({ id: p.id, start: time, end: time + p.bt });
            time += p.bt;
            completion[p.id] = time;
            remaining--;
        }
    }
    return { gantt, completion };
}

// Round Robin
function simulateRR(processes, quantum) {
    const procs = processes.map(p => ({ ...p, rt: p.bt }));
    let time = 0;
    const queue = [];
    const gantt = [];
    const completion = {};
    const arrived = {};

    procs.forEach(p => {
        if (p.at <= 0) {
            queue.push(p);
            arrived[p.id] = true;
        }
    });

    if (queue.length === 0) {
        const nextAt = Math.min(...procs.map(p => p.at));
        gantt.push({ id: 'Idle', start: time, end: nextAt });
        time = nextAt;
        procs.forEach(p => {
            if (p.at <= time && !arrived[p.id]) {
                queue.push(p);
                arrived[p.id] = true;
            }
        });
    }

    while (queue.length > 0) {
        const p = queue.shift();
        const run = Math.min(quantum, p.rt);
        if (time < p.at) {
            gantt.push({ id: 'Idle', start: time, end: p.at });
            time = p.at;
        }
        gantt.push({ id: p.id, start: time, end: time + run });
        time += run;
        p.rt -= run;

        procs.forEach(pp => {
            if (pp.at <= time && !arrived[pp.id] && pp.rt > 0) {
                queue.push(pp);
                arrived[pp.id] = true;
            }
        });

        if (p.rt > 0) queue.push(p);
        else completion[p.id] = time;

        const unfinished = procs.filter(x => !completion[x.id]);
        if (queue.length === 0 && unfinished.length > 0) {
            const nextAt = Math.min(...unfinished.map(x => x.at));
            if (time < nextAt) {
                gantt.push({ id: 'Idle', start: time, end: nextAt });
                time = nextAt;
            }
            unfinished.forEach(pp => {
                if (pp.at <= time && !arrived[pp.id] && pp.rt > 0) {
                    queue.push(pp);
                    arrived[pp.id] = true;
                }
            });
        }
    }

    procs.forEach(p => { if (!completion[p.id]) completion[p.id] = time; });
    return { gantt, completion };
}

// --- UI Functions ---
function showResultsAndDraw(processes, ganttSegments, completionMap, animated) {
    const algoLabel = $('algoNameLabel');
    const selectedAlgo = $('algorithm').value.toUpperCase();
    algoLabel.textContent = `Algorithm: ${selectedAlgo}`;

    const { table, avgWT, avgTAT } = computeTimes(processes, completionMap);

    let html = `<h3>Results</h3>`;
    html += `<table style="margin:auto;">
        <thead>
            <tr>
                <th>PID</th><th>Arrival</th><th>Burst</th><th>Priority</th>
                <th>Completion</th><th>TAT</th><th>WT</th>
            </tr>
        </thead>
        <tbody>`;
    table.forEach(r => {
        html += `<tr>
            <td>${r.id}</td><td>${r.at}</td><td>${r.bt}</td><td>${r.pr}</td>
            <td>${r.ct}</td><td>${r.tat}</td><td>${r.wt}</td>
        </tr>`;
    });
    html += `</tbody></table>`;
    html += `<p style="margin-top:8px;">
        Average Waiting Time: <strong>${avgWT.toFixed(2)}</strong> &nbsp;&nbsp;
        Average Turnaround Time: <strong>${avgTAT.toFixed(2)}</strong>
    </p>`;
    $('result').innerHTML = html;

    drawGanttAnimated(ganttSegments, animated);
}

// --- Draw Gantt Chart ---
function drawGanttAnimated(segments, animated = true) {
    const canvas = $('ganttChart');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const minStart = Math.min(...segments.map(s => s.start));
    const maxEnd = Math.max(...segments.map(s => s.end));
    const total = Math.max(1, maxEnd - minStart);

    const left = 40, top = 30, height = 50;
    const usableWidth = canvas.width - left - 40;
    const pxPerUnit = usableWidth / total;

    const items = segments.map(s => ({ ...s, x: left + (s.start - minStart) * pxPerUnit, w: Math.max(1, (s.end - s.start) * pxPerUnit) }));

    const timeLabelDiv = $('currentTimeLabel');

    if (!animated) {
        items.forEach(seg => drawSegmentStatic(ctx, seg, top, height));
        const last = items[items.length - 1];
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--muted');
        ctx.fillText(last.end, last.x + last.w, top + height + 20);
        if (timeLabelDiv) timeLabelDiv.textContent = `Time: ${maxEnd}`;
        return;
    }

    let currentTime = minStart;

    function step() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        items.forEach(seg => {
            if (currentTime >= seg.start) {
                const progress = Math.min(seg.w, (currentTime - seg.start) * pxPerUnit);
                drawSegmentAnimated(ctx, seg, progress, top, height);
            }
        });

        const lineX = left + (currentTime - minStart) * pxPerUnit;
        ctx.strokeStyle = "red";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lineX, top - 10);
        ctx.lineTo(lineX, top + height + 10);
        ctx.stroke();

        if (timeLabelDiv) timeLabelDiv.textContent = `Time: ${currentTime.toFixed(1)}`;

        items.forEach(seg => {
            ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--muted');
            if (seg.start <= currentTime) {
                ctx.fillText(seg.start, seg.x, top + height + 20);
            }
        });

        currentTime += 0.1;

        if (currentTime <= maxEnd) setTimeout(step, 50);
        else {
            const last = items[items.length - 1];
            ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--muted');
            ctx.fillText(last.end, last.x + last.w, top + height + 20);
            if (timeLabelDiv) timeLabelDiv.textContent = `Time: ${maxEnd}`;
        }
    }
    step();
}

// Helper functions to draw segments
function drawSegmentStatic(ctx, seg, top, height) {
    ctx.fillStyle = seg.id === 'Idle' ? "#b0b0b0" : getColor(seg.id);
    ctx.fillRect(seg.x, top, seg.w, height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText(seg.id, seg.x + seg.w / 2, top + height / 2 + 5);
}

function drawSegmentAnimated(ctx, seg, width, top, height) {
    ctx.fillStyle = seg.id === 'Idle' ? "#b0b0b0" : getColor(seg.id);
    ctx.fillRect(seg.x, top, width, height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText(seg.id, seg.x + width / 2, top + height / 2 + 5);
}

function getColor(id) {
    const code = id.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
    const hue = (code * 37) % 360;
    return `hsl(${hue} 85% 45%)`;
}

// --- UI Event Wiring ---
window.addEventListener('load', () => {
    createProcessInputs(4);

    $('genBtn').addEventListener('click', () => {
        const n = parseInt($('numProcess').value, 10) || 1;
        createProcessInputs(n);
    });

    $('algorithm').addEventListener('change', (e) => {
        $('quantumDiv').style.display = e.target.value === 'rr' ? 'block' : 'none';
    });

    $('simulateBtn').addEventListener('click', () => {
        const n = parseInt($('numProcess').value, 10) || 1;
        const procs = readProcesses(n);
        const algo = $('algorithm').value;
        const animate = $('animate').checked;

        let result;
        if (algo === 'fcfs') result = simulateFCFS(procs);
        else if (algo === 'sjf') result = simulateSJF(procs);
        else if (algo === 'priority') result = simulatePriority(procs);
        else if (algo === 'rr') result = simulateRR(procs, parseInt($('quantum').value, 10) || 1);
        else result = simulateFCFS(procs);

        showResultsAndDraw(procs, result.gantt, result.completion, animate);

        document.getElementById('resultSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const toggle = $('darkToggle');
    const modeLabel = $('modeLabel');

    if (localStorage.getItem("theme") === "dark") {
        document.body.classList.add("dark");
        toggle.checked = true;
        modeLabel.textContent = "Light Mode ☀️";
    }

    toggle.addEventListener("change", () => {
        if (toggle.checked) {
            document.body.classList.add("dark");
            modeLabel.textContent = "Light Mode ☀️";
            localStorage.setItem("theme", "dark");
        } else {
            document.body.classList.remove("dark");
            modeLabel.textContent = "Dark Mode 🌙";
            localStorage.setItem("theme", "light");
        }
    });
});
