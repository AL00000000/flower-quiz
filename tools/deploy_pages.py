"""公開用ファイルを dist/ にまとめ、gh-pages ブランチに push する（GitHub Pages はこのブランチから配信）。
使い方: python tools/deploy_pages.py"""
import os, shutil, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
run = lambda *a, **k: subprocess.run(a, check=True, **k)
def writable(fn, path, _):  # Windows では .git の中の読み取り専用ファイルがそのままでは消せない
    os.chmod(path, 0o700); fn(path)
if os.path.isdir(DIST):
    shutil.rmtree(DIST, onexc=writable)
os.makedirs(DIST)
for f in ["index.html", "app.js", "update.js", "style.css", "flowers.json"]:
    shutil.copy(os.path.join(ROOT, f), DIST)
shutil.copytree(os.path.join(ROOT, "images"), os.path.join(DIST, "images"))
open(os.path.join(DIST, ".nojekyll"), "w").close()
remote = subprocess.run(["git", "-C", ROOT, "remote", "get-url", "origin"], capture_output=True, text=True, check=True).stdout.strip()
run("git", "init", "-q", "-b", "gh-pages", cwd=DIST)
run("git", "add", "-A", cwd=DIST)
run("git", "commit", "-q", "-m", "Deploy public build", cwd=DIST)
run("git", "push", "-q", "-f", remote, "gh-pages", cwd=DIST)
print("pushed gh-pages")
