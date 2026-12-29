"""Optional three-frame-per-second capture of the browser smoke test."""
import subprocess
import time


class Recording:
    def __init__(self):
        self.encoder = subprocess.Popen([
            "ffmpeg", "-loglevel", "error", "-y", "-f", "image2pipe",
            "-framerate", "3", "-i", "-", "-c:v", "libx264", "-threads", "2",
            "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            "docs/evidence/walkthrough.mp4"
        ], stdin=subprocess.PIPE)
        self.start = time.monotonic()
        self.frame = 0

    def show(self, page, until):
        while self.frame < until * 3:
            time.sleep(max(0, self.start + self.frame / 3 - time.monotonic()))
            self.encoder.stdin.write(page.screenshot())
            self.frame += 1

    def close(self):
        self.encoder.stdin.close()
        assert self.encoder.wait() == 0
