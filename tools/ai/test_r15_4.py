"""R15.4 integrity and paired replay checks. Requires staged local outputs."""
import unittest
from collections import Counter

from r15_4 import OUT, BASE, P1, BESRA, r12, sha
from report_r15_4 import read_csv


@unittest.skipUnless((OUT/'manifest.json').exists(), 'Requires full staged R15.4 replay')
class Recovery(unittest.TestCase):
    def test_freeze_and_packages(self):
        manifest = r12.read(OUT/'manifest.json')
        for name,digest in manifest['sha256'].items():
            r12.verify(OUT/name,digest)
        for name,digest in r12.read(OUT/'freeze.json')['sha256'].items():
            r12.verify(OUT/name,digest)
        original = (BASE/'official.f32').read_bytes()
        self.assertEqual(sha(original),r12.read(BASE/'manifest.json')['sha256']['official.f32'])
        self.assertEqual((OUT/'P1.f32').read_bytes(),(P1/'extension.f32').read_bytes())
        provenance = read_csv(OUT/'embedding-provenance.csv')
        for method, meta in manifest['profiles'].items():
            suffix = (OUT/(method+'.f32')).read_bytes() if method!='P0' else b''
            self.assertEqual(sha(suffix),meta['suffixSha256'])
            rows = [r for r in provenance if r['method']==method]
            self.assertEqual(len(rows),674 if method=='P0' else 711)
            self.assertEqual(len({r['id'] for r in rows}),len(rows))
            indices = [r['publishedIndex'] for r in rows if r['publishedIndex']]
            self.assertEqual(len(set(indices)),len(indices))
            self.assertTrue(set(indices).isdisjoint({'346571','346873'}))
            for r in rows:
                start = 3072*int(r['offset'])
                data = original if r['source']=='published' else suffix
                self.assertEqual(sha(data[start:start+3072]),r['sha256'])
                self.assertEqual(bool(r['publishedIndex']),r['source']!='generated_canonical')
                if r['id']==BESRA:
                    self.assertEqual(r['publishedIndex'],'340984')
        self.assertEqual(len(read_csv(OUT/'controls.csv')),12)

    def test_only_besra_changes(self):
        a,b = [r12.read(d/'master/birds.json') for d in (BASE,OUT/'besra')]
        changes = [(x,y) for x,y in zip(a['species'],b['species'],strict=True) if x!=y]
        self.assertEqual(len(changes),1)
        x,y = changes[0]
        self.assertEqual((x['id'],x['occurrenceStatus'],y['id'],y['occurrenceStatus']),
                         (BESRA,'RECORDED',BESRA,'POTENTIAL'))
        region = r12.read(OUT/'besra/occurrence/cambodia.json')
        self.assertIn(BESRA,region['potentialListed'])
        self.assertEqual(len(region['verifiedRecorded']),625)
        self.assertIn(next(r['id'] for r in b['species'] if r['scientificName']=='Tachyspiza badia'),
                      region['verifiedRecorded'])

    def test_replay(self):
        data = r12.read(OUT/'replay.json')
        self.assertEqual(len(data),7728)
        original = {(r['corrected'],r['sha256']):r for r in data if r['method']=='P0' and r['scope']=='native'}
        for row in data:
            if row['scope']=='matched':
                ref = original[row['corrected'],row['sha256']]
                for k in ['rank','cosine','top10','winnerProbability']:
                    self.assertEqual(row[k],ref[k])
        cases = read_csv(OUT/'cases.csv')
        for method,hits in [('P0',[251,275,278,279]),('P1',[254,288,292,294])]:
            rows = [r for r in cases if r['method']==method and r['scope']=='native' and r['corrected']=='False']
            self.assertEqual(Counter(r['group'] for r in rows),dict(unflagged=300,flagged=21,unresolved=1))
            self.assertEqual(sum(r['splitReview']=='True' for r in rows),2)
            self.assertEqual([sum(bool(r['rank']) and int(r['rank'])<=k for r in rows if r['group']=='unflagged')
                              for k in (1,3,5,10)],hits)
