"""Validate the bundled résumé or replace it with a supplied PDF."""
from argparse import ArgumentParser
from pathlib import Path

target = Path(__file__).resolve().parents[1] / "assets" / "Raj_Srivastav_Resume.pdf"
parser = ArgumentParser(description=__doc__)
parser.add_argument("pdf", type=Path, nargs="?", help="New PDF. Omit to check the bundled file.")
args = parser.parse_args()
source = args.pdf or target
data = source.read_bytes()
if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-4096:]:
    parser.error("Choose a complete PDF.")
if source.resolve() != target.resolve():
    target.write_bytes(data)
print(f"Résumé checked at {target} ({len(data):,} bytes)")
