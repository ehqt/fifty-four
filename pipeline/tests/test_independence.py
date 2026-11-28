"""Run: python3 -I -m unittest discover -s pipeline/tests"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import build_independence as bi  # noqa: E402


class ParseDatesTests(unittest.TestCase):
    def test_single(self):
        self.assertEqual(bi.parse_dates("1 October 1960 (from the UK)"), ["1960-10-01"])

    def test_several_in_order(self):
        text = "24 September 1973 (declared); 10 September 1974 (from Portugal)"
        self.assertEqual(bi.parse_dates(text), ["1973-09-24", "1974-09-10"])

    def test_no_date(self):
        self.assertEqual(bi.parse_dates("oldest independent country in Africa"), [])

    def test_name_matching_ignores_accents_and_article(self):
        self.assertEqual(bi.norm("The Gambia"), bi.norm("Gambia"))
        self.assertEqual(bi.norm("C&ocirc;te d'Ivoire"), bi.norm("Côte d'Ivoire"))


if __name__ == "__main__":
    unittest.main()
