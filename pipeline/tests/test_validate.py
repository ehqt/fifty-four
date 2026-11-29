"""Run: python3 -I -m unittest discover -s pipeline/tests"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import validate  # noqa: E402

SOURCES = {
    "ne": {"id": "ne", "license": "PD", "redistribute": "yes"},
    "closed": {"id": "closed", "license": "EULA", "redistribute": "no"},
}


class ClaimTests(unittest.TestCase):
    def check(self, record):
        return validate.check_claims("t", [record], ("note",), SOURCES)

    def test_placeholder_needs_no_source(self):
        self.assertEqual(self.check({"id": "a", "note": "[placeholder]", "sources": []}), [])

    def test_text_without_source_fails(self):
        self.assertTrue(self.check({"id": "a", "note": "Claimed by X.", "sources": []}))

    def test_text_with_source_passes(self):
        self.assertEqual(self.check({"id": "a", "note": "Claimed by X.", "sources": ["ne"]}), [])

    def test_unknown_source_fails(self):
        self.assertTrue(self.check({"id": "a", "note": "Claimed by X.", "sources": ["nope"]}))

    def test_empty_field_fails(self):
        self.assertTrue(self.check({"id": "a", "note": "", "sources": []}))


class PublishedTests(unittest.TestCase):
    def test_non_redistributable_source_fails(self):
        manifest = {"map.topojson": {"sources": ["closed"]}}
        self.assertTrue(validate.check_published(manifest, ["manifest.json", "map.topojson"], SOURCES))

    def test_unlisted_file_fails(self):
        manifest = {"map.topojson": {"sources": ["ne"]}}
        errs = validate.check_published(manifest, ["manifest.json", "map.topojson", "extra.json"], SOURCES)
        self.assertTrue(any("extra.json" in e for e in errs))

    def test_clean_manifest_passes(self):
        manifest = {"map.topojson": {"sources": ["ne"]}}
        self.assertEqual(validate.check_published(manifest, ["manifest.json", "map.topojson"], SOURCES), [])


class RegistryTests(unittest.TestCase):
    def test_duplicate_and_bad_flag(self):
        reg = {"sources": [
            {"id": "a", "license": "x", "redistribute": "yes"},
            {"id": "a", "license": "x", "redistribute": "maybe"},
        ]}
        errs = validate.check_registry(reg)
        self.assertEqual(len(errs), 2)


class PeoplesNoteTests(unittest.TestCase):
    """Rules for the peoples layer's border notes."""

    def test_peoples_notes_are_claims(self):
        self.assertEqual(validate.CLAIM_FILES["peoples.json"], ("links", ("note",)))

    def test_peoples_link_with_unsourced_note_fails(self):
        link = {"id": "tek-405", "note": "Some unsourced text.", "sources": []}
        errs = validate.check_claims("peoples.json", [link], ("note",), SOURCES)
        self.assertEqual(len(errs), 1)



class EventTests(unittest.TestCase):
    def event(self, **kw):
        e = {"id": "gha-1966-x", "status": "approved", "title": "T",
             "sentences": [{"text": "S.", "sources": ["ne"]}]}
        e.update(kw)
        return e

    def test_approved_cited_event_passes(self):
        self.assertEqual(validate.check_events({"events": [self.event()]}, set(SOURCES)), [])

    def test_draft_event_fails(self):
        self.assertEqual(len(validate.check_events({"events": [self.event(status="draft")]}, set(SOURCES))), 1)

    def test_preview_build_fails(self):
        self.assertEqual(len(validate.check_events({"preview": True, "events": []}, set(SOURCES))), 1)

    def test_uncited_sentence_fails(self):
        e = self.event(sentences=[{"text": "S.", "sources": []}])
        self.assertEqual(len(validate.check_events({"events": [e]}, set(SOURCES))), 1)

    def test_unknown_citation_fails(self):
        e = self.event(sentences=[{"text": "S.", "sources": ["nope"]}])
        self.assertEqual(len(validate.check_events({"events": [e]}, set(SOURCES))), 1)


if __name__ == "__main__":
    unittest.main()


class CountryTextTests(unittest.TestCase):
    def _text(self, **kw):
        t = {"iso3": "KEN", "status": "approved", "summary": [{"text": "A sentence.", "sources": ["src"]}],
             "key_events": ["e1"]}
        t.update(kw)
        return t

    def test_approved_and_cited_passes(self):
        self.assertEqual(validate.check_country_texts({"countries": [self._text()]}, {"src"}, {"e1"}), [])

    def test_preview_draft_uncited_and_unpublished_event_fail(self):
        doc = {"preview": True, "countries": [self._text(status="draft", key_events=["e2"],
                                                         summary=[{"text": "x", "sources": []}])]}
        errors = validate.check_country_texts(doc, {"src"}, {"e1"})
        self.assertEqual(len(errors), 4)
