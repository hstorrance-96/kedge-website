"""Print a guide draft as the finished page would look, for the dashboard's approval preview.
Usage: python3 src/guide_preview.py path/to/draft.md > preview.html   (run after src/build.py, which makes index.html)
The draft can live anywhere (agents keep drafts in kedge-app/ops/guides/drafts/ until Hunter approves)."""
import contextlib, pathlib, sys, tempfile, shutil

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import pages  # noqa: E402

draft = pathlib.Path(sys.argv[1])
root = pathlib.Path(__file__).parent
shell = (root.parent / "index.html").read_text()
with tempfile.TemporaryDirectory() as tmp:
    t = pathlib.Path(tmp)
    (t / "src" / "guides").mkdir(parents=True)
    (t / "src" / "legal").mkdir()
    shutil.copy(draft, t / "src" / "guides" / draft.name)
    pages.LEGAL = []
    with contextlib.redirect_stdout(sys.stderr):
        pages.build(shell, t / "src", lambda x: x, "")
    print((t / "guides" / draft.stem / "index.html").read_text())
