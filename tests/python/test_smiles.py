"""Tests for scripts/smiles.py: formula parsing, the RDKit check, the PubChem lookup order and the outputs."""
import importlib.util
import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("smiles", ROOT / "scripts" / "smiles.py")
smiles = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smiles)

ANILINE_HCL = "Cl.Nc1ccccc1"


# parse_formula

@pytest.mark.parametrize("text, counts", [
    ("C12H6O2", {"C": 12, "H": 6, "O": 2}),
    ("C13H13N.ClH", {"C": 13, "H": 14, "N": 1, "Cl": 1}),
    ("C7H14N2..HCl", {"C": 7, "H": 15, "N": 2, "Cl": 1}),
    ("C15H23N3O2. HCl", {"C": 15, "H": 24, "N": 3, "O": 2, "Cl": 1}),
    ("C5H6 ClN3O", {"C": 5, "H": 6, "Cl": 1, "N": 3, "O": 1}),
    ("C8 H17NO7", {"C": 8, "H": 17, "N": 1, "O": 7}),
    ("C₆H₅NO₂", {"C": 6, "H": 5, "N": 1, "O": 2}),
    ("H2NC6H4C(=NH)NH2·2HCL", {"C": 7, "H": 11, "N": 3, "Cl": 2}),
    ("C8H18N4O2 · 2HCL", {"C": 8, "H": 20, "N": 4, "O": 2, "Cl": 2}),
    ("(NH4)2B10O16•8H2O", {"N": 2, "H": 24, "B": 10, "O": 24}),
    ("NH[CH2CH(OH)CH3]2", {"N": 1, "H": 15, "C": 6, "O": 2}),
    ("(CH3)2C(CN)N=NC(CH3)2CN", {"C": 8, "H": 12, "N": 4}),
    ("(HO)2C10H2(SO3H)2(N=NC6H4ASO3H2)2", {"H": 18, "O": 14, "C": 22, "S": 2, "N": 4, "As": 2}),
])
def test_parse_formula_reads_our_notations(text, counts):
    assert smiles.parse_formula(text) == counts


def test_a_variable_hydrate_is_flagged_not_guessed():
    with pytest.raises(smiles.FormulaError) as error:
        smiles.parse_formula("Ce(C5H7O2)3.xH2O")
    assert error.value.reason == "variable_hydrate"


@pytest.mark.parametrize("text", ["", "C6H6?", "Xx2", "C6(H5", "(C6H9NO)n", "C5H12Cl3Nl"])
def test_an_unreadable_formula_is_flagged(text):
    with pytest.raises(smiles.FormulaError) as error:
        smiles.parse_formula(text)
    assert error.value.reason == "unparsed_formula"


def test_an_ambiguous_case_typo_is_read_literally():
    # "SIH" reads as S, I, H; the formula check then fails, so no wrong structure is accepted.
    assert smiles.parse_formula("C6H5SIH(CH3)2") == {"C": 8, "H": 12, "S": 1, "I": 1}


# judge

def candidate(cid, smi):
    return {"cid": cid, "smiles": smi}


def test_judge_accepts_a_candidate_whose_formula_matches():
    result = smiles.judge({"molecular_formula": "C6H7N.HCl"}, [candidate(8870, ANILINE_HCL)])
    assert result["status"] == "accepted"
    assert result["smiles"] == "Cl.Nc1ccccc1"
    assert result["inchikey"] == "MMCPOSDMTGQNKG-UHFFFAOYSA-N"
    assert result["pubchem_cid"] == 8870


def test_judge_picks_the_matching_candidate_among_several():
    result = smiles.judge({"molecular_formula": "C6H8ClN"}, [candidate(6115, "Nc1ccccc1"), candidate(8870, ANILINE_HCL)])
    assert result["pubchem_cid"] == 8870


def test_judge_rejects_a_formula_mismatch_and_keeps_the_first_candidate_for_review():
    result = smiles.judge({"molecular_formula": "C6H8ClN"}, [candidate(6115, "Nc1ccccc1")])
    assert result["status"] == "formula_mismatch"
    assert result["candidate_smiles"] == "Nc1ccccc1"
    assert result["candidate_formula"] == "C6H7N"


@pytest.mark.parametrize("product, candidates, status", [
    ({"molecular_formula": "C6H7N"}, [], "not_found"),
    ({}, [candidate(6115, "Nc1ccccc1")], "no_formula"),
    ({"molecular_formula": "C7H5NO5 xH2O"}, [candidate(1, "O")], "variable_hydrate"),
    ({"molecular_formula": "C6H6?"}, [candidate(1, "c1ccccc1")], "unparsed_formula"),
    ({"molecular_formula": "C6H6"}, [candidate(1, "not a smiles")], "formula_mismatch"),
])
def test_judge_names_the_reason_when_it_does_not_accept(product, candidates, status):
    assert smiles.judge(product, candidates)["status"] == status


def test_judge_stores_the_rdkit_canonical_smiles():
    result = smiles.judge({"molecular_formula": "C6H7N"}, [candidate(6115, "c1ccc(N)cc1")])
    assert result["smiles"] == "Nc1ccccc1"


# lookup

class FakePubChem:
    """Answers PUG REST paths from a dict; a missing path is a 404."""

    def __init__(self, answers):
        self.answers = answers
        self.calls = []

    def __call__(self, path):
        self.calls.append(path)
        return self.answers.get(path)


def cids_answer(*cids):
    return {"IdentifierList": {"CID": list(cids)}}


def props_answer(*rows):
    return {"PropertyTable": {"Properties": [{"CID": cid, "SMILES": smi} for cid, smi in rows]}}


def test_lookup_uses_the_registry_number_first():
    fake = FakePubChem({"compound/xref/RN/62-53-3/cids/JSON": cids_answer(6115), "compound/cid/6115/property/SMILES/JSON": props_answer((6115, "Nc1ccccc1"))})
    assert smiles.lookup("62-53-3", fake) == [candidate(6115, "Nc1ccccc1")]
    assert not any("name/" in call for call in fake.calls)


def test_lookup_falls_back_to_the_name_search():
    fake = FakePubChem({"compound/name/62-53-3/cids/JSON": cids_answer(6115), "compound/cid/6115/property/SMILES/JSON": props_answer((6115, "Nc1ccccc1"))})
    assert smiles.lookup("62-53-3", fake) == [candidate(6115, "Nc1ccccc1")]


def test_lookup_returns_nothing_when_pubchem_has_no_match():
    assert smiles.lookup("1-11-1", FakePubChem({})) == []


def test_lookup_asks_for_at_most_five_cids_in_order():
    fake = FakePubChem({"compound/xref/RN/1-1-1/cids/JSON": cids_answer(9, 3, 7, 1, 5, 2), "compound/cid/9,3,7,1,5/property/SMILES/JSON": props_answer((9, "C"), (3, "CC"), (7, "O"), (1, "N"), (5, "S"))})
    assert [c["cid"] for c in smiles.lookup("1-1-1", fake)] == [9, 3, 7, 1, 5]


def test_lookup_reads_the_older_isomeric_smiles_key():
    answer = {"PropertyTable": {"Properties": [{"CID": 6115, "IsomericSMILES": "Nc1ccccc1"}]}}
    fake = FakePubChem({"compound/xref/RN/62-53-3/cids/JSON": cids_answer(6115), "compound/cid/6115/property/SMILES/JSON": answer})
    assert smiles.lookup("62-53-3", fake) == [candidate(6115, "Nc1ccccc1")]


# outputs

def test_apply_adds_the_fields_only_to_accepted_products_and_keeps_the_rest():
    products = [{"catalog_number": "A1", "name": "Aniline"}, {"catalog_number": "A2", "name": "X"}]
    results = {"A1": {"status": "accepted", "smiles": "Nc1ccccc1", "inchikey": "PAYRUJLWNCNPSJ-UHFFFAOYSA-N", "pubchem_cid": 6115}, "A2": {"status": "not_found"}}
    updated = smiles.apply_results(products, results)
    assert updated[0] == {"catalog_number": "A1", "name": "Aniline", "smiles": "Nc1ccccc1", "inchikey": "PAYRUJLWNCNPSJ-UHFFFAOYSA-N", "pubchem_cid": 6115}
    assert updated[1] == {"catalog_number": "A2", "name": "X"}
    assert "smiles" not in products[0]


def test_apply_removes_stale_fields_when_a_product_is_no_longer_accepted():
    products = [{"catalog_number": "A1", "smiles": "C", "inchikey": "K", "pubchem_cid": 1}]
    assert smiles.apply_results(products, {"A1": {"status": "formula_mismatch"}}) == [{"catalog_number": "A1"}]


def test_review_rows_list_every_product_not_accepted_with_its_reason():
    products = [{"catalog_number": "A1", "name": "N1", "cas": "1-1-1", "molecular_formula": "C6H8ClN", "molecular_weight": "129.6"}, {"catalog_number": "A2"}]
    results = {"A1": {"status": "formula_mismatch", "candidate_cid": 6115, "candidate_smiles": "Nc1ccccc1", "candidate_formula": "C6H7N", "candidate_mw": 93.13}, "A2": {"status": "accepted"}}
    rows = smiles.review_rows(products, results)
    assert rows[0] == smiles.REVIEW_HEADER
    assert rows[1] == ["A1", "N1", "1-1-1", "C6H8ClN", "129.6", "formula_mismatch", "6115", "Nc1ccccc1", "C6H7N", "93.13"]
    assert len(rows) == 2


CSV_HEADER = "CIT #,Name,CAS,Molecular formula,Molecular weight,Category,Product page,SMILES,InChIKey"


def test_the_sdf_is_made_from_the_site_catalogue_csv_one_record_per_structure(tmp_path):
    csv_path = tmp_path / "catalogue.csv"
    csv_path.write_text("\ufeff" + CSV_HEADER + "\r\n" + 'A1,"Aniline, pure",62-53-3,C6H7N,93.13,Organic,https://chem-is-try.com/products/62-53-3/,Nc1ccccc1,PAYRUJLWNCNPSJ-UHFFFAOYSA-N\r\n' + "A2,No structure,,,,Organic,https://chem-is-try.com/products/a2/,,\r\n", encoding="utf-8")
    sdf_path = tmp_path / "out.sdf"
    assert smiles.write_sdf(csv_path, sdf_path) == 1
    text = sdf_path.read_text()
    assert text.count("$$$$") == 1
    assert text.startswith("A1\n")
    for field, value in [("CIT_ID", "A1"), ("NAME", "Aniline, pure"), ("CAS", "62-53-3"), ("FORMULA", "C6H7N"), ("MW", "93.13"), ("URL", "https://chem-is-try.com/products/62-53-3/"), ("SMILES", "Nc1ccccc1"), ("INCHIKEY", "PAYRUJLWNCNPSJ-UHFFFAOYSA-N")]:
        assert re.search(rf">  <{field}>(  \(\d+\) )?\n{re.escape(value)}\n", text), field


def test_the_sdf_has_2d_coordinates(tmp_path):
    csv_path = tmp_path / "catalogue.csv"
    csv_path.write_text(CSV_HEADER + "\r\nA1,Benzene,71-43-2,C6H6,78.11,Organic,u,c1ccccc1,K\r\n", encoding="utf-8")
    smiles.write_sdf(csv_path, tmp_path / "out.sdf")
    block = (tmp_path / "out.sdf").read_text().split("M  END")[0]
    assert "0.0000    0.0000    0.0000 C" not in block.splitlines()[4]


def test_products_json_is_written_as_the_repo_formats_it(tmp_path):
    path = tmp_path / "p.json"
    smiles.write_products(path, [{"name": "Café", "cas": "1-1-1"}])
    assert path.read_text() == json.dumps([{"name": "Café", "cas": "1-1-1"}], indent=2, ensure_ascii=False) + "\n"


# shared structures

def test_products_that_share_a_structure_all_go_to_review_with_the_structure_kept():
    accepted = {"status": "accepted", "smiles": "Nc1ccccc1", "inchikey": "PAYRUJLWNCNPSJ-UHFFFAOYSA-N", "pubchem_cid": 6115, "formula": "C6H7N", "mw": 93.13}
    other = {"status": "accepted", "smiles": "c1ccccc1", "inchikey": "UHOVQNZJYSORNB-UHFFFAOYSA-N", "pubchem_cid": 241, "formula": "C6H6", "mw": 78.11}
    flagged = smiles.flag_shared_structures({"V001": dict(accepted), "V003": dict(accepted), "B1": dict(other)})
    assert flagged["B1"]["status"] == "accepted"
    for key in ("V001", "V003"):
        assert flagged[key]["status"] == "shared_structure"
        assert flagged[key]["candidate_smiles"] == "Nc1ccccc1"
        assert flagged[key]["candidate_cid"] == 6115
        assert flagged[key]["candidate_formula"] == "C6H7N"


def test_judge_keeps_the_formula_and_weight_of_an_accepted_structure():
    result = smiles.judge({"molecular_formula": "C6H7N"}, [candidate(6115, "Nc1ccccc1")])
    assert result["formula"] == "C6H7N"
    assert result["mw"] == 93.13
