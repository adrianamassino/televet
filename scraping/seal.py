"""Encrypt staging with a public age recipient. Never commit the identity."""

import shutil
import sys
import tempfile
from pathlib import Path
import pyrage
from pyrage.x25519 import Recipient, Identity

if __name__ == "__main__":
    src, dest = map(Path, sys.argv[1:3])
    if len(sys.argv) == 4:
        identity = Identity.from_str(Path(sys.argv[3]).read_text().strip())
        dest.write_bytes(pyrage.decrypt(src.read_bytes(), [identity]))
    else:
        recipient = Recipient.from_str(
            Path(__file__).with_name("recipient.age").read_text().strip()
        )
        with tempfile.TemporaryDirectory() as tmp:
            archive = shutil.make_archive(tmp + "/state", "zip", src)
            dest.write_bytes(pyrage.encrypt(Path(archive).read_bytes(), [recipient]))
