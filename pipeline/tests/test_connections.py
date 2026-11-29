import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import build_connections as bc  # noqa: E402


class ConnectionsTests(unittest.TestCase):
    def test_blocs_keep_qualifier_and_skip_others(self):
        doc = {"Government": {"International organization participation": {"text": "ACP, AU (suspended), ECOWAS, UN"}}}
        self.assertEqual([(b["id"], b["qualifier"]) for b in bc.blocs(doc)], [("AU", "suspended"), ("ECOWAS", None)])

    def test_english_name(self):
        self.assertEqual(bc.english("An Nīl (Nile)"), "Nile")
        self.assertEqual(bc.english("Oubangui (Ubangi) river [s]"), "Ubangi")
        self.assertEqual(bc.english("Rio Limpopo"), "Limpopo")
        self.assertEqual(bc.english("Lake Chad"), "Lake Chad")

    def test_waters_parse_shared_with(self):
        doc = {"Geography": {"Major rivers (by length in km)": {
            "text": "Alpha (shared with Beta [s] and Gamma [m]) - 1,000 km<br><br><strong>note:</strong> [s] source"}}}
        w = bc.waters(doc, {"beta": "BBB"})
        self.assertEqual(len(w), 1)
        self.assertEqual(w[0]["size"], "1,000 km")
        self.assertEqual([(s["name"], s["iso3"]) for s in w[0]["shared_with"]], [("Beta", "BBB"), ("Gamma", None)])


if __name__ == "__main__":
    unittest.main()
