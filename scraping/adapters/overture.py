"""Read only overlapping Parquet row groups of a reviewed Overture Places release."""

import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from xml.etree import ElementTree

from scraping.core.http import Clients, Blocked, require
from scraping.core.policy import authorize


class Remote(io.RawIOBase):
    def __init__(self, client, url, size):
        self.client, self.url, self.size = client, url, size
        self.pos = 0
        self.start, self.data = 0, b""

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = [0, self.pos, self.size][whence] + offset
        return self.pos

    def read(self, n=-1):
        end = min(self.size, self.pos + n) if n >= 0 else self.size
        if end <= self.pos:
            return b""
        if not (self.start <= self.pos and end <= self.start + len(self.data)):
            stop = min(self.size, max(end, self.pos + 8 * 1024 * 1024))
            with self.client.request(
                self.url, headers={"Range": f"bytes={self.pos}-{stop - 1}"}
            ) as r:
                require(r, (206,))
                if (
                    r.headers.get("Content-Range")
                    != f"bytes {self.pos}-{stop - 1}/{self.size}"
                ):
                    raise Blocked("invalid range")
                self.data = r.content
                self.start = self.pos
        data = self.data[self.pos - self.start : end - self.start]
        self.pos = end
        return data


def overlaps(meta, bbox):
    x, y, X, Y = bbox
    for i in range(meta.num_columns):
        col = meta.column(i)
        if col.path_in_schema not in ("bbox.xmin", "bbox.ymin"):
            continue
        stats = col.statistics
        if not stats or not stats.has_min_max:
            continue
        lo, hi = (x, X) if col.path_in_schema == "bbox.xmin" else (y, Y)
        if stats.max < lo or stats.min > hi:
            return False
    return True


def scan(client, url, size, config, s):
    import pyarrow.parquet as pq
    import pyarrow.compute as pc
    import pyarrow as pa

    client.check(url)
    f = pq.ParquetFile(Remote(client, url, size))
    x, y, X, Y = config["bbox"]
    groups = 0
    rows = []
    for i in range(f.num_row_groups):
        if not overlaps(f.metadata.row_group(i), config["bbox"]):
            continue
        groups += 1
        for batch in f.iter_batches(
            row_groups=[i], batch_size=20000, use_threads=False
        ):
            b = batch.column("bbox")
            lon, lat = b.field("xmin"), b.field("ymin")
            field = "taxonomy" if "taxonomy" in batch.schema.names else "categories"
            taxonomy = batch.column(field)
            mask = pc.is_in(
                taxonomy.field("primary"), value_set=pa.array(s["categories"])
            )
            if "alternates" in taxonomy.type.names:
                alt = taxonomy.field("alternates")
                indices = pc.filter(
                    pc.list_parent_indices(alt),
                    pc.is_in(pc.list_flatten(alt), value_set=pa.array(s["categories"])),
                )
                mask = pc.or_(
                    mask, pc.is_in(pa.array(range(len(batch))), value_set=indices)
                )
            for col, l, h in [(lon, x, X), (lat, y, Y)]:
                mask = pc.and_(
                    mask, pc.and_(pc.greater_equal(col, l), pc.less_equal(col, h))
                )
            wanted = [
                k
                for k in [
                    "id",
                    "names",
                    "addresses",
                    "phones",
                    "emails",
                    "websites",
                    "brand",
                    "sources",
                    "operating_status",
                    "confidence",
                    "bbox",
                    field,
                ]
                if k in batch.schema.names
            ]
            for r in batch.filter(mask).select(wanted).to_pylist():
                r["file"] = url
                rows.append(r)
    return dict(groups=groups, total_groups=f.num_row_groups, rows=rows)


def stage(code, folder):
    config = json.loads(
        (Path(__file__).parents[1] / "countries" / code / "config.json").read_text()
    )
    s = next(s for s in config["sources"] if s["id"] == "overture")
    authorize(s)
    client = Clients().for_source(s)
    prefix = "release/" + s["version"] + "/theme=places/type=place/"
    doc = ElementTree.fromstring(
        client.get(client.base + "/?list-type=2&prefix=" + prefix)
    )
    if doc.findtext("{*}IsTruncated") != "false":
        raise ValueError("incomplete manifest")
    files = {
        x.findtext("{*}Key"): int(x.findtext("{*}Size"))
        for x in doc.findall("{*}Contents")
        if x.findtext("{*}Key").endswith(".parquet")
    }
    if not files:
        raise ValueError("empty release")
    root = folder / code / s["version"]
    root.mkdir(exist_ok=True, parents=True)
    (root / "manifest.json").write_text(json.dumps(files))

    def process(key):
        if not key.startswith(prefix) or ".." in key:
            raise ValueError("unexpected key")
        path = root / (Path(key).name + ".json")
        if not path.exists():
            result = scan(client, client.base + "/" + key, files[key], config, s)
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps(result, default=str))
            tmp.replace(path)
        data = json.loads(path.read_text())
        print(
            path.name,
            data["groups"],
            data["total_groups"],
            len(data["rows"]),
            flush=True,
        )
        return len(data["rows"])

    with ThreadPoolExecutor(s["concurrency"]) as pool:
        count = sum(pool.map(process, files))
    if not count:
        raise ValueError("zero veterinary candidates")
    print(code, len(files), count)


if __name__ == "__main__":
    import sys

    stage(sys.argv[1], Path(sys.argv[2]))
