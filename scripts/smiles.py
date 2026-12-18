# /// script
# requires-python = ">=3.10"
# dependencies = ["rdkit"]
# ///
"""Adds checked SMILES to the catalogue and writes an SDF for chemical marketplaces.

fetch  Looks up each CAS number on PubChem. A structure is accepted only when the
       formula RDKit computes from it equals our formula, element by element.
       A structure that two or more products got goes to review too. Accepted:
       `smiles` (RDKit canonical), `inchikey` and `pubchem_cid` go into
       data/products.json. Every other product goes to the review list with its reason.
sdf    Converts the site's catalogue CSV (built by `npm run build` at
       dist/downloads/chem-is-try-catalogue.csv) into an SDF with 2D coordinates.

    uv run scripts/smiles.py fetch
    uv run scripts/smiles.py sdf dist/downloads/chem-is-try-catalogue.csv chem-is-try-catalogue.sdf
"""
from __future__ import annotations

import argparse
import collections
import csv
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem, Descriptors
from rdkit.Chem.rdMolDescriptors import CalcMolFormula

RDLogger.DisableLog("rdApp.*")

ROOT = Path(__file__).resolve().parents[1]
PUBCHEM = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/"
MAX_CIDS = 5
REQUESTS_PER_SECOND = 4
STRUCTURE_FIELDS = ("smiles", "inchikey", "pubchem_cid")
REVIEW_HEADER = ["CIT #", "Name", "CAS", "Our formula", "Our MW", "Reason", "PubChem CID", "PubChem SMILES", "PubChem formula", "PubChem MW"]
SDF_FIELDS = [("CIT_ID", "CIT #"), ("NAME", "Name"), ("CAS", "CAS"), ("FORMULA", "Molecular formula"), ("MW", "Molecular weight"), ("URL", "Product page"), ("SMILES", "SMILES"), ("INCHIKEY", "InChIKey")]

ELEMENTS = set("""H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr
Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re
Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh
Fl Mc Lv Ts Og D""".split())
SEPARATORS = ".·•*"
BRACKETS = {"(": ")", "[": "]"}
IGNORED = " =-"
SUBSCRIPTS = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")
DIGITS = "0123456789"


class FormulaError(ValueError):
    """A formula we cannot compare: `reason` is `variable_hydrate` or `unparsed_formula`."""

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


# Formula parsing

VARIABLE_HYDRATE = re.compile(r"(^|[.·•*\s])[xn]\s*H2O", re.IGNORECASE)


def _read_element(text: str, i: int) -> tuple[str, int]:
    """One element symbol at i. Two capitals form one symbol only when one of them is no symbol alone (HCL, ASO3)."""
    nxt = text[i + 1] if i + 1 < len(text) else ""
    if nxt.islower():
        if text[i:i + 2] in ELEMENTS:
            return text[i:i + 2], i + 2
        raise FormulaError("unparsed_formula")
    pair = text[i] + nxt.lower()
    if nxt.isupper() and pair in ELEMENTS and (text[i] not in ELEMENTS or nxt not in ELEMENTS):
        return pair, i + 2
    if text[i] in ELEMENTS:
        return text[i], i + 1
    raise FormulaError("unparsed_formula")


def _tokens(text: str) -> list[tuple[str, object]]:
    tokens, i = [], 0
    while i < len(text):
        char = text[i]
        if char in BRACKETS or char in BRACKETS.values():
            tokens.append(("open" if char in BRACKETS else "close", char))
            i += 1
        elif char in DIGITS:
            j = i
            while j < len(text) and text[j] in DIGITS:
                j += 1
            tokens.append(("num", int(text[i:j])))
            i = j
        elif char.isupper():
            symbol, i = _read_element(text, i)
            tokens.append(("el", symbol))
        else:
            raise FormulaError("unparsed_formula")
    return tokens


def _count(tokens: list[tuple[str, object]]) -> collections.Counter:
    stack, opened, i = [collections.Counter()], [], 0
    while i < len(tokens):
        kind, value = tokens[i]
        has_count = i + 1 < len(tokens) and tokens[i + 1][0] == "num" and kind in ("el", "close")
        times = tokens[i + 1][1] if has_count else 1
        if kind == "el":
            stack[-1][value] += times
        elif kind == "open":
            stack.append(collections.Counter())
            opened.append(value)
        elif kind == "close":
            if not opened or BRACKETS[opened.pop()] != value:
                raise FormulaError("unparsed_formula")
            for element, count in stack.pop().items():
                stack[-1][element] += count * times
        else:
            raise FormulaError("unparsed_formula")
        i += 2 if has_count else 1
    if opened:
        raise FormulaError("unparsed_formula")
    return stack[0]


def _part_counts(part: str) -> collections.Counter:
    digits = len(part) - len(part.lstrip(DIGITS))
    times = int(part[:digits]) if digits else 1
    counts = _count(_tokens(part[digits:]))
    if not counts:
        raise FormulaError("unparsed_formula")
    return collections.Counter({element: count * times for element, count in counts.items()})


def parse_formula(text: str) -> dict[str, int]:
    """Element counts of a catalogue formula: salts (`.`, `·`, `•`), leading multipliers, brackets, spaces and capital typos."""
    text = text.translate(SUBSCRIPTS)
    if VARIABLE_HYDRATE.search(text):
        raise FormulaError("variable_hydrate")
    cleaned = "".join(char for char in text if char not in IGNORED)
    for separator in SEPARATORS[1:]:
        cleaned = cleaned.replace(separator, ".")
    parts = [part for part in cleaned.split(".") if part]
    if not parts:
        raise FormulaError("unparsed_formula")
    total = collections.Counter()
    for part in parts:
        total += _part_counts(part)
    return dict(total)


# The check

def describe(smiles: str) -> dict | None:
    """RDKit's view of a SMILES: canonical form, formula, its counts, weight and InChIKey. None when RDKit cannot read it."""
    mol = Chem.MolFromSmiles(smiles) if smiles else None
    if mol is None:
        return None
    formula = CalcMolFormula(mol)
    try:
        counts = parse_formula(formula)
    except FormulaError:
        counts = None
    return {"smiles": Chem.MolToSmiles(mol), "formula": formula, "counts": counts, "mw": round(Descriptors.MolWt(mol), 2), "inchikey": Chem.MolToInchiKey(mol)}


def _review_fields(candidate: dict) -> dict:
    seen = describe(candidate["smiles"]) or {}
    return {"candidate_cid": candidate["cid"], "candidate_smiles": seen.get("smiles", candidate["smiles"]), "candidate_formula": seen.get("formula", ""), "candidate_mw": seen.get("mw", "")}


def judge(product: dict, candidates: list[dict]) -> dict:
    """Accepts the first candidate whose RDKit formula equals the product's formula; else names the reason."""
    if not candidates:
        return {"status": "not_found"}
    review = _review_fields(candidates[0])
    if not product.get("molecular_formula"):
        return {"status": "no_formula", **review}
    try:
        ours = parse_formula(product["molecular_formula"])
    except FormulaError as error:
        return {"status": error.reason, **review}
    for candidate in candidates:
        seen = describe(candidate["smiles"])
        if seen and seen["counts"] == ours:
            return {"status": "accepted", "smiles": seen["smiles"], "inchikey": seen["inchikey"], "pubchem_cid": candidate["cid"], "formula": seen["formula"], "mw": seen["mw"]}
    return {"status": "formula_mismatch", **review}


def flag_shared_structures(results: dict[str, dict]) -> dict[str, dict]:
    """Sends every product whose accepted structure another product also got to review as `shared_structure`.

    Two products with one structure are either a duplicate listing or a CAS number and formula copied
    from another product (seen: vanillin with the CAS and formula of vanillylamine HCl). Only a person can tell.
    """
    by_key = collections.Counter(result["inchikey"] for result in results.values() if result["status"] == "accepted")
    flagged = {}
    for key, result in results.items():
        if result["status"] == "accepted" and by_key[result["inchikey"]] > 1:
            result = {"status": "shared_structure", "candidate_cid": result["pubchem_cid"], "candidate_smiles": result["smiles"], "candidate_formula": result["formula"], "candidate_mw": result["mw"]}
        flagged[key] = result
    return flagged


# PubChem

def _cids(cas: str, get) -> list[int]:
    quoted = urllib.parse.quote(cas, safe="")
    for path in (f"compound/xref/RN/{quoted}/cids/JSON", f"compound/name/{quoted}/cids/JSON"):
        answer = get(path)
        if answer and answer.get("IdentifierList", {}).get("CID"):
            return answer["IdentifierList"]["CID"]
    return []


def _smiles_by_cid(cids: list[int], get) -> dict[int, str]:
    ids = ",".join(str(cid) for cid in cids)
    for prop in ("SMILES", "IsomericSMILES"):
        answer = get(f"compound/cid/{ids}/property/{prop}/JSON")
        if answer:
            rows = answer.get("PropertyTable", {}).get("Properties", [])
            return {row["CID"]: row.get("SMILES") or row.get("IsomericSMILES") for row in rows}
    return {}


def lookup(cas: str, get) -> list[dict]:
    """PubChem candidates for a CAS number, in PubChem's order: [{cid, smiles}]. `get(path)` returns JSON or None."""
    cids = _cids(cas, get)[:MAX_CIDS]
    if not cids:
        return []
    found = _smiles_by_cid(cids, get)
    return [{"cid": cid, "smiles": found[cid]} for cid in cids if found.get(cid)]


class PubChem:
    """PUG REST over HTTPS with a JSON cache on disk and at most REQUESTS_PER_SECOND requests. A 404 is cached as None."""

    def __init__(self, cache_path: Path):
        self.cache_path = cache_path
        self.cache = json.loads(cache_path.read_text()) if cache_path.exists() else {}
        self.last = 0.0
        self.new = 0

    def __call__(self, path: str):
        if path not in self.cache:
            self.cache[path] = self._fetch(path)
            self.new += 1
            if self.new % 50 == 0:
                self.save()
        return self.cache[path]

    def _fetch(self, path: str, tries: int = 4):
        for attempt in range(tries):
            time.sleep(max(0.0, self.last + 1 / REQUESTS_PER_SECOND - time.monotonic()))
            self.last = time.monotonic()
            try:
                with urllib.request.urlopen(PUBCHEM + path, timeout=30) as response:
                    return json.load(response)
            except urllib.error.HTTPError as error:
                if error.code in (400, 404):
                    return None
                time.sleep(2 ** attempt)
            except urllib.error.URLError:
                time.sleep(2 ** attempt)
        raise RuntimeError(f"PubChem did not answer: {path}")

    def save(self):
        self.cache_path.parent.mkdir(parents=True, exist_ok=True)
        self.cache_path.write_text(json.dumps(self.cache))


# Outputs

def apply_results(products: list[dict], results: dict[str, dict]) -> list[dict]:
    """A copy of the products: accepted ones get the structure fields; every other product loses stale ones."""
    updated = []
    for product in products:
        copy = {key: value for key, value in product.items() if key not in STRUCTURE_FIELDS}
        result = results.get(product.get("catalog_number"), {})
        if result.get("status") == "accepted":
            copy.update({field: result[field] for field in STRUCTURE_FIELDS})
        updated.append(copy)
    return updated


def _text(value) -> str:
    return "" if value is None else str(value)


def review_rows(products: list[dict], results: dict[str, dict]) -> list[list[str]]:
    """The review list: a header, then each product not accepted with its reason and PubChem's first candidate."""
    rows = [REVIEW_HEADER]
    for product in products:
        result = results.get(product.get("catalog_number"), {"status": "not_checked"})
        if result["status"] == "accepted":
            continue
        ours = [product.get(key) for key in ("catalog_number", "name", "cas", "molecular_formula", "molecular_weight")]
        theirs = [result["status"], result.get("candidate_cid"), result.get("candidate_smiles"), result.get("candidate_formula"), result.get("candidate_mw")]
        rows.append([_text(value) for value in ours + theirs])
    return rows


def write_products(path: Path, products: list[dict]) -> None:
    path.write_text(json.dumps(products, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def _csv_cell(value: str) -> str:
    """Undoes the formula guard of src/lib/csv.js."""
    return value[1:] if len(value) > 1 and value[0] == "'" and value[1] in "=+-@" else value


def write_sdf(csv_path: Path, sdf_path: Path) -> int:
    """An SDF record for each catalogue row with a SMILES, named by CIT #. Returns the number of records."""
    count = 0
    with open(csv_path, encoding="utf-8-sig", newline="") as source:
        writer = Chem.SDWriter(str(sdf_path))
        for row in csv.DictReader(source):
            smiles = _csv_cell(row.get("SMILES") or "")
            mol = Chem.MolFromSmiles(smiles) if smiles else None
            if mol is None:
                continue
            AllChem.Compute2DCoords(mol)
            mol.SetProp("_Name", _csv_cell(row["CIT #"]))
            for prop, column in SDF_FIELDS:
                mol.SetProp(prop, _csv_cell(row.get(column, "")))
            writer.write(mol)
            count += 1
        writer.close()
    return count


def fetch(products_path: Path, review_path: Path, cache_path: Path) -> collections.Counter:
    products = json.loads(products_path.read_text(encoding="utf-8"))
    get = PubChem(cache_path)
    results = {}
    try:
        for index, product in enumerate(products, 1):
            cas = (product.get("cas") or "").strip()
            results[product["catalog_number"]] = judge(product, lookup(cas, get)) if cas else {"status": "no_cas"}
            if index % 100 == 0:
                print(f"{index}/{len(products)}", file=sys.stderr)
    finally:
        get.save()
    results = flag_shared_structures(results)
    write_products(products_path, apply_results(products, results))
    review_path.parent.mkdir(parents=True, exist_ok=True)
    with open(review_path, "w", encoding="utf-8", newline="") as target:
        csv.writer(target).writerows(review_rows(products, results))
    return collections.Counter(result["status"] for result in results.values())


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    fetch_cmd = commands.add_parser("fetch", help="add checked SMILES to the products and write the review list")
    fetch_cmd.add_argument("--products", type=Path, default=ROOT / "data" / "products.json")
    fetch_cmd.add_argument("--review", type=Path, default=ROOT / "docs" / "vendor-reviews" / "smiles-review.csv")
    fetch_cmd.add_argument("--cache", type=Path, default=ROOT / ".cache" / "pubchem.json")
    sdf_cmd = commands.add_parser("sdf", help="convert the site catalogue CSV into an SDF")
    sdf_cmd.add_argument("csv", type=Path)
    sdf_cmd.add_argument("sdf", type=Path)
    args = parser.parse_args(argv)
    if args.command == "fetch":
        for status, count in sorted(fetch(args.products, args.review, args.cache).items()):
            print(f"{status}: {count}")
    else:
        print(f"{write_sdf(args.csv, args.sdf)} records written to {args.sdf}")


if __name__ == "__main__":
    main()
