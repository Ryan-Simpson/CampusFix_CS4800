"""Draws the Agentic AI UML and architecture diagrams for CampusFix.

Run from anywhere:  python Deliverables/Agentic_AI/make_diagrams.py
Writes PDF (for the documents) and PNG (for quick viewing) into ./assets/.
Same tool as the original diagrams in Deliverables/assets (matplotlib).
"""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Ellipse, FancyArrowPatch, FancyBboxPatch, Polygon, Rectangle

OUT = Path(__file__).resolve().parent / "assets"
OUT.mkdir(exist_ok=True)

INK = "#111111"
GREY = "#8a8a8a"
INCLUDE = "#1f5f8b"
EXTEND = "#b8540f"
DECISION_FILL = "#fdf1e2"
NEW_FILL = "#e6f0fa"
NEW_EDGE = "#1f5f8b"
OLD_FILL = "#f1f1f1"
GATE_FILL = "#fde8e8"
GATE_EDGE = "#a33030"
FONT = 8.6


class Node:
    def __init__(self, x, y, w, h):
        self.x, self.y, self.w, self.h = x, y, w, h

    @property
    def l(self):
        return (self.x - self.w / 2, self.y)

    @property
    def r(self):
        return (self.x + self.w / 2, self.y)

    @property
    def t(self):
        return (self.x, self.y + self.h / 2)

    @property
    def b(self):
        return (self.x, self.y - self.h / 2)


class Canvas:
    def __init__(self, width_in, height_in, units_w=100):
        self.fig = plt.figure(figsize=(width_in, height_in))
        self.ax = self.fig.add_axes([0, 0, 1, 1])
        self.W = units_w
        self.H = units_w * height_in / width_in
        self.ax.set_xlim(0, self.W)
        self.ax.set_ylim(0, self.H)
        self.ax.set_aspect("equal")
        self.ax.axis("off")

    # ---------- shapes ----------
    def text(self, x, y, s, size=FONT, **kw):
        kw.setdefault("ha", "center")
        kw.setdefault("va", "center")
        self.ax.text(x, y, s, fontsize=size, color=kw.pop("color", INK), zorder=6, **kw)

    def action(self, x, y, s, w=13, h=4.6, fill="white", edge=INK, lw=1.1, size=FONT, ls="-"):
        self.ax.add_patch(FancyBboxPatch((x - w / 2, y - h / 2), w, h, boxstyle="round,pad=0,rounding_size=0.9",
                                         fc=fill, ec=edge, lw=lw, ls=ls, zorder=4))
        self.text(x, y, s, size=size)
        return Node(x, y, w, h)

    def box(self, x, y, s, w, h, fill="white", edge=INK, lw=1.1, size=FONT, ls="-", weight="normal", round_=0.5):
        self.ax.add_patch(FancyBboxPatch((x - w / 2, y - h / 2), w, h, boxstyle=f"round,pad=0,rounding_size={round_}",
                                         fc=fill, ec=edge, lw=lw, ls=ls, zorder=3))
        if s:
            self.text(x, y, s, size=size, weight=weight)
        return Node(x, y, w, h)

    def decision(self, x, y, s, w=9, h=6, size=FONT - 0.8):
        pts = [(x, y + h / 2), (x + w / 2, y), (x, y - h / 2), (x - w / 2, y)]
        self.ax.add_patch(Polygon(pts, closed=True, fc=DECISION_FILL, ec=INK, lw=1.1, zorder=4))
        self.text(x, y, s, size=size)
        return Node(x, y, w, h)

    def start(self, x, y, r=1.0):
        self.ax.add_patch(Circle((x, y), r, fc=INK, ec=INK, zorder=4))
        return Node(x, y, 2 * r, 2 * r)

    def end(self, x, y, r=1.1):
        self.ax.add_patch(Circle((x, y), r, fc="white", ec=INK, lw=1.3, zorder=4))
        self.ax.add_patch(Circle((x, y), r * 0.6, fc=INK, ec=INK, zorder=5))
        return Node(x, y, 2 * r, 2 * r)

    def connector(self, x, y, label, r=1.1):
        self.ax.add_patch(Circle((x, y), r, fc="white", ec=INK, lw=1.1, zorder=4))
        self.text(x, y, label, size=FONT - 0.6, weight="bold")
        return Node(x, y, 2 * r, 2 * r)

    def usecase(self, x, y, s, w=16, h=5.6, new=True, size=FONT):
        fill, edge, col = (NEW_FILL, NEW_EDGE, INK) if new else (OLD_FILL, GREY, "#555555")
        self.ax.add_patch(Ellipse((x, y), w, h, fc=fill, ec=edge, lw=1.3 if new else 1.0, zorder=4))
        self.text(x, y, s, size=size, color=col)
        return Node(x, y, w, h)

    def stick(self, x, y, label, s=1.0):
        a = self.ax
        a.add_patch(Circle((x, y + 2.6 * s), 0.9 * s, fc="white", ec=INK, lw=1.3, zorder=4))
        a.plot([x, x], [y + 1.7 * s, y - 0.8 * s], color=INK, lw=1.3)
        a.plot([x - 1.6 * s, x + 1.6 * s], [y + 0.9 * s, y + 0.9 * s], color=INK, lw=1.3)
        a.plot([x, x - 1.3 * s], [y - 0.8 * s, y - 2.8 * s], color=INK, lw=1.3)
        a.plot([x, x + 1.3 * s], [y - 0.8 * s, y - 2.8 * s], color=INK, lw=1.3)
        self.text(x, y - 4.3 * s, label, size=FONT, weight="bold")
        return Node(x, y, 3.4 * s, 6 * s)

    def sysactor(self, x, y, stereo, name, w=12, h=5):
        self.box(x, y, None, w, h, fill="#eef1f4", edge=INK)
        self.text(x, y + 0.9, stereo, size=FONT - 1, style="italic")
        self.text(x, y - 0.9, name, size=FONT, weight="bold")
        return Node(x, y, w, h)

    # ---------- lines ----------
    def flow(self, pts, label=None, at=0, dx=0.6, dy=0.7, color=INK, ls="-", head="-|>", lw=1.1,
             lsize=FONT - 1, lcolor=None, ha="left", arrow=True):
        """Polyline through pts, arrowhead on the last segment. Label near pts[at]."""
        pts = [tuple(p) for p in pts]
        for p, q in zip(pts[:-2], pts[1:-1]):
            self.ax.plot([p[0], q[0]], [p[1], q[1]], color=color, lw=lw, ls=ls, zorder=2, solid_capstyle="butt")
        p, q = pts[-2], pts[-1]
        if arrow:
            self.ax.add_patch(FancyArrowPatch(p, q, arrowstyle=head, mutation_scale=11, color=color, lw=lw,
                                              ls=ls, zorder=3, shrinkA=0, shrinkB=0))
        else:
            self.ax.plot([p[0], q[0]], [p[1], q[1]], color=color, lw=lw, ls=ls, zorder=2)
        if label:
            x, y = pts[at]
            self.text(x + dx, y + dy, label, size=lsize, color=lcolor or color, ha=ha, style="italic")

    def assoc(self, p, q):
        self.ax.plot([p[0], q[0]], [p[1], q[1]], color=INK, lw=1.0, zorder=2)

    def lanes(self, names, xs, top, bottom, title=None, header_h=3.2):
        a = self.ax
        a.add_patch(Rectangle((xs[0], bottom), xs[-1] - xs[0], top - bottom, fc="none", ec=INK, lw=1.4, zorder=1))
        a.plot([xs[0], xs[-1]], [top - header_h, top - header_h], color=INK, lw=1.2, zorder=1)
        for i, n in enumerate(names):
            if i:
                a.plot([xs[i], xs[i]], [bottom, top], color="#9a9a9a", lw=0.9, ls=(0, (4, 3)), zorder=1)
            self.text((xs[i] + xs[i + 1]) / 2, top - header_h / 2, n, size=FONT + 0.6, weight="bold")
        if title:
            self.text((xs[0] + xs[-1]) / 2, top + 2.2, title, size=FONT + 3, weight="bold")

    def save(self, name):
        for ext in ("pdf", "png"):
            self.fig.savefig(OUT / f"{name}.{ext}", dpi=110 if ext == "png" else None)
        plt.close(self.fig)
        print("wrote", OUT / f"{name}.pdf")


# ======================================================================
# 1. Use case diagram
# ======================================================================
def use_case_diagram():
    c = Canvas(15.5, 11.4)
    ax = c.ax
    ax.add_patch(Rectangle((17, 9.5), 67, 62, fc="none", ec=INK, lw=1.5, zorder=1))
    c.text(50.5, 69.4, "CampusFix — Agentic AI Features", size=FONT + 3, weight="bold")

    c1, c2, c3 = 30, 51, 73
    uc01 = c.usecase(c1, 61, "Submit Facilities\nReport  (UC-01)", new=False)
    uc15 = c.usecase(c2, 61, "Run Agentic Triage\n(UC-15)")
    c.usecase(c3, 65.5, "Classify Report\n(UC-04)", new=False)
    c.usecase(c3, 57.5, "Route Work Order\n(UC-07)", new=False)
    c.usecase(c3, 49.5, "Detect Duplicate\nReport  (UC-05)", new=False)
    uc21 = c.usecase(c3, 41.5, "Fall Back to Rule-\nBased Triage (UC-21)")
    uc16 = c.usecase(c2, 48, "Ask Clarifying\nQuestion (UC-16)")
    uc17 = c.usecase(c1, 48, "Answer Clarifying\nQuestion (UC-17)")
    uc18 = c.usecase(c1, 33, "Review Agent\nProposal (UC-18)")
    uc11 = c.usecase(c2, 31, "Track SLA &\nEscalate Breach (UC-11)", new=False)
    uc19 = c.usecase(c3, 31, "Watch SLA Risk &\nRecommend (UC-19)")
    uc20 = c.usecase(c1 + 6, 17, "View Agent Trace\n(UC-20)")
    uc22 = c.usecase(c3, 22, "Configure Agent\nAutonomy (UC-22)")

    c.stick(7, 55.5, "Reporter\n(Student / Faculty / Staff)")
    c.stick(7, 26, "Facilities\nDispatcher")
    c.stick(93, 15.5, "Facilities\nManager")
    tri = c.sysactor(92.5, 61, "«agent»", "Triage Agent", w=13)
    wop = c.sysactor(92.5, 41.5, "«system»", "Work-Order Platform", w=13)
    sla = c.sysactor(92.5, 31, "«agent»", "SLA Watch Agent", w=13)

    c.assoc((9.2, 57), (uc01.l[0], uc01.y - 0.6))
    c.assoc((9.2, 55.5), (uc17.l[0] + 0.3, uc17.y + 0.6))
    c.assoc((9.2, 27.5), (uc18.l[0] + 0.2, uc18.y - 0.5))
    c.assoc((9.2, 26), (uc20.l[0] + 1.0, uc20.y + 1.2))
    c.assoc((91.0, 16.5), (uc22.r[0] - 0.4, uc22.y - 0.8))
    c.assoc((91.0, 15.5), (uc20.r[0], uc20.y))
    c.assoc(tri.l, uc15.r)
    c.assoc(wop.l, uc21.r)
    c.assoc(sla.l, uc19.r)

    inc = dict(color=INCLUDE, ls=(0, (5, 3)), head="->", lsize=FONT - 1.4)
    ext = dict(color=EXTEND, ls=(0, (5, 3)), head="->", lsize=FONT - 1.4)
    c.flow([uc01.r, uc15.l], "«include»", at=0, dx=0.2, dy=0.8, **inc)
    c.flow([(58.0, 62.6), (65.6, 65.0)], "«include»", at=0, dx=0.6, dy=1.9, **inc)
    c.flow([(58.0, 59.4), (65.6, 57.5)], "«include»", at=0, dx=2.0, dy=-1.6, **inc)
    c.flow([(65.4, 50.6), (57.0, 58.6)], "«extend» [possible duplicate]", at=0, dx=0.6, dy=2.3, **ext)
    c.flow([(65.9, 42.6), (55.2, 58.3)], "«extend»\n[model down /\ninvalid output]", at=0, dx=-4.3, dy=3.0,
           ha="right", **ext)
    c.flow([uc16.t, uc15.b], "«extend»\n[information missing]", at=0, dx=-0.6, dy=3.2, ha="right", **ext)
    c.flow([uc17.r, uc16.l], "«answers»", at=0, dx=0.4, dy=0.8, color=INK, ls=(0, (2, 2)), head="->",
           lsize=FONT - 1.4)
    c.flow([(36.6, 34.8), (40.5, 37.5), (40.5, 55), (44.4, 59.0)], "«extend»\n[gated action\nproposed]", at=1,
           dx=0.5, dy=1.8, **ext)
    c.flow([(37.8, 31.8), (40.5, 27), (69.5, 27), (71.4, 28.4)], "«extend» [gated action proposed]", at=1,
           dx=8, dy=-1.4, **ext)
    c.flow([uc19.l, uc11.r], "«extend»\n[75% of SLA]", at=0, dx=-4.6, dy=1.0, **ext)

    ly = 6.3
    c.assoc((18, ly), (22, ly))
    c.text(23, ly, "association", size=FONT - 1, ha="left")
    c.flow([(36, ly), (40, ly)], **inc)
    c.text(41, ly, "«include» — always performed", size=FONT - 1, ha="left")
    c.flow([(57, ly), (61, ly)], **ext)
    c.text(62, ly, "«extend» — conditional [condition]", size=FONT - 1, ha="left")
    ax.add_patch(Ellipse((20, 2.6), 4, 2.2, fc=NEW_FILL, ec=NEW_EDGE, lw=1.3))
    c.text(23, 2.6, "new Agentic AI use case (UC-15 to UC-22)", size=FONT - 1, ha="left")
    ax.add_patch(Ellipse((57, 2.6), 4, 2.2, fc=OLD_FILL, ec=GREY))
    c.text(60, 2.6, "existing use case from 04_UML_Diagrams (shown for context)", size=FONT - 1, ha="left")
    c.save("agentic_use_case_diagram")


# ======================================================================
# 2. Activity: agentic triage loop
# ======================================================================
def activity_triage():
    c = Canvas(16, 18.4)
    top, bot = c.H - 4.5, 0.6
    xs = [1, 17, 38, 56, 85, 99]
    c.lanes(["Reporter", "Work-Order Platform", "Triage Agent (LLM)", "Policy Engine & Tools (code)",
             "Dispatcher"], xs, top, bot, title="Activity Diagram — Agentic Triage Loop (UC-15, UC-16, UC-21)")
    R, W, A, T1, T2, D = 9, 27.5, 47, 63.5, 77, 92
    y = top - 6

    s = c.start(R, y)
    r1 = c.action(R, y - 6, "Submit report\n(photo + text)")
    w1 = c.action(W, y - 6, "Save report;\nreturn 201 Created")
    w2 = c.action(W, y - 13, "Start agent run\n(8 steps, 90 s budget)", w=15)
    d1 = c.decision(W, y - 21.5, "Model\nreachable?")
    a1 = c.action(A, y - 21.5, "Build context: goal,\nwork order (no PII),\ntool list, policy", w=15, h=6)
    db = c.decision(A, y - 30, "Budget left?\n≤8 steps, ≤90 s", w=12, h=6.4)
    ca = c.connector(39.4, y - 30, "A")
    cb = c.connector(A + 7.8, y - 34.5, "B")
    a2 = c.action(A, y - 38.5, "Decide next action\n(LLM returns JSON)", w=14)
    d3 = c.decision(A, y - 46, "Valid\nJSON?")
    w3 = c.action(W, y - 46, "Rule-based triage;\nlabel “Triaged by rules”", w=16)
    d4 = c.decision(A, y - 55, "Action?")
    r2 = c.action(R, y - 55, "Answer clarifying\nquestion (or 30-min\ntimeout)", w=13.5, h=6)
    ca2 = c.connector(R, y - 47.5, "A")

    d6 = c.decision(T1, y - 55, "Read-only\ntool?")
    t2 = c.action(T2, y - 55, "Run tool;\nreturn result", w=11)
    d7 = c.decision(T1, y - 63, "Gated\naction?")
    t5 = c.action(T2, y - 63, "Create proposal\n(pending approval)", w=11.6, fill=GATE_FILL, edge=GATE_EDGE)
    d8 = c.decision(T1, y - 71, "Auto-apply on\nand conf. ≥ 0.80?", w=12, h=6.6)
    t3 = c.action(T1, y - 79.5, "Apply action; write\nhistory (by Triage Agent)", w=15)
    MX = 82.6
    ca3 = c.connector(MX, y - 84, "A")

    cb2 = c.connector(A + 5.5, y - 70, "B")
    w4 = c.action(W, y - 70, "Save trace; finalize\nwork order", w=15)
    d2 = c.decision(W, y - 86, "Proposal or\nhand-off\npending?", w=10, h=7)
    dd = c.action(D, y - 86, "Review in Agent\nproposals inbox\n(see AD-2)", w=12.5, h=6.2)
    w5 = c.action(W, y - 96, "Work order in team\nqueue; SLA clock runs", w=15.5)
    r3 = c.action(R, y - 96, "Sees team and\nstatus on report page", w=13.5)
    e = c.end(R, y - 102.4)

    c.flow([s.b, r1.t])
    c.flow([r1.r, w1.l])
    c.flow([w1.b, w2.t])
    c.flow([w2.b, d1.t])
    c.flow([d1.r, a1.l], "yes", at=0, dx=0.4, dy=0.7)
    c.flow([d1.b, w3.t], "no", at=0, dx=0.6, dy=-1.6)
    c.flow([a1.b, db.t])
    c.flow([ca.r, db.l])
    c.flow([db.b, a2.t], "yes", at=0, dx=0.6, dy=-1.4)
    c.flow([db.r, (cb.x, db.y), cb.t], "no: hand off", at=0, dx=0.3, dy=0.7)
    c.flow([a2.b, d3.t])
    c.flow([d3.l, w3.r], "no, 2nd time\n(retry once)", at=0, dx=-0.4, dy=1.5, ha="right")
    c.flow([d3.b, d4.t], "yes", at=0, dx=0.6, dy=-1.4)
    c.flow([d4.l, r2.r], "ask_reporter", at=0, dx=-0.6, dy=0.8, ha="right")
    c.flow([r2.t, ca2.b])
    c.flow([d4.r, d6.l], "tool call", at=0, dx=0.4, dy=0.8)
    c.flow([d4.b, (A, w4.y), w4.r], "finish", at=0, dx=0.6, dy=-2.2)
    c.flow([cb2.l, (A, cb2.y)], arrow=False)
    c.flow([d6.r, t2.l], "yes", at=0, dx=0.3, dy=0.7)
    c.flow([d6.b, d7.t], "no", at=0, dx=0.6, dy=-1.4)
    c.flow([d7.r, t5.l], "yes", at=0, dx=0.3, dy=0.7)
    c.flow([d7.b, d8.t], "no (low-risk write)", at=0, dx=0.6, dy=-1.4)
    c.flow([d8.r, (T2, d8.y), t5.b], "no → suggestion", at=0, dx=0.3, dy=0.7)
    c.flow([d8.b, t3.t], "yes", at=0, dx=0.6, dy=-1.4)
    c.flow([t2.r, (MX, t2.y)], arrow=False)
    c.flow([t5.r, (MX, t5.y)], arrow=False)
    c.flow([t3.r, (MX, t3.y)], arrow=False)
    c.flow([(MX, t2.y), (MX, ca3.t[1])])
    c.text(MX + 0.6, t2.y + 3.2, "observe\nresult", size=FONT - 1.2, style="italic", ha="left")
    c.flow([w3.b, w4.t])
    c.flow([w4.b, d2.t])
    c.flow([d2.r, dd.l], "yes", at=0, dx=0.4, dy=0.7)
    c.flow([d2.b, w5.t], "no", at=0, dx=0.6, dy=-1.4)
    c.flow([dd.b, (D, bot + 2.4), (W, bot + 2.4), w5.b], "approved / edited / rejected", at=1, dx=-30, dy=0.6)
    c.flow([w5.l, r3.r])
    c.flow([r3.b, e.t])
    c.text(70.5, y - 8, "(A) = back to the budget check (next loop step)\n(B) = run ends: trace saved, handed off\n\n"
                        "Tools never touch the database directly:\neach calls a Work-Order Platform service\n"
                        "after the policy check.", size=FONT - 0.8, ha="center", style="italic", color="#444444")
    c.save("agentic_activity_triage_loop")


# ======================================================================
# 3. Activity: dispatcher reviews an agent proposal (human gate)
# ======================================================================
def activity_review():
    c = Canvas(14, 11)
    top, bot = c.H - 4.5, 0.6
    xs = [1, 33, 71, 99]
    c.lanes(["Facilities Dispatcher", "Work-Order Platform", "Reporter / Technician"], xs, top, bot,
            title="Activity Diagram — Review Agent Proposal: the Human Gate (UC-18)")
    Dx, Wx, Rx = 17, 52, 85
    s = c.start(Dx, 68)
    a1 = c.action(Dx, 62, "Open Agent\nproposals inbox", w=15)
    w1 = c.action(Wx, 62, "List pending proposals:\nemergency first, then oldest", w=20)
    a2 = c.action(Dx, 52, "Open one proposal: action,\nagent's reason, evidence,\nlink to trace (UC-20)",
                  w=20, h=6.2)
    d1 = c.decision(Dx, 42, "Decision?", w=10, h=6)
    a3 = c.action(Dx, 31, "Change category,\nseverity or team", w=14)
    a4 = c.action(7.5, 21, "Enter rejection\nreason (required)", w=12)
    m = c.decision(37, 42, "", w=3, h=3)
    w2 = c.decision(Wx, 42, "Work order unchanged\nsince the proposal?", w=17, h=7)
    w3 = c.action(63.5, 51, "Mark proposal stale;\nask dispatcher to\nre-check", w=12.5, h=6)
    e3 = c.end(68, 57.5)
    w4 = c.action(Wx, 31, "Execute action\n(e.g. merge via UC-12,\nreassign, escalate)", w=17, h=6)
    w5 = c.action(Wx, 21, "Write history: proposed by\nTriage Agent, approved or\nedited by the dispatcher",
                  w=19, h=6.2)
    w6 = c.action(Wx, 9, "Mark rejected; work order\nunchanged; save reason to\nevaluation set", w=19, h=6.2)
    e2 = c.end(66, 9)
    r1 = c.action(Rx, 21, "Reporter sees merged or\nupdated report; technician\nsees it in team queue",
                  w=21, h=6.2)
    e1 = c.end(Rx, 12)

    c.flow([s.b, a1.t])
    c.flow([a1.r, w1.l])
    c.flow([w1.b, (Wx, a2.y), a2.r])
    c.flow([a2.b, d1.t])
    c.flow([d1.r, m.l], "approve", at=0, dx=0.6, dy=0.8)
    c.flow([d1.b, a3.t], "edit", at=0, dx=0.8, dy=-1.6)
    c.flow([d1.l, (a4.x, d1.y), a4.t], "reject", at=0, dx=-0.6, dy=0.8, ha="right")
    c.flow([a3.r, (m.x, a3.y), m.b], "edited action", at=1, dx=0.6, dy=1.2)
    c.flow([m.r, w2.l])
    c.flow([w2.r, (w3.x, w2.y), w3.b], "no", at=0, dx=0.5, dy=0.7)
    c.flow([w3.t, (w3.x, e3.y), e3.l])
    c.flow([w2.b, w4.t], "yes", at=0, dx=0.6, dy=-1.6)
    c.flow([w4.b, w5.t])
    c.flow([w5.r, r1.l])
    c.flow([r1.b, e1.t])
    c.flow([a4.b, (a4.x, w6.y), w6.l])
    c.flow([w6.r, e2.l])
    c.text(21, 14.5, "The agent never runs these actions itself.\nA gated action takes effect only through\n"
                     "an approval recorded here (NFR-14).", size=FONT - 0.6, style="italic", color="#444444")
    c.save("agentic_activity_proposal_review")


# ======================================================================
# 4. Activity: SLA watch agent
# ======================================================================
def activity_sla():
    c = Canvas(15.5, 13)
    top, bot = c.H - 4.5, 0.6
    xs = [1, 31, 51, 76, 99]
    c.lanes(["Work-Order Platform\n(SLA scheduler)", "SLA Watch Agent (LLM)", "Policy Engine & Tools (code)",
             "Dispatcher / Supervisor"], xs, top, bot, header_h=4.4,
            title="Activity Diagram — SLA Watch Agent (UC-19) alongside SLA Escalation (UC-11)")
    A, T, S = 41, 63.5, 87.5
    s = c.start(10, 70)
    w1 = c.action(12, 64, "Every 30 s: check an open\nwork order against its SLA", w=19)
    d1 = c.decision(10, 55, "Deadline\npassed?", w=10)
    w2 = c.action(24, 47.5, "Escalate (UC-11):\nstatus Escalated,\npriority raised", w=12.5, h=6.2,
                  fill="#fff3ea")
    s0 = c.action(S, 47.5, "Supervisor receives\nescalation notice", w=16)
    e0 = c.end(S, 40.5)
    d2 = c.decision(10, 39, "≥ 75% of target\nand not watched?", w=13, h=7)
    w3 = c.action(10, 28, "Wait for next\n30 s tick", w=12)
    w4 = c.action(A, 39, "Start SLA Watch run\n(8 steps, 90 s)", w=16)
    a1 = c.action(A, 30, "Decide next action\n(LLM returns JSON)", w=16)
    d3 = c.decision(A, 21, "Action?", w=9)
    d4 = c.decision(A, 11.5, "Outcome?", w=10)
    t1 = c.action(T, 30, "Read tools: get_activity,\nget_team_load,\nget_location_history", w=19, h=6.2)
    t2 = c.action(T, 11.5, "add_internal_note\n(“on track: …”)", w=17)
    e1 = c.end(73.5, 11.5)
    t3 = c.action(T, 4, "propose_reassign or\npropose_escalation", w=17, fill=GATE_FILL, edge=GATE_EDGE)
    s1 = c.action(85, 4, "Review proposal\n(AD-2)", w=14)
    e2 = c.end(96, 4)

    c.flow([s.b, (10, w1.t[1])])
    c.flow([(10, w1.b[1]), d1.t])
    c.flow([d1.r, (w2.x, d1.y), w2.t], "yes", at=0, dx=0.5, dy=0.7)
    c.flow([w2.r, s0.l], "notify", at=0, dx=1.0, dy=0.7)
    c.flow([s0.b, e0.t])
    c.flow([d1.b, d2.t], "no", at=0, dx=0.6, dy=-1.6)
    c.flow([d2.r, w4.l], "yes", at=0, dx=0.4, dy=0.7)
    c.flow([d2.b, w3.t], "no", at=0, dx=0.6, dy=-1.6)
    c.flow([w3.l, (2.2, w3.y), (2.2, w1.y), w1.l],)
    c.flow([w4.b, a1.t])
    c.flow([a1.b, d3.t])
    c.flow([d3.r, (53, d3.y), (53, t1.y), t1.l], "tool call", at=0, dx=0.3, dy=0.7)
    c.flow([t1.t, (T, 35.5), (A + 4, 35.5), (A + 4, a1.t[1])], "observe result", at=1, dx=4.5, dy=0.6)
    c.flow([d3.b, d4.t], "finish", at=0, dx=0.6, dy=-1.6)
    c.flow([d4.r, t2.l], "on track", at=0, dx=0.4, dy=0.7)
    c.flow([t2.r, e1.l])
    c.flow([d4.b, (A, t3.y), t3.l], "at risk", at=0, dx=0.6, dy=-1.8)
    c.flow([t3.r, s1.l])
    c.flow([s1.r, e2.l])
    c.text(S, 26, "Guardrail: the agent only recommends.\nThe SLA clock still escalates at the\n"
                  "deadline, whatever the agent concluded.\n\nEvery run is saved as a trace (UC-20).",
           size=FONT - 0.6, style="italic", color="#444444")
    c.save("agentic_activity_sla_watch")


# ======================================================================
# 5. Architecture diagram v2
# ======================================================================
def architecture():
    c = Canvas(16.5, 13.5)
    ax = c.ax
    H = c.H
    c.text(50, H - 2.2, "CampusFix Software Architecture — v2 with Agentic AI", size=FONT + 4, weight="bold")

    ay = H - 9
    for x, n in [(16, "Reporter"), (38, "Maintenance\nTechnician"), (60, "Facilities\nDispatcher"),
                 (82, "Facilities\nManager")]:
        c.stick(x, ay, n, s=0.75)

    py = 60.5
    c.box(50, py, None, 90, 9, fill="#f7f7f7")
    c.text(6.5, py + 3.3, "Presentation — browser, vanilla JS (app/)", size=FONT, weight="bold", ha="left")
    labels = ["Reporter views\n+ clarifying-question box", "Technician queue\n+ agent summary line",
              "Dispatcher views\n+ Agent proposals, trace", "Manager dashboard\n+ autonomy settings"]
    for x, lab in zip((16, 38, 60, 82), labels):
        c.box(x, py - 1.0, lab, 19, 4.8, fill=NEW_FILL, edge=NEW_EDGE)
        c.flow([(x, ay - 6.0), (x, py + 4.5)], color="#555555")

    s_top, s_bot = 53, 16.5
    c.box(50, (s_top + s_bot) / 2, None, 94, s_top - s_bot, fill="none", lw=1.5, round_=0.8)
    c.text(5, s_top - 1.5, "CampusFix server — one Node.js + Express process (laptop or campus VM)",
           size=FONT + 0.6, weight="bold", ha="left")
    c.box(50, 47.4, "REST API (/api/…)  ·  Auth & role middleware (seeded demo accounts)  ·  "
                    "static file server for app/", 86, 3.4, fill="#f7f7f7")
    c.flow([(50, py - 4.5), (50, 49.1)], "JSON over HTTP(S)", at=0, dx=0.8, dy=-1.6)

    m_top, m_bot = 43.2, 18.2
    rows = [37.6, 32.2, 26.8, 21.6]
    bw, bh = 19, 4.2
    for x0, x1, title in [(6, 48, "Work-Order Platform module (Team B)"), (52, 94, "Intelligence module (Team A)")]:
        c.box((x0 + x1) / 2, (m_top + m_bot) / 2, None, x1 - x0, m_top - m_bot, fill="#fbfbfb", edge="#666666")
        c.text(x0 + 1, m_top - 1.5, title, size=FONT, weight="bold", ha="left")
    new = dict(fill=NEW_FILL, edge=NEW_EDGE)
    c.box(16.5, rows[0], "Intake & Validation", bw, bh)
    c.box(37.5, rows[0], "Routing (category → team)", bw, bh)
    c.box(16.5, rows[1], "Lifecycle & History\n(audit, FR-16)", bw, bh)
    c.box(37.5, rows[1], "SLA Scheduler (30 s)\n+ 75% watch trigger", bw, bh, **new)
    c.box(16.5, rows[2], "Proposal Service\n(human gate)", bw, bh, fill=GATE_FILL, edge=GATE_EDGE)
    q = c.box(37.5, rows[2], "Agent Job Queue\n(one run at a time)", bw, bh, **new)
    c.box(27, rows[3], "Clarifications (one question per report)", 40, 3.4, **new)

    orch = c.box(62.5, rows[0], "Agent Orchestrator\n(loop, 8 steps / 90 s)", bw, bh, **new)
    c.box(83.5, rows[0], "Policy Engine\n(tiers, floor, threshold)", bw, bh, **new)
    c.box(62.5, rows[1], "Prompt Library\n(versioned prompts)", bw, bh, **new)
    tools = c.box(83.5, rows[1], "Tool Registry\n(17 tools, JSON schemas)", bw, bh, **new)
    c.box(62.5, rows[2], "Rules Classifier\n(fallback, severity floor)", bw, bh)
    c.box(83.5, rows[2], "Trace Recorder\n(agent_runs / steps)", bw, bh, **new)
    gw = c.box(62.5, rows[3], "Model Gateway (Ollama client)", bw, 3.4, **new)
    c.box(83.5, rows[3], "Embedding Similarity", bw, 3.4)

    c.flow([q.r, (50, q.y), (50, orch.y), orch.l], color=INCLUDE)
    c.text(49.2, (q.y + orch.y) / 2, "enqueue run", size=FONT - 1.2, color=INCLUDE, rotation=90, style="italic")
    c.flow([tools.r, (95.6, tools.y), (95.6, 44.4), (27, 44.4), (27, m_top)], color=INCLUDE)
    c.text(61, 44.4, " tool handlers call Team B services (incl. propose_* → Proposal Service); "
                     "the agent has no direct DB access ", size=FONT - 1.2, color=INCLUDE, style="italic",
           bbox=dict(fc="white", ec="none", pad=0.6))
    c.flow([(83.5, rows[0] - bh / 2), (83.5, tools.t[1])], color="#555555")
    c.flow([(orch.r[0], orch.y), (74, orch.y)], color="#555555")

    dy_ = 8.6
    c.box(30, dy_, "SQLite (data/campusfix.db): users, sessions, reports (photo BLOB), report_history\n"
                   "+ migration 2: agent_runs, agent_steps, agent_proposals,\nclarifications, agent_settings",
          48, 7.4, fill="#f3f7ef")
    c.flow([(26, m_bot), (26, dy_ + 3.7)], "SQL (node:sqlite)", at=0, dx=0.8, dy=-3.6)
    c.box(79, dy_, None, 30, 9.6, fill="none", ls=(0, (4, 3)), lw=1.2)
    c.text(79, dy_ + 3.2, "External: Ollama server (port 11434)", size=FONT, weight="bold")
    c.text(79, dy_ - 1.0, "Primary: home PC, RTX 5070, over NetBird\n(gemma3:12b vision + JSON, nomic-embed-text)\n"
                          "Backup: laptop, gemma3:4b", size=FONT - 0.8)
    c.flow([(67, gw.b[1]), (67, dy_ + 4.8)], "HTTP /api/chat, /api/embed  (OLLAMA_URL)", at=0, dx=0.8, dy=-5.4,
           color=INCLUDE)

    ax.add_patch(Rectangle((5, 1.2), 3, 1.6, fc=NEW_FILL, ec=NEW_EDGE))
    c.text(9, 2.0, "new or changed for Agentic AI", size=FONT - 0.8, ha="left")
    ax.add_patch(Rectangle((32, 1.2), 3, 1.6, fc=GATE_FILL, ec=GATE_EDGE))
    c.text(36, 2.0, "human-gate component", size=FONT - 0.8, ha="left")
    c.save("architecture_diagram_v2")


if __name__ == "__main__":
    use_case_diagram()
    activity_triage()
    activity_review()
    activity_sla()
    architecture()


