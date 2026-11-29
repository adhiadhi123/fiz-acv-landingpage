"""
Render every FIZ CGI scene in one queue, progressively: even frames of every sequence first
(enough for a smooth scroll-scrubbed result), then the odd frames as a refinement pass.
Frames that already exist are skipped, so the queue can be stopped and restarted at any time.

    python production/blender/render_queue.py "C:/path/to/blender.exe" [--pass even|odd|all]

Settings per scene: (script, output folder, total frames, scale, samples).
"""
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
SCENES = [
    ("moment_dive.py", "moment", 150, 0.9, 64),
    ("evolution_transform.py", "evolution", 150, 0.9, 64),
    ("ingredient_sprites.py", "sprites", 0, 1.0, 0),      # sprite sheets
]


def run(blender, script, extra):
    path = os.path.join(HERE, script)
    if not os.path.exists(path):
        print(f"[queue] skip {script}: not written yet", flush=True)
        return
    cmd = [blender, "-b", "--factory-startup", "--python", path, "--"] + extra
    t = time.time()
    print(f"[queue] start {script} {' '.join(extra)[:80]}", flush=True)
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"[queue] done {script} in {time.time() - t:.0f}s", flush=True)


def main():
    blender = sys.argv[1]
    which = sys.argv[sys.argv.index("--pass") + 1] if "--pass" in sys.argv else "all"
    passes = ["even", "odd"] if which == "all" else [which]
    for p in passes:
        for script, folder, total, scale, samples in SCENES:
            if total == 0:
                if p == "even":
                    run(blender, script, [])
                continue
            frames = [f for f in range(total) if (f % 2 == 0) == (p == "even")]
            if p == "even" and (total - 1) not in frames:
                frames.append(total - 1)  # always include the last frame
            run(blender, script, ["--scale", str(scale), "--samples", str(samples),
                                  "--frames", ",".join(map(str, frames))])


if __name__ == "__main__":
    main()
