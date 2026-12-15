"""Check the staged release and make a source zip without reading unstaged files."""

import re
import sys
from hashlib import sha256
from pathlib import Path
from subprocess import check_output, run
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
artifacts = root / "artifacts"
if artifacts.is_symlink():
    raise RuntimeError("Refusing linked output")
artifacts.mkdir(exist_ok=True)
pattern = re.compile(
    rb"-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:github_pat_|gh[pousr]_|sk-)[A-Za-z0-9_-]{24,}|(?im:^\s*(?:OPENAI_API_KEY|JWT_SECRET_KEY|PASSWORD)\s*=\s*['\"]?[\w-]{12,})"
)


def pack(base, files, name):
    path = artifacts / name
    if path.is_symlink():
        raise RuntimeError("Refusing linked output")
    with ZipFile(path, "w") as archive:
        for file in sorted(files):
            data = (base / file).read_bytes()
            if pattern.search(data):
                raise RuntimeError(f"Review possible secret in {file}")
            info = ZipInfo(file)
            info.external_attr = 0o100644 << 16
            info.create_system = 3
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)
    with ZipFile(path) as archive:
        if archive.testzip():
            raise RuntimeError("Broken archive")
    return sha256(path.read_bytes()).hexdigest() + "  " + name


def git(*args):
    return check_output(["git", *args], cwd=root)


if Path(git("rev-parse", "--show-toplevel").decode().strip()).resolve() != root:
    raise RuntimeError("Run from the independent repository")
files = []
for record in filter(None, git("ls-files", "--stage", "-z").split(b"\0")):
    meta, name = record.split(b"\t", 1)
    file = name.decode()
    p = Path(file)
    if meta.split()[0] not in (b"100644", b"100755") or meta.split()[-1] != b"0":
        raise ValueError("Unsupported file mode or merge conflict")
    if (
        any(
            s in p.parts
            for s in [
                ".venv",
                ".models",
                "node_modules",
                "android",
                "ios",
                "www",
                "artifacts",
                "__pycache__",
            ]
        )
        or p.name.startswith(".env")
        or p.suffix in {".log", ".db", ".zip", ".npy", ".onnx", ".key", ".pem", ".pfx"}
    ):
        raise ValueError("Review path " + file)
    files.append(file)
if not {
    "README.md",
    "web/index.html",
    "server/main.py",
    ".github/workflows/pages.yml",
}.issubset(files):
    raise RuntimeError("Incomplete index. Stage reviewed files first.")
with TemporaryDirectory() as temp:
    snapshot = Path(temp)
    git("checkout-index", "--all", "--prefix=" + snapshot.as_posix() + "/")
    for name in files:
        if name.endswith(".md"):
            for ref in re.findall(
                r"\]\(([^)]+)\)", (snapshot / name).read_text("utf8")
            ):
                if (
                    "://" not in ref
                    and not (snapshot / name)
                    .parent.joinpath(ref.split("#")[0])
                    .exists()
                ):
                    raise ValueError("Broken local link " + ref)
    run([sys.executable, "-B", "tools/preview.py"], cwd=snapshot, check=True)
    site = snapshot / "artifacts/preview"
    paths = [f.name for f in site.iterdir()]
    if set(paths) != {"index.html", "bay.svg", "crest.svg", "style.css"}:
        raise ValueError("Unexpected preview files")
    checks = [
        pack(snapshot, files, "SteadyHarbor-independent.zip"),
        pack(site, paths, "SteadyHarbor-static.zip"),
    ]
    (artifacts / "SHA256SUMS.txt").write_text("\n".join(checks) + "\n", "utf8")
    print(len(files), "source files checked")
    print(*checks, sep="\n")
