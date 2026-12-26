"""Run after generation and replay with the pinned, private local assets."""
import csv
import unittest
from copy import deepcopy

import numpy as np

from r15_3 import BASE, CONFIG, INPUT, OUT, PINS, lengths, prompts, r12, sha, validate
from report_r15_3 import change, metrics


class Logic(unittest.TestCase):
    def test_template_and_limit(self):
        class Tokenizer:
            context_length = 77
            def encode(self, text):
                return list(text)
        self.assertEqual(lengths(Tokenizer(), ['x'*75]), [77])
        with self.assertRaises(ValueError):
            lengths(Tokenizer(), ['x'*76])
        self.assertEqual(prompts([['G','s'],'Common']), ['an image of G s with common name Common.'])

    def test_unavailable_is_not_error(self):
        self.assertEqual(change(None, 3, 3), 'coverageHit')
        self.assertEqual(change(1, 3, 1), 'regression')
        self.assertIsNone(metrics([dict(rank=None,winnerSource='published')])['top1'])


@unittest.skipUnless((OUT/'summary.json').exists(), 'Requires R15.3 local replay')
class Frozen(unittest.TestCase):
    def test_config_and_identity(self):
        r12.verify(INPUT/CONFIG, PINS[CONFIG])
        records = r12.read(INPUT/CONFIG)['records']
        args = [r12.read(BASE/'master/birds.json'), r12.read(BASE/'occurrence/cambodia.json'),
                r12.read(BASE/'official.json')['rows']]
        held = {r['speciesId'] for r in r12.read(BASE/'diff.json') if r['decision']=='held'}
        validate(*args, records, held)
        for field, value in [('speciesId', args[2][0]['id']), ('officialStyleInput', []),
                             ('selectedPublishedIndex',1), ('regionalPolicy','invalid')]:
            bad = deepcopy(records)
            bad[0][field] = value
            with self.assertRaises(ValueError):
                validate(*args, bad, held)

    def test_package(self):
        m = r12.read(OUT/'manifest.json')
        self.assertEqual(m['publishedParity'], all(c['cosine'] >= .99999 for c in m['controls']))
        self.assertGreaterEqual(len(m['controls']), 10)
        if not m['publishedParity']:
            self.assertEqual(m['variant'], 'P1-experimental')
        r12.verify(BASE/'official.f32',m['base']['official.f32'])
        r12.verify(OUT/'extension.f32',m['extensionSha256'])
        records = r12.read(OUT/'embedding-provenance.json')
        self.assertEqual(len(records),711)
        self.assertEqual(len({r['id'] for r in records}),711)
        self.assertEqual(len({r['sha256'] for r in records[-37:]}),37)
        for path, group, generated in [(BASE/'official.f32',records[:674],False),
                                      (OUT/'extension.f32',records[674:],True)]:
            vectors = np.fromfile(path,dtype='<f4').reshape(len(group),768)
            np.testing.assert_allclose(np.linalg.norm(vectors,axis=1),1,rtol=0,atol=1e-6)
            for i,r in enumerate(group):
                self.assertEqual(sha(vectors[i].tobytes()),r['sha256'])
                self.assertEqual(r['index'] is None,generated)
                self.assertEqual(r['source'],'generated_canonical' if generated else 'published')
                if generated:
                    self.assertEqual(r['prompts'],prompts(r['input']))
                    self.assertLessEqual(r['tokens'],77)

    def test_frozen_cases(self):
        summary = r12.read(OUT/'summary.json')
        for name, digest in summary['sha256'].items():
            r12.verify(OUT/name, digest)
        with (OUT/'cases.csv').open(encoding='utf-8-sig',newline='') as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows),1288)
        for t in summary['totals']:
            if t['view']!='unflagged':
                continue
            data = [r for r in rows if r['group']=='unflagged' and r['scope']==t['scope']
                    and r['method']==t['method']]
            self.assertEqual(len(data),300)
            for k in (1,3,5,10):
                self.assertEqual(sum(bool(r['rank']) and int(r['rank'])<=k for r in data),t[f'hits{k}'])
        replay = r12.read(OUT/'replay.json')
        for key,n in [('original',601),('members',626)]:
            self.assertEqual(len(set(replay[key])),n)
        self.assertEqual(sum(r['splitReview']=='True' for r in rows),8)
