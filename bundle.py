"""Create a deterministic submission without source code, tests or metadata folders."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from re import fullmatch
bundle=Path("release/City-Rush-Playables.zip")
with ZipFile(bundle,"w") as z:
    for filename in ("index.html","game.js"):
        raw=Path(filename).read_bytes()
        assert len(raw)<30*1024**2 and fullmatch(r"[a-zA-Z0-9_.-]+",filename)
        z.writestr(ZipInfo(filename,(2026,1,1,0,0,0)),raw,compress_type=ZIP_DEFLATED,compresslevel=9)
with ZipFile(bundle) as z:
    assert z.testzip() is None
    assert sum(f.file_size for f in z.infolist())<30*1024**2
    print(bundle, bundle.stat().st_size, "bytes", z.namelist())
